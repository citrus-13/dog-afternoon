import {drawDog} from './town-dogs.js?v=release10';

const clamp=(v,lo,hi)=>Math.max(lo,Math.min(v,hi));
const nest=Object.freeze({x:.86,y:.17});
const seeds=[{x:.29,y:.40,p:.3},{x:.64,y:.73,p:2.4},{x:.65,y:.19,p:4.7}];
const distance=(a,b)=>Math.hypot(a.x-b.x,(a.y-b.y)*.72);
const freeLights=t=>seeds.map(({x,y,p},id)=>({id,x:x+Math.sin(t*.57+p)*.037,y:y+Math.sin(t*.76+p)*.052}));

// Positions are relative to the meadow, so a resize cannot move the goal or
// lose a firefly. No wall clock, countdown, score penalty or random reroll.
export function lightsRound(){
  let time=0,dog={x:.22,y:.85},target=null,steering={x:0,y:0},caught=[],won=false,moving=false,dir='right';
  function guide(point){
    if(won||!Number.isFinite(point?.x)||!Number.isFinite(point?.y))return false;
    target={kind:'point',x:clamp(point.x,.02,.98),y:clamp(point.y,.03,.98)};
    steering={x:0,y:0};return true;
  }
  function assist(){
    if(won)return false;
    const id=seeds.findIndex((_,i)=>!caught.includes(i));
    target=id<0?{kind:'home',...nest}:{kind:'fly',id};
    steering={x:0,y:0};return true;
  }
  function steer(x,y){
    if(won||!Number.isFinite(x)||!Number.isFinite(y))return false;
    steering={x:clamp(x,-1,1),y:clamp(y,-1,1)};
    if(x||y)target=null;
    return true;
  }
  function destination(){
    if(target?.kind==='fly')return freeLights(time)[target.id];
    return target;
  }
  function step(dt){
    const events=[];
    if(!Number.isFinite(dt)||dt<=0)return events;
    // Background tab resumes never teleport the dog across the meadow.
    let remaining=Math.min(dt,.25);
    while(remaining>1e-8){
      const d=Math.min(remaining,1/30);remaining-=d;time+=d;
      if(won){moving=false;continue;}
      const to=destination();
      let dx=steering.x,dy=steering.y/.72;
      const manual=Boolean(dx||dy);
      if(!manual&&to){dx=to.x-dog.x;dy=to.y-dog.y;}
      const span=Math.hypot(dx,dy*.72),amount=Math.min(span,.34*d);
      moving=span>.006;
      if(moving){
        dog={x:clamp(dog.x+dx/span*amount,.02,.98),y:clamp(dog.y+dy/span*amount,.03,.98)};
        dir=Math.abs(dx)>Math.abs(dy)*.8?(dx<0?'left':'right'):(dy<0?'up':'down');
      }
      for(const fly of freeLights(time)){
        if(!caught.includes(fly.id)&&distance(dog,fly)<.079){
          caught.push(fly.id);events.push({type:'caught',id:fly.id,count:caught.length});
          if(target?.kind==='fly'&&target.id===fly.id)target=null;
        }
      }
      if(caught.length===3&&distance(dog,nest)<.09){
        won=true;moving=false;target=null;events.push({type:'won'});
      }
    }
    return events;
  }
  function state(){
    const to=destination();
    const ahead=steering.x||steering.y?{x:clamp(dog.x+steering.x*.13,.02,.98),y:clamp(dog.y+steering.y*.13,.03,.98)}:dog;
    return {time,dog:{...dog},home:{...nest},lantern:{...(to||ahead)},target:target?{...target}:null,
      caught:[...caught],fireflies:freeLights(time).map(f=>({...f,caught:caught.includes(f.id)})),won,moving,dir};
  }
  return {guide,assist,steer,step,state};
}

