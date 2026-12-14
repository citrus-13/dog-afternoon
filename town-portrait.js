import {drawDog} from './town-dogs.js?v=release10';
import {sampleCoat,breeds,defaultDog,pet,petName,birthday} from './town-life.js?v=release10';

export function portrait(canvas,dog,scarf,pose='idle',time=.2,dir='down'){
  if(canvas.width!==40||canvas.height!==40)canvas.width=canvas.height=40;
  const g=canvas.getContext('2d');g.imageSmoothingEnabled=false;
  g.clearRect(0,0,40,40);
  drawDog(g,dog.breed,20,36,{pet:dog,scarf,pose,time,dir});
}

export function editor(root,s,onSave){
  const $=sel=>root.querySelector(sel);
  root.innerHTML=`<div class="studio">
    <div class="pair"><label class="photo">
      <canvas width="144" height="144" hidden></canvas><span>＋<br>选狗狗照片</span>
      <input type="file" accept="image/*" aria-label="选择狗狗照片"></label>
      <div class="preview"><canvas aria-label="虚拟狗预览"></canvas></div></div>
    <p class="detail" role="status">照片只在本机取色，试试清晰正脸照</p>
    <div class="crop" hidden><label>缩放<input type="range" min="1" max="4" value="1" step=".05"></label>
      <button class="row" id="replace">换照片</button></div>
    <div class="fields"><label>名字<input maxlength="10" id="petname" autocomplete="off"></label>
      <label>生日<input placeholder="月-日" id="birthday" maxlength="5" autocomplete="off"></label></div>
    <div class="shapes">${['蓬毛','垂耳','立耳','长耳'].map((shape,i)=>'<button data-shape="'+i+'">'+shape+'</button>').join('')}</div>
    <div class="swatches">${['毛色','耳朵','口鼻'].map(text=>'<label>'+text+'<input type="color"></label>').join('')}
      <label><input id="blaze" type="checkbox">白额</label></div>
    <div class="pair"><button class="row" id="resetPet">恢复哈娜</button><button class="row primary" id="keepPet">带回小镇</button></div>
  </div>`;
  const file=$('input[type=file]'),canvas=$('.photo canvas'),g=canvas.getContext('2d',{willReadFrequently:true});
  const zoom=$('input[type=range]'),name=$('#petname'),bday=$('#birthday'),msg=$('[role=status]');
  let draft=pet(s.life.pet),img,offset={x:0,y:0},drag=null,load=0;
  name.value=draft.name;bday.value=s.life.birthday;
  const swatches=[...root.querySelectorAll('input[type=color]')];
  function update(){
    root.querySelectorAll('[data-shape]').forEach((el,i)=>el.setAttribute('aria-pressed',breeds[i]===draft.breed));
    const colors=draft.colors||['#ebe5da','#8892a6','#faf5e8'];
    swatches.forEach((v,i)=>v.value=colors[i]);$('#blaze').checked=draft.blaze;
  }
  let lastFrame=-100;
  function preview(t){
    if(!root.contains(name)||!root.closest('dialog')?.open)return;
    requestAnimationFrame(preview);
    if(t-lastFrame<55)return;
    lastFrame=t;
    const k=Math.floor(t/1750)%4;
    portrait($('.preview canvas'),draft,s.scarf,k%2?'walk':'idle',t/1000,['down','right','down','left'][k]);
  }
  function crop(){
    if(!img)return;
    const scale=144/Math.min(img.width,img.height)*Number(zoom.value);
    const w=img.width*scale,h=img.height*scale;
    for(const [k,n] of [['x',w],['y',h]])offset[k]=Math.max((144-n)/2,Math.min((n-144)/2,offset[k]));
    g.clearRect(0,0,144,144);g.drawImage(img,(144-w)/2+offset.x,(144-h)/2+offset.y,w,h);
    Object.assign(draft,sampleCoat(g.getImageData(0,0,144,144).data));update();
  }
  file.onchange=async()=>{
    const f=file.files[0];file.value='';
    if(!f)return;
    const order=++load;
    if(f.size>20*1024*1024||!/^image\/(png|jpeg|webp|gif|avif|heic|heif)$/i.test(f.type)){
      msg.textContent='请选用 20 MB 内的常见照片格式';return;
    }
    const url=URL.createObjectURL(f);
    try{
      const data=new Image();data.src=url;await data.decode();
      if(order!==load||!root.contains(name)||!root.closest('dialog')?.open)return;
      if(Math.min(data.width,data.height)<24)throw Error('small');
      img=data;zoom.value=1;offset={x:0,y:0};crop();
      $('.photo span').hidden=true;canvas.hidden=false;$('.crop').hidden=false;
      msg.textContent='拖动照片，让狗脸居中填满方框';
      if(name.value==='哈娜'){name.value='';name.placeholder='小狗名字';}
    }catch{if(order===load)msg.textContent='读不到这张图片，请换一张 JPG 或 PNG';}
    finally{URL.revokeObjectURL(url);}
  };
  $('#replace').onclick=()=>file.click();
  canvas.onclick=e=>e.preventDefault();
  canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,...{ox:offset.x,oy:offset.y}};};
  canvas.onpointermove=e=>{
    if(!drag)return;
    const ratio=144/canvas.clientWidth;
    offset={x:drag.ox+(e.clientX-drag.x)*ratio,y:drag.oy+(e.clientY-drag.y)*ratio};crop();
  };
  canvas.onpointerup=canvas.onpointercancel=()=>{drag=null;};zoom.oninput=crop;
  root.querySelectorAll('[data-shape]').forEach((el,i)=>el.onclick=()=>{
    draft.breed=breeds[i];if(!draft.colors)draft.colors=swatches.map(s=>s.value);update();
  });
  swatches.forEach(el=>el.oninput=()=>{draft.colors=swatches.map(v=>v.value);});
  $('#blaze').onchange=e=>{draft.blaze=e.target.checked;if(!draft.colors)draft.colors=swatches.map(v=>v.value);};
  $('#resetPet').onclick=()=>{
    ++load;draft=pet(defaultDog);img=null;name.value=draft.name;bday.value='';
    canvas.hidden=$('.crop').hidden=true;$('.photo span').hidden=false;
    msg.textContent='已恢复预览，点带回小镇保存';update();
  };
  $('#keepPet').onclick=()=>{
    const day=bday.value.trim().replace(/[./]/g,'-').split('-').map(t=>t.padStart(2,'0')).join('-');
    if(bday.value.trim()&&!birthday(day)){msg.textContent='生日按 08-26 这样的格式填写，可留空';bday.focus();return;}
    draft.name=petName(name.value)||'小团子';
    onSave(draft,birthday(day));
  };
  update();requestAnimationFrame(preview);
}
