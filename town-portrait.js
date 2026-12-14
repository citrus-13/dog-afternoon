import {drawDog} from './town-dogs.js?v=release10';
import {breeds,pet,petName,birthday} from './town-life.js?v=snout14';

export function portrait(canvas,dog,scarf,pose='idle',time=.2,dir='down'){
  if(canvas.width!==40||canvas.height!==40)canvas.width=canvas.height=40;
  const g=canvas.getContext('2d');g.imageSmoothingEnabled=false;
  g.clearRect(0,0,40,40);
  drawDog(g,dog.breed,20,36,{pet:dog,scarf,pose,time,dir});
}

import {fitCoat,faceCrop} from './town-coat-fit.js?v=snout14';

export const looks=[
  {label:'古牧',breed:'hana',colors:null,blaze:false},
  {label:'可卡布',breed:'puff',colors:['#e5b47e','#bf8050','#fff2d6'],blaze:true},
  {label:'比熊',breed:'hana',colors:['#f4ecdf','#ead9c5','#fff9ec'],blaze:false},
  {label:'柯基',breed:'corgi',colors:['#efa859','#cd7e3c','#fff0d6'],blaze:true},
  {label:'伯恩山',breed:'bear',colors:['#544e52','#39353d','#fff3db'],blaze:true},
  {label:'黑柴',breed:'corgi',colors:['#52474a','#3e383e','#ebbd87'],blaze:false}
];
export function checkedName(text){
  const n=text.trim().normalize('NFC');
  return n&&n===petName(n)&&/[\p{L}\p{N}]/u.test(n)?n:null;
}
export function drawPreview(g,dog,scarf,t,still){
  const box=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h);};
  const width=g.canvas?.width||96;
  box(0,0,width,55,'#acdade');box(0,19,width,8,'#dbe6c7');box(0,27,width,28,'#a4c76c');
  for(const x of [6,63,118,167]){box(x,10,19,3,'#fff5cf');box(x+6,7,9,4,'#fff5cf');}
  for(let i=0;i<width/9+1;i++){
    const x=i*9-1,y=20+Math.floor(Math.cos(i*1.1)*4);
    box(x,y,10,31-y,'#6c9c69');box(x,y,8,4,'#88b06e');
    box(x+1,25,3,11,'#aa774e');box(x+1,25,2,9,'#ffdea2');
  }
  for(const y of [27,32]){box(0,y,width,2,'#ac734e');box(0,y,width,1,'#ffdfa1');}
  for(let i=0;i<width/4;i++){
    const x=(i*41)%width,y=39+(i*29)%16;
    box(x,y,3,1,'#729858');
    if(Math.abs(x-width/2)>22){box(x,y-3,1,3,'#639059');box(x-1,y-4,3,3,i%2?'#fff5d5':'#f59078');box(x,y-3,1,1,'#ffcf6e');}
  }
  const beat=still?0:t%8,side=beat>=2&&beat<4||beat>=6;
  const x=width/2+(still?0:beat<2?-8:beat<4?-8+(beat-2)*8:beat<6?8:8-(beat-6)*8);
  box(Math.round(x)-12,45,24,3,'#719753');box(Math.round(x)-8,48,16,1,'#719753');
  drawDog(g,dog.breed,x,46,{pet:dog,scarf,dir:side?beat<4?'right':'left':'down',pose:side?'walk':beat<2?'happy':'paw',time:still?0:t});
}

