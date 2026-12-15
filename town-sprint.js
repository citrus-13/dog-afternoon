// Sea breeze run. Lane coordinates are continuous. Distances are in metres,
// and all traffic shares one cruise speed so rows never close their gap.
const clamp=(v,l,h)=>Math.max(l,Math.min(v,h));
const limits=[18,25,31],start=[8,11,15],pace=[1.55,1.18,1.02];
const lanes=[-1,0,1];
export const chargeNeeded=5;
export function projection(lane,z,bend,shift){
  const scale=18/(18+z);
  return {x:120+(68*lane+shift)*scale+bend*(1-scale)**2,y:84+180*scale,scale};
}
function randomFor(seed){
  let x=seed>>>0;
  return ()=>{x=(Math.imul(x,1664525)+1013904223)>>>0;return x/4294967296;};
}
export function sprintGame({day=1,level=1,signal=()=>{}}={}){
  if(![0,1,2].includes(level))level=1;
  const rand=randomFor((Math.imul(day,747796405)+level*1423)>>>0);
  const s={mode:'ready',level,distance:0,speed:start[level],lane:0,turn:0,phase:0,clock:0,
    bones:0,passes:0,close:0,charge:level===0?2:0,dodges:0,glow:0,notice:'',noteTime:0,rows:[],brake:0};
  let next=30,row=0,goal=0,preferred=0,evade=0,flow=0;
  const progress=()=>1-Math.exp(-s.distance/560);
  function fill(){
    // The safe lane changes at most one step between successive gates.
    // Even at maximum speed, hard mode leaves >1s between their front edges.
    while(next-flow<154){
      const k=row++,p=clamp((k-2)/(20-level*4),0,1);
      const exits=lanes.filter(l=>Math.abs(l-preferred)<=1&&l!==preferred);
      if(!k||rand()<.77)preferred=exits[Math.floor(rand()*exits.length)];
      const free=preferred;
      let occupied=lanes.filter(l=>l!==free);
      const dense=k>=3-level&&rand()<[.14,.28,.46][level]+p*.37;
      if(!dense)occupied=[k===0?0:occupied[Math.floor(rand()*occupied.length)]];
      const cars=occupied.map(lane=>{
        const type=k===0?0:Math.floor(rand()*3);
        return {lane,type,paint:Math.floor(rand()*4),radius:[.51,.60,.55][type]};
      });
      // Some pickups are on the alternative route. Both choices stay open.
      const options=lanes.filter(i=>!occupied.includes(i));
      const bonus=options.length>1&&rand()<.4?options[Math.floor(rand()*options.length)]:free;
      if(k===0)s.rows.push({at:11,bonus:0,cars:[]});
      if(k<3||rand()<.70)s.rows.push({at:next-5.8,bonus,cars:[]});
      s.rows.push({at:next,cars,free,passed:false,nearest:Infinity});
      next+=Math.max(14,limits[level]*.80*pace[level]*(1.04-.04*p))*(1+(1-p)*(.16+rand()*.16));
    }
  }
  fill();
  function note(text,kind,duration=.72){
    s.notice=text;s.noteTime=duration;signal(kind);
  }
  function earn(text,kind){
    if(s.charge<chargeNeeded&&++s.charge===chargeNeeded){note('闪避就绪','found',1.05);return;}
    note(text,kind);
  }
  function steer(lane){
    if(s.mode!=='run'||!Number.isFinite(lane))return;
    goal=clamp(lane,-1.15,1.15);
  }
  function step(direction){if(direction===1||direction===-1)steer(clamp(Math.round(goal)+direction,-1,1));}
  function startRun(){
    if(s.mode!=='ready'&&s.mode!=='paused')return;
    s.mode='run';signal('whistle');
  }
  function pause(){if(s.mode==='run')s.mode='paused';}
  function tick(dt){
    if(s.mode==='paused'||s.mode==='end')return;
    s.clock+=dt;s.noteTime=Math.max(0,s.noteTime-dt);
    if(s.mode==='ready'){s.phase=(s.clock*.52)%1;return;}
    if(s.mode==='bump'){
      s.brake+=dt;s.turn*=Math.exp(-dt*12);
      if(s.brake>.46)s.mode='end';
      return;
    }
    const p=progress();
    s.speed=start[level]+(limits[level]-start[level])*p;
    const metres=s.speed*dt;
    s.distance+=metres;flow+=metres*.8;
    s.phase=(s.phase+metres/(3.55+p*1.7))%1;
    s.glow=Math.max(0,s.glow-dt);
    evade=Math.max(0,evade-dt);
    const delta=clamp((goal-s.lane)*17,-6.8,6.8);
    s.lane+=delta*dt;
    s.turn+=((delta/6.8)-s.turn)*(1-Math.exp(-dt*16));
    for(const r of s.rows){
      const z=r.at-flow;
      if(z>4.2)break;
      if(r.passed)continue;
      if(!r.cars.length){
        if(z<2.8&&z>-.5&&Math.abs(r.bonus-s.lane)<.39){
          r.passed=true;s.bones++;earn('+1','pick');
        }
        continue;
      }
      const margin=Math.min(...r.cars.map(c=>Math.abs(c.lane-s.lane)-c.radius));
      if(z<=3.35&&z>=-1.0){
        r.nearest=Math.min(r.nearest,margin);
        if(margin<0){
          if(s.charge<chargeNeeded){
            s.mode='bump';s.notice='';s.noteTime=0;signal('bark');return;
          }
          // A full gauge buys one automatic swerve into a free lane.
          const free=lanes.filter(l=>!r.cars.some(c=>c.lane===l));
          goal=free.sort((a,b)=>Math.abs(a-s.lane)-Math.abs(b-s.lane))[0];
          s.charge=0;s.dodges++;s.glow=.58;evade=.24;
          r.passed=true;r.dodged=true;note('闪开啦','drive');
        }
      }else if(z< -1.0){
        r.passed=true;s.passes+=r.cars.length;
        if(r.nearest<=.21||r.cars.length===2&&r.free===0){
          s.close++;earn('擦肩！','paw');
        }
      }
    }
    while(s.rows[0]?.at<flow-5.5)s.rows.shift();
    fill();
  }
  function update(seconds){
    if(!Number.isFinite(seconds)||seconds<=0)return;
    const n=Math.ceil(Math.min(seconds,.12)*120);
    for(let i=0;i<n;i++)tick(Math.min(seconds,.12)/n);
  }
  return {state:s,start:startRun,pause,update,steer(x){if(!evade)steer(x);},step(dir){if(!evade)step(dir);},
    get flow(){return flow;},get target(){return goal;}};
}
