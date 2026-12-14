import {drawDog} from './town-dogs.js?v=release10';

const W=320,H=252,clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const POOL={x:73,y:191};
const PATTERNS=[
  [[171,151],[270,176],[223,226]],[[155,144],[238,153],[279,220]],
  [[190,144],[282,156],[168,224]],[[151,160],[255,144],[258,224]],
  [[202,152],[285,202],[151,229]],[[161,144],[266,156],[211,217]],
];
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);

// Walking and shaking are separate actions. Visiting a plant alone never waters it.
export function dewRound(pattern=0){
  pattern=Number.isInteger(pattern)&&pattern>=0&&pattern<PATTERNS.length?pattern:0;
  const seeds=PATTERNS[pattern].map(([x,y])=>({x,y}));
  let dog={x:123,y:222},target=null,time=0,wet=false,brave=false,dir='left',moving=false,shakeAt=-10,splashAt=-10,watered=[false,false,false],effects=[],misses=0;
  function guide(p){
    if(watered.every(Boolean)||!Number.isFinite(p?.x)||!Number.isFinite(p?.y))return false;
    target={x:clamp(p.x,22,300),y:clamp(p.y,124,236)};return true;
  }
  function assist(){const i=watered.findIndex(v=>!v);if(i<0)return false;return guide(wet?{x:seeds[i].x-16,y:seeds[i].y+10}:POOL);}
  function shake(){
    if(watered.every(Boolean)||time-shakeAt<.5)return {type:'wait'};
    shakeAt=time;
    if(!wet){misses++;return {type:'dry'};}
    const i=seeds.findIndex((p,i)=>!watered[i]&&dist(p,dog)<46);
    if(i<0){misses++;return {type:'far'};}
    watered[i]=true;wet=false;target=null;moving=false;
    effects.push({at:time,from:{...dog},to:{...seeds[i]},id:i});
    return {type:watered.every(Boolean)?'won':'watered',id:i,count:watered.filter(Boolean).length};
  }
  function step(dt){
    if(!Number.isFinite(dt)||dt<=0)return [];
    dt=Math.min(dt,.1);time+=dt;const events=[];
    moving=false;
    if(target&&!watered.every(Boolean)&&time-shakeAt>.5){
      const dx=target.x-dog.x,dy=target.y-dog.y,d=Math.hypot(dx,dy),n=Math.min(d,92*dt);
      if(d>1){dog={x:dog.x+dx/d*n,y:dog.y+dy/d*n};moving=true;dir=Math.abs(dx)>Math.abs(dy)?dx<0?'left':'right':dy<0?'up':'down';}else target=null;
    }
    if(!wet&&!watered.every(Boolean)&&((dog.x-POOL.x)/49)**2+((dog.y-POOL.y)/22)**2<1){wet=true;brave=true;splashAt=time;events.push({type:'splash'});}
    effects=effects.filter(e=>time-e.at<1.6);return events;
  }
  function state(){return {time,dog:{...dog},target:target?{...target}:null,wet,brave,dir,moving,shakeAt,splashAt,pattern,misses,seeds:seeds.map(p=>({...p})),watered:[...watered],won:watered.every(Boolean),effects:effects.map(e=>({...e,from:{...e.from},to:{...e.to}}))};}
  return {guide,assist,shake,step,state};
}

function box(g,x,y,w,h,c){g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));}
function oval(g,x,y,rx,ry,c){for(let j=-ry;j<=ry;j++){const v=Math.round(rx*Math.sqrt(Math.max(0,1-j*j/(ry*ry))));box(g,x-v,y+j,v*2+1,1,c);}}
function blade(g,x,y,c){box(g,x,y-9,2,10,c);box(g,x-4,y-8,3,2,c);box(g,x+2,y-6,4,2,c);}