export function editor(root,s,onSave){
  const $=sel=>root.querySelector(sel);
  root.innerHTML=`<form class="studio">
    <div class="studioTabs"><button type="button" id="pickLook">挑选外形</button><button type="button" id="fromPhoto">用照片生成</button></div>
    <div class="dogCompare">
      <label class="photo" hidden>
        <canvas width="144" height="144" hidden></canvas><span>＋<br>选狗狗照片</span>
        <input type="file" accept="image/*" aria-label="选择狗狗照片"></label>
      <canvas class="petStage" width="192" height="55" aria-label="像素小狗预览"></canvas>
    </div>
    <div class="dogLooks">${looks.map((v,i)=>'<button type="button" data-look="'+i+'"><canvas aria-hidden="true"></canvas>'+v.label+'</button>').join('')}</div>
    <div class="crop" hidden><label>缩放<input type="range" min="1" max="8" value="1" step=".025"></label>
      <button type="button" class="row" id="replace">换照片</button></div>
    <p class="detail" role="status" hidden></p>
    <div class="fields"><label>小狗的名字<input maxlength="10" id="petname" autocomplete="off" placeholder="给我起个名字" enterkeyhint="done"></label>
      <label>生日 · 可选<input placeholder="月-日" id="birthday" maxlength="5" autocomplete="off"></label></div>
    <details><summary>微调耳朵和毛色</summary>
      <div class="shapes">${['蓬毛','垂耳','立耳','长耳'].map((shape,i)=>'<button type="button" data-shape="'+i+'">'+shape+'</button>').join('')}</div>
      <div class="swatches">${['毛色','耳朵','口鼻'].map(text=>'<label>'+text+'<input type="color"></label>').join('')}
        <label><input id="blaze" type="checkbox">白额</label></div>
    </details>
    <button class="row primary" id="keepPet" type="submit">带回小镇</button>
  </form>`;
  const file=$('input[type=file]'),canvas=$('.photo canvas'),g=canvas.getContext('2d',{willReadFrequently:true});
  const zoom=$('input[type=range]'),name=$('#petname'),bday=$('#birthday'),msg=$('[role=status]');
  const frame=$('.petStage').getContext('2d'),motion=matchMedia('(prefers-reduced-motion: reduce)');
  let draft=pet(s.life.pet),img,offset={x:0,y:0},drag=null,load=0,photo=false,manualShape=false;
  name.value=draft.name;bday.value=s.life.birthday;
  name.onfocus=()=>name.select();
  const swatches=[...root.querySelectorAll('input[type=color]')];
  const tell=text=>{msg.hidden=!text;msg.textContent=text;};
  const paint=t=>drawPreview(frame,{...draft,crown:s.life.crown},s.scarf,t,motion.matches);
  function update(){
    root.querySelectorAll('[data-shape]').forEach((el,i)=>el.setAttribute('aria-pressed',breeds[i]===draft.breed));
    root.querySelectorAll('[data-look]').forEach((el,i)=>{
      const v=looks[i];
      el.setAttribute('aria-pressed',v.breed===draft.breed&&v.blaze===draft.blaze&&String(v.colors)===String(draft.colors));
    });
    const colors=draft.colors||['#c3cfda','#8892a6','#faf5e8'];
    swatches.forEach((v,i)=>v.value=colors[i]);$('#blaze').checked=draft.blaze;
    paint(0);
  }
  let lastFrame=-100;
  const live=()=>root.contains(name)&&root.closest('dialog')?.open;
  function preview(t){
    if(!live())return;
    requestAnimationFrame(preview);
    if(t-lastFrame<65||motion.matches)return;
    lastFrame=t;paint(t/1000);
  }
  function crop(){
    if(!img)return;
    const scale=144/Math.min(img.width,img.height)*Number(zoom.value);
    const w=img.width*scale,h=img.height*scale;
    for(const [k,n] of [['x',w],['y',h]])offset[k]=Math.max((144-n)/2,Math.min((n-144)/2,offset[k]));
    g.clearRect(0,0,144,144);g.drawImage(img,(144-w)/2+offset.x,(144-h)/2+offset.y,w,h);
    const coat=fitCoat(g.getImageData(0,0,144,144).data,144);
    if(manualShape)coat.breed=draft.breed;
    Object.assign(draft,coat);update();
  }
  const prompt=()=>img?'拖动和缩放，让正脸填满方框':'选一张正脸照，只在本机取色';
  function tab(on){
    photo=on;
    $('#pickLook').setAttribute('aria-pressed',!photo);$('#fromPhoto').setAttribute('aria-pressed',photo);
    $('.photo').hidden=!photo;$('.dogLooks').hidden=photo;$('.crop').hidden=!photo||!img;
    $('.dogCompare').classList.toggle('compare',photo);
    if(!photo){++load;$('#keepPet').disabled=false;}
    else if(img){manualShape=false;crop();}
    tell(photo?prompt():'');
  }
  $('#pickLook').onclick=()=>tab(false);$('#fromPhoto').onclick=()=>tab(true);
  root.querySelectorAll('[data-look]').forEach((el,i)=>{
    const v=looks[i];portrait(el.querySelector('canvas'),v,s.scarf);
    el.onclick=()=>{draft=pet({...draft,...v});manualShape=false;update();};
  });
  file.onchange=async()=>{
    const f=file.files[0];file.value='';
    if(!f)return;
    const order=++load;
    if(f.size>20*1024*1024||!/^image\/(png|jpeg|webp|gif|avif|heic|heif)$/i.test(f.type)){
      tell('请选择 20 MB 内的常见照片格式');$('#keepPet').disabled=false;return;
    }
    const url=URL.createObjectURL(f);
    try{
      $('#keepPet').disabled=true;tell('正在看小狗的毛色…');
      const data=new Image();data.src=url;await data.decode();
      if(order!==load||!live()||!photo)return;
      if(Math.min(data.width,data.height)<24)throw Error('small');
      const small=document.createElement('canvas'),ratio=384/Math.max(data.width,data.height);
      small.width=Math.max(1,Math.round(data.width*ratio));small.height=Math.max(1,Math.round(data.height*ratio));
      const ctx=small.getContext('2d');
      ctx.drawImage(data,0,0,small.width,small.height);
      const fit=faceCrop(ctx.getImageData(0,0,small.width,small.height).data,small.width,small.height);
      img=data;manualShape=false;zoom.value=fit?.zoom||1;previousZoom=Number(zoom.value);
      const scale=144/Math.min(img.width,img.height)*Number(zoom.value);
      offset=fit?{x:(.5-fit.x)*img.width*scale,y:(.5-fit.y)*img.height*scale}:{x:0,y:0};crop();
      $('.photo span').hidden=true;canvas.hidden=false;$('.crop').hidden=false;
      tell(fit?prompt():'点一下狗脸放大，再拖动对准正脸');
    }catch{if(order===load)tell('读不到这张图片，请换一张 JPG 或 PNG');}
    finally{URL.revokeObjectURL(url);if(order===load&&live())$('#keepPet').disabled=false;}
  };
  $('#replace').onclick=()=>file.click();
  canvas.onclick=e=>e.preventDefault();
  canvas.onpointerdown=e=>{if(drag)return;canvas.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.clientX,y:e.clientY,ox:offset.x,oy:offset.y};};
  canvas.onpointermove=e=>{
    if(drag?.id!==e.pointerId)return;
    const ratio=144/canvas.clientWidth;
    offset={x:drag.ox+(e.clientX-drag.x)*ratio,y:drag.oy+(e.clientY-drag.y)*ratio};crop();
  };
  canvas.onpointerup=e=>{
    if(drag?.id===e.pointerId&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<4&&previousZoom<1.1){
      const b=canvas.getBoundingClientRect();
      zoom.value=3.5;
      const factor=Number(zoom.value)/previousZoom;
      offset={x:(drag.ox+72-(e.clientX-b.left)*144/b.width)*factor,y:(drag.oy+72-(e.clientY-b.top)*144/b.height)*factor};
      previousZoom=Number(zoom.value);crop();tell(prompt());
    }
    drag=null;
  };
  canvas.onpointercancel=canvas.onlostpointercapture=()=>{drag=null;};
  let previousZoom=1;
  zoom.oninput=()=>{
    const factor=Number(zoom.value)/previousZoom;
    previousZoom=Number(zoom.value);
    offset={x:offset.x*factor,y:offset.y*factor};crop();
  };
  root.querySelectorAll('[data-shape]').forEach((el,i)=>el.onclick=()=>{
    manualShape=true;draft.breed=breeds[i];if(!draft.colors)draft.colors=swatches.map(s=>s.value);update();
  });
  swatches.forEach(el=>el.oninput=()=>{draft.colors=swatches.map(v=>v.value);update();});
  $('#blaze').onchange=e=>{draft.blaze=e.target.checked;if(!draft.colors)draft.colors=swatches.map(v=>v.value);update();};
  $('form').onsubmit=e=>{
    e.preventDefault();
    if($('#keepPet').disabled||!live())return;
    if(photo&&!img){tell('先选一张照片，或切到「挑选外形」');return;}
    const validName=checkedName(name.value);
    if(!validName){tell('取个 1 到 10 个字的名字，可以用汉字、字母和数字');name.focus();return;}
    const day=bday.value.trim().replace(/[./]/g,'-').split('-').map(t=>t.padStart(2,'0')).join('-');
    if(bday.value.trim()&&!birthday(day)){tell('生日按 08-26 这样的格式填写，可留空');bday.focus();return;}
    draft.name=validName;
    onSave(draft,birthday(day));
  };
  tab(false);update();requestAnimationFrame(preview);
}
