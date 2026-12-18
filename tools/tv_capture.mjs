// Private, on-device QA via the SART web inspector. Nothing here ships in the widget.
import {setTimeout as sleep} from 'node:timers/promises';
import {crc32} from 'node:zlib';

const pngHeader = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex');
const pngEnd = Buffer.from('0000000049454e44ae426082', 'hex');

function checkPng(data, viewport) {
  const png = Buffer.from(data || '', 'base64');
  if (png.length < 45 || !png.subarray(0, 16).equals(pngHeader) || !png.subarray(-12).equals(pngEnd))
    throw new Error('The inspector returned an incomplete PNG');
  if (viewport && (png.readUInt32BE(16) !== viewport.width || png.readUInt32BE(20) !== viewport.height))
    throw new Error('The captured image does not cover the app viewport');
  // An interrupted transfer can leave a valid-looking header and end marker.
  let imageBytes = 0;
  const end = png.length - pngEnd.length;
  for (let pos = 8; pos < end;) {
    const size = png.readUInt32BE(pos);
    const checksum = pos + 8 + size;
    if (checksum + 4 > end || crc32(png.subarray(pos + 4, checksum)) !== png.readUInt32BE(checksum))
      throw new Error('The captured PNG has a damaged chunk');
    const type = png.toString('latin1', pos + 4, pos + 8);
    if (type === 'IEND') throw new Error('The captured PNG ends prematurely');
    if (type === 'IDAT') imageBytes += size;
    pos = checksum + 4;
  }
  if (!imageBytes) throw new Error('The captured PNG contains no image data');
}

// Runs in SART only. Accelerated frame canvases are separate textures on some TVs.
// Keep their exact pixels and stacking order while Chromium records the paint.
// Return a cleanup function by reference so the inspector never copies canvas data.
async function freezeMounts() {
  const canvases = [...document.querySelectorAll('.painted > canvas.mount-paint')].filter(c => c.offsetWidth);
  if (!canvases.length) return null;
  const images = await Promise.all(canvases.map(async canvas => {
    const image = new Image();
    image.src = canvas.toDataURL('image/png');
    await image.decode();
    return image;
  }));
  const undo = [];
  const restore = () => {
    clearTimeout(timer);
    while (undo.length) undo.pop()();
  };
  const timer = setTimeout(restore, 8000); // Also restore if the inspector disconnects.
  try {
    canvases.forEach((canvas, i) => {
      if (!canvas.isConnected) throw new Error('The frame picker changed during capture');
      const still = document.createElement('span');
      still.setAttribute('aria-hidden', 'true');
      still.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none';
      still.style.background = 'url("' + images[i].src + '") 0 0 / 100% 100% no-repeat';
      const original = canvas.getAttribute('style');
      undo.push(() => {
        still.remove();
        if (original === null) canvas.removeAttribute('style');
        else canvas.setAttribute('style', original);
      });
      canvas.before(still);
      canvas.style.display = 'none';
    });
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
    if (!undo.length) throw new Error('The canvas capture expired');
    return restore;
  } catch (error) {
    restore();
    throw error;
  }
}

async function waitForLayer(viewport, getLayers) {
  // A short fade can keep controls on separate compositor layers for a few frames.
  let painted;
  for (let i = 0; i <= 30; i++) {
    painted = getLayers()?.filter(l => l.drawsContent && l.width > 0 && l.height > 0);
    if (painted?.length === 1 || i === 30) break;
    await sleep(50);
  }
  if (!painted) throw new Error('No paint layers from the TV');
  const [layer] = painted;
  if (painted.length !== 1 || layer.width !== viewport.width || layer.height !== viewport.height ||
      layer.offsetX || layer.offsetY || layer.transform)
    throw new Error('No single complete app layer. Pause motion and wait for the transition to finish.');
  return layer.layerId;
}

async function capturePaint(send, subscribe, read) {
  const viewport = await read('({width:innerWidth,height:innerHeight,visible:document.visibilityState==="visible"})');
  if (!viewport.visible) throw new Error('SART Gallery must be visible for a paint capture');
  let layers, objectId, snapshotId;
  const off = subscribe('LayerTree.layerTreeDidChange', event => { layers = event.layers; });
  try {
    try {
      // Listen before preparing the canvases. A still screen may never repaint again.
      await send('LayerTree.enable', {}, 2000);
      const prepared = await send('Runtime.evaluate', {
        expression: '(' + freezeMounts.toString() + ')()', awaitPromise: true, returnByValue: false
      });
      if (prepared.exceptionDetails) throw new Error('Could not capture the frame canvases');
      objectId = prepared.result.objectId;
      const layerId = await waitForLayer(viewport, () => layers);
      ({snapshotId} = await send('LayerTree.makeSnapshot', {layerId}, 3000));
    } finally {
      off();
      if (objectId) {
        try {
          const restored = await send('Runtime.callFunctionOn', {objectId, functionDeclaration:'function(){ this(); }'});
          if (restored.exceptionDetails) throw new Error('Could not restore the frame canvases');
        } finally {
          await send('Runtime.releaseObject', {objectId}).catch(() => {});
        }
      }
    }
    const {dataURL} = await send('LayerTree.replaySnapshot', {snapshotId, scale:1});
    const prefix = 'data:image/png;base64,';
    if (!dataURL?.startsWith(prefix)) throw new Error('The TV did not return a PNG paint snapshot');
    const data = dataURL.slice(prefix.length);
    checkPng(data, viewport);
    return {data, captureMethod:objectId ? 'paint-replay-with-canvases' : 'paint-replay'};
  } finally {
    if (snapshotId) await send('LayerTree.releaseSnapshot', {snapshotId}).catch(() => {});
    // Disabling this domain invalidates all outstanding snapshots on the TV.
    await send('LayerTree.disable', {}, 1500).catch(() => {});
  }
}

// Cache only for this inspector connection. Never infer support from a TV or OS version.
export function screenshotCommand(send, subscribe, read) {
  let preferPaint = false;
  return async function command(method, params = {}) {
    if (method !== 'Page.captureScreenshot' || (params.format ?? 'png') !== 'png' ||
        Object.keys(params).some(key => key !== 'format')) return send(method, params);
    if (preferPaint) return capturePaint(send, subscribe, read);
    try {
      const capture = await send(method, params, 4000);
      checkPng(capture.data);
      return {...capture, captureMethod:'page'};
    } catch (pageError) {
      try {
        const image = await capturePaint(send, subscribe, read);
        preferPaint = true;
        return image;
      } catch (paintError) {
        throw new Error(pageError.message + '. Paint capture failed: ' + paintError.message);
      }
    }
  };
}