export function drawDew(g,s,{pet,scarf,reduce=false}={}){
  const t=reduce?0:s.time;
  box(g,0,0,W,H,'#bcd5cc');
  box(g,0,24,W,48,'#d7e1ca');box(g,0,64,W,30,'#d9d3ad');
  // Quiet Jiangnan ridges, white walls, stepped dark roof and a small stone bridge.
  for(let x=0;x<W;x+=4){const y=35+Math.sin(x*.025)*12+Math.sin(x*.06)*4;box(g,x,y,4,43-y,'#8baaa0');}
  box(g,229,50,53,35,'#f1e8cd');box(g,223,46,65,5,'#4e6460');box(g,229,42,53,4,'#62736a');box(g,236,38,39,4,'#788278');
  box(g,249,61,12,24,'#66776a');box(g,268,59,7,9,'#76877b');box(g,216,81,77,5,'#b4bda1');
  box(g,0,91,320,36,'#809e86');box(g,0,109,320,13,'#c7c394');
  for(let r=0;r<3;r++)for(let n=0;n<14;n++){const x=9+n*24+(r%2)*8,y=90+r*10;blade(g,x,y,r===0?'#668970':'#5f8261');}
  box(g,0,123,W,129,'#a8b98a');
  for(let n=0;n<65;n++){const x=(n*59+11)%W,y=128+(n*31)%124;box(g,x,y,3,1,n%3?'#98ac7d':'#c3c99b');}
  box(g,138,125,10,26,'#d1c5a1');box(g,134,150,12,21,'#d1c5a1');box(g,128,169,12,20,'#d1c5a1');box(g,122,187,13,24,'#d1c5a1');
  oval(g,73,194,61,30,'#809f8d');oval(g,73,190,57,27,'#88b6ae');oval(g,68,186,47,19,'#9cc9bb');
  for(let n=0;n<7;n++){const x=31+(n*17)%79,y=175+(n*11)%30;box(g,x+Math.sin(t*1.7+n)*2,y,9,1,'#d1e2c6');}
  box(g,17,159,19,3,'#7c8e76');box(g,22,154,12,5,'#b0b99a');
  for(let n=0;n<3;n++)blade(g,13+n*8,225,'#5b8765');
  for(let i=0;i<s.seeds.length;i++){
    const p=s.seeds[i],alive=s.watered[i];oval(g,p.x,p.y+2,15,5,alive?'#8aa97a':'#a29072');
    if(alive){
      box(g,p.x-1,p.y-22,3,24,'#547c51');box(g,p.x-10,p.y-18,9,5,'#739b59');box(g,p.x-14,p.y-20,8,4,'#96b768');
      box(g,p.x+2,p.y-13,11,5,'#6d9757');box(g,p.x+8,p.y-15,7,4,'#a6bd69');box(g,p.x-2,p.y-25,5,5,'#c8d78a');
      for(let j=0;j<3;j++)box(g,p.x-9+j*9,p.y-30-(j%2)*5,2,2,'#efe5ac');
      if(s.won){const c=['#eadc8f','#e3b8a7','#e8d2ba'][(i+s.pattern)%3];box(g,p.x-4,p.y-28,9,3,c);box(g,p.x-1,p.y-31,3,9,c);box(g,p.x-1,p.y-28,3,3,'#f8efbe');}
    }else{
      box(g,p.x-1,p.y-13,2,14,'#897a51');box(g,p.x-7,p.y-14,7,3,'#a5a16b');box(g,p.x-9,p.y-12,3,5,'#a5a16b');box(g,p.x+1,p.y-10,7,3,'#b6ad74');box(g,p.x+6,p.y-8,3,5,'#b6ad74');
      box(g,p.x-2,p.y-29,4,6,'#82b3ac');box(g,p.x-1,p.y-31,2,2,'#82b3ac');
    }
  }
  if(s.target){const p=s.target;box(g,p.x-6,p.y,13,1,'#f5edcb');box(g,p.x,p.y-4,1,9,'#f5edcb');}
  const shaking=s.time-s.shakeAt<.5,dx=shaking&&!reduce?Math.sin(s.time*65)*3:0;
  oval(g,s.dog.x,s.dog.y+1,18,5,'#7c956d');
  drawDog(g,pet?.breed||'hana',Math.round(s.dog.x+dx),Math.round(s.dog.y),{pet,scarf,dir:s.dir,pose:s.won?'happy':s.moving?'walk':shaking?'happy':'idle',time:t});
  if(s.wet){for(let n=0;n<4;n++){box(g,s.dog.x-11+n*7,s.dog.y-17+(n%2)*5,2,4,'#bce3db');}oval(g,s.dog.x,s.dog.y+3,20,2,'#91bcb1');}
  if(s.time-s.splashAt<.7){const q=reduce?1:(s.time-s.splashAt)/.7;for(let n=0;n<7;n++)box(g,s.dog.x+(n-3)*(4+q*4),s.dog.y-Math.sin(q*Math.PI)*15-(n%2)*4,2,3,'#dfefcf');}
  for(const e of s.effects){const q=clamp((s.time-e.at)/.7,0,1);if(q<1||reduce){for(let n=0;n<8;n++){const f=reduce?1:clamp(q+n*.024,0,1);box(g,e.from.x+(e.to.x-e.from.x)*f+(n%3-1)*5,e.from.y-22+(e.to.y-e.from.y+22)*f-Math.sin(f*Math.PI)*30,2,3,'#e1f3d9');}}}
}

