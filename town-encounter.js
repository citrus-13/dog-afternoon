import {make as brook} from './town-brook.js?v=wind41';
import {make as dusk} from './town-dusk.js?v=wind41';
import {make as post} from './town-windpost.js?v=wind42';
import {sites,scentSide} from './town-scent-path.js?v=wind41';
import {hills} from './town-wind.js?v=wind41';

export function sceneFor(index,state,signal,quiet=false){
  if(!Number.isInteger(index)||index<0||index>=10)throw RangeError('unknown stop');
  const w=index>=6,path=(w?state.story.wind:state.story.echo).path.slice(0,w?index-6:index);
  const side=w?Number(path.at(-1)||0):scentSide(path);
  return (index<3?brook:index<6?dusk:post)(index,{state,signal,quiet,side,now:()=>performance.now()});
}
export function activity(index,replay){
  const wind=index>=6,n=wind?index-6:index,site=(wind?hills:sites)[n];
  return {title:site.name+' · '+site.task,body:'<div class="fieldGame">'+
    '<canvas width="224" height="208" aria-label="'+site.task+'" aria-describedby="fieldTip"></canvas>'+
    '<div class="fieldRibbon"><span>'+(replay?'再玩一次':(wind?'风信邮局':'回声小径')+'　'+(n+1)+' / '+(wind?4:6))+'</span>'+
    '<progress aria-label="合作进度" value="0" max="1"></progress></div>'+
    '<div class="fieldControls"><span role="status" id="fieldTip"></span>'+
    '<button class="row" aria-label="请小狗帮一步">帮一下</button></div></div>'};
}
// The encounter owns one pointer, even if a drag leaves the glass. Closing a
// dialog or backgrounding the phone must never turn a hold into a release.
export function mountActivity(root,scene,win,back){
  const c=root.querySelector('canvas'),g=c.getContext('2d'),tip=root.querySelector('#fieldTip');
  const bar=root.querySelector('progress'),help=root.querySelector('button');
  let pointer=null,settled=false,delay=0,dead=false;
  const send=(type,e)=>{
    const b=c.getBoundingClientRect();
    if(!b.width||!b.height)return;
    scene.input(type,(e.clientX-b.left)*224/b.width,(e.clientY-b.top)*208/b.height);
  };
  function cancel(){
    if(pointer===null)return;
    const id=pointer;pointer=null;
    if(c.hasPointerCapture(id))c.releasePointerCapture(id);
    if(!settled)scene.input('cancel',0,0);
  }
  c.onpointerdown=e=>{
    if(dead||settled||pointer!==null||e.button!==0)return;
    e.preventDefault();pointer=e.pointerId;c.setPointerCapture(pointer);
    send('down',e);
  };
  c.onpointermove=e=>{if(pointer===e.pointerId&&!settled)send('move',e);};
  c.onpointerup=e=>{
    if(pointer!==e.pointerId)return;
    pointer=null;
    if(!settled)send('up',e);
  };
  c.onlostpointercapture=c.onpointercancel=e=>{if(pointer===e.pointerId)cancel();};
  // The Android WebView can select neighbouring text on a long press
  // even when a pointer event has been cancelled. Only block it on the board.
  const blockSelection=e=>e.preventDefault();
  c.oncontextmenu=c.onselectstart=blockSelection;
  c.addEventListener?.('touchstart',blockSelection,{passive:false});
  help.onclick=()=>{if(!dead&&!settled&&pointer===null&&!scene.done)scene.input('help',0,0);};
  function render(){
    g.save();try{scene.draw(g);}finally{g.restore();}
    const line=scene.hint();
    if(tip.textContent!==line)tip.textContent=line;
    if(bar.value!==scene.progress)bar.value=scene.progress;
  }
  render();
  return {cancel,leave(){
    dead=true;cancel();help.onclick=null;
    c.removeEventListener?.('touchstart',blockSelection);
    c.onselectstart=null;
    c.onpointerdown=c.onpointermove=c.onpointerup=c.onpointercancel=c.onlostpointercapture=c.oncontextmenu=null;
  },frame(dt){
    if(dead)return;
    scene.update(dt);render();
    if(!settled&&scene.done){
      settled=true;help.disabled=true;
      if(!win()){back(false);return;}
    }
    // Never dismiss the close-up under a pressed finger. The last tap
    // must not fall through to a story choice in the next panel.
    if(settled&&pointer===null&&(delay+=dt)>.98)back(true);
  }};
}
