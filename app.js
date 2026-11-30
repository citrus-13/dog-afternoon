import {DogScene} from './scene.js?v=gentle-touch-33';
import {bindPhotoPets,photoSkeleton} from './photo-pet.js?v=meal-expression-31';
import {DogSound} from './sound.js?v=face-touch-28';
import {bindCare} from './care-ui.js?v=household-1';
import {bindNutrition} from './nutrition-ui.js?v=household-1';
import {bindHouseholdMeals} from './household-meals.js?v=household-1';
import {bindHaptics} from './haptics.js?v=face-touch-28';

const $=s=>document.querySelector(s);
const stage=$('#stage'),viewer=$('#viewer'),notice=$('#notice');
const soundButton=$('#sound'),expand=$('#expand'),ambientPhase=$('#ambient-phase'),ambientTime=$('#ambient-time');
const choices=$('#dog-choices'),choiceTemplate=$('#dog-choice-template');
const buttons=new Map();
const names={sheepdog:'Rana · 古牧',cockapoo:'可卡布',golden:'金毛',shiba:'黑柴',samoyed:'萨摩耶',bichon:'比熊',bernese:'伯恩山'},images=new Map();
const sound=new DogSound();
const haptics=bindHaptics($('#haptics'));
const heldKeys=new Map();
let scene,wanted='sheepdog',ticket=0,pointerId=null,key=null,loop=null,ambientTimer=null,active=true,expandedFallback=false;
try{scene=new DogScene($('#scene'),stage,$('#hand'));}catch(error){$('#loading').textContent='画面暂时无法启动';$('#retry').hidden=false;console.error(error);}
const announce=text=>{notice.textContent=text;};
const nutrition=bindNutrition({host:$('#nutrition-content')});
function openLinkedJournal(){
  if(location.hash==='#nutrition-journal')$('#nutrition-journal').open=true;
}
openLinkedJournal();
window.addEventListener('hashchange',openLinkedJournal);
const household=bindHouseholdMeals({
  panel:$('#household-meal'),button:$('#request-home-meal'),status:$('#household-message'),
  onBowl:()=>{if(!document.hidden&&!care?.playing)scene?.hearBowl();}
});
const care=scene?bindCare({scene,feedback:(beat,input)=>{haptics.play(beat,input);sound.playBeat(beat);},
  isSelecting:()=>stage.hasAttribute('aria-busy'),onMealTaken:id=>household.request(id)}):null;
