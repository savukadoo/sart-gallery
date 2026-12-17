// Exercise the packaged UI in disposable storage. Only Samsung's transport is simulated.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {chromium} from 'playwright';
const out=process.env.SART_QA_OUTPUT||'.local/qa/framing-browser';
await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,...(process.env.SART_CHROME?{executablePath:process.env.SART_CHROME}:{})});
const errors=[];
try {
 for(const width of [1280,1920]){
  const p=await browser.newPage({viewport:{width,height:width*9/16}});
  p.setDefaultTimeout(6000);
  p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/preview/bundle.js',async route=>{
   const src=await fs.readFile('dist/widget/bundle.js','utf8');
   const stub=`const nativeArt=Object.assign(new NativeArt(window),{
     async detect(){return this.support={supported:true}},
     async library(){return {items:[]}},
     async save(bytes){window.sentBytes=bytes.length;return {contentId:'MY_SAMPLE'}},
     async show(id,options){window.sentLook={id,options}}
   });`;
   await route.fulfill({contentType:'text/javascript',body:src.replace('const nativeArt=new NativeArt(window);',stub)});
  });
  const click=key=>p.locator('[data-focus="'+key+'"]').click();
  const press=key=>p.keyboard.press(key);
  const focused=()=>p.evaluate(()=>document.activeElement.dataset.focus);
  const checkLayout=async name=>{
   await p.screenshot({path:out+'/'+width+'-'+name+'.png'});
   const issues=await p.evaluate(()=>{
    const panel=document.querySelector('#appearance-panel'),problems=[];
    if(panel.scrollHeight>panel.clientHeight+1)problems.push('scroll '+(panel.scrollHeight-panel.clientHeight));
    for(const el of document.querySelectorAll('#dialog button')){
     const r=el.getBoundingClientRect();
     if(r.left<0||r.top<0||r.right>innerWidth||r.bottom>innerHeight||el.scrollWidth>el.clientWidth+1||el.scrollHeight>el.clientHeight+1||
        ![[.5,.5],[.18,.2],[.82,.8]].every(([x,y])=>el.contains(document.elementFromPoint(r.left+x*r.width,r.top+y*r.height))))problems.push(el.dataset.focus);
    }
    return problems;
   });
   assert.deepEqual(issues,[],width+' '+name+': '+issues.join(', '));
  };
  await p.goto(process.env.SART_TEST_URL+'/preview/');
  await p.locator('[data-tab=settings]').click();await click('setting-matte');
  await click('frame-sage');await checkLayout('global-frame');
  await click('look-tab-mat');await click('mat-style-double');await click('mat-width-wide');await click('mat-eucalyptus');
  await checkLayout('global-mat');
  await press('ArrowDown');await press('ArrowDown');assert.equal(await focused(),'mat-done');
  await press('ArrowLeft');assert.equal(await focused(),'global-cancel');await press('Enter');
  await p.locator('[data-tab=gallery]').click();
  await p.locator('[data-action="open-collection"][data-id="light-water"]').click();
  await p.locator('.art-card').first().click();await p.locator('.art-layer img').waitFor();await press('Enter');await click('mat');
  assert.equal(await focused(),'frame-none');
  for(let i=0;i<4;i++)await press('ArrowDown');
  assert.equal(await focused(),'frame-sage');await press('ArrowRight');assert.equal(await focused(),'frame-black');
  await press('Enter');await press('ArrowDown');assert.equal(await focused(),'mat-done');
  await click('frame-gilt');await checkLayout('frame');
  for(const [frame,colour,finish,size] of [['black','clay','float','narrow'],['oak','eucalyptus','woven','wide'],['sage','mulberry','double','standard'],['gilt','indigo','double','wide']]){
   await click('look-tab-frame');await click('frame-'+frame);await click('look-tab-mat');
   await click('mat-style-'+finish);await click('mat-width-'+size);await click('mat-'+colour);
   const result=await p.evaluate(()=>{
    const get=sel=>document.querySelector(sel);
    const mat=get('.canvas .mat-surface');
    return [get('.canvas .picture-frame').dataset.frame,mat.dataset.matStyle,mat.dataset.matWidth,
       !!get('.canvas .mount-paint'),!!get('.global-look-preview .mount-paint')];
   });
   assert.deepEqual(result,[frame,finish,size,true,true]);
   await checkLayout('mat-'+frame);
   await click('look-tab-fit');await click('fit-contain');await click('mat-done');
   await p.locator('.art-layer img').waitFor();
   await p.screenshot({path:out+'/'+width+'-player-'+frame+'.png'});
   await click('native-art');
   const include=p.locator('[data-focus=native-art-look]:enabled');
   await include.waitFor();
   if(await include.getAttribute('aria-checked')!=='true')await include.click();
   await p.waitForFunction(()=>{
    const image=document.querySelector('.native-art-preview img');
    return image?.naturalWidth===3840&&image.naturalHeight===2160;
   });
   await p.screenshot({path:out+'/'+width+'-native-'+frame+'.png'});
   if(frame!=='gilt'){await click('native-art-cancel');await click('mat');}
  }
  await click('native-art-confirm');await p.waitForFunction(()=>window.sentLook);
  assert.equal(await p.evaluate(()=>window.sentLook.options.noMat&&window.sentBytes>0&&window.sentBytes<12*1024*1024),true);
  await p.reload();await p.locator('[data-action="open-collection"][data-id="light-water"]').click();
  await p.locator('.art-card').first().click();await p.locator('.canvas .mount-paint').waitFor();
  assert.equal(await p.locator('.canvas .mat-surface').getAttribute('data-mat-width'),'wide');
  await p.close();
  console.log(width+'px gallery, remote, all new materials, persistence and styled 4K handoff passed');
 }
 assert.deepEqual(errors,[]);
}finally{if(errors.length)console.error(errors);await browser.close();}
