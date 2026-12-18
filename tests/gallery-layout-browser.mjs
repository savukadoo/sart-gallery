// Test the space around focused controls as well as the controls themselves.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {chromium} from 'playwright';

const out=process.env.SART_QA_OUTPUT||'.local/qa/gallery-layout';
await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,...(process.env.SART_CHROME?{executablePath:process.env.SART_CHROME}:{})});
const errors=[];

async function seedGallery(page){
  await page.evaluate(async()=>{
    const blob=await (await fetch('assets/16568-thumb.jpg')).blob();
    await new Promise((resolve,reject)=>{
      const request=indexedDB.open('sart-gallery',1);
      request.onerror=()=>reject(request.error);
      request.onsuccess=()=>{
        const db=request.result,tx=db.transaction(['photos','settings'],'readwrite');
        for(let i=0;i<19;i++){
          tx.objectStore('photos').put({id:'layout-'+i,source:'mobile',addedAt:i,
            title:i%2?'Short':'A landscape with a long descriptive title that must stay inside its card',
            blob,thumbnailBlob:blob,width:800,height:600,collectionId:'mobile-grid',
            collectionName:'A gallery of landscapes from a very long journey through the mountains'});
        }
        tx.objectStore('settings').put([{source:'nga',query:'Sea'},{source:'nga',query:'Land'}],'findArtRecentV1');
        tx.oncomplete=()=>{db.close();resolve()};
        tx.onerror=()=>reject(tx.error);
      };
    });
  });
  await page.reload();
  await page.locator('.collection-card').first().waitFor();
}

async function checkGrid(p,index){
  const result=await p.locator('.collection-artworks').evaluate(grid=>{
    const area=grid.getBoundingClientRect(),cards=[...grid.children],focus=document.activeElement;
    const visible=cards.filter(card=>{
      const r=card.getBoundingClientRect(),artist=card.querySelector('.artist').getBoundingClientRect();
      const image=card.querySelector('.image-wrap').getBoundingClientRect();
      const title=card.querySelector('.title').getBoundingClientRect();
      const atCaption=document.elementFromPoint(artist.left+2,artist.top+artist.height/2);
      return r.top>=area.top+6 && r.bottom<=area.bottom-6 && r.left>=area.left+6 && r.right<=area.right-6 &&
        image.height>0 && image.bottom<=title.top && title.bottom<=artist.top && artist.bottom<=r.bottom &&
        artist.height>0 && atCaption?.classList.contains('artist');
    });
    return {index:cards.indexOf(focus),complete:visible.length,focusVisible:visible.includes(focus),scroll:window.scrollY};
  });
  assert.equal(result.index,index);
  assert.equal(result.scroll,0);
  assert(result.focusVisible,JSON.stringify(result));
  if(index<15)assert.equal(result.complete,15,JSON.stringify(result));
}

async function checkSearch(p,click){
  // Use different results on each search and keep the test off the public API.
  await p.route('https://commons.wikimedia.org/**',route=>{
    const first=new URL(route.request().url()).searchParams.get('gsrsearch').includes('Sea');
    const pages=(first?[1,2]:[3]).map(pageid=>({pageid,index:pageid,imageinfo:[{
      mime:'image/jpeg',size:2000,width:640,height:480,thumbwidth:320,thumbheight:240,
      url:'https://upload.wikimedia.org/'+pageid+'.jpg',thumburl:'https://upload.wikimedia.org/'+pageid+'-thumb.jpg',
      extmetadata:{ObjectName:{value:'Painting'},Artist:{value:'Artist'},LicenseShortName:{value:'CC0'},LicenseUrl:{value:'https://creativecommons.org/publicdomain/zero/1.0/'}}
    }]}));
    return route.fulfill({json:{batchcomplete:'',query:{pages}}});
  });
  await p.route('https://upload.wikimedia.org/**',route=>route.fulfill({path:'dist/widget/assets/16568-thumb.jpg'}));
  await click('tab-find');
  await click('find-recent-0');
  await click('find-select');
  assert.match(await p.locator('.find-result-artist').first().innerText(),/Version 1 of 2/);
  await click('find-select-page');
  await click('find-batch-open');
  await p.keyboard.press('Escape');
  await click('find-recent-1');
  await p.locator('[data-record-id="museum-nga-3"]').waitFor();
  assert.equal(await p.locator('.find-result.is-selected').count(),0);
  assert.match(await p.locator('.find-status').innerText(),/2 from other results/);
  await click('find-batch-open');
  assert.equal(await p.locator('.find-batch-summary li').count(),2);
}

try{
  for(const width of [1280,1920]){
    const p=await browser.newPage({viewport:{width,height:width*9/16}});
    p.setDefaultTimeout(6000);
    p.on('pageerror',e=>errors.push(e.message));
    const el=key=>p.locator('[data-focus="'+key+'"]'),click=key=>el(key).click();
    const shot=name=>p.screenshot({path:out+'/'+width+'-gallery-'+name+'.png'});
    const press=key=>p.keyboard.press(key);
    await p.goto(process.env.SART_TEST_URL+'/preview/');
    await p.locator('.collection-card').first().waitFor();
    await seedGallery(p);
    for(const group of ['light-water','mobile-grid']){
      await click('collection-'+group);
      await checkGrid(p,0);
      await press('ArrowDown');await press('ArrowDown');
      await checkGrid(p,10);
      await shot(group);
      if(group==='mobile-grid'){
        await press('ArrowDown');
        await checkGrid(p,15);
        await press('ArrowUp');
      }
      await press('ArrowUp');await press('ArrowUp');
      await checkGrid(p,0);
      await click('back-collections');
    }
    await click('tab-favourites');
    assert(await el('start-slideshow').isDisabled());
    await click('empty-action');
    assert(await el('start-slideshow').isEnabled());
    await click('tab-settings');
    await click('library-manage');
    await el('uploads-image-0').waitFor();
    await shot('uploads');
    const aligned=await p.locator('.native-library-grid').evaluate(grid=>{
      const cards=[...grid.children];
      return cards.length===6 && cards.every(card=>{
        const thumb=card.querySelector('.native-library-thumb').getBoundingClientRect();
        const label=card.querySelector('strong').getBoundingClientRect();
        const check=card.querySelector('.native-library-check').getBoundingClientRect();
        return card.scrollWidth<=card.clientWidth+1 && Math.abs(thumb.width-label.width)<1 &&
          Math.abs(card.getBoundingClientRect().right-thumb.right)<innerWidth*.008 &&
          Math.abs((thumb.right-check.right)-(check.top-thumb.top))<1;
      });
    });
    assert(aligned,'Upload titles, photos and checkboxes stay within their cards');
    await press('Escape');
    await checkSearch(p,click);
    await p.close();
    console.log(width+'px gallery captions, focus rings, uploads, favourites and search selection passed');
  }
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
