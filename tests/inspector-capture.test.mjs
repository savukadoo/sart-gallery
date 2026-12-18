import test from 'node:test';
import assert from 'node:assert/strict';
import {screenshotCommand} from '../tools/tv_capture.mjs';

const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=';
const capture = 'Page.captureScreenshot';
const full = {layerId:'main', width:1, height:1, drawsContent:true};
function inspector({canvases=false, visible=true, layers=[full], settled, replay=png, native, error}={}) {
  const calls=[];
  let events;
  function subscribe(name,listener){
    assert.equal(name,'LayerTree.layerTreeDidChange');
    assert.equal(events,undefined);
    events=listener;
    return ()=>{events=undefined};
  }
  async function send(name,params) {
    calls.push(name);
    if(name===error) throw new Error('Inspector failure');
    switch(name) {
      case capture:
        if(native) return {data:native};
        throw new Error('Page.captureScreenshot timed out');
      case 'Runtime.evaluate':return {result:canvases?{objectId:'undo'}:{value:null}};
      case 'Runtime.callFunctionOn':assert.equal(params.objectId,'undo');break;
      case 'LayerTree.enable':
        events({layers});
        if(settled) setTimeout(()=>events?.({layers:settled}),10);
        break;
      case 'LayerTree.makeSnapshot':assert.equal(params.layerId,'main');return {snapshotId:'shot'};
      case 'LayerTree.replaySnapshot':assert.equal(params.snapshotId,'shot');return {dataURL:'data:image/png;base64,'+replay};
      case 'LayerTree.disable':assert.equal(events,undefined);break;
    }
    return {};
  }
  return {command:screenshotCommand(send,subscribe,async()=>({width:1,height:1,visible})),calls};
}

test('A working screenshot API stays on the normal capture path',async()=>{
  const {command,calls}=inspector({native:png});
  assert.deepEqual(await command(capture,{format:'png'}),{data:png,captureMethod:'page'});
  assert.deepEqual(calls,[capture]);
});

test('A timeout uses paint replay for the session only and skips empty layers',async()=>{
  const {command,calls}=inspector({layers:[{...full,width:0},{...full,drawsContent:false},full]});
  for(let i=0;i<2;i++) assert.deepEqual(await command(capture),{data:png,captureMethod:'paint-replay'});
  assert.equal(calls.filter(m=>m===capture).length,1);
  assert.equal(calls.filter(m=>m==='LayerTree.releaseSnapshot').length,2);
  assert.equal((await inspector({native:png}).command(capture)).captureMethod,'page');
});

test('A damaged PNG triggers replay, and a damaged replay cannot pass',async()=>{
  const bytes=Buffer.from(png,'base64');
  bytes[41]^=1; // Change the IDAT payload but leave both PNG markers intact.
  const damaged=bytes.toString('base64');
  const result=await inspector({native:damaged}).command(capture);
  assert.deepEqual(result,{data:png,captureMethod:'paint-replay'});
  await assert.rejects(inspector({replay:damaged}).command(capture),/damaged chunk/);
});

test('Canvas pixels are restored before replay and the snapshot is released before disable',async()=>{
  const {command,calls}=inspector({canvases:true});
  assert.equal((await command(capture)).captureMethod,'paint-replay-with-canvases');
  assert.deepEqual(calls.slice(1,4),['LayerTree.enable','Runtime.evaluate','LayerTree.makeSnapshot']);
  assert.deepEqual(calls.slice(-5),['Runtime.callFunctionOn','Runtime.releaseObject','LayerTree.replaySnapshot','LayerTree.releaseSnapshot','LayerTree.disable']);
});

test('Failed recording restores the original canvases and unsubscribes',async()=>{
  const {command,calls}=inspector({canvases:true,error:'LayerTree.makeSnapshot'});
  await assert.rejects(command(capture),/Inspector failure/);
  assert.deepEqual(calls.slice(-3),['Runtime.callFunctionOn','Runtime.releaseObject','LayerTree.disable']);
});

test('Rejects background, partial, shifted, truncated and wrong-size captures',async()=>{
  await assert.rejects(inspector({visible:false}).command(capture),/visible/);
  for(const layer of [{...full,width:3},{...full,offsetX:2}]){
    await assert.rejects(inspector({layers:[layer]}).command(capture),/complete app layer/);
  }
  const bigger=Buffer.from(png,'base64');bigger.writeUInt32BE(3,16);
  for(const replay of [png.slice(0,-8),bigger.toString('base64')]){
    const {command,calls}=inspector({replay});
    await assert.rejects(command(capture),/PNG|viewport/);
    assert.deepEqual(calls.slice(-2),['LayerTree.releaseSnapshot','LayerTree.disable']);
  }
});

test('Never silently substitute a full PNG for custom capture options',async()=>{
  const {command,calls}=inspector();
  for(const options of [{format:'jpeg'},{clip:{width:1,height:1}},{fromSurface:false}]){
    await assert.rejects(command(capture,options),/timed out/);
  }
  assert.deepEqual(calls,[capture,capture,capture]);
});

test('Waits for separate player layers to settle before recording',async()=>{
  const overlay={...full,layerId:'controls'};
  const {command}=inspector({layers:[full,overlay],settled:[full]});
  assert.equal((await command(capture)).captureMethod,'paint-replay');
});

test('A persistent overlay cannot be silently dropped from the image',async()=>{
  const {command,calls}=inspector({layers:[full,{...full,layerId:'overlay'}]});
  await assert.rejects(command(capture),/complete app layer/);
  assert(!calls.includes('LayerTree.makeSnapshot'));
});

test('An interrupted replay still releases the recorded picture',async()=>{
  const {command,calls}=inspector({error:'LayerTree.replaySnapshot'});
  await assert.rejects(command(capture),/Inspector failure/);
  assert.deepEqual(calls.slice(-2),['LayerTree.releaseSnapshot','LayerTree.disable']);
});
