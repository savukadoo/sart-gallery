import {MATTES,normaliseLook,MAX_PHOTO_BYTES} from './core.mjs';

export const NATIVE_LOOK_SIZE=Object.freeze({width:3840,height:2160});
// Distances across the moulding, from its outside edge to the paper.
const MOULDINGS={
 gilt:{size:52,stops:[[0,'#3b2714'],[.04,'#896437'],[.07,'#f7d894'],[.11,'#bf9553'],[.18,'#321f10'],[.24,'#a9803f'],[.31,'#362614'],[.36,'#775026'],[.54,'#b08749'],[.68,'#dfbc76'],[.71,'#997039'],[.78,'#281a0c'],[.84,'#ebcf88'],[.91,'#b78c49'],[1,'#41260e']]},
 oak:{size:36,stops:[[0,'#836d50'],[.04,'#e7d4b0'],[.12,'#dbc59d'],[.76,'#c5ac86'],[.9,'#d1b896'],[.94,'#a28b6d'],[1,'#695337']]},
 sage:{size:49,stops:[[0,'#485544'],[.04,'#95a08f'],[.09,'#d4d9bf'],[.18,'#b3bca3'],[.26,'#808e73'],[.31,'#53634d'],[.38,'#919f85'],[.63,'#a8b39a'],[.67,'#849379'],[.73,'#c5ceb3'],[.8,'#9aa98b'],[.89,'#4e6049'],[.92,'#f2d99f'],[.96,'#a68b4c'],[1,'#514631']]},
 black:{size:17,stops:[[0,'#101110'],[.08,'#555854'],[.17,'#2c2f2c'],[.78,'#20211f'],[.89,'#41423e'],[1,'#0a0a09']]}
};
const INNER_MAT={paper:'#697860',antique:'#754f37',linen:'#634539',taupe:'#dacbb4',stone:'#d7d4c7',slate:'#b9cacc',white:'#596574',ink:'#b0b6ae',indigo:'#d8c6a1',eucalyptus:'#35473e',clay:'#642f23',mulberry:'#d7b999'};
const WIDTH_SCALE={narrow:.55,standard:1,wide:1.65};
function extendedLook(look){
 return !!MOULDINGS[look.frame]||look.matte!=='none'&&(look.matWidth!=='standard'||['double','woven','float'].includes(look.matStyle)||['indigo','eucalyptus','clay','mulberry'].includes(look.matte));
}
// Version this recipe when its pixels change: old Samsung copies stay reusable.
export function nativeLookKey(value){
 const look=normaliseLook(value);
 const {matWidth,...legacy}=look;
 if(look.matte==='none')legacy.matStyle='flat';
 return JSON.stringify({renderer:extendedLook(look)?2:1,...NATIVE_LOOK_SIZE,...legacy,...(look.matte!=='none'&&matWidth!=='standard'?{matWidth}:{})});
}
export function nativeLookGeometry(value,width=3840,height=2160,source){
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<160||height<90||width>3840||height>2160)throw new Error('Invalid Art Mode render size.');
 const look=normaliseLook(value),unit=Math.min(width,height),scale=width/1920;
 const shadow=look.frame==='shadow',bare=look.matte==='none';
 const frame=look.frame==='none'?0:unit*(MOULDINGS[look.frame]?.size/1080||(shadow?.035:.028));
 const amount=bare?1:WIDTH_SCALE[look.matWidth];
 const px=amount*width*(shadow?.06:bare?0:.045),py=amount*height*(shadow?.07:bare?0:.05);
 const edge=bare?'flat':look.matStyle;
 const bevel=edge==='flat'||edge==='float'?0:edge==='bevel-thick'?Math.max(4*scale,Math.min(10*scale,unit*.0068)):Math.max(3*scale,Math.min(7*scale,unit*.0048));
 const border=bevel+(edge==='double'?18:edge==='float'?12:0)*unit/1080;
 const mat={x:frame,y:frame,width:width-frame*2,height:height-frame*2};
 let opening={x:frame+px,y:frame+py,width:width-(frame+px)*2,height:height-(frame+py)*2};
 let image=expandBox(opening,-border);
 // Fit mounts hug the actual print, including portraits. Leave legacy exports unchanged.
 if(source&&extendedLook(look)&&look.fit==='contain'&&!bare){
  image=nativeImagePlacement(source.naturalWidth||source.width,source.naturalHeight||source.height,image,'contain');
  opening=expandBox(image,border);
 }
 return {width,height,scale,look,frame,bevel,mat,opening,image,edge};
}
function expandBox({x,y,width,height},amount){return {x:x-amount,y:y-amount,width:width+2*amount,height:height+2*amount};}
export function nativeImagePlacement(imageWidth,imageHeight,box,fit){
 if(!Number.isFinite(imageWidth)||!Number.isFinite(imageHeight)||imageWidth<=0||imageHeight<=0)throw new Error('The artwork dimensions are unavailable.');
 const ratio=(fit==='contain'?Math.min:Math.max)(box.width/imageWidth,box.height/imageHeight);
 const width=imageWidth*ratio,height=imageHeight*ratio;
 return {x:box.x+(box.width-width)/2,y:box.y+(box.height-height)/2,width,height};
}
const FRAME_COLOURS={white:['#faf8f1','#dedbd2','#9a978f'],teak:['#d4ad7b','#b4824d','#77512f'],walnut:['#7e6048','#503927','#23180f'],gold:['#f0dba5','#c3a268','#79613b'],shadow:['#41454a','#22272d','#07090b']};
function polygon(ctx,points){ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();}
function gradient(ctx,x1,y1,x2,y2,stops){const g=ctx.createLinearGradient(x1,y1,x2,y2);for(const [at,colour] of stops)g.addColorStop(at,colour);return g;}
function inset(ctx,box,depth,alpha,sides=['top','left','right','bottom']){
 const {x,y,width:w,height:h}=box,clear='rgba(0,0,0,0)',dark='rgba(0,0,0,'+alpha+')';
 for(const side of sides){
  const horizontal=side==='top'||side==='bottom',reverse=side==='right'||side==='bottom';
  const x1=horizontal?x:reverse?x+w:x,y1=horizontal?(reverse?y+h:y):y;
  ctx.fillStyle=gradient(ctx,x1,y1,x1+(horizontal?0:reverse?-depth:depth),y1+(horizontal?(reverse?-depth:depth):0),[[0,dark],[1,clear]]);
  ctx.fillRect(horizontal?x:reverse?x+w-depth:x,horizontal?(reverse?y+h-depth:y):y,horizontal?w:depth,horizontal?depth:h);
 }
}
function paintFrame(ctx,g,scope){
 if(!g.frame)return;
 if(MOULDINGS[g.look.frame])return paintMoulding(ctx,g,MOULDINGS[g.look.frame]);
 const {width:w,height:h,frame:f,scale,look}=g,[light,colour,dark]=FRAME_COLOURS[look.frame];
 const rails=[{points:[[0,0],[w,0],[w-f,f],[f,f]],x:0,y:0,vertical:true},{points:[[f,h-f],[w-f,h-f],[w,h],[0,h]],x:0,y:h-f,vertical:true},{points:[[0,0],[f,f],[f,h-f],[0,h]],x:0,y:0,vertical:false},{points:[[w-f,f],[w,0],[w,h],[w-f,h-f]],x:w-f,y:0,vertical:false}];
 for(const rail of rails){
  ctx.save();polygon(ctx,rail.points);ctx.clip();
  if(['teak','walnut'].includes(look.frame)){
   const period=Math.max(1,Math.round(7*scale)),tile=scope.document.createElement('canvas');tile.width=rail.vertical?1:period;tile.height=rail.vertical?period:1;
   const t=tile.getContext('2d');t.fillStyle=gradient(t,0,rail.vertical?period:0,rail.vertical?0:period,0,[[0,colour],[1/7,dark],[2/7,colour],[3/7,light],[1,colour]]);t.fillRect(0,0,tile.width,tile.height);
   ctx.fillStyle=ctx.createPattern(tile,'repeat');ctx.fillRect(0,0,w,h);tile.width=tile.height=1;
   ctx.fillStyle=gradient(ctx,rail.x,rail.y,rail.x+(rail.vertical?0:f),rail.y+(rail.vertical?f:0),[[0,'rgba(255,255,255,.188)'],[.22,'rgba(0,0,0,0)'],[.75,'rgba(0,0,0,.063)'],[1,'rgba(0,0,0,.502)']]);
  }else{
   const stops=look.frame==='gold'?[[0,'#f0dba5'],[.13,'#b99a61'],[.3,'#e3c58d'],[.76,'#aa8952'],[1,'#765a32']]:[[0,light],[.2,colour],[.7,colour],[1,dark]];
   ctx.fillStyle=gradient(ctx,rail.x,rail.y,rail.x+(rail.vertical?0:f),rail.y+(rail.vertical?f:0),stops);
  }
  ctx.fillRect(0,0,w,h);ctx.restore();
 }
}
// Draw one bevel or cove across each mitred rail. The pattern is deterministic
// so a second render of a saved look has the same grain and beads.
function paintMoulding(ctx,g,profile){
 const {width,height,frame:f,look}=g;
 const unit=f/profile.size;
 for(let side=0;side<4;side++){
  const length=side%2?height:width;
  ctx.save();ctx.translate([0,width,width,0][side],[0,0,height,height][side]);ctx.rotate(side*Math.PI/2);
  polygon(ctx,[[0,0],[length,0],[length-f,f],[f,f]]);ctx.clip();
  ctx.fillStyle=gradient(ctx,0,0,0,f,profile.stops);ctx.fillRect(0,0,length,f);
  if(look.frame==='oak'){
   let seed=79+side;
   const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
   for(let i=0;i<280;i++){
    const x=random()*length,y=random()*f;
    ctx.strokeStyle=i%3?'rgba(89,56,15,.21)':'rgba(255,248,212,.47)';ctx.lineWidth=(.25+random()*1.2)*unit;
    ctx.beginPath();ctx.moveTo(x,y);
    ctx.bezierCurveTo(x-88*unit,y-unit,x-210*unit,y+2*unit,x-(400*random()+105)*unit,y+random()*2*unit);ctx.stroke();
   }
  }else if(look.frame==='gilt'&&f>7){
   const radius=3.25*unit,y=f*.24;
   for(let x=4*unit;x<length;x+=6.7*unit){
    const bead=ctx.createRadialGradient(x-unit,y-unit,0,x,y,radius);
    bead.addColorStop(0,'#fee6a0');bead.addColorStop(.53,'#b78e4c');bead.addColorStop(1,'#432a0e');
    ctx.fillStyle=bead;ctx.beginPath();ctx.arc(x,y,radius,0,Math.PI*2);ctx.fill();
   }
  }
  ctx.fillStyle=['#fff5d70d','#28190526','#1f14081f','#fffAE406'][side];ctx.fillRect(0,0,length,f);
  ctx.restore();
 }
}
function paintBevel(ctx,box,b){
 const {x,y,width:w,height:h}=box;
 const edges=[{colour:'#b8b0a0',p:[[x,y],[x+w,y],[x+w-b,y+b],[x+b,y+b]]},{colour:'#faf5e9',p:[[x+w-b,y+b],[x+w,y],[x+w,y+h],[x+w-b,y+h-b]]},{colour:'#fff9ec',p:[[x+b,y+h-b],[x+w-b,y+h-b],[x+w,y+h],[x,y+h]]},{colour:'#d5cebe',p:[[x,y],[x+b,y+b],[x+b,y+h-b],[x,y+h]]}];
 for(const edge of edges){polygon(ctx,edge.p);ctx.fillStyle=edge.colour;ctx.fill();}
}
function paintLinen(ctx,g,scope){
 const tile=scope.document.createElement('canvas'),period=Math.max(4,Math.round(6*g.scale));
 tile.width=tile.height=period;
 const t=tile.getContext('2d');
 t.fillStyle='#ffffff14';t.fillRect(0,0,period,period/6);t.fillRect(period/2,0,period/6,period);
 t.fillStyle='#00000014';t.fillRect(0,period/6,period,period/6);t.fillRect(period*2/3,0,period/6,period);
 ctx.fillStyle=ctx.createPattern(tile,'repeat');ctx.fillRect(0,0,g.width,g.height);
}
function paintMount(ctx,g,scope){
 const {look,opening,bevel,edge,mat,scale}=g;
 ctx.fillStyle=MATTES[look.matte];ctx.fillRect(0,0,g.width,g.height);
 if(edge==='woven')paintLinen(ctx,g,scope);
 if(bevel){
  ctx.fillStyle=gradient(ctx,0,0,g.width,g.height,[[0,'rgba(255,255,255,.047)'],[.45,'rgba(0,0,0,0)'],[1,'rgba(0,0,0,.039)']]);
  ctx.fillRect(mat.x,mat.y,mat.width,mat.height);
  paintBevel(ctx,opening,bevel);
 }
 if(edge==='double'){
  const reveal=expandBox(opening,-bevel);
  ctx.fillStyle=INNER_MAT[look.matte];ctx.fillRect(reveal.x,reveal.y,reveal.width,reveal.height);
  inset(ctx,reveal,7*scale,.34,['top','left']);
  paintBevel(ctx,expandBox(g.image,bevel),bevel);
 }else if(edge==='float'){
  ctx.save();ctx.shadowColor='rgba(18,13,7,.55)';ctx.shadowOffsetX=5*scale;ctx.shadowOffsetY=10*scale;ctx.shadowBlur=18*scale;
  ctx.fillStyle='#f9f4e8';ctx.fillRect(opening.x,opening.y,opening.width,opening.height);ctx.restore();
 }
}
function paintSurround(ctx,g,scope){
 const {look,mat,scale}=g;
 if(look.frame==='shadow'||MOULDINGS[look.frame])inset(ctx,mat,14*scale,look.frame==='shadow'?.56:.32);
 paintFrame(ctx,g,scope);
}
// Keep the moving image in the DOM. The new surrounds use the same static
// painting and aperture as Art Mode, without repainting on every animation tick.
export function displayMount(container,value,image,preview=false){
 const look=normaliseLook(value),frame=container.querySelector('.picture-frame');
 if(!frame)return;
 const mat=frame.querySelector('.mat-surface');
 frame.dataset.frame=look.frame;mat.dataset.matStyle=look.matStyle;mat.dataset.matWidth=look.matWidth;
 const existing=frame.querySelector('.mount-paint');
 if(!extendedLook(look)){
  if(existing){existing.remove();frame.classList.remove('painted');}
  return;
 }
 const width=preview?640:Math.max(160,Math.min(3840,frame.clientWidth));
 const height=preview?360:Math.max(90,Math.min(2160,frame.clientHeight));
 const source=image?.naturalWidth?image:null;
 const id=[nativeLookKey(look),width,height,source&&look.fit==='contain'?source.naturalWidth/source.naturalHeight:0].join('|');
 if(existing?.dataset.recipe===id)return;
 const canvas=existing||document.createElement('canvas');
 const ctx=canvas.getContext('2d',{alpha:false});
 if(!ctx)return;
 canvas.className='mount-paint';canvas.dataset.recipe=id;canvas.setAttribute('aria-hidden','true');
 canvas.width=width;canvas.height=height;
 const g=nativeLookGeometry(look,width,height,source);
 paintMount(ctx,g,globalThis);paintSurround(ctx,g,globalThis);
 if(!existing)frame.insertBefore(canvas,mat);
 frame.classList.add('painted');
 for(const [key,n] of Object.entries({left:g.image.x/width,top:g.image.y/height,width:g.image.width/width,height:g.image.height/height})){
  mat.style.setProperty('--mount-'+key,(100*n)+'%');
 }
}
export function paintNativeLook(canvas,image,value,scope=globalThis){
 const g=nativeLookGeometry(value,canvas.width,canvas.height,image),ctx=canvas.getContext('2d',{alpha:false});
 if(!ctx)throw new Error('Artwork rendering is unavailable on this TV.');
 paintMount(ctx,g,scope);
 const colour=MATTES[g.look.matte];
 const dest=nativeImagePlacement(image.naturalWidth||image.width,image.naturalHeight||image.height,g.image,g.look.fit);
 ctx.save();ctx.beginPath();ctx.rect(g.image.x,g.image.y,g.image.width,g.image.height);ctx.clip();ctx.fillStyle=colour;ctx.fillRect(g.image.x,g.image.y,g.image.width,g.image.height);ctx.drawImage(image,dest.x,dest.y,dest.width,dest.height);
 if(g.look.matte!=='none'&&g.edge!=='float'){
  if(g.bevel){inset(ctx,g.image,Math.min(g.width,g.height)*.0055,.33,['top']);inset(ctx,g.image,Math.min(g.width,g.height)*.004,.13,['left']);}
  else inset(ctx,g.image,5*g.scale,.22,['top','left']);
 }
 ctx.restore();paintSurround(ctx,g,scope);return g;
}
export async function renderNativeLook(bytes,value,{active=()=>true,scope=globalThis,width=3840,height=2160}={}){
 if(!(bytes instanceof Uint8Array)||bytes.length<4||bytes.length>MAX_PHOTO_BYTES)throw new Error('Choose artwork under 12 MB.');
 const current=()=>{if(!active())throw new DOMException('Art Mode rendering cancelled.','AbortError');};
 let image,canvas,url;
 try{
  current();nativeLookGeometry(value,width,height);image=new scope.Image();url=scope.URL.createObjectURL(new Blob([bytes],{type:'image/jpeg'}));
  await new Promise((resolve,reject)=>{const timer=setTimeout(()=>{image.onload=image.onerror=null;reject(new Error('The artwork took too long to decode.'));},10000);image.onload=()=>{clearTimeout(timer);resolve();};image.onerror=()=>{clearTimeout(timer);reject(new Error('The artwork could not be decoded.'));};image.src=url;});
  current();if(!image.naturalWidth||!image.naturalHeight||image.naturalWidth>8192||image.naturalHeight>8192||image.naturalWidth*image.naturalHeight>32000000)throw new Error('The artwork dimensions are too large.');
  canvas=scope.document.createElement('canvas');canvas.width=width;canvas.height=height;paintNativeLook(canvas,image,value,scope);current();
  const blob=await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error('The styled artwork could not be created.')),'image/jpeg',.94));
  current();if(blob.type!=='image/jpeg'||blob.size>MAX_PHOTO_BYTES)throw new Error('The styled artwork exceeds the 12 MB Art Mode limit.');
  return {blob,width,height,appearanceKey:nativeLookKey(value)};
 }finally{
  if(image){image.onload=image.onerror=null;image.src='';}
  if(url)scope.URL.revokeObjectURL(url);
  if(canvas)canvas.width=canvas.height=1;
 }
}
