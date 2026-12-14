import {drawDog} from './town-dogs.js?v=release10';
import {drawItem} from './town-items.js?v=release10';

/* A quiet three-find round: the friend offers a visible clue; the player acts.
 * No deadline, score or failure state. Artwork uses 168 × 116 logical pixels. */
const W=168,H=116,SPOTS=[{x:36,y:84},{x:84,y:84},{x:132,y:84}];
const ORDERS=[[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]];
const SIDE=['左边','中间','右边'];
const THEMES=[
  {item:'daisy',name:'小花',title:'一起摘小花',reply:'一起种下花',verb:'摘小花',give:'种下花',place:'花圃',land:'#aebf8b',shade:'#829c72',light:'#e9e9b9',accent:'#638b63'},
  {item:'acorn',name:'橡果',title:'一起捡橡果',reply:'一起埋橡果',verb:'捡橡果',give:'埋橡果',place:'软土',land:'#c0b486',shade:'#9d946d',light:'#f1dcaa',accent:'#986b46'},
  {item:'ball',name:'小球',title:'一起找小球',reply:'一起送球回窝',verb:'捡小球',give:'送球回窝',place:'小窝',land:'#a6bea0',shade:'#7b9b87',light:'#dcebd0',accent:'#4d8990'},
];
const index=(n,max)=>Number.isInteger(n)&&n>=0&&n<=max?n:0;
const mix=(a,b,q)=>({x:a.x+(b.x-a.x)*q,y:a.y+(b.y-a.y)*q});
const clamp=n=>Math.max(0,Math.min(1,n));
function positions(target){const p=SPOTS[target],friendSide=target===2?-1:1;return {friend:{x:p.x+friendSide*19,y:103,dir:friendSide===1?'left':'right'},pet:{x:p.x-friendSide*18,y:103,dir:friendSide===1?'right':'left'}};}

