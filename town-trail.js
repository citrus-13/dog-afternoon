import {drawDog} from './town-dogs.js?v=release10';

const W=320,H=240,origin={x:160,y:205};
const ends=[{x:49,y:144},{x:160,y:103},{x:271,y:144}];
const labels=['左边小巷','前面石桥','右边河岸'];
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));

// Every junction needs an actual choice. Neither waiting nor an animation can
// advance an unchosen junction, and a wrong turn keeps all earned progress.
export function trailRound(route=[0,2,1]){
  if(!Array.isArray(route)||route.length!==3)route=[0,2,1];
  const directions=Array.from({length:3},(_,i)=>Number.isInteger(route[i])&&route[i]>=0&&route[i]<3?route[i]:i);
  let stage=0,mode='waiting',elapsed=0,choice=null,time=0,misses=0;
  function choose(n){
    if(mode!=='waiting'||!Number.isInteger(n)||n<0||n>2)return false;
    choice=n;elapsed=0;mode=n===directions[stage]?'walking':'returning';if(mode==='returning')misses++;return true;
  }
  function step(dt){
    if(!Number.isFinite(dt)||dt<=0)return [];
    const d=Math.min(dt,.25);time+=d;
    if(mode==='waiting'||mode==='done')return [];
    elapsed+=d;
    if(elapsed<(mode==='walking'?1.55:1.35))return [];
    if(mode==='returning'){mode='waiting';choice=null;elapsed=0;return [{type:'retry'}];}
    stage++;choice=null;elapsed=0;mode=stage===3?'done':'waiting';
    return [{type:stage===3?'done':'arrived',stage}];
  }
  function state(){
    const direction=directions[Math.min(stage,2)],n=choice??direction,end=ends[n];
    const progress=mode==='walking'?clamp(elapsed/1.35,0,1):mode==='returning'?Math.sin(clamp(elapsed/1.35,0,1)*Math.PI)*.34:mode==='done'?1:0;
    return {stage,mode,time,elapsed,direction,choice,progress,misses,dog:{x:origin.x+(end.x-origin.x)*progress,y:origin.y+(end.y-origin.y)*progress}};
  }
  return {choose,step,state};
}

function rect(g,x,y,w,h,c){g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),Math.max(1,Math.round(w)),Math.max(1,Math.round(h)));}
function oval(g,x,y,rx,ry,c){for(let j=-ry;j<=ry;j++){const a=Math.round(rx*Math.sqrt(Math.max(0,1-j*j/((ry+.5)**2))));rect(g,x-a,y+j,a*2+1,1,c);}}
function line(g,a,b,width,color){const length=Math.hypot(b.x-a.x,b.y-a.y);for(let i=0;i<=length;i+=2){const t=i/length;rect(g,a.x+(b.x-a.x)*t-width/2,a.y+(b.y-a.y)*t-width/2,width,width,color);}}
function roof(g,x,y,w){
  for(let k=0;k<8;k++)rect(g,x-k*3,y+k*2,w+k*6,2,k%2?'#475d60':'#667b76');
  rect(g,x-24,y+16,w+48,3,'#334e52');rect(g,x-27,y+13,5,4,'#334e52');rect(g,x+w+22,y+13,5,4,'#334e52');
  for(let k=0;k<w;k+=9)rect(g,x+k,y+3,2,10,'#8a9b88');
}
function house(g,x,y,w,h,accent){
  rect(g,x,y,w,h,'#e6dcc0');rect(g,x+w-7,y,7,h,'#c7c7af');
  rect(g,x+4,y+h-5,w-8,5,'#929d8a');rect(g,x+9,y+16,12,15,'#596b60');rect(g,x+10,y+17,10,12,accent);
  rect(g,x+15,y+16,1,14,'#5e6755');rect(g,x+9,y+23,12,1,'#5e6755');
  rect(g,x+w-21,y+h-22,13,22,'#64776b');rect(g,x+w-18,y+h-19,7,18,'#8f9b7c');
  roof(g,x-2,y-14,w+4);
}
function willow(g,x,y,mirror=1){
  rect(g,x,y,5,76,'#665e45');rect(g,x+2,y,2,76,'#8a8159');
  for(let k=0;k<6;k++){
    const bx=x+mirror*(k*9-10),by=y+Math.abs(k-2)*3;
    oval(g,bx,by,17,7,k%2?'#78967a':'#5a836e');
    for(let j=0;j<4;j++)for(let q=0;q<7;q++)rect(g,bx+j*4-7+Math.sin(q*.8+j)*2,by+q*5,2,4,q%2?'#84a584':'#658d70');
  }
}
function lantern(g,x,y){rect(g,x,y-6,1,8,'#5b6354');rect(g,x-5,y+2,11,11,'#aa6651');rect(g,x-4,y+3,9,8,'#df9f70');rect(g,x-1,y+3,3,8,'#f3c793');rect(g,x-4,y+1,9,2,'#766849');rect(g,x,y+13,1,5,'#ad7557');}
function paw(g,x,y,c){rect(g,x-2,y,5,3,c);rect(g,x-3,y-3,2,2,c);rect(g,x,y-4,2,2,c);rect(g,x+3,y-2,2,2,c);}

