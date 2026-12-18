import fs from 'node:fs';
import path from 'node:path';
import {connectTvInspector} from './tv_cdp.mjs';
const root=path.resolve(import.meta.dirname,'..');
const port=Number(process.env.SART_INSPECTOR_PORT||9223);
const expression=`JSON.stringify({title:document.title,readyState:document.readyState,visibility:document.visibilityState,width:innerWidth,height:innerHeight,pixelRatio:devicePixelRatio,screen:{width:screen.width,height:screen.height},userAgent:navigator.userAgent,hasTizen:typeof tizen!=='undefined',hasAppCommon:!!window.webapis?.appcommon,cards:document.querySelectorAll('.art-card').length,player:!!document.querySelector('.player'),images:Array.from(document.querySelectorAll('#app img')).map(i=>({complete:i.complete,width:i.naturalWidth,height:i.naturalHeight,source:i.getAttribute('src')})),bodyText:document.body.innerText.slice(0,2400)})`;
const output=path.resolve(process.env.SART_QA_OUTPUT || path.join(root,'.local/qa'));
fs.mkdirSync(output,{recursive:true,mode:0o700});
const {command,read,close}=await connectTvInspector(port);
try{
  const result=JSON.parse(await read(expression));
  try{
    await command('Page.enable');const capture=await command('Page.captureScreenshot',{format:'png'});
    fs.writeFileSync(output+'/tv-gallery.png',Buffer.from(capture.data,'base64'),{mode:0o600});
    result.captureMethod=capture.captureMethod;
    console.log('Saved tv-gallery.png ('+capture.captureMethod+')');
  }catch(error){
    result.captureError=error.message;
    console.error('SDK screenshot unavailable: '+error.message);process.exitCode=1;
  }
  fs.writeFileSync(output+'/tv-runtime.json',JSON.stringify(result,null,2)+'\n',{mode:0o600});
  // Page text and image URLs can reveal private album names or pairing details.
  const {width,height,visibility,captureMethod}=result;
  console.log(JSON.stringify({width,height,visibility,captureMethod}));
}finally{close();}