/** Deterministic interaction model, separately usable without a browser. */
export function duetRound(pattern=0,{reduce=false}={}){
  const order=[...ORDERS[index(pattern,5)]],found=[false,false,false];
  let stage=0,mode='sniff',elapsed=0,time=0,misses=0;
  let fromPet={x:43,y:65},fromFriend={x:122,y:64};
  const homePet={x:43,y:65},homeFriend={x:122,y:64};
  const quiet=()=>typeof reduce==='function'?Boolean(reduce()):Boolean(reduce);
  const duration=()=>mode==='sniff'?(quiet() ? 0.18 : 0.85):mode==='fetch'?(quiet() ? 0.12 : 0.72):mode==='celebrate'?(quiet() ? 0.32 : 0.75):Infinity;
  function choose(n){
    if(mode!=='choose'||!Number.isInteger(n)||n<0||n>2||found[n])return {type:'wait'};
    if(n!==order[stage]){misses++;return {type:'retry',target:order[stage]};}
    mode='fetch';elapsed=0;return {type:'hit',target:n};
  }
  function step(dt){
    if(!Number.isFinite(dt)||dt<=0||mode==='done')return [];
    dt=Math.min(.1,dt);time+=dt;elapsed+=dt;
    if(elapsed+1e-8<duration())return [];
    elapsed=0;
    if(mode==='sniff'){mode='choose';return [{type:'clue',target:order[stage]}];}
    if(mode==='fetch'){found[order[stage]]=true;mode='celebrate';return [{type:'found',count:stage+1}];}
    if(mode==='celebrate'){
      const p=positions(order[stage]);fromPet={...p.pet};fromFriend={...p.friend};stage++;
      if(stage===3){mode='done';return [{type:'done',misses}];}
      mode='sniff';return [{type:'next',stage}];
    }
    return [];
  }
  function state(){
    const target=order[Math.min(stage,2)],p=positions(target),q=clamp(elapsed/duration());
    let pet={...homePet,dir:'right',pose:'idle'},friend={...homeFriend,dir:'left',pose:'idle'};
    if(mode==='sniff'){
      const travel=quiet()?1:clamp(q/.8);pet={...mix(fromPet,homePet,quiet()?1:clamp(q/.55)),dir:'right',pose:!quiet()&&q<.55&&stage?'walk':'idle'};
      friend={...mix(fromFriend,p.friend,travel),dir:p.friend.x<fromFriend.x?'left':'right',pose:travel<1?'walk':'sniff'};
      if(travel===1)friend.dir=p.friend.dir;
    }else if(mode==='choose')friend={...p.friend,pose:'paw'};
    else if(mode==='fetch'){pet={...mix(homePet,p.pet,quiet()?1:clamp(q/.85)),dir:p.pet.x<homePet.x?'left':'right',pose:!quiet()&&q<.85?'walk':'sniff'};if(quiet()||q>=.85)pet.dir=p.pet.dir;friend={...p.friend,pose:'paw'};}
    else {pet={...p.pet,pose:'happy'};friend={...p.friend,pose:'happy'};}
    return {stage,mode,elapsed,time,misses,target,found:[...found],count:found.filter(Boolean).length,pet,friend};
  }
  return {choose,step,state};
}
function box(g,x,y,w,h,c){w=Math.round(w);h=Math.round(h);if(w<1||h<1)return;g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),w,h);}
function oval(g,x,y,rx,ry,c){for(let j=-ry;j<=ry;j++){const v=Math.round(rx*Math.sqrt(Math.max(0,1-j*j/(ry+.35)**2)));box(g,x-v,y+j,v*2+1,1,c);}}
function sparkle(g,x,y,c){box(g,x-1,y,3,1,c);box(g,x,y-1,1,3,c);}
function leaf(g,x,y,c){box(g,x-2,y,5,2,c);box(g,x-1,y-1,3,4,c);box(g,x,y,1,2,'#d7d79a');}
function tree(g,x,y,theme,t){
  box(g,x-2,y-22,5,23,'#77765a');box(g,x-1,y-21,1,21,'#b1a77a');
  const colors=theme===1?['#8f9760','#b6ad69','#dfc77c']:['#638969','#85a275','#b5c388'];
  for(const [a,b,r]of [[-8,-22,10],[6,-24,11],[-1,-32,11]]){oval(g,x+a,y+b,r,7,colors[0]);oval(g,x+a-1,y+b-2,r-2,5,colors[1]);box(g,x+a-4,y+b-5,7,2,colors[2]);}
  if(theme===1){const drift=Math.round(Math.sin(t*.8)*3);leaf(g,x+10+drift,y-14+(Math.floor(t*2)%12),'#d9b670');}
}
function cottage(g,x,y){box(g,x,y,32,27,'#ede7d3');box(g,x+26,y,6,27,'#bdc9b8');for(let j=0;j<5;j++)box(g,x+3-j,y-6+j,26+j*2,1,j%2?'#546967':'#697c73');box(g,x-3,y-1,38,2,'#435c5d');for(let i=0;i<8;i++)box(g,x+i*4,y-1,2,1,'#93a299');box(g,x+5,y+7,7,9,'#667d70');box(g,x+6,y+8,5,7,'#e1cc94');box(g,x+8,y+8,1,7,'#8e9778');box(g,x+18,y+9,8,18,'#7c826a');box(g,x+20,y+10,1,16,'#a8ac86');}
function paw(g,x,y,c){box(g,x-2,y,4,3,c);dot(g,x-3,y-2,c);dot(g,x,y-3,c);dot(g,x+3,y-2,c);}
function dot(g,x,y,c){box(g,x,y,1,1,c);}
function dog(g,p,pet,t){oval(g,p.x,p.y+1,14,2,'#78916c');const ink={fillStyle:g.fillStyle,fillRect(x,y,w,h){box(g,x,y,w,h,this.fillStyle);}};drawDog(ink,pet?.breed||'hana',p.x,p.y,{pet,scarf:pet?.scarf,dir:p.dir,pose:p.pose,time:t});}

