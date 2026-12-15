import {sprintGame,chargeNeeded} from './town-sprint.js?v=run28';
import {drawSprint} from './town-sprint-art.js?v=coast30';
import {goalMetres,sprintRecord} from './town-sprint-record.js?v=run28';
import {memoryKey} from './town-bond.js?v=snout14';

const labels=['练习','标准','高手'];
const btn=(verb,label,extra='')=>'<button type="button" class="rtButton '+extra+'" data-run="'+verb+'">'+label+'</button>';
export const runMarkup=`<section class="seaDash">
  <div class="dashView">
    <canvas id="dashScene" width="240" height="320" aria-label="海风快跑，左右拖动避开车辆" role="img"></canvas>
    <div class="dashRead"><span><strong data-metres>0</strong> m</span><span data-best></span></div>
    <div class="dashFlash" hidden></div>
    <div class="dashBoard" hidden><strong></strong><div></div><small></small></div>
    <div class="dashStrip"><span data-hint></span><div class="dashPower" hidden><b></b><i></i><i></i><i></i><i></i><i></i><span></span></div></div>
  </div>
  <div class="dashOptions rtTabs">${labels.map((v,i)=>btn(String(i),v)).join('')}</div>
  <div class="dashRoute" hidden><span></span><span></span></div>
  <div class="dashWheel">${btn('left','◀')}${btn('go','开跑','rtGo')}${btn('right','▶')}</div>
</section>`;

