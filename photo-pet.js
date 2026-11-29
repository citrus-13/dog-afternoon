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
async function library(pet) {
  const db=await openLibrary();
  try {
    return await new Promise((resolve,reject)=>{
      const tx=db.transaction('pets',pet?'readwrite':'readonly');
      const store=tx.objectStore('pets');
      const request=pet?store.add(pet):store.getAll();
      tx.oncomplete=()=>resolve(request.result);
      tx.onabort=tx.onerror=()=>reject(tx.error);
    });
  } finally { db.close(); }
}
async function processPhoto(file,signal) {
  const img=new Image(), url=URL.createObjectURL(file);
  try { img.src=url; await img.decode(); } finally { URL.revokeObjectURL(url); }
  signal.throwIfAborted();
  const scale=Math.min(1,1200/Math.max(img.width,img.height));
  const source=canvas(Math.max(1,Math.round(img.width*scale)),Math.max(1,Math.round(img.height*scale)));
  const ctx=source.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(img,0,0,source.width,source.height);
  const probe=canvas(320,320), p=probe.getContext('2d');
  p.drawImage(source,0,0,320,320);
  const pixels=p.getImageData(0,0,320,320);
  let transparent=0;
  for(let i=3;i<pixels.data.length;i+=4) if(pixels.data[i]<16) transparent++;
  if(transparent<320*320*.03) {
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
    ctx.globalCompositeOperation='destination-in'; ctx.drawImage(probe,0,0,source.width,source.height);
    ctx.globalCompositeOperation='source-over';
  }
  const {width:w,height:h}=source, data=ctx.getImageData(0,0,w,h).data;
  let x0=w,y0=h,x1=-1,y1=-1;
  for(let y=0;y<h;y++) for(let x=0;x<w;x++){
    if(data[4*(y*w+x)+3]<45) continue;
    x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);
  }
  if(x1-x0<5||y1-y0<5) throw Error('empty');
  const out=canvas(960,560), g=out.getContext('2d'), sw=x1-x0+1,sh=y1-y0+1;
  const fit=Math.min(870/sw,495/sh), width=sw*fit,height=sh*fit;
  const left=(960-width)/2,top=(560-height)/2;
  g.drawImage(source,x0,y0,sw,sh,left,top,width,height);
  return {out,box:[left/960,top/560,width/960,height/560]};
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
export function bindPhotoPets({register,choose}) {
  const dialog=$('photo-editor'), file=$('pet-file'), preview=$('pet-preview'), note=$('photo-note');
  const save=$('adopt-pet'),name=$('pet-name'), pin=$('nose-pin');
  let draft=null,nose=null,controller=null,saving=false;
  const reset=()=>{
    controller?.abort();controller=null;draft=null;nose=null;file.value='';name.value='';
    preview.hidden=true;pin.hidden=true;save.disabled=true;note.textContent='选一张只有它的清晰照片。照片只留在本机。';
  };
  $('add-pet').onclick=()=>{reset();dialog.showModal();};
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
      const result=await processPhoto(photo,job.signal);
      if(job.signal.aborted)return;
      draft=result;
      const sample=$('pet-sample').getContext('2d');
      sample.clearRect(0,0,960,560); sample.drawImage(draft.out,0,0);
      preview.hidden=false;note.textContent='点一下鼻尖，确定喂食和抚摸的位置。';
    } catch { if(!job.signal.aborted)note.textContent='没能识别这张照片。请换一张清晰的 JPG、PNG 或 WebP。'; }
  };
  function place(x,y){
    if(!draft||saving)return;
    const ctx=draft.out.getContext('2d');
    if(ctx.getImageData(Math.min(959,Math.floor(x*960)),Math.min(559,Math.floor(y*560)),1,1).data[3]<38) {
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
      const blob=await new Promise(resolve=>draft.out.toBlob(resolve,'image/webp',.93));
      if(!blob)throw Error('encode');
      const pet={id:'pet-'+crypto.randomUUID(),name:name.value.trim()||'我的宠物',blob,nose,box:draft.box};
      await library(pet);register(pet);await choose(pet.id);dialog.close();
    }catch{note.textContent='本机存储不可用，请检查浏览器空间后再试。';}
    finally{saving=false;file.disabled=false;$('cancel-photo').disabled=false;save.disabled=!nose;}
  };
  return ready;
}