export function drawTrail(g,s,{pet={},scarf,reduce=false,escort=false}={}){
  const t=reduce?0:s.time,stage=Math.min(s.stage,2);
  g.imageSmoothingEnabled=false;
  rect(g,0,0,W,H,'#e8e4cb');
  for(let y=0;y<69;y+=3)rect(g,0,y,W,3,['#bfced0','#cbd7d1','#d9dfd0'][Math.min(2,Math.floor(y/23))]);
  oval(g,250,27,13,12,'#f7efcf');
  for(let k=0;k<8;k++){const x=k*47-20;roof(g,x,50+(k%3)*6,35);rect(g,x,69,38,33,'#b3bfb0');}
  rect(g,0,105,W,135,'#719e97');
  for(let k=0;k<60;k++){const x=(k*71+Math.floor(t*4)*(k%2?1:-1)+640)%320,y=112+(k*29)%124;rect(g,x,y,6+k%14,1,k%3?'#8eb4a8':'#bad1b5');}
  for(let k=0;k<6;k++){rect(g,32+k*7,121+k*4,4,26-k*3,'#90b1a1');rect(g,252+k*4,120+k*3,2,15,'#a5bba4');}
  // The paths connect: a stone Y above a continuous waterway.
  for(let n=0;n<3;n++)line(g,origin,ends[n],36,'#7d8f80');
  for(let n=0;n<3;n++)line(g,{x:160,y:209},ends[n],29,'#c6c6a9');
  line(g,{x:160,y:240},origin,60,'#afb69d');line(g,{x:160,y:240},origin,54,'#d7d1b3');
  for(let n=0;n<3;n++)for(let k=1;k<7;k++){
    const p=k/7,x=160+(ends[n].x-160)*p,y=205+(ends[n].y-205)*p;
    rect(g,x-10,y,19,1,'#9da98f');rect(g,x+(k%2?1:-5),y-6,1,5,'#b0b79b');
  }
  // Low stone bridge rail; stepped silhouette and small warm moss marks.
  for(const x of [140,178]){rect(g,x,111,3,51,'#8a9b89');for(let y=111;y<158;y+=10){rect(g,x-1,y,5,3,'#d5d5b9');rect(g,x,y,2,6,'#bbc7aa');}}
  house(g,5,75,64,55,stage===1?'#e7b778':'#c3c39b');
  house(g,235,77,75,55,stage===2?'#f0c183':'#d6c6a0');
  house(g,119,63,80,40,stage===0?'#e6c286':'#c3c5a1');
  lantern(g,75,87);lantern(g,229,88);
  rect(g,129,84,59,13,'#6e7861');
  // Tiny landmark marks: bridge, willow, home. The UI supplies actual text.
  for(let x=136;x<183;x+=7)rect(g,x,89,4,3,'#e3cf9c');
  willow(g,14,65,1);willow(g,303,57,-1);
  for(let k=0;k<14;k++){const x=k<7?k*15:235+(k-7)*13,y=158+(k%3)*8;rect(g,x,y,2,6,'#527d66');rect(g,x-2,y-2,5,3,k%3?'#b4c29b':'#decda3');}
  // Three equal route markers are touch targets, never a highlighted answer.
  ends.forEach((p,n)=>{
    const x=p.x,y=p.y+13;oval(g,x,y,13,6,'#f2e7c7');
    const c='#5e7566';
    if(n===1){rect(g,x-1,y-4,3,9,c);rect(g,x-3,y-2,7,2,c);rect(g,x-2,y-3,5,1,c);}
    else {rect(g,x-5,y-1,11,3,c);rect(g,x+(n===0?-5:3),y-3,3,7,c);rect(g,x+(n===0?-7:5),y-1,2,3,c);}
  });
  const n=s.choice??s.direction,back=s.mode==='returning'&&s.elapsed>.675;
  let dir=n===0?'left':n===2?'right':'up';if(back)dir=n===0?'right':n===2?'left':'down';
  const moving=s.mode==='walking'||(s.mode==='returning'&&(s.elapsed<.43||s.elapsed>.89));
  const pose=s.mode==='done'?'happy':moving?'walk':'sniff';
  const dog=s.mode==='done'?ends[s.direction]:s.dog;
  if(escort){
    const puppy={x:160+(dog.x-160)*.76+(n===0?1:-1)*19*(1-s.progress),y:228+(dog.y-205)*.76};
    oval(g,puppy.x,puppy.y,10,3,'#8e9c81');g.save();g.translate(Math.round(puppy.x),Math.round(puppy.y));g.scale(.66,.66);
    drawDog(g,'corgi',0,0,{dir,pose:moving?'walk':'idle',time:t,scarf:'hana',pet:{breed:'corgi',colors:['#e9c897','#b98b60','#fff0cd']}});g.restore();
  }
  oval(g,dog.x,dog.y+1,17,4,'#879c82');
  drawDog(g,pet.breed||'hana',dog.x,dog.y,{pet,scarf:scarf||pet.scarf,dir,pose,time:t,look:n-1,lean:n-1});
  if(s.mode==='done'&&s.misses===0)for(let k=0;k<3;k++){
    const x=dog.x+(k-1)*23,y=dog.y-38-(k===1?10:0),a=reduce?2:2+Math.floor((Math.sin(t*3+k)+1)/2);
    rect(g,x-a,y,a*2+1,1,'#e6b959');rect(g,x,y-a,1,a*2+1,'#e6b959');rect(g,x,y,1,1,'#fff6cd');
  }
  // Nose-height scent wisps make the head orientation readable at phone scale.
  if(s.mode==='waiting')for(let k=0;k<3;k++){
    const sign=n===0?-1:n===2?1:0,x=dog.x+sign*(24+k*9),y=dog.y-23-(n===1?10+k*8:0)+Math.round(Math.sin(t*2+k)*2);
    rect(g,x,y,3,1,'#f5ecd0');rect(g,x+1,y-1,1,3,'#f5ecd0');
  }
  if(s.mode==='walking')for(let k=1;k<4;k++){const p=Math.max(0,s.progress-k*.1);paw(g,160+(ends[n].x-160)*p,205+(ends[n].y-205)*p,'#9ba88d');}
}

