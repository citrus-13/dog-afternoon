import {bindMouthReference} from './muzzle-reference.js?v=meal-expression-31';
import {locatePhotoEyes} from './photo-eyes.js?v=face-touch-28';
const $ = id => document.getElementById(id);
function canvas(width,height) {
  const c = document.createElement('canvas');
  c.width=width; c.height=height;
  return c;
}
const dbName='dog-afternoon-photo-pets';
function openLibrary() {
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open(dbName,1);
    request.onupgradeneeded=()=>request.result.createObjectStore('pets',{keyPath:'id'});
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error);
  });
}
async function library(pet,detailBlob,mouthPatch) {
  const db=await openLibrary();
  try {
    return await new Promise((resolve,reject)=>{
      const tx=db.transaction('pets',pet?'readwrite':'readonly');
      const store=tx.objectStore('pets');
      let result;
      if(detailBlob||mouthPatch){
        const request=store.get(pet.id);
        request.onsuccess=()=>{
          const current=request.result;
          if(!current){tx.abort();return;}
          // Keep the original saved cutout and merge into the same pet record.
          result=mouthPatch?{...current,mouthPatch}:current.detailVersion?current:{...current,detailVersion:2,detailBlob};
          if(result!==current)store.put(result);
        };
      }else{
        const request=pet?store.add(pet):store.getAll();
        request.onsuccess=()=>{result=pet??request.result;};
      }
      tx.oncomplete=()=>resolve(result);
      tx.onabort=tx.onerror=()=>reject(tx.error);
    });
  } finally { db.close(); }
}
async function processPhoto(file,signal,placement) {
  const img=new Image(), url=URL.createObjectURL(file);
  try { img.src=url; await img.decode(); } finally { URL.revokeObjectURL(url); }
  signal.throwIfAborted();
  const scale=Math.min(1,1200/Math.max(img.width,img.height));
  // Only the silhouette analysis uses a small copy. Sample the coat colors
  // directly from the decoded original once the crop is known.
  const analysis=canvas(Math.max(1,Math.round(img.width*scale)),Math.max(1,Math.round(img.height*scale)));
  const ctx=analysis.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(img,0,0,analysis.width,analysis.height);
  const probe=canvas(320,320), p=probe.getContext('2d');
  p.drawImage(analysis,0,0,320,320);
  const pixels=p.getImageData(0,0,320,320);
  let transparent=0;
  for(let i=3;i<pixels.data.length;i+=4) if(pixels.data[i]<16) transparent++;
  const needsMask=transparent<320*320*.03;
  if(needsMask) {
    const mask=await new Promise((resolve,reject)=>{
      const worker=new Worker(new URL('./pet-cutout-worker.js',import.meta.url));
      const stop=()=>{worker.terminate();signal.removeEventListener('abort',abort);clearTimeout(timer);};
      const abort=()=>{stop();reject(new Error('cancelled'));};
      const timer=setTimeout(abort,90000);
      signal.addEventListener('abort',abort,{once:true});
      worker.onerror=abort;
      worker.onmessage=({data})=>{stop();data.mask?resolve(data.mask):reject(new Error('mask'));};
      worker.postMessage(pixels.data,[pixels.data.buffer]);
    });
    const alpha=p.createImageData(320,320);
    for(let i=0;i<mask.length;i++) alpha.data[i*4+3]=mask[i];
    p.putImageData(alpha,0,0);
    ctx.globalCompositeOperation='destination-in'; ctx.drawImage(probe,0,0,analysis.width,analysis.height);
    ctx.globalCompositeOperation='source-over';
  }
  const {width:w,height:h}=analysis, data=ctx.getImageData(0,0,w,h).data;
  let x0=w,y0=h,x1=-1,y1=-1;
  for(let y=0;y<h;y++) for(let x=0;x<w;x++){
    if(data[4*(y*w+x)+3]<45) continue;
    x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);
  }
  if(x1-x0<5||y1-y0<5) throw Error('empty');
  const sw=x1-x0+1,sh=y1-y0+1;
  const fit=Math.min(870/sw,495/sh), width=sw*fit,height=sh*fit;
  const box=placement??[(1-width/960)/2,(1-height/560)/2,width/960,height/560];
  const sx=img.width/w,sy=img.height/h;
  // Keep a 12:7 frame for the calibrated gestures. Allocate only the source
  // pixels the subject needs, up to a 3072 x 1792 texture on large inputs.
  const units=Math.max(1,Math.min(256,Math.ceil(Math.max(sw*sx/(12*box[2]),sh*sy/(7*box[3])))));
  const out=canvas(units*12,units*7),g=out.getContext('2d');
  const target=[box[0]*out.width,box[1]*out.height,box[2]*out.width,box[3]*out.height];
  g.imageSmoothingQuality='high';
  g.drawImage(img,x0*sx,y0*sy,sw*sx,sh*sy,...target);
  if(needsMask){
    g.globalCompositeOperation='destination-in';
    g.drawImage(probe,x0*320/w,y0*320/h,sw*320/w,sh*320/h,...target);
    g.globalCompositeOperation='source-over';
  }
  return {out,box};
}