export function mountDew(root,{pet,scarf,reduce=false,easy=false,feedback=()=>{},signal,finish=()=>{},pattern=0}={}){
  const round=dewRound(pattern);let guiding=false,live=true,completed=false,raf=0,last=0,finishTimer=0,pointer=null,trail=[],lastTurn=0,turns=0;
  root.innerHTML='<section class="dewGame"><div class="dewTop"><span>小爪试水</span><b class="dewProgress">0 / 3 棵</b></div><canvas class="dewCanvas" width="320" height="252" tabindex="0" role="application" aria-label="带小狗踩水救苗。点击或拖动带路，左右方向键移动，空格抖水。"></canvas><p class="dewMessage" role="status" aria-live="polite">水只到脚踝。陪小狗迈出第一步吧。</p><div class="dewControls"><button type="button" class="dewGuide">陪它踩踩水</button><button type="button" class="dewShake">抖一抖</button></div><p class="dewHint">点地面或拖动带路 · 到小苗旁左右搓搓小狗</p></section>';
  const canvas=root.querySelector('canvas'),g=canvas.getContext('2d'),message=root.querySelector('.dewMessage'),progress=root.querySelector('.dewProgress'),guide=root.querySelector('.dewGuide'),shake=root.querySelector('.dewShake');
  if(g)g.imageSmoothingEnabled=false;
  const listeners=[];
  function on(el,type,fn,opts){el.addEventListener(type,fn,opts);listeners.push(()=>el.removeEventListener(type,fn,opts));}
  function sync(){const s=round.state();progress.textContent=`${s.watered.filter(Boolean).length} / 3 棵`;guide.textContent=s.won?'三棵都浇好啦':easy?(guiding?'跑过去啦…':'帮我浇一棵'):s.wet?'去找下一棵小苗':'陪它踩踩水';shake.textContent=s.wet?'抖出小水珠':'抖一抖';guide.disabled=s.won||guiding;shake.disabled=s.won||easy&&(guiding||!s.wet);if(g)drawDew(g,s,{pet,scarf,reduce});}
  function doShake(){if(!live)return;const e=round.shake();if(e.type==='watered'||e.type==='won')feedback('paw');if(e.type==='dry')message.textContent='毛毛还是干的，先去浅水里踩两脚。';if(e.type==='far')message.textContent='再靠近一棵垂头的小苗，就能把水珠送到。';if(e.type==='watered')message.textContent=['第一棵挺起腰啦！小狗还想再踩踩水。','第二棵也醒了。尾巴摇得更起劲了！'][e.count-1];if(e.type==='won'){message.textContent='三棵都精神啦！原来踩水这么好玩。';if(!completed){completed=true;finishTimer=setTimeout(()=>{if(live)finish({misses:round.state().misses});},reduce?450:1100);}}sync();}
  function point(e){const r=canvas.getBoundingClientRect(),scale=Math.min(r.width/W,r.height/H);return {x:(e.clientX-r.left-(r.width-W*scale)/2)/scale,y:(e.clientY-r.top-(r.height-H*scale)/2)/scale};}
  on(guide,'click',()=>{if(guiding||round.state().won)return;guiding=easy;round.assist();message.textContent=round.state().wet?'跟着小狗走，到苗旁再抖一抖。':'慢慢来，浅水凉凉的，一点也不可怕。';sync();});
  on(shake,'click',doShake);
  on(canvas,'pointerdown',e=>{if(pointer!==null)return;guiding=false;pointer=e.pointerId;const p=point(e);trail=[p];turns=0;lastTurn=0;canvas.setPointerCapture?.(pointer);round.guide(p);canvas.focus({preventScroll:true});e.preventDefault();});
  on(canvas,'pointermove',e=>{if(pointer!==e.pointerId)return;const p=point(e),prev=trail.at(-1),s=round.state();if(dist(p,prev)<4)return;const d=Math.sign(p.x-prev.x);if(s.wet&&dist(p,s.dog)<45&&Math.abs(p.x-prev.x)>4){if(lastTurn&&d!==lastTurn)turns++;lastTurn=d;if(turns>=2){doShake();turns=0;}}trail.push(p);if(trail.length>2)trail.shift();round.guide(p);});
  const release=e=>{if(pointer!==e.pointerId)return;pointer=null;trail=[];turns=0;lastTurn=0;};
  on(canvas,'pointerup',release);on(canvas,'pointercancel',release);on(canvas,'lostpointercapture',release);
  on(canvas,'keydown',e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();if(!e.repeat)doShake();return;}const v={ArrowLeft:[-24,0],ArrowRight:[24,0],ArrowUp:[0,-24],ArrowDown:[0,24]}[e.key];if(v){guiding=false;e.preventDefault();const p=round.state().dog;round.guide({x:p.x+v[0],y:p.y+v[1]});}});
  function frame(at){if(!live)return;const dt=last?Math.min((at-last)/1000,.1):0;last=at;const ev=round.step(dt);
    if(ev.some(e=>e.type==='splash')){
      feedback('water');message.textContent=guiding?'踩到水了！快看它抖毛。':'噗叽！毛毛沾上水啦。去小苗旁抖一抖。';
      if(guiding)round.assist();
    }
    const s=round.state();
    if(guiding&&s.wet&&!s.target){guiding=false;doShake();}
    sync();raf=requestAnimationFrame(frame);}
  function unmount(){if(!live)return;live=false;cancelAnimationFrame(raf);clearTimeout(finishTimer);for(const off of listeners)off();signal?.removeEventListener('abort',unmount);}
  if(signal?.aborted){unmount();return unmount;}signal?.addEventListener('abort',unmount,{once:true});sync();raf=requestAnimationFrame(frame);return unmount;
}