const palettes={
  gold:{sky:['#20243f','#4b4468','#957286','#dcac93'],star:'#fff0c8',moon:'#ffe0ad',
    distant:'#665d7f',far:'#4f6070',hill:'#394d59',ground:'#293f42',grass:'#456056',deep:'#172e35',
    blade:'#75987b',flower:'#e9a5a4',light:'#ffdb83',core:'#fff6c9',roof:'#bf7f78',stripe:'#8c687c',water:'#828b9e'},
  blue:{sky:['#19213d','#354b6c','#7189a2','#b1bec4'],star:'#d8f8ef',moon:'#e4f6ed',
    distant:'#62788e',far:'#435f70',hill:'#304d5b',ground:'#243e47',grass:'#3e6062',deep:'#152f3c',
    blade:'#7ca8a3',flower:'#bcaee6',light:'#adf4e3',core:'#edfff5',roof:'#7b94a6',stripe:'#577d91',water:'#739dac'}
};
function rect(g,x,y,w,h,color){g.fillStyle=color;g.fillRect(Math.round(x),Math.round(y),Math.max(1,Math.round(w)),Math.max(1,Math.round(h)));}
function ellipse(g,x,y,rx,ry,color){
  for(let j=-Math.round(ry);j<=ry;j++){
    const half=Math.round(rx*Math.sqrt(Math.max(0,1-j*j/((ry+.5)**2))));
    rect(g,x-half,y+j,2*half+1,1,color);
  }
}
function glow(g,x,y,r,color,strength=1){
  const before=g.globalAlpha;
  for(let i=4;i>0;i--){g.globalAlpha=before*strength*(.015+(5-i)*.012);ellipse(g,x,y,r*i/4,r*i/4,color);}
  g.globalAlpha=before;
}
function star(g,x,y,size,color){rect(g,x-size,y,size*2+1,1,color);rect(g,x,y-size,1,size*2+1,color);}
function seeded(seed){return ()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};}
function blend(a,b,t){return '#'+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-t)+parseInt(b.slice(i,i+2),16)*t).toString(16).padStart(2,'0')).join('');}
function hill(g,w,horizon,height,color,phase){
  for(let x=0;x<w;x+=3){const y=horizon+Math.sin(x/w*8+phase)*height+Math.sin(x/w*17+phase)*height*.2;rect(g,x,y,3,5000,color);}
}
function flower(g,x,y,color,p){
  rect(g,x,y-5,1,6,p.grass);rect(g,x-2,y-2,2,1,p.blade);
  rect(g,x-1,y-7,3,3,color);rect(g,x,y-6,1,1,p.core);
}
function lighthouse(g,x,y,p,lit,time){
  ellipse(g,x,y+3,34,8,'#122c3a55');
  rect(g,x-26,y-3,52,5,'#8e8992');rect(g,x-22,y-6,44,4,'#b5a9a8');
  for(let i=0;i<60;i+=3){
    const half=14-i*.075;
    rect(g,x-half,y-8-i,half*2,3,(Math.floor(i/14)%2)?p.stripe:'#d9c9b7');
    rect(g,x+half-5,y-8-i,5,3,(Math.floor(i/14)%2)?'#526576':'#9d9c9c');
  }
  rect(g,x-5,y-23,9,16,'#3b4454');rect(g,x-4,y-22,5,15,'#596174');rect(g,x+1,y-16,1,2,p.light);
  rect(g,x-3,y-51,5,8,'#445166');rect(g,x-2,y-50,3,6,p.light);
  rect(g,x-19,y-70,38,5,'#46475a');rect(g,x-15,y-89,30,19,'#4b5368');
  rect(g,x-12,y-86,24,14,lit?p.core:'#c8ab88');
  rect(g,x-10,y-84,7,10,lit?'#fffef1':'#dbc6a0');
  rect(g,x-1,y-87,2,17,'#5d6779');rect(g,x+12,y-87,2,17,'#616173');
  rect(g,x-18,y-92,36,4,p.roof);rect(g,x-13,y-96,26,4,p.roof);rect(g,x-7,y-100,14,4,p.roof);
  rect(g,x-1,y-108,2,8,'#d9c9b7');star(g,x,y-109,2,p.light);
  rect(g,x-21,y-76,42,2,'#b9a5a1');
  for(let i=-20;i<=20;i+=8)rect(g,x+i,y-77,1,7,'#b9a5a1');
  if(lit){glow(g,x,y-79,48,p.light,.8+.15*Math.sin(time*1.6));star(g,x,y-79,4,p.core);}
}