export function mountSprint(root,{get,sky,change,signal,reduced,level,onLevel}){
  const q=x=>root.querySelector(x),canvas=q('#dashScene'),g=canvas.getContext('2d',{alpha:false});
  g.imageSmoothingEnabled=false;
  const go=q('[data-run=go]'),left=q('[data-run=left]'),right=q('[data-run=right]');
  const choices=q('.dashOptions'),strip=q('.dashStrip'),power=q('.dashPower'),hint=q('[data-hint]');
  const route=q('.dashRoute');
  const display=q('[data-metres]'),best=q('[data-best]'),flash=q('.dashFlash'),board=q('.dashBoard');
  const powerText=power.querySelector('b'),speed=power.querySelector('span'),segments=power.querySelectorAll('i');
  const disposers=[];
  const on=(el,event,handler)=>{
    el.addEventListener(event,handler);
    disposers.push(()=>el.removeEventListener(event,handler));
  };
  const set=(el,text)=>{if(el.textContent!==text)el.textContent=text;};
  let game,s,owner,pet,scarf,day,previous,paid,stale,pointer,shown='',last=0,live=true;
  function reset(){
    const town=get();
    day=town.day;owner=memoryKey(town.life);pet={...town.life.pet,crown:town.life.crown};scarf=town.scarf;
    game=sprintGame({day,level,signal});s=game.state;
    previous=sprintRecord(town,level);last=0;paid=stale=false;pointer=null;shown='';
  }
  function save(){
    const metres=Math.min(9999999,Math.floor(s.distance));
    if(!metres||metres<=last||stale)return;
    last=metres;
    const ok=change('sprint',{day,owner,level,metres});
    if(ok==='treat'){paid=true;signal('celebrate');s.notice='+5 块饼干';s.noteTime=1.5;}
    stale=day!==get().day||owner!==memoryKey(get().life);
  }
  function status(){
    const mode=s.mode,run=mode==='run'||mode==='bump',end=mode==='end',paused=mode==='paused';
    const metres=Math.floor(s.distance);
    if(shown!==mode){
      shown=mode;
      const rec=sprintRecord(get(),level);
      set(best,'最佳 '+Math.max(rec.best,previous.best)+' m');
      choices.hidden=run||paused;route.hidden=!choices.hidden;
      for(const b of choices.querySelectorAll('button')){
        const chosen=Number(b.dataset.run)===level;
        b.classList.toggle('chosen',chosen);b.setAttribute('aria-pressed',String(chosen));
      }
      left.hidden=!run;right.hidden=!run;
      left.setAttribute('aria-label','往左跑');right.setAttribute('aria-label','往右跑');
      go.disabled=mode==='bump';go.classList.toggle('rtGo',!run);
      set(go,run?'暂停':paused?'继续跑':end?'再跑一次':'带'+pet.name+'开跑');
      board.hidden=!(paused||end);power.hidden=!run;hint.hidden=run;
      if(paused||end){
        set(board.querySelector('strong'),paused?'休息一下':metres>previous.best?'新纪录！':'跑了 '+metres+' 米');
        set(board.querySelector('div'),(paused||metres>previous.best?metres+' m　·　':'')+'超车 '+s.passes+'　·　闪避 '+s.dodges);
        set(board.querySelector('small'),stale?'小镇已更新，重新开跑':paid?'今日 200 米　+5 块饼干':'今日最佳 '+rec.today+' m　·　擦肩 '+s.close+' 次');
      }
      if(!run)set(hint,paused?'左右拖动 · 也可以用方向键':end?'捡骨头、擦肩超车都能攒闪避':'左右拖动躲车 · 攒满 5 格自动闪避');
      strip.classList.toggle('moving',run);
      canvas.classList.toggle('moving',mode==='run');
    }
    set(display,String(metres));
    const showNote=run&&s.noteTime>0;
    if(flash.hidden===showNote)flash.hidden=!showNote;
    if(showNote)set(flash,s.notice);
    if(run||paused){
      set(route.firstElementChild,labels[level]+' · 超车 '+s.passes);
      set(route.lastElementChild,paid||previous.paid?'今日最佳 '+Math.max(metres,previous.today)+' m':'跑到 200 m　+5 饼干');
    }
    if(run){
      set(powerText,s.charge===chargeNeeded?'就绪':'闪避');
      segments.forEach((v,i)=>v.classList.toggle('full',i<s.charge));
      set(speed,Math.round(s.speed*3.6)+' km/h');
    }
  }
  function paint(){drawSprint(g,game,pet,scarf,reduced.matches,sky?.());status();}
  function pause(){
    pointer=null;
    if(s.mode==='run'){game.pause();save();paint();}
  }
  function play(){
    if(s.mode==='bump')return;
    if(s.mode==='run'){pause();return;}
    if(s.mode==='end'||stale||day!==get().day||owner!==memoryKey(get().life))reset();
    game.start();paint();
  }
  on(root,'click',e=>{
    if(!live)return;
    const verb=e.target.closest('[data-run]')?.dataset.run;
    if(verb==='go')play();
    if(verb==='left'||verb==='right')game.step(verb==='left'?-1:1);
    if(['0','1','2'].includes(verb)&&['ready','end'].includes(s.mode)){
      level=Number(verb);onLevel(level);reset();paint();
    }
  });
  on(canvas,'pointerdown',e=>{
    if(pointer||e.isPrimary===false||e.button>0||s.mode==='end'||s.mode==='bump')return;
    e.preventDefault();
    if(s.mode==='ready'||s.mode==='paused')play();
    const width=canvas.getBoundingClientRect().width;
    pointer={id:e.pointerId,x:e.clientX,scale:4.15/Math.max(1,width)};
    canvas.setPointerCapture?.(e.pointerId);
  });
  on(canvas,'pointermove',e=>{
    if(!pointer||e.pointerId!==pointer.id||s.mode!=='run')return;
    e.preventDefault();
    // Incremental travel lets a thumb turn back immediately at either edge.
    game.steer(game.target+(e.clientX-pointer.x)*pointer.scale);pointer.x=e.clientX;
  });
  const lift=e=>{if(pointer?.id===e.pointerId)pointer=null;};
  for(const name of ['pointerup','pointercancel','lostpointercapture'])on(canvas,name,lift);
  on(window,'keydown',e=>{
    if(e.ctrlKey||e.altKey||e.metaKey||!live)return;
    const dir=['ArrowLeft','KeyA'].includes(e.code)?-1:['ArrowRight','KeyD'].includes(e.code)?1:0;
    if(dir){
      e.preventDefault();
      if(s.mode==='ready')play();
      if(!e.repeat)game.step(dir);
    }else if(e.code==='Space'||e.code==='KeyP'){
      e.preventDefault();if(!e.repeat)play();
    }
  });
  on(document,'visibilitychange',()=>{if(document.hidden)pause();});
  on(window,'blur',pause);
  on(window,'pagehide',pause);
  reset();paint();
  return {
    frame(dt){
      if(!live||s.mode==='paused'||s.mode==='end'||document.hidden)return;
      if(s.mode==='ready'&&reduced.matches)return;
      const before=s.mode;
      game.update(dt);
      if(s.mode==='bump'&&before==='run'||s.distance-last>=250||last<goalMetres&&s.distance>=goalMetres)save();
      paint();
    },
    leave(){
      live=false;
      for(const stop of disposers)stop();
      pointer=null;save();
    }
  };
}