/** Paints the complete logical scene; mounting below doubles each pixel. */
export function drawDuet(g,s,{pet,friend,theme=0,reply=false,reduce=false}={}){
  theme=index(theme,2);const a=THEMES[theme],t=reduce?0:s.time;
  box(g,0,0,W,H,'#bed6cb');box(g,0,17,W,28,'#dce2c4');
  box(g,14,10,35,3,'#f1ebd2');box(g,21,7,20,3,'#f1ebd2');box(g,112,13,31,2,'#e8e8d0');
  for(let i=0;i<5;i++)oval(g,i*40+5,37,29,8,'#94b1a0');
  cottage(g,5,27);cottage(g,135,24);
  box(g,37,43,98,8,'#c7ceac');box(g,36,41,101,2,'#869c86');
  for(let i=0;i<11;i++)box(g,38+i*9,42,6,1,'#e1dfbe');
  box(g,0,51,W,H-51,a.land);box(g,0,51,W,2,'#dbdcb0');
  for(let i=0;i<54;i++)box(g,(i*37+7)%W,56+i*19%59,2+i%3,1,i%3?a.shade:a.light);
  box(g,60,48,48,7,'#d9c99c');box(g,64,55,40,4,'#e5d6a9');
  tree(g,10,62,theme,t);tree(g,157,58,theme,t+.8);
  if(theme===0){for(const x of [11,21,149,159])drawItem(g,'daisy',x,111);}
  else if(theme===1){for(const [x,y]of [[12,107],[154,107],[144,65]]){leaf(g,x,y,'#b28b58');dot(g,x+4,y-1,'#e6c581');}}
  else{drawItem(g,'kennel',151,57);box(g,7,80,2,14,'#e1dcc0');box(g,159,79,2,15,'#e1dcc0');box(g,7,82,8,2,'#839c80');box(g,152,82,8,2,'#839c80');}
  // The three generous landing patches match the three large buttons below.
  for(let i=0;i<3;i++){
    const p=SPOTS[i],active=s.target===i&&['choose','fetch'].includes(s.mode),done=s.found[i];
    oval(g,p.x,p.y+7,20,6,a.shade);oval(g,p.x,p.y+5,18,5,active?'#f5e5a9':done?'#d4d7a3':'#d0c995');
    if(active){box(g,p.x-19,p.y+4,3,2,'#fff2c5');box(g,p.x+17,p.y+4,3,2,'#fff2c5');}
    if(reply){
      if(theme===2)drawItem(g,'kennel',p.x,p.y-2);
      else{box(g,p.x-9,p.y+2,18,4,theme===0?'#b98e64':'#9d8760');box(g,p.x-8,p.y+2,16,1,'#e5bb7b');}
      if(done){if(theme===1){box(g,p.x,p.y-1,1,6,'#608456');box(g,p.x-3,p.y-1,4,2,'#90ad65');box(g,p.x+1,p.y-3,3,2,'#b3c879');}else drawItem(g,a.item,p.x,p.y-3);}
    }else if(!done)drawItem(g,a.item,p.x,p.y);
    if(done){box(g,p.x-3,p.y+13,3,2,a.accent);box(g,p.x,p.y+11,2,4,a.accent);box(g,p.x+2,p.y+9,2,3,a.accent);}
  }
  if(s.mode==='choose'){
    const p=SPOTS[s.target],bob=reduce?0:Math.round(Math.sin(t*4));
    box(g,p.x-2,p.y-22+bob,5,2,'#fff5cd');box(g,p.x-1,p.y-20+bob,3,2,'#fff5cd');dot(g,p.x,p.y-18+bob,'#fff5cd');
    for(let i=0;i<3;i++)paw(g,Math.round((s.friend.x+p.x)/2)+i*2,p.y+16-i*3,'#eadfb1');
  }
  const actors=[{p:s.pet,pet},{p:s.friend,pet:friend}].sort((a,b)=>a.p.y-b.p.y);
  for(const a of actors)dog(g,a.p,a.pet,t);
  if((reply&&!s.found[s.target]&&s.mode!=='done')||(!reply&&s.mode==='celebrate')){
    const p=s.pet,dir=p.dir==='left'?-1:1;drawItem(g,a.item,p.x+dir*16,p.y-(p.pose==='sniff'?15:20));
  }
  if(s.mode==='celebrate'||s.mode==='done'){
    for(const p of [s.pet,s.friend]){const k=reduce?0:Math.round(Math.sin(t*4+p.x)*2);sparkle(g,p.x-6,p.y-40+k,'#fff0ba');sparkle(g,p.x+10,p.y-34-k,'#f4d493');}
  }
}