// The controller owns its UI; the host owns navigation and the story reward.
export function lights({root,get,signal=()=>{},finish=()=>{},exit=()=>{}}){
  root.innerHTML=`
    <canvas class="lightsCanvas" tabindex="0" role="application" aria-label="萤火草地。方向键或 W A S D 移动小狗，空格寻找下一束光。" aria-describedby="lightsInstructions"></canvas>
    <header class="lightsHeader">
      <button class="lightsBack" type="button" aria-label="离开草地，回到小镇"><span aria-hidden="true">‹</span></button>
      <div class="lightsHeading"><h2>萤火草地</h2></div>
      <div class="lightsProgress" aria-label="已找到 0 束萤火，共 3 束"><span class="lightsStars" aria-hidden="true"><i></i><i></i><i></i></span><b>0 / 3</b></div>
    </header>
    <section class="lightsEnding" hidden aria-labelledby="lightsEndingTitle">
      <span class="lightsEndStars" aria-hidden="true">✦ · ✦ · ✦</span>
      <h3 id="lightsEndingTitle">萤火到岸啦</h3>
      <p>3 束萤火，都平安到岸了。</p>
      <div><button class="lightsReplay" type="button">再散一会儿步</button><button class="lightsHome" type="button">回到小镇 <span aria-hidden="true">↗</span></button></div>
    </section>
    <footer class="lightsFooter">
      <p class="lightsMessage" role="status" aria-live="polite" aria-atomic="true">拖动灯光，带小狗找萤火</p>
      <button class="lightsAssist" type="button"><span class="lightsAssistIcon" aria-hidden="true">✧</span><span class="lightsAssistText">带我去找一束光</span><span aria-hidden="true">→</span></button>
      <p id="lightsInstructions">点按或拖动灯光；方向键或 W A S D 移动；空格寻找下一束光。也可以使用下方的带路按钮。</p>
    </footer>`;
  const canvas=root.querySelector('canvas'),g=canvas.getContext('2d',{alpha:false});
  const header=root.querySelector('.lightsHeader'),footer=root.querySelector('.lightsFooter');
  const progress=root.querySelector('.lightsProgress'),count=progress.querySelector('b'),dots=[...progress.querySelectorAll('i')];
  const message=root.querySelector('.lightsMessage'),assist=root.querySelector('.lightsAssist'),assistText=root.querySelector('.lightsAssistText');
  const ending=root.querySelector('.lightsEnding');
  const doc=root.ownerDocument||globalThis.document;
  const background=doc.createElement('canvas'),bg=background.getContext('2d',{alpha:false});
  const keys=new Set();
  let round=null,active=false,awarded=false,drag=null,pet={},p=palettes.gold,w=360,h=640,scale=1;
  let field={x:26,y:280,w:308,h:210},scenery=[],grass=[],lastFocus=null,reduced=false,theme='gold';
  const point=pt=>({x:field.x+pt.x*field.w,y:field.y+pt.y*field.h});
  const focus=node=>{try{node.focus({preventScroll:true});}catch{node.focus?.();}};

  function paintBackground(){
    background.width=w;background.height=h;bg.imageSmoothingEnabled=false;
    const horizon=field.y-29;
    for(let y=0;y<horizon+34;y+=3){const fraction=clamp(y/Math.max(1,horizon+34)*3,0,2.999),i=Math.floor(fraction);rect(bg,0,y,w,3,blend(p.sky[i],p.sky[i+1],fraction-i));}
    const rand=seeded(1819),moonX=w*.72,moonY=Math.max(88/scale,horizon*.36);
    glow(bg,moonX,moonY,40,p.moon,.55);ellipse(bg,moonX,moonY,14,14,p.moon);
    ellipse(bg,moonX+6,moonY-4,12,12,blend(p.sky[0],p.sky[1],clamp(moonY/horizon*3,0,1)));
    for(let i=0;i<6;i++){
      const x=rand()*w,y=horizon*(.25+rand()*.45);
      rect(bg,x,y,30+rand()*55,2,'#dfbdd217');rect(bg,x+9,y-2,21+rand()*30,2,'#dfbdd213');
    }
    hill(bg,w,horizon-20,12,p.distant,.5);hill(bg,w,horizon-4,12,p.far,2);hill(bg,w,horizon+12,14,p.hill,4);
    // Little sleeping windows across the valley, beyond the playable meadow.
    for(let i=0;i<6;i++){
      const x=w*(.04+i*.102),y=horizon+7+Math.sin(i)*6;
      rect(bg,x,y-10,15,12,'#40505f');rect(bg,x-2,y-12,19,3,'#696374');rect(bg,x+2,y-15,11,3,'#696374');
      rect(bg,x+3,y-6,3,3,i%2?p.light:'#9d8b8b');rect(bg,x+9,y-6,3,3,p.light);
    }
    for(let x=0;x<w;x+=3){const y=horizon+32+Math.sin(x/w*7)*9;rect(bg,x,y,3,h-y,p.ground);}
    // The path gently curves up to the lighthouse, in irregular pixel stones.
    for(let i=0;i<24;i++){
      const f=i/23,x=field.x+field.w*(.14+.72*f+.035*Math.sin(f*6)),y=field.y+field.h*(1.15-.98*f);
      ellipse(bg,x,y,11+(1-f)*10,3+(1-f)*2,'#7f807157');ellipse(bg,x-2,y-1,8+(1-f)*8,2,'#a4a18d22');
    }
    for(let i=0;i<Math.max(150,w*h/450);i++){
      const x=rand()*w,y=horizon+40+rand()*(h-horizon-40);
      rect(bg,x,y,1+Math.floor(rand()*3),1,rand()>.5?p.grass:'#516354');
      if(i%8===0)flower(bg,x,y,p.flower,p);
    }
    const home=point(nest);
    // A tiny keeper's fence and a patch of white flowers beside the tower.
    for(let i=0;i<5;i++){const x=home.x-59+i*8,y=home.y+12+i*1.1;rect(bg,x,y-14,3,17,'#809081');rect(bg,x,y-11,10,2,'#a3aa91');}
    for(let i=0;i<9;i++)flower(bg,home.x+23+rand()*24,home.y+8+rand()*15,i%3?p.core:p.flower,p);
    scenery=Array.from({length:34},()=>({x:rand()*w,y:24+rand()*Math.max(1,horizon-55),phase:rand()*7,size:rand()>.82?2:1}));
    grass=Array.from({length:Math.ceil(w/8)},(_,i)=>({x:i*8+rand()*6,y:h-7-rand()*18,size:9+rand()*16,phase:rand()*7}));
  }
  function resize(){
    if(!active)return;
    const box=root.getBoundingClientRect(),width=Math.max(1,box.width||globalThis.innerWidth||360),height=Math.max(1,box.height||globalThis.innerHeight||640);
    scale=Math.max(1,Math.min(width/360,height/600));
    w=canvas.width=Math.ceil(width/scale);h=canvas.height=Math.ceil(height/scale);g.imageSmoothingEnabled=false;
    const headerBottom=(header.getBoundingClientRect().bottom-box.top)/scale;
    const footerTop=(footer.getBoundingClientRect().top-box.top)/scale;
    const fieldTop=Math.max(headerBottom+78/scale,h*.43);
    const fieldBottom=Math.max(fieldTop+70,Math.min(h-78/scale,footerTop-20/scale));
    field={x:Math.max(24,(w-670)/2),y:fieldTop,w:Math.min(w-48,670),h:Math.min(260,fieldBottom-fieldTop)};
    paintBackground();render();
  }
  function reflect(announce){
    const s=round.state(),n=s.caught.length;
    count.textContent=n+' / 3';progress.setAttribute('aria-label','已找到 '+n+' 束萤火，共 3 束');
    dots.forEach((dot,i)=>dot.classList.toggle('is-caught',i<n));
    assistText.textContent=n===3?'一起把光送回灯塔':'带我去找'+(n?'下一':'一')+'束光';
    assist.hidden=s.won;ending.hidden=!s.won;root.classList.toggle('lightsWon',s.won);
    if(announce)message.textContent=announce;
  }
  function startRound(){
    round=lightsRound();awarded=false;keys.clear();drag=null;
    reflect('拖动灯光，带'+(pet.name||'哈娜')+'找萤火');resize();focus(canvas);
  }
  function enter(){
    const state=get?.()||{};
    theme=state.story?.route===1?'blue':'gold';p=palettes[theme];
    pet={...(state.life?.pet||{}),crown:state.life?.crown,scarf:state.scarf};
    lastFocus=doc.activeElement;reduced=Boolean(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
    root.dataset.theme=theme;root.hidden=false;active=true;startRound();
    globalThis.addEventListener?.('blur',releaseKeys);
  }
  function leave(){
    active=false;round=null;keys.clear();drag=null;root.hidden=true;
    globalThis.removeEventListener?.('blur',releaseKeys);
    if(lastFocus?.isConnected)focus(lastFocus);
  }
  function releaseKeys(){keys.clear();round?.steer(0,0);}
  function guideEvent(event){
    if(!active||round.state().won)return;
    const b=canvas.getBoundingClientRect();
    const x=(event.clientX-b.left)*w/Math.max(1,b.width),y=(event.clientY-b.top)*h/Math.max(1,b.height);
    keys.clear();round.guide({x:(x-field.x)/field.w,y:(y-field.y)/field.h});
  }
  canvas.addEventListener('pointerdown',event=>{
    if(event.button!==undefined&&event.button!==0)return;
    if(!active||round.state().won)return;
    event.preventDefault();drag=event.pointerId;canvas.setPointerCapture?.(drag);focus(canvas);guideEvent(event);
  });
  canvas.addEventListener('pointermove',event=>{if(drag!==null&&drag===event.pointerId)guideEvent(event);});
  const releasePointer=event=>{
    if(drag!==event.pointerId)return;
    if(canvas.hasPointerCapture?.(drag))canvas.releasePointerCapture?.(drag);
    drag=null;
  };
  canvas.addEventListener('pointerup',releasePointer);canvas.addEventListener('pointercancel',releasePointer);
  canvas.addEventListener('lostpointercapture',()=>{drag=null;});
  const keyName=event=>event.key?.toLowerCase();
  const movement=new Set(['arrowup','arrowdown','arrowleft','arrowright','w','a','s','d']);
  function direction(){
    round?.steer(Number(keys.has('arrowright')||keys.has('d'))-Number(keys.has('arrowleft')||keys.has('a')),
      Number(keys.has('arrowdown')||keys.has('s'))-Number(keys.has('arrowup')||keys.has('w')));
  }
  canvas.addEventListener('keydown',event=>{
    if(!active||event.altKey||event.metaKey||event.ctrlKey)return;
    const key=keyName(event);
    if(movement.has(key)){event.preventDefault();keys.add(key);direction();}
    else if((key===' '||key==='enter')&&!event.repeat){event.preventDefault();help();}
    else if(key==='escape'){event.preventDefault();exit();}
  });
  canvas.addEventListener('keyup',event=>{if(movement.has(keyName(event))){event.preventDefault();keys.delete(keyName(event));direction();}});
  canvas.addEventListener('blur',releaseKeys);
  function help(){
    if(!active||!round.assist())return;
    keys.clear();message.textContent=round.state().caught.length===3?'一起走到灯塔边':'跟上小狗，去找那束光';
  }
  assist.addEventListener('click',help);
  root.querySelector('.lightsBack').addEventListener('click',()=>exit());
  root.querySelector('.lightsHome').addEventListener('click',()=>exit(true));
  root.querySelector('.lightsReplay').addEventListener('click',()=>{if(active)startRound();});

  function render(){
    if(!active||!round)return;
    const s=round.state(),t=s.time*(reduced?.35:1),home=point(nest),dog=point(s.dog),lantern=point(s.lantern);
    g.globalAlpha=1;g.drawImage(background,0,0);
    for(const light of scenery){g.globalAlpha=.35+.4*(.5+.5*Math.sin(t*.8+light.phase));star(g,light.x,light.y,light.size,p.star);}
    g.globalAlpha=1;
    if(s.won){
      // Soft stepped beams stay behind the tower and the dog.
      for(let i=0;i<6;i++){
        g.globalAlpha=.018;const reach=Math.min(w,120+i*36);
        for(let x=-reach;x<=reach;x+=4){const spread=Math.abs(x)*(.045+i*.02);rect(g,home.x+x,home.y-79-spread,4,spread*2+1,p.light);}
      }
      g.globalAlpha=1;
    }
    lighthouse(g,home.x,home.y,p,s.won,t);
    if(s.caught.length===3&&!s.won){
      glow(g,home.x,home.y+1,31,p.light,.9);
      const alpha=g.globalAlpha;g.globalAlpha=.65+.2*Math.sin(t*2);star(g,home.x,home.y-119,4,p.core);g.globalAlpha=alpha;
      ellipse(g,home.x,home.y+2,22,6,'#efffd62b');
    }
    // A dotted thread makes the relationship between the lantern and dog clear.
    if(!s.won&&Math.hypot(lantern.x-dog.x,lantern.y-dog.y)>24){
      for(let i=1;i<7;i++){const f=i/7;g.globalAlpha=.12+.05*Math.sin(t*2-i);rect(g,dog.x+(lantern.x-dog.x)*f,dog.y-4+(lantern.y-dog.y)*f,2,1,p.light);}
      g.globalAlpha=1;
    }
    if(!s.won){
      glow(g,lantern.x,lantern.y-5,39+Math.sin(t*1.7)*3,p.light,.8);
      const pulse=16+Math.sin(t*2)*2;
      for(let i=0;i<12;i++){const a=i*Math.PI/6;g.globalAlpha=.3;rect(g,lantern.x+Math.cos(a)*pulse,lantern.y+Math.sin(a)*pulse*.37,2,1,p.core);}
      g.globalAlpha=1;star(g,lantern.x,lantern.y-11,3,p.core);rect(g,lantern.x-1,lantern.y-10,3,6,p.light);
    }
    for(const fly of s.fireflies.filter(f=>!f.caught)){
      const q=point(fly),pulse=.75+.2*Math.sin(t*3+fly.id*2);
      // Warm, six-pixel bodies remain distinct from the cool one-pixel stars,
      // including on the blue route and the smallest phone viewport.
      glow(g,q.x,q.y-13,28,'#ffd77a',pulse);
      for(let j=1;j<=3;j++){g.globalAlpha=.4/j;rect(g,q.x-4*j,q.y-13+Math.sin(t*2+j)*3,2,2,'#ffd77a');}
      g.globalAlpha=.8;rect(g,q.x-7,q.y-17,4,2,'#fff0b0');rect(g,q.x+3,q.y-17,4,2,'#fff0b0');
      g.globalAlpha=1;rect(g,q.x-3,q.y-16,6,6,'#ffd16a');rect(g,q.x-2,q.y-16,4,4,'#ffeaa0');rect(g,q.x-1,q.y-15,2,2,'#fff9d8');
      for(let j=0;j<3;j++){const a=t*.65+j*Math.PI*2/3;rect(g,q.x+Math.cos(a)*10,q.y-13+Math.sin(a)*8,2,2,'#ffdb83');}
    }
    glow(g,dog.x,dog.y-16,32+s.caught.length*4,p.light,.22+s.caught.length*.12);
    ellipse(g,dog.x,dog.y+2,19,5,'#11242e65');
    const dogScale=h<450?1.25:1.55;
    g.save();g.translate(Math.round(dog.x),Math.round(dog.y));g.scale(dogScale,dogScale);
    drawDog(g,pet.breed||'hana',0,0,{pet,scarf:pet.scarf,dir:s.won?'down':s.dir,pose:s.won?'happy':s.moving?'walk':'idle',time:t});g.restore();
    s.caught.forEach((id,i)=>{
      const a=t*1.1+i*Math.PI*2/3,r=s.won?29:22;
      const x=s.won?home.x+Math.cos(a)*r:dog.x+Math.cos(a)*r;
      const y=s.won?home.y-79+Math.sin(a)*13:dog.y-38+Math.sin(a)*10;
      glow(g,x,y,15,p.light,.8);star(g,x,y,2,p.core);
    });
    // Foreground blades frame the scene without covering any destination.
    for(const blade of grass){
      const lean=Math.round(Math.sin(t*.9+blade.phase)*2);
      rect(g,blade.x,blade.y-blade.size,2,blade.size,p.deep);
      rect(g,blade.x+lean,blade.y-blade.size,1,blade.size*.64,p.grass);
      rect(g,blade.x-3,blade.y-blade.size*.55,3,2,p.deep);
    }
    for(let i=0;i<7;i++){
      const x=(i*67+Math.sin(t*.3+i)*8+w)%w,y=h-22-((i*37)%57);
      g.globalAlpha=.35+.2*Math.sin(t+i);rect(g,x,y,1,1,p.light);
    }
    g.globalAlpha=1;
  }
  function frame(dt){
    if(!active||!round)return;
    const events=round.step(dt);
    for(const event of events){
      if(event.type==='caught'){
        signal('paw');reflect(event.count===3?'集齐啦，走到右上方的灯塔边':event.count+' 束萤火跟上来了');
      }else if(event.type==='won'&&!awarded){
        awarded=true;reflect('萤火到岸啦！');
        finish();
        if(active)focus(root.querySelector('.lightsHome'));
      }
    }
    render();
  }
  return {enter,leave,frame,resize,live:()=>active};
}