function localDaypart(hour){return hour<6||hour>=20?'night':hour<8?'dawn':hour<17?'day':'dusk';}
function updateAmbient(){
  const now=new Date(),hour=now.getHours(),phase=localDaypart(hour);
  const time=String(hour).padStart(2,'0')+':'+String(now.getMinutes()).padStart(2,'0');
  document.documentElement.dataset.daypart=phase;
  document.documentElement.dataset.theme=phase==='night'?'dark':'light';
  ambientPhase.textContent={dawn:'清晨',day:'白天',dusk:'傍晚',night:'夜间'}[phase];
  ambientTime.textContent=time;ambientTime.dateTime=time;
  document.querySelector('meta[name="theme-color"]').content=phase==='night'?'#25201d':'#f4efe6';
  clearTimeout(ambientTimer);ambientTimer=null;
  if(!document.hidden)ambientTimer=setTimeout(updateAmbient,60000-now.getSeconds()*1000-now.getMilliseconds()+20);
}
updateAmbient();
const photoPets=new Map();
function updateDogChoice(id,src,pet){
  const existing=buttons.get(id);
  const button=existing??choiceTemplate.content.firstElementChild.cloneNode(true);
  const image=button.querySelector('img');
  button.dataset.dog=id;
  button.querySelector('.dog-name').textContent=names[id];
  button.title=names[id];
  if(pet){
    // Portraits, including older saves, put their transparent cutout on a 12:7 frame.
    // Frame around the marked nose and keep room above it for eyes and ears.
    const aspect=12/7,[,top,width,height]=pet.box,[noseX,noseY]=pet.nose;
    const headFromNose=(noseY-top)*1.72/aspect;
    const headFromBody=Math.min(width*.8,height*.48/aspect);
    const requestedSide=Math.max(headFromNose,headFromBody);
    const side=Math.max(.045,Math.min(1,width*1.18,requestedSide));
    const left=Math.max(0,Math.min(1-side,noseX-side*.5));
    const upper=noseY/aspect-side*.65;
    image.style.width=(100/side)+'%';
    image.style.left=(-100*left/side)+'%';
    image.style.top=(-100*upper/side)+'%';
  }
  image.src=src;
  if(!existing){
    buttons.set(id,button);
    choices.append(button);
  }
}
for(const id of Object.keys(names))updateDogChoice(id,`./assets/portraits/${id}.webp`);
choices.addEventListener('click',event=>{
  const button=event.target.closest('button[data-dog]');
  if(button)chooseFromShelf(button.dataset.dog);
});
async function loadMouthPatch(patch){
  if(!(patch?.blob instanceof Blob)||!Array.isArray(patch.rect)||patch.rect.length!==4)return null;
  const [x,y,w,h]=patch.rect;
  if(!patch.rect.every(Number.isFinite)||x<0||y<0||w<=0||h<=0||x+w>1.000001||y+h>1.000001)return null;
  const url=URL.createObjectURL(patch.blob);
  try{return {image:await scene.load(url),rect:patch.rect};}
  catch{return null;}
  finally{URL.revokeObjectURL(url);}
}
function registerPhoto(pet){
  const previous=photoPets.get(pet.id);
  if(previous?.pet.detailVersion&&!pet.detailVersion)return;
  const url=URL.createObjectURL(pet.detailBlob??pet.blob);
  names[pet.id]=pet.name;
  updateDogChoice(pet.id,url,pet);
  photoPets.set(pet.id,{url,pet,shape:null,patchLoad:null});
  if(previous){images.delete(pet.id);URL.revokeObjectURL(previous.url);}
}
function showIdentity(id){
  stage.dataset.selected=id;
  $('#companion-name').textContent=names[id];
  nutrition.selectDog(id,names[id]);
  household.selectDog(id);
  const portrait=buttons.get(id).querySelector('img').cloneNode(false);
  portrait.loading='eager';
  $('#current-dog-portrait').replaceChildren(portrait);
  const binding=$('#pet-binding');
  binding.hidden=!photoPets.has(id);binding.querySelector('code').textContent=id;
  for(const [dog,button] of buttons)button.setAttribute('aria-pressed',String(dog===id));
}
async function choose(id,refresh=false){
  if(!Object.hasOwn(names,id))return;
  if(!scene){wanted=id;showIdentity(id);return;}
  if(!refresh&&scene.ready&&stage.dataset.selected===id&&wanted===id&&!stage.dataset.loadError)return;
  care?.stopPlay();household.selectDog(null);clearInput();delete stage.dataset.loadError;
  wanted=id;const current=++ticket;stage.setAttribute('aria-busy','true');$('#retry').hidden=true;
  try{
    const photo=photoPets.get(id);
    if(photo?.pet.mouthPatch&&!photo.patchLoad)photo.patchLoad=loadMouthPatch(photo.pet.mouthPatch);
    let img=images.get(id);
    if(!img){
      const artwork=id==='sheepdog'?'rana':id;
      img=await scene.load(photo?.url??`./assets/${artwork}.webp?v=portrait-detail-29`);
    }
    const mouthPatch=photo?.patchLoad?await photo.patchLoad:null;
    if(current!==ticket)return;
    images.set(id,img);
    care?.flushPet();
    if(photo&&!photo.shape)photo.shape=photoSkeleton(photo.pet,img);
    scene.setImage(img,id,photo?.shape,mouthPatch);care?.selectDog(id);stage.dataset.ready='true';stage.setAttribute('aria-label',`抚摸${names[id]}`);
    showIdentity(id);
    const isPhoto=photoPets.has(id);
    $('#upgrade-photo').hidden=!isPhoto||Boolean(photo.pet.detailVersion);
    $('#photo-tools').hidden=!isPhoto;
    $('#breed-keys').hidden=isPhoto;$('#photo-keys').hidden=!isPhoto;
    $('#cheek-keys').hidden=!scene.cheeks.length;
    showTouchMode();
    stage.setAttribute('aria-keyshortcuts',(isPhoto?'Space Enter H J N C':'Space Enter H E Shift+E J N P Shift+P C S T Shift+T')+(scene.cheeks.length?' K Shift+K':''));
    try{localStorage.setItem('pet-the-dog.selected',id);}catch{}
    const url=new URL(location.href);
    if(url.searchParams.get('dog')!==id){
      if(photoPets.has(id))url.searchParams.delete('dog');else url.searchParams.set('dog',id);
      try{history.replaceState(history.state,'',url);}catch{}
    }
    announce(`已选择${names[id]}`);
  }catch(error){if(current!==ticket)return;stage.dataset.loadError='true';$('#loading').textContent='狗狗没有加载好';$('#retry').hidden=false;announce('加载失败，请重试');console.error(error);}
  finally{if(current===ticket)stage.removeAttribute('aria-busy');}
}
async function chooseFromShelf(id){
  await choose(id);
  if(wanted!==id||stage.dataset.selected!==id)return;
  const shelf=$('.companions');shelf.open=false;
  shelf.querySelector('summary').focus({preventScroll:true});
}
$('#retry').addEventListener('click',()=>scene&&!scene.contextLost?choose(wanted):location.reload());
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&expandedFallback)setFallback(false);});
soundButton.addEventListener('click',async()=>{soundButton.disabled=true;try{const enabled=await sound.setEnabled(soundButton.getAttribute('aria-checked')!=='true');soundButton.setAttribute('aria-checked',String(enabled));announce(enabled?'已开启呼吸和抚摸声音':'已关闭声音');}catch(error){soundButton.setAttribute('aria-checked','false');announce('当前浏览器暂时不能播放声音');console.error(error);}finally{soundButton.disabled=false;}});
function syncExpanded(){const expanded=Boolean(document.fullscreenElement)||expandedFallback;expand.setAttribute('aria-pressed',String(expanded));expand.setAttribute('aria-label',expanded?'退出全屏':'全屏显示');expand.querySelector('use').setAttribute('href',expanded?'#exit':'#full');}
function setFallback(value){expandedFallback=value;viewer.classList.toggle('is-expanded',value);document.body.classList.toggle('expanded',value);syncExpanded();}
expand.addEventListener('click',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else if(expandedFallback)setFallback(false);else if(viewer.requestFullscreen)await viewer.requestFullscreen();else setFallback(true);}catch{setFallback(!expandedFallback);}syncExpanded();});
document.addEventListener('fullscreenchange',syncExpanded);
// A real fingertip already marks the contact on glass. Drawing a second
// hand over it hides the expression, especially on a small phone.
let palmMode=!window.matchMedia('(pointer: coarse)').matches,touchLift=0;
try{
  const savedMode=localStorage.getItem('pet-the-dog.touch-mode');
  if(savedMode==='palm'||savedMode==='direct')palmMode=savedMode==='palm';
}catch{}
function showTouchMode(){
  stage.dataset.touchMode=palmMode?'palm':'direct';
  $('#touch-mode').setAttribute('aria-checked',String(palmMode));
  const faceHint=scene?.cheeks?.length?'轻揉一边脸颊，或把手停在鼻尖旁。':'';
  $('#desktop-help').textContent=faceHint||'顺顺背毛，或把手停在鼻尖旁。';
  $('#palm-help').textContent=faceHint||(palmMode?'顺顺背毛，或把手停在鼻尖旁。':'用指尖顺毛，或停在鼻尖旁。');
}
showTouchMode();
$('#touch-mode').addEventListener('click',()=>{
  clearInput();palmMode=!palmMode;showTouchMode();
  try{localStorage.setItem('pet-the-dog.touch-mode',palmMode?'palm':'direct');}catch{}
});
function pointerPosition(event,begin=false){
  const rect=stage.getBoundingClientRect(),x=(event.clientX-rect.left)/rect.width,y=(event.clientY-rect.top)/rect.height;
  if(event.pointerType==='touch'||event.pointerType==='pen'){
    const diameter=Math.sqrt((event.width||1)*(event.height||1));
    scene.tipRadius=diameter>1?Math.max(5,Math.min(22,diameter/2)):event.pointerType==='pen'?5:10;
  }
  if(event.pointerType!=='touch'||!palmMode)return {x,y};
  if(begin){
    touchLift=0;
    // A fingertip on fur always touches that exact spot. From just below the
    // silhouette the illustrated hand can still reach up onto the nearest fur.
    if(scene.ready){
      if(scene.nearMuzzle(x,y))return {x,y};
      const reach=Math.min(42,rect.height*.14);
      for(const fraction of [0,.25,.50,.75,1]){
        const at=scene.contactCoords(x,y-reach*fraction/rect.height);
        if(scene.hit(at.u,at.v)){touchLift=reach*fraction;break;}
      }
    }
  }
  return {x,y:y-touchLift/rect.height};
}
function pointerPressure(event){
  const pressure=event.pressure;
  if(!Number.isFinite(pressure)||pressure<=0||pressure>1)return undefined;
  if(event.pointerType==='pen')return pressure;
  // Leave the synthetic touch default to the hold-time response.
  if(event.pointerType==='touch'&&pressure!==.5)return pressure;
  return undefined;
}
function clearKeys(){heldKeys.clear();key=null;}
$('#close-view').addEventListener('click',()=>{
  if(!scene?.ready||scene.action||care?.playing)return;
  clearInput();scene.setCloseView(!scene.closeView);
});
function clearInput(){
  clearKeys();
  const captured=pointerId;pointerId=null;
  if(captured!==null){try{if(stage.hasPointerCapture?.(captured))stage.releasePointerCapture?.(captured);}catch{}}
  haptics.cancel();scene?.leave(false);
}
stage.addEventListener('pointerdown',e=>{
  if(!scene||care?.playing||stage.hasAttribute?.('aria-busy')||e.target.closest('button')||e.isPrimary===false||pointerId!==null)return;
  if(e.pointerType!=='touch'&&e.button!==0)return;
  clearKeys();scene.leave(false);pointerId=e.pointerId;stage.dataset.input=e.pointerType;
  const p=pointerPosition(e,true);scene.press(p.x,p.y,pointerPressure(e));haptics.press(e,scene);e.preventDefault();
  try{stage.setPointerCapture?.(e.pointerId);}catch{}
  if(e.pointerType!=='touch')stage.focus?.({preventScroll:true});
});
stage.addEventListener('pointermove',e=>{
  if(!scene||care?.playing||key||e.target.closest('button'))return;
  if(pointerId!==null?e.pointerId!==pointerId:e.pointerType!=='mouse')return;
  // Preserve direction changes in a short mobile rub even when the browser
  // delivers several samples together. Bound the work on high-rate pens.
  if(pointerId===null)stage.dataset.input=e.pointerType;
  const samples=pointerId!==null?e.getCoalescedEvents?.():null;
  if(samples?.length>1){
    const stride=Math.ceil(samples.length/6);
    for(let i=0;i<samples.length-1;i+=stride){
      const sample=samples[i],p=pointerPosition(sample);
      scene.point(p.x,p.y,pointerPressure(sample));
    }
  }
  const p=pointerPosition(e);scene.point(p.x,p.y,pointerPressure(e));haptics.point(e,scene);
});
function endPointer(e){if(e.pointerId===pointerId){pointerId=null;haptics.end(e,scene);scene?.leave(e.type==='pointerup');}}
stage.addEventListener('pointerup',endPointer);stage.addEventListener('pointercancel',endPointer);stage.addEventListener('lostpointercapture',endPointer);
window.addEventListener('pointerup',endPointer);window.addEventListener('pointercancel',endPointer);
stage.addEventListener('pointerleave',()=>{if(pointerId===null&&!key)scene?.leave();});
function keyGesture(event){return {' ':'back',Enter:'back',h:'head',e:'ear',k:'cheek',j:'chin',n:'nose',p:'paw',c:'chest',s:'side',t:'tail'}[event.key==='Enter'?'Enter':event.key.toLowerCase()];}
function startKey(next){
  key=next;scene.leave(!key);if(key)stage.dataset.input='keyboard';
  if(!key)return;
  const p=scene.gesturePoint(key.type,(performance.now()-key.start)/1000,key.other);
  scene.press(p.x,p.y,undefined,key.tailDirection);
}
stage.addEventListener('keydown',e=>{
  if(e.target!==stage||!scene||care?.playing||e.altKey||e.ctrlKey||e.metaKey)return;
  const type=keyGesture(e);if(!type||(type==='cheek'&&!scene.cheeks.length)||(scene.photoShape&&['ear','paw','side','tail'].includes(type)))return;
  e.preventDefault();if(e.repeat||pointerId!==null)return;
  const id=e.code||e.key.toLowerCase();
  if(heldKeys.has(id))return;
  const next={id,type,other:e.shiftKey&&['ear','paw','cheek'].includes(type),start:performance.now(),tailDirection:type==='tail'?(e.shiftKey?-1:1):0};
  heldKeys.set(id,next);startKey(next);
  announce({head:'正在轻轻摸额头',ear:'正在轻挠耳朵',cheek:'正在轻揉脸颊',chin:'正在轻挠下巴',nose:'正在轻碰鼻尖',paw:'正在轻碰前爪',chest:'正在轻抚胸口',side:'正在轻抚身侧',back:'正在慢慢顺背毛',tail:'正在顺着尾巴轻轻抚摸'}[type]);
});
stage.addEventListener('keyup',e=>{
  const id=e.code||e.key.toLowerCase();
  if(!heldKeys.has(id))return;
  e.preventDefault();heldKeys.delete(id);
  if(key?.id===id)startKey([...heldKeys.values()].at(-1)||null);
});
stage.addEventListener('blur',clearInput);
window.addEventListener('blur',clearInput);
function frame(now){
  if(active&&scene){
    if(key&&!care?.playing){const p=scene.gesturePoint(key.type,(now-key.start)/1000,key.other);scene.point(p.x,p.y);}
    scene.frame(now);care?.update(now);sound.update(scene.pet,scene.speed,now/1000,{zone:scene.zone,pressure:scene.contactForce,tap:scene.pat,breathPhase:scene.breathPhase,exhale:scene.exhale,sniff:scene.sniffBreath});
  }
  loop=requestAnimationFrame(frame);
}
document.addEventListener('visibilitychange',()=>{active=!document.hidden;updateAmbient();if(!active){care?.flushPet();clearInput();cancelAnimationFrame(loop);}else loop=requestAnimationFrame(frame);});
window.addEventListener('pagehide',e=>{active=false;clearTimeout(ambientTimer);ambientTimer=null;clearInput();cancelAnimationFrame(loop);if(!e.persisted){sound.destroy();scene?.destroy();}});
window.addEventListener('pageshow',e=>{updateAmbient();if(e.persisted){active=true;scene?.resize();cancelAnimationFrame(loop);loop=requestAnimationFrame(frame);}});
if(scene){
  const requested=new URLSearchParams(location.search).get('dog');
  let saved;
  try{saved=localStorage.getItem('pet-the-dog.selected');}catch{}
  const libraryReady=bindPhotoPets({register:registerPhoto,choose,selectedPhoto:()=>{
    const id=stage.dataset.selected,photo=photoPets.get(id);
    return photo&&images.has(id)?{pet:photo.pet,image:images.get(id),shape:photo.shape}:null;
  }});
  if(saved?.startsWith('pet-')&&!Object.hasOwn(names,requested)){
    libraryReady.then(()=>{if(ticket===0)choose(photoPets.has(saved)?saved:'sheepdog');});
  }else choose(Object.hasOwn(names,requested)?requested:Object.hasOwn(names,saved)?saved:'sheepdog');
  loop=requestAnimationFrame(frame);
}else{
  const requested=new URLSearchParams(location.search).get('dog');
  choose(Object.hasOwn(names,requested)?requested:'sheepdog');
}