export function mountDuet(root,{pet={},friend={},theme=0,pattern=0,reduce=false,signal=()=>{},finish=()=>{},reply=false}={}){
  theme=index(theme,2);const a=THEMES[theme],quiet=typeof reduce==='function'?()=>Boolean(reduce()):()=>Boolean(reduce);
  const round=duetRound(pattern,{reduce:quiet});let live=true,finished=false,raf=0,last=null,note='';
  const petName=typeof pet.name==='string'&&pet.name.trim()?pet.name:'你的小狗';
  const friendName=typeof friend.name==='string'&&friend.name.trim()?friend.name:'小伙伴';
  root.innerHTML='<section class="duetGame"><div class="duetTop"><span class="duetTitle"></span><b class="duetProgress"></b></div><p class="duetPartners"></p><canvas class="duetCanvas" width="336" height="232" tabindex="0" role="img"></canvas><p class="duetMessage" role="status" aria-live="polite" aria-atomic="true"></p><div class="duetChoices" role="group" aria-label="跟着小伙伴的提示选位置"><button type="button" class="duetChoice" data-duet="0"><span class="duetSide">左边</span><span class="duetAction"></span></button><button type="button" class="duetChoice" data-duet="1"><span class="duetSide">中间</span><span class="duetAction"></span></button><button type="button" class="duetChoice" data-duet="2"><span class="duetSide">右边</span><span class="duetAction"></span></button></div><p class="duetHint">等小伙伴闻一闻，再点亮起来的位置。慢慢来就好。</p></section>';
  const canvas=root.querySelector('canvas'),g=canvas.getContext('2d'),message=root.querySelector('.duetMessage'),progress=root.querySelector('.duetProgress'),buttons=[...root.querySelectorAll('.duetChoice')];
  root.querySelector('.duetTitle').textContent=reply?a.reply:a.title;
  root.querySelector('.duetPartners').textContent=`${petName} ＋ ${friendName}`;
  if(g){g.imageSmoothingEnabled=false;g.setTransform(2,0,0,2,0,0);}
  const listeners=[];
  function on(el,type,fn){el.addEventListener(type,fn);listeners.push(()=>el.removeEventListener(type,fn));}
  function cue(){if(!live)return;const s=round.state();progress.textContent=`${s.count} / 3`;progress.setAttribute('aria-label',`一起完成 ${s.count} 次，共 3 次`);
    const action=reply?a.give:a.verb,target=SIDE[s.target];
    message.textContent=note||(s.mode==='sniff'?`${friendName}在闻一闻，${petName}等着一起去。`:s.mode==='choose'?`${friendName}指着${target}！点${target}，让${petName}${action}。`:s.mode==='fetch'?`${petName}过去了，${friendName}在旁边等它。`:s.mode==='done'?`三次都一起完成啦！两条尾巴摇成一对。`:`找到了！两只小狗一起摇尾巴。`);
    canvas.setAttribute('aria-label',message.textContent+' 可点画面中的位置，也可使用下面的左边、中间、右边按钮，或键盘 1、2、3。');
    buttons.forEach((b,i)=>{const active=s.mode==='choose'&&i===s.target,done=s.found[i];b.disabled=s.mode!=='choose'||done;b.classList.toggle('is-cued',active);b.classList.toggle('is-found',done);b.setAttribute('aria-label',`${SIDE[i]}，${done?'已完成':active?'小伙伴指着这里，'+action:reply?a.place:a.name}`);b.setAttribute('aria-current',active?'true':'false');b.querySelector('.duetAction').textContent=done?'完成了':active?'点这里':reply?a.place:a.name;});
  }
  function draw(){if(live&&g)drawDuet(g,round.state(),{pet,friend,theme,reply,reduce:quiet()});}
  function feedback(kind){if(typeof signal==='function')signal(kind);}
  function events(list){for(const e of list){if(!live)return;note='';if(e.type==='clue')feedback('sniff');if(e.type==='found'){feedback('happy');note=reply?['放好了！小伙伴开心地靠过来。','又放好一个，两条尾巴一起摇。','全都送到啦！你们配合得真好。'][e.count-1]:['找到第一份啦！小伙伴来碰了碰鼻尖。','又找到一份，两条尾巴一起摇。','三份都找到啦！一起带回去。'][e.count-1];}cue();if(e.type==='done'&&!finished&&live){finished=true;feedback('happy');finish({misses:e.misses});}}}
  function choose(i){if(!live)return;const e=round.choose(i);if(e.type==='wait')return;if(e.type==='retry'){note=`这边还没有。${friendName}正指着${SIDE[e.target]}，再试一下就好。`;feedback('soft');}else{note='';feedback('paw');}cue();draw();}
  buttons.forEach((b,i)=>on(b,'click',()=>choose(i)));
  on(canvas,'pointerup',e=>{if(e.button!==undefined&&e.button!==0)return;const r=canvas.getBoundingClientRect();if(!r.width||!r.height)return;const x=(e.clientX-r.left)*W/r.width,y=(e.clientY-r.top)*H/r.height;const n=SPOTS.findIndex(p=>Math.abs(p.x-x)<=23&&Math.abs(p.y+3-y)<=23);if(n>=0){e.preventDefault();choose(n);}});
  on(root,'keydown',e=>{const target=e.target;if(target&&['INPUT','TEXTAREA','SELECT'].includes(target.tagName))return;const i={'1':0,'2':1,'3':2,ArrowLeft:0,ArrowUp:1,ArrowRight:2}[e.key];if(i!==undefined&&!e.repeat){e.preventDefault();choose(i);}else if(target===canvas&&(e.key==='Enter'||e.key===' ')&&!e.repeat){e.preventDefault();choose(round.state().target);}});
  function tick(now){if(!live)return;const dt=last===null?0:Math.max(0,Math.min(.1,(now-last)/1000));last=now;events(round.step(dt));draw();if(live&&!finished)raf=requestAnimationFrame(tick);}
  cue();draw();raf=requestAnimationFrame(tick);
  return ()=>{if(!live)return;live=false;cancelAnimationFrame(raf);for(const off of listeners)off();};
}
