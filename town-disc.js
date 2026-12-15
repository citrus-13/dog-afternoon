import {drawDog} from './town-dogs.js?v=release10';

const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const HOME={x:49,y:125},HAND={x:18,y:118};
const LANES=[{x:112,y:125,name:'左'},{x:158,y:116,name:'中'},{x:202,y:106,name:'右'}];
const EPS=1e-8;
const rect=(g,x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));};
function oval(g,x,y,rx,ry,c){for(let j=-ry;j<=ry;j++){const w=Math.round(rx*Math.sqrt(Math.max(0,1-j*j/(ry*ry))));rect(g,x-w,y+j,w*2+1,1,c);}}
function ring(g,x,y,rx,ry,c,inside){oval(g,x,y,rx,ry,c);oval(g,x,y,Math.max(1,rx-2),Math.max(1,ry-1),inside);}
function disc(g,x,y){oval(g,x,y,8,2,'#ac593c');oval(g,x,y-1,8,2,'#f5cb6b');rect(g,x-4,y-2,7,1,'#fff0b0');}
function leaf(g,x,y,c,flip=0){rect(g,x,y,4,2,c);rect(g,x+1,y-1,2,4,c);rect(g,x+(flip?3:0),y+2,1,2,'#967149');}

// Inputs use native 240 × 152 coordinates. A release throws; a new press jumps.
// Aim assistance compensates wind, but still requires choosing this round's lane
// and timing one jump. Waiting in the ready phase never costs points or a try.
export function discGame({pet,scarf,level=0,seed=0,reduced=false,signal,training={skill:0,flank:0}}={}){
  level=Number.isFinite(level)?clamp(Math.floor(level),0,2):0;
  seed=Number.isFinite(seed)?Math.trunc(seed)>>>0:0;
  const skill=Number.isFinite(training?.skill)?clamp(Math.floor(training.skill),0,2):0;
  const seedPhase=(seed%997)/997*Math.PI*2;
  let phase='ready',elapsed=0,time=0,count=0,misses=0,attempt=0,streak=0,held=false;
  let aim={x:158,y:116},target={...aim},dog={...HOME},chase={...HOME};
  let flightTime=0,jumpAt=null,feedback=0,result='',reason='';
  let settleFor=0,landWait=0,from={...HOME};
  let sidestep=0,stepProgress=0,called=false,callFor=0;
  const notify=kind=>{if(typeof signal==='function')signal(kind);};
  function makeRound(){
    const lane=(seed%3+attempt)%3,catchAt=[2.25,1.95,1.7][level]-count*.08;
    const jumpDuration=[.98,.82,.68][level]-count*.025;
    return {lane,goal:LANES[lane],catchAt,jumpDuration,
      wind:Math.sin(seedPhase+attempt*1.7+.6)*[4,9,14][level],
      rx:[18,14,10][level]-count,ry:[7,6,5][level]-count*.35,
      open:catchAt-jumpDuration*.78,close:catchAt-jumpDuration*.22};
  }
  let round=makeRound();
  const landing=p=>({x:clamp(p.x+round.wind,88,220),y:clamp(p.y,101,132)});
  const inLane=p=>((p.x-round.goal.x)/round.rx)**2+((p.y-round.goal.y)/round.ry)**2<=1+EPS;
  const reachable=()=>inLane({x:target.x-sidestep*stepProgress,y:target.y});
  function readThrow(){
    // Keep the original ellipse. A practiced dog can shift its reach sideways
    // by at most six native pixels; wrong lanes and vertical misses stay misses.
    if(skill<2||inLane(target))return 0;
    const dy=(target.y-round.goal.y)/round.ry;
    if(Math.abs(dy)>=1)return 0;
    const edge=round.rx*Math.sqrt(1-dy*dy);
    const dx=target.x-clamp(target.x,round.goal.x-edge,round.goal.x+edge);
    return Math.abs(dx)<=6+EPS?dx:0;
  }
  const inWindow=()=>flightTime>=round.open-EPS&&flightTime<=round.close+EPS;
  const arc=(p,q)=>({x:HAND.x+(p.x-HAND.x)*q,y:HAND.y+(p.y-31-HAND.y)*q-Math.sin(q*Math.PI)*29});
  const jumpHeight=()=>jumpAt===null?0:Math.sin(clamp((flightTime-jumpAt)/round.jumpDuration,0,1)*Math.PI)*14;
  const valid=(x,y)=>Number.isFinite(x)&&Number.isFinite(y);
  const setAim=(x,y)=>{aim={x:clamp(x,88,220),y:clamp(y,101,132)};};
  function input(kind,x,y){
    if(kind==='cancel'){held=false;return;}
    if(!valid(x,y)){if(kind==='up')held=false;return;}
    if(phase==='ready'){
      if(kind==='down'){held=true;reason='';setAim(x,y);}
      else if(kind==='move'&&held)setAim(x,y);
      else if(kind==='up'&&held){
        held=false;setAim(x,y);target=landing(aim);
        sidestep=readThrow();stepProgress=0;called=false;callFor=0;
        const destination=sidestep?{x:target.x-sidestep,y:target.y}:inLane(target)?target:round.goal;
        chase={x:destination.x-15,y:destination.y};
        elapsed=0;flightTime=0;jumpAt=null;result='';phase='flight';notify('sniff');
      }
    }else if(phase==='flight'&&kind==='down'&&jumpAt===null){
      // Exactly one take-off per throw: repeated presses cannot renew airtime.
      jumpAt=flightTime;
    }
  }
  function resolveCatch(){
    if(!reachable())reason='投偏了：白圈要落进金圈。';
    else if(jumpAt===null)reason='错过起跳：靠近时再点一下。';
    else if(jumpAt<round.open-EPS)reason='跳早了：等飞盘靠近再点。';
    else if(jumpAt>round.close+EPS)reason='跳晚了：还没够到飞盘。';
    else reason='';
    elapsed=0;flightTime=round.catchAt;from={...dog};
    landWait=Math.max(.24,jumpAt===null?0:jumpAt+round.jumpDuration-round.catchAt);
    if(reason){
      misses++;streak++;result='miss';phase='miss';
      settleFor=landWait+Math.hypot(target.x-15-dog.x,target.y-dog.y)/200;
      notify('brush');
    }else{
      count++;streak=0;result='catch';phase='land';feedback=.8;settleFor=landWait;
      notify(count===3?'found':'paw');
    }
  }
  function returnHome(){phase='return';elapsed=0;from={...dog};}
  function update(dt){
    if(!Number.isFinite(dt)||dt<=0)return;
    dt=Math.min(dt,.1);time+=dt;feedback=Math.max(0,feedback-dt);callFor=Math.max(0,callFor-dt);
    if(phase==='ready'||phase==='done')return;
    elapsed+=dt;
    if(phase==='flight'){
      flightTime=Math.min(elapsed,round.catchAt);
      const run=clamp(flightTime/(round.catchAt*.96),0,1);
      stepProgress=clamp((flightTime-round.catchAt*.42)/.26,0,1);
      dog={x:HOME.x+(chase.x-HOME.x)*run+sidestep*stepProgress,y:HOME.y+(chase.y-HOME.y)*run};
      if(skill>0&&!called&&jumpAt===null&&reachable()&&flightTime>=round.open-.18&&flightTime<=round.close){
        called=true;callFor=.34;notify('bark');
      }
      if(elapsed>=round.catchAt-EPS)resolveCatch();
    }else if(phase==='land'||phase==='miss'){
      flightTime=round.catchAt+elapsed;
      if(phase==='miss'){
        const q=clamp((elapsed-landWait)/Math.max(.01,settleFor-landWait),0,1);
        dog={x:from.x+(target.x-15-from.x)*q,y:from.y+(target.y-from.y)*q};
      }
      if(elapsed>=settleFor-EPS){
        if(count===3){phase='done';elapsed=0;}
        else returnHome();
      }
    }else if(phase==='return'){
      const q=clamp(elapsed/.62,0,1),ease=q*q*(3-2*q);
      dog={x:from.x+(HOME.x-from.x)*ease,y:from.y+(HOME.y-from.y)*ease};
      if(q===1){
        phase='ready';elapsed=0;flightTime=0;jumpAt=null;dog={...HOME};
        sidestep=0;stepProgress=0;callFor=0;
        attempt++;round=makeRound();aim={x:158,y:116};
      }
    }
  }
  function draw(g){
    const t=reduced?0:time;
    rect(g,0,0,240,152,'#e8c99a');rect(g,0,0,240,34,'#dfc8b0');
    oval(g,177,28,12,12,'#fff1c1');
    for(let x=0;x<240;x+=4){
      const y=58+Math.sin(x*.027+1)*9;rect(g,x,y,4,102-y,'#aea382');
      const z=80+Math.sin(x*.02+3)*11;rect(g,x,z,4,117-z,'#92946b');
      const ground=109-x*.065;rect(g,x,ground,4,152-ground,'#c7ae70');
    }
    for(const [x,y,size] of [[11,77,1],[224,66,1],[210,85,.6]]){
      rect(g,x-2,y-18,4,40,'#826249');rect(g,x-8,y-18,7,3,'#826249');rect(g,x+1,y-28,8,3,'#826249');
      for(let i=0;i<7;i++){
        const a=i*2.4,c=['#bf7849','#d18e4e','#dba85e'][i%3];
        oval(g,x+Math.cos(a)*12*size,y-34+Math.sin(a)*13*size,Math.round(11*size),Math.round(8*size),c);
      }
    }
    for(let i=0;i<43;i++){
      const x=(i*67+seed%37)%240,y=112+(i*19)%39;
      rect(g,x,y,4,1,i%3?'#b49d64':'#dac18a');
      if(i%4===0)leaf(g,x,y-1,i%2?'#b97d47':'#e0be75');
    }
    for(let i=0;i<7;i++){
      const period=(t*(6+level*2)+i*17)%94;
      const x=(i*37+18+Math.sin(t*.8+i)*5+period*(.15+level*.1))%235;
      leaf(g,x,34+period,['#c4854a','#e3b766','#af7448'][i%3],i%2);
    }
    // The dog's chosen runway and gold catch area change after every attempt.
    for(let i=1;i<=7;i++){
      const q=i/8;
      rect(g,HOME.x+(round.goal.x-15-HOME.x)*q,HOME.y+(round.goal.y-HOME.y)*q+3,3,1,'#f0d7a0');
    }
    for(let i=0;i<LANES.length;i++){
      const p=LANES[i],active=i===round.lane;
      ring(g,p.x,p.y+1,active?Math.round(round.rx):8,active?Math.round(round.ry):3,
        active?'#ffe099':'#ab9b68',active?'#baaa70':'#c7ae70');
      if(active){rect(g,p.x-3,p.y,2,2,'#ffe9ac');rect(g,p.x+2,p.y-2,2,2,'#ffe9ac');}
    }
    // Flag direction and length express wind; the white preview already drifts.
    rect(g,76,82,2,25,'#89734e');
    const w=round.wind,side=w<0?-1:1,flag=5+Math.round(Math.abs(w)*.55);
    for(let j=0;j<4;j++){
      const width=Math.max(2,flag-j*2);
      rect(g,side<0?76-width:78,82+j*2,width,2,'#d58d60');
    }
    if(phase==='ready'){
      const end=landing(aim),good=inLane(end);
      ring(g,end.x,end.y+1,6,3,'#fff6dc',good?'#7b9b64':'#b77757');
      for(let i=1;i<=9;i++){const p=arc(end,i/10);rect(g,p.x,p.y,held?3:2,2,held?'#fff5d5':'#e4d7ad');}
      rect(g,aim.x-2,aim.y+9,5,1,'#806d50');rect(g,aim.x,aim.y+7,1,5,'#806d50');
      if(Math.abs(w)>1){
        rect(g,Math.min(aim.x,end.x),aim.y+9,Math.abs(w),1,'#fff0c1');
        rect(g,end.x-side,aim.y+8,2,3,'#fff0c1');
      }
      disc(g,HAND.x,HAND.y);
      if(skill>0){
        // A little four-toed paw sits above the requested ring, clear of the
        // white aiming preview. It stays still when reduced motion is enabled.
        const x=round.goal.x,y=round.goal.y-12;
        rect(g,x-3,y,6,3,'#765c54');rect(g,x-2,y,4,2,'#f8e6ba');
        for(const [dx,dy] of [[-5,-3],[-2,-5],[1,-5],[4,-3]])rect(g,x+dx,y+dy,2,2,'#765c54');
      }
    }
    // Jump displacement is essential gameplay feedback, also in reduced mode.
    const jump=['flight','land','miss'].includes(phase)?jumpHeight():0;
    const dir=phase==='return'||phase==='miss'&&target.x-15<from.x?'left':'right';
    oval(g,dog.x,dog.y+2,Math.round(15-jump*.2),3,'#a39261');
    drawDog(g,pet?.breed||'hana',Math.round(dog.x),Math.round(dog.y-jump),{
      pet,scarf,dir,time:t,look:skill>0&&phase==='ready'?1:0,
      pose:phase==='flight'||phase==='return'||phase==='miss'&&elapsed>landWait?'walk':phase==='done'?'happy':skill>0&&phase==='ready'&&held?'paw':'idle',
    });
    if(phase==='flight'){
      const q=flightTime/round.catchAt,p=arc(target,q);disc(g,p.x,p.y);
      if(!reduced){const previous=arc(target,Math.max(0,q-.04));rect(g,previous.x-4,previous.y,5,1,'#f0d7a0');}
      // A steady green segment and a moving marker give a visible timing cue.
      rect(g,85,141,137,6,'#9b865e');
      const start=round.open/round.catchAt*133,end=round.close/round.catchAt*133;
      rect(g,87+start,142,end-start,4,'#a6c58a');
      rect(g,87+q*132,140,2,8,jumpAt===null?'#fff2bb':'#ca7f56');
      if(jumpAt===null&&inWindow()&&reachable()){
        rect(g,dog.x+12,dog.y-39,5,2,'#d9efac');
        rect(g,dog.x+13,dog.y-42,3,3,'#d9efac');
      }
      if(callFor>0&&jumpAt===null){
        // Short pixel sound strokes at the muzzle accompany the audio
        // signal; neither sound nor animation is required to read the cue.
        rect(g,dog.x+21,dog.y-24,3,2,'#fff2bb');
        rect(g,dog.x+23,dog.y-28,2,2,'#fff2bb');
        rect(g,dog.x+23,dog.y-20,2,2,'#fff2bb');
      }
      if(sidestep&&stepProgress>0&&stepProgress<1&&jumpAt===null){
        const side=Math.sign(sidestep);
        rect(g,dog.x-side*12,dog.y+4,4,1,'#765c54');
        rect(g,dog.x-side*16,dog.y+6,3,1,'#765c54');
      }
    }else if(phase==='miss'){
      const fall=clamp(elapsed/.24,0,1);disc(g,target.x,target.y-31+fall*30);
    }else if(phase==='land'||phase==='return'||phase==='done'){
      disc(g,dog.x+(dir==='left'?-16:16),dog.y-21-jump);
    }
    if(feedback>0){
      const q=reduced?0:1-feedback/.8;
      for(let i=0;i<7;i++){const a=i*Math.PI*2/7;rect(g,dog.x+Math.cos(a)*(16+q*8),dog.y-18-jump+Math.sin(a)*(14+q*7),2,3,i%2?'#fff0b8':'#dd944f');}
    }
    for(let i=0;i<3;i++){
      oval(g,18+i*19,143,6,2,i<count?'#f7d781':'#aa956d');
      if(i<count)rect(g,15+i*19,141,5,1,'#fff3be');
    }
  }
  return {
    draw,update,input,
    get count(){return count;},get misses(){return misses;},get done(){return phase==='done';},
    get hint(){
      if(phase==='done')return '三次都接住啦！把秋天带回家。';
      if(phase==='flight'){
        if(!reachable()&&!sidestep)return '投偏了：白圈没进金圈，下次再试。';
        if(jumpAt!==null){
          if(jumpAt<round.open-EPS)return '跳早了：等飞盘靠近再点。';
          if(jumpAt>round.close+EPS)return '跳晚了：还没够到飞盘。';
          return '起跳啦！等它接住、落地。';
        }
        if(inWindow())return '靠近了！点画面或「起跳接盘」。';
        if(callFor>0&&flightTime<round.open)return '汪！小狗提醒：马上进绿段，靠近时再点起跳。';
        if(sidestep&&stepProgress<1)return '小狗读到落点，正侧移一小步；仍要等靠近再点起跳。';
        return flightTime<round.open?'先别跳，等飞盘靠近；绿段是起跳时机。':'错过起跳：下一次看到靠近就点。';
      }
      if(phase==='miss')return reason+' 正在捡回，分数保留。';
      if(phase==='land')return `接住第${count}次！小狗正轻轻落地。`;
      if(phase==='return')return result==='catch'?`接住第${count}次！跑回后换个落点。`:reason+` 跑回重试，已有${count}/3。`;
      const place=level===0||streak>=2||skill>0?(round.goal.name==='中'?'中间金圈':round.goal.name+'侧金圈'):'金圈';
      if(held){
        const wind=Math.abs(round.wind)<.5?'微风很轻':round.wind<0?'风向左':'风向右';
        const pointing=skill>0?`小狗抬爪指向${place}。`:'';
        return pointing+(inLane(landing(aim))?`${wind}，落点进圈了；松手抛，靠近再点起跳。`:`${wind}；白圈是落点，拖进${place}再松手。`);
      }
      return reason?reason+` 这轮看${place}。`:`看${place}和风旗：拖动瞄准，松手抛；靠近再点起跳。`;
    },
    get controls(){
      if(phase==='ready')return LANES.map(p=>({label:`抛向${p.name}圈`,x:p.x-round.wind,y:p.y}));
      if(phase==='flight')return [{label:'起跳接盘',x:120,y:73}];
      return [];
    },
  };
}