function samePortrait(original,candidate,box){
  // Compare the subject in a small normalized crop, including its outline.
  // A different photograph must not inherit the old nose and eye placement.
  const probe=canvas(56,56),ctx=probe.getContext('2d',{willReadFrequently:true});
  ctx.imageSmoothingQuality='high';
  const pixels=image=>{
    ctx.clearRect(0,0,56,56);
    ctx.drawImage(image,box[0]*image.width,box[1]*image.height,box[2]*image.width,box[3]*image.height,0,0,56,56);
    return ctx.getImageData(0,0,56,56).data;
  };
  const a=pixels(original),b=pixels(candidate);
  let visible=0,overlap=0,difference=0;
  for(let i=0;i<a.length;i+=4){
    if(a[i+3]<100&&b[i+3]<100)continue;
    visible++;
    if(a[i+3]<100||b[i+3]<100)continue;
    overlap++;
    difference+=Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2]);
  }
  return overlap>40&&overlap>=visible*.92&&difference/(3*overlap)<12;
}
export function photoSkeleton({nose:[x,y],box:[left,top,w,h]},image) {
  const clamp=(n,low,high)=>Math.max(low,Math.min(high,n));
  let eyes=[];
  if(image){
    const probe=canvas(512,Math.max(1,Math.round(512*image.height/image.width)));
    const ctx=probe.getContext('2d',{willReadFrequently:true});
    ctx.drawImage(image,0,0,probe.width,probe.height);
    eyes=locatePhotoEyes(ctx.getImageData(0,0,probe.width,probe.height),[x,y],[left,top,w,h]);
  }
  const aspect=image?image.height/image.width:560/960;
  const gap=eyes.length?eyes[1][0]-eyes[0][0]:0;
  const eyeY=eyes.length?(eyes[0][1]+eyes[1][1])/2:0;
  const head=gap?[(eyes[0][0]+eyes[1][0])/2,clamp(eyeY-gap*.42/aspect,top+.015,y)]
    :[x,clamp(y-h*.12,top+.02,top+h-.03)];
  const chin=[x,clamp(y+(gap?gap*.55/aspect:h*.07),top+.03,top+h-.015)];
  const cy=clamp((y+top+h)*.5,top+h*.30,top+h*.84),cx=left+w*.50;
  const chest=[cx,cy,w*.18,h*.18];
  return {head,chin,rig:{forehead:head,eyes,pile:1,ear:[x,head[1],.035,.05,1],
    paws:[[cx,top+h*.86,.05,.06]], touch:{nose:[x,y,Math.min(.035,w*.10,gap?gap*.28:1),Math.min(.055,h*.10,gap?gap*.25/aspect:1)],
      chest,side:[cx,cy,w*.3,h*.26],back:[cx,cy,w*.2,h*.15],tail:[2,2,.01,.01]}},box:[left,top,w,h]};
}
export function bindPhotoPets({register,choose,selectedPhoto}) {
  bindMouthReference({selectedPhoto,register,choose,saveRecord:(pet,patch)=>library(pet,null,patch),photoSkeleton});
  const dialog=$('photo-editor'), file=$('pet-file'), preview=$('pet-preview'), note=$('photo-note');
  const save=$('adopt-pet'),name=$('pet-name'), pin=$('nose-pin');
  let draft=null,nose=null,controller=null,saving=false,upgrading=null;
  const reset=()=>{
    controller?.abort();controller=null;draft=null;nose=null;upgrading=null;file.value='';name.value='';
    preview.hidden=true;pin.hidden=true;save.disabled=true;
  };
  function openEditor(existing){
    reset();upgrading=existing;
    $('photo-title').textContent=existing?'补回原图':'我的宠物';
    name.closest('label').hidden=Boolean(existing);preview.disabled=Boolean(existing);
    save.textContent=existing?'更新清晰度':'接回家';
    note.textContent=existing?'选择这只宠物当时使用的同一张原图。':'选一张只有它的清晰照片。照片只留在本机。';
    dialog.showModal();
  }
  $('add-pet').onclick=()=>openEditor(null);
  $('upgrade-photo').onclick=()=>{const existing=selectedPhoto();if(existing)openEditor(existing);};
  $('cancel-photo').onclick=()=>dialog.close();
  dialog.oncancel=e=>{if(saving)e.preventDefault();};
  dialog.onclose=reset;
  const ready=library().then(records=>{for(const p of records) register(p);}).catch(()=>{});
  file.onchange=async()=>{
    const photo=file.files[0];if(!photo)return;
    controller?.abort();const job=new AbortController();controller=job;
    draft=null;nose=null;save.disabled=true;preview.hidden=true;pin.hidden=true;
    note.textContent='正在本机抠出宠物…';
    try {
      const result=await processPhoto(photo,job.signal,upgrading?.pet.box);
      if(job.signal.aborted)return;
      if(upgrading){
        if(!samePortrait(upgrading.image,result.out,result.box)){
          note.textContent='和存档里的照片对不上，请选择当时用的那一张。';return;
        }
        if(result.out.width<upgrading.image.width){
          note.textContent='这张照片没有更多像素，请选择分辨率更高的原图。';return;
        }
      }
      draft=result;
      const sample=$('pet-sample'),g=sample.getContext('2d');
      g.clearRect(0,0,sample.width,sample.height);g.imageSmoothingQuality='high';
      g.drawImage(draft.out,0,0,sample.width,sample.height);
      preview.hidden=false;
      if(upgrading){
        nose=upgrading.pet.nose;save.disabled=false;note.textContent='已对齐原图，照顾记录会保留。';
      }else note.textContent='点一下鼻尖，确定喂食和抚摸的位置。';
    } catch { if(!job.signal.aborted)note.textContent='没能识别这张照片。请换一张清晰的 JPG、PNG 或 WebP。'; }
  };
  function place(x,y){
    if(!draft||saving||upgrading)return;
    const {width,height}=draft.out,ctx=draft.out.getContext('2d');
    if(ctx.getImageData(Math.min(width-1,Math.floor(x*width)),Math.min(height-1,Math.floor(y*height)),1,1).data[3]<38) {
      note.textContent='请点在宠物的鼻尖上。';return;
    }
    nose=[x,y];pin.style.left=(x*100)+'%';pin.style.top=(y*100)+'%';pin.hidden=false;
    save.disabled=false;note.textContent='可以接它回家了。';
  }
  preview.onclick=e=>{
    const b=preview.getBoundingClientRect();
    if(e.detail===0){if(draft){const [l,t,w,h]=draft.box;place(l+w*.5,t+h*.45);}return;}
    place(Math.max(0,Math.min(1,(e.clientX-b.left)/b.width)),Math.max(0,Math.min(1,(e.clientY-b.top)/b.height)));
  };
  preview.onkeydown=e=>{
    const step=e.shiftKey?.04:.012,delta={ArrowLeft:[-step,0],ArrowRight:[step,0],ArrowUp:[0,-step],ArrowDown:[0,step]}[e.key];
    if(!delta||!draft)return;e.preventDefault();
    const [l,t,w,h]=draft.box,[x,y]=nose||[l+w*.5,t+h*.45];
    place(Math.max(0,Math.min(1,x+delta[0])),Math.max(0,Math.min(1,y+delta[1])));
  };
  save.onclick=async()=>{
    if(!draft||!nose||saving)return;
    saving=true;save.disabled=true;file.disabled=true;$('cancel-photo').disabled=true;
    try{
      const blob=await new Promise(resolve=>draft.out.toBlob(resolve,'image/png'));
      if(!blob)throw Error('encode');
      const pet=upgrading?await library(upgrading.pet,blob):await library({
        id:'pet-'+crypto.randomUUID(),name:name.value.trim()||'我的宠物',blob,nose,box:draft.box,detailVersion:2
      });
      register(pet);await choose(pet.id,true);dialog.close();
    }catch{note.textContent='本机存储不可用，请检查浏览器空间后再试。';}
    finally{saving=false;file.disabled=false;$('cancel-photo').disabled=false;save.disabled=!nose;}
  };
  return ready;
}