export function mountTrail(root,{pet={},scarf,reduce=false,signal=()=>{},finish=()=>{},escort=false,route}={}){
  let alive=true,finished=false,frame=0,last=null;
  const quiet=typeof reduce==='function'?()=>Boolean(reduce()):()=>Boolean(reduce);
  const round=trailRound(Array.isArray(route)&&route.length===3?route:escort?[2,0,1]:[0,2,1]);
  root.innerHTML='<section class="trailGame"><div class="trailTop"><span class="trailPlace"></span><span class="trailProgress" aria-label="路程">● ○ ○</span></div><canvas class="trailCanvas" width="320" height="240" tabindex="0" role="img"></canvas><p class="trailMessage" role="status" aria-live="polite"></p><p class="trailPerfect" hidden></p><div class="trailChoices" role="group" aria-label="选择前行方向"><button type="button" class="trailChoice" data-trail="0"><b aria-hidden="true">↖</b>左边</button><button type="button" class="trailChoice" data-trail="1"><b aria-hidden="true">↑</b>向前</button><button type="button" class="trailChoice" data-trail="2"><b aria-hidden="true">↗</b>右边</button></div><p class="trailNote">看耳朵，跟着鼻尖走 · 方向键也可以</p></section>';
  const canvas=root.querySelector('canvas'),g=canvas.getContext('2d'),message=root.querySelector('.trailMessage'),place=root.querySelector('.trailPlace'),progress=root.querySelector('.trailProgress'),perfect=root.querySelector('.trailPerfect'),buttons=[...root.querySelectorAll('.trailChoice')];
  const places=escort?['接到小伙伴','沿着河岸','家就在前面']:['第一次出门','柳荫小渡口','走过青石桥'];
  function update(note){
    const s=round.state();place.textContent=s.mode==='done'?(escort?'一起到家了':'自己走到啦'):places[Math.min(s.stage,2)];
    progress.textContent=Array.from({length:3},(_,i)=>i<s.stage?'●':'○').join(' ');progress.setAttribute('aria-label',`已走过 ${s.stage} 个路口，共 3 个`);
    message.textContent=note||(s.mode==='done'?(escort?'小伙伴安心地跟你回家了。':'原来，我也可以自己认路。'):escort?'小伙伴在后面等你带路。':'耳朵转过去了，鼻尖也跟着动……');
    perfect.hidden=s.mode!=='done'||s.misses!==0;
    perfect.textContent=escort?'✦ 一次认准 · 小小领路员':'✦ 一次认准 · 勇敢第一步';
    if(!perfect.hidden)message.textContent+=' 三次都认对了！';
    canvas.setAttribute('aria-label',s.mode==='done'?'已走过三个路口':`第 ${s.stage+1} 个路口。小狗朝${labels[s.direction]}转头，鼻尖正在闻气味。选择同一方向。`);
    buttons.forEach(b=>b.disabled=s.mode!=='waiting');
  }
  function draw(){if(alive&&g)drawTrail(g,round.state(),{pet,scarf,reduce:quiet(),escort});}
  function complete(events){for(const e of events){
    if(e.type==='retry')update('它转身来接你了。试试'+labels[round.state().direction]+'。');
    else if(e.type==='arrived'){signal('soft');update(escort?'小伙伴跟上来了。继续带它走吧。':'认得这条路了，再走一小段。');}
    else if(e.type==='done'){update();if(!finished&&alive){finished=true;signal('happy');finish({misses:round.state().misses});}}
  }}
  function choose(n){
    if(!alive||!round.choose(n))return;
    const s=round.state();update(s.mode==='walking'?(escort?'跟紧我，我们一起走。':'就是这边，出发！'):'先去闻一闻……');
    // Reduced motion still requires each separate user choice, but omits travel.
    if(quiet())for(let k=0;k<7;k++){if(!alive)break;complete(round.step(.25));}
    draw();
  }
  const clicks=buttons.map((b,n)=>{const fn=()=>choose(n);b.addEventListener('click',fn);return fn;});
  function pointer(e){
    if(e.button!==undefined&&e.button!==0)return;
    const r=canvas.getBoundingClientRect();if(!r.width||!r.height)return;
    const p={x:(e.clientX-r.left)*W/r.width,y:(e.clientY-r.top)*H/r.height};
    const n=ends.findIndex(q=>Math.hypot(p.x-q.x,p.y-(q.y+9))<40);if(n>=0){e.preventDefault();choose(n);}
  }
  function key(e){const n={ArrowLeft:0,ArrowUp:1,ArrowRight:2,'1':0,'2':1,'3':2}[e.key];if(n!==undefined&&!e.repeat){e.preventDefault();choose(n);}}
  canvas.addEventListener('pointerup',pointer);root.addEventListener('keydown',key);
  function tick(now){if(!alive)return;const dt=last===null?0:Math.min((now-last)/1000,.1);last=now;complete(round.step(dt));draw();if(alive)frame=requestAnimationFrame(tick);}
  update();draw();frame=requestAnimationFrame(tick);
  return ()=>{if(!alive)return;alive=false;cancelAnimationFrame(frame);canvas.removeEventListener('pointerup',pointer);root.removeEventListener('keydown',key);buttons.forEach((b,n)=>b.removeEventListener('click',clicks[n]));};
}
