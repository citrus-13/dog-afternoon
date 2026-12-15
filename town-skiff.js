import {drawDog} from './town-dogs.js?v=release10';

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const box=(g,x,y,w,h,c)=>{
  const left=clamp(Math.round(x),0,240),top=clamp(Math.round(y),0,152);
  const right=clamp(Math.round(x+w),0,240),bottom=clamp(Math.round(y+h),0,152);
  if(right<=left||bottom<=top)return;
  g.fillStyle=c;g.fillRect(left,top,right-left,bottom-top);
};
function star(g,x,y,c='#ffe8a6'){
  box(g,x-1,y-5,3,11,c);box(g,x-5,y-1,11,3,c);
  box(g,x-2,y-2,5,5,c);box(g,x,y-1,2,2,'#fff9df');
}
function ripple(g,x,y,r,c){
  box(g,x-r,y,Math.max(2,r-2),1,c);box(g,x+3,y,Math.max(2,r-2),1,c);
  box(g,x-r+3,y+3,Math.max(1,r*2-6),1,c);
}
function catchRing(g,p,c){
  for(const sx of [-1,1])for(const sy of [-1,1]){
    box(g,p.x+sx*10-1,p.y+sy*9-1,3,2,c);box(g,p.x+sx*11,p.y+sy*8-1,1,3,c);
  }
}

/** A self-contained, 240 × 152 river. Input coordinates use canvas pixels.
 * Tap or drag water to choose a destination; release keeps rowing, cancel anchors.
 * The little paw above the boat anchors it, then attempts a timed catch.
 * Route buttons are real, changing waypoints, not an automatic collection route.
 * Read controls again for every press. Idle time never costs a star or a miss. */
export function skiffGame({pet,scarf,level=0,seed=1,reduced=false,training={skill:0},signal=()=>{}}={}){
  level=Number.isFinite(level)?clamp(Math.trunc(level),0,2):0;
  const skill=Number.isInteger(training?.skill)?clamp(training.skill,0,2):0;
  const phase=(Number.isInteger(seed)?seed>>>0:1)%997/997*Math.PI*2;
  const stars=[{x:202,y:96},{x:38,y:119},{x:201,y:124}];
  const boat={x:34,y:110},reef={x:120,y:106,rx:16,ry:8};
  const firstLogY=level===0||((Number.isInteger(seed)?seed:1)&1)?130:82;
  const opening=[.3,.36,.4][level],window=[1.05,.78,.52][level],cycle=opening+window+.48;
  let time=0,waterTime=0,count=0,misses=0,held=false,target=null,catching=0,glow=0;
  let logY=firstLogY,recovery=0,notice='',noticeTime=0,catchClock=0,lastReady=false,lastSniff=-5,hasMoved=false,collisionStreak=0,warning=null;
  const emit=kind=>{if(typeof signal==='function')signal(kind);};
  const position=(i)=>({x:stars[i].x+Math.sin(waterTime*.5+phase+i)*(1+level*.7),
    y:stars[i].y+Math.sin(waterTime*.6+phase+i*2)*(1+level*.5)});
  const log=()=>({x:120+Math.sin(waterTime*.55+phase)*7,y:logY,rx:17,ry:5});
  const logBank=()=>(count+(catching?1:0))%2===0?firstLogY:firstLogY===130?82:130;
  const distance=()=>count<3?Math.hypot(position(count).x-boat.x,position(count).y-boat.y):Infinity;
  const near=()=>distance()<=(skill===2&&!target?23:19);
  const reaching=()=>skill===2&&!target&&!recovery&&distance()>19&&distance()<=23;
  const ready=()=>count<3&&!target&&!catching&&!recovery&&near()&&catchClock%cycle>=opening&&catchClock%cycle<opening+window;
  // Keep the entire paw hit box above y=81, including at the lowest bank.
  // Otherwise a recovery waypoint could accidentally become a dog action.
  const paw=()=>({x:clamp(boat.x+(count===1?20:-20),12,228),y:boat.y-62});
  const obstacles=()=>[reef,log()];
  // The collision ellipse includes the hull; the shallow upper/lower lanes remain open.
  const touches=(p,o)=>((p.x-o.x)/(o.rx+19))**2+((p.y-o.y)/(o.ry+6))**2<1;
  function watchRoute(){
    let danger=null;
    if(skill&&target&&!recovery&&!catching){
      // Look three quarters of a second ahead along this route, including the
      // same current and moving log. The dog warns; it never changes the helm.
      let p={...boat},clock=waterTime,bank=logY;
      const step=.05,speed=50+level*2;
      for(let i=0;i<15;i++){
        clock+=step;bank+=clamp(logBank()-bank,-26*step,26*step);
        const dx=target.x-p.x,dy=target.y-p.y,d=Math.hypot(dx,dy);
        p=d<=speed*step?{...target}:{x:clamp(p.x+dx/d*speed*step+Math.sin(clock*.8+phase)*(1.8+level*2.2)*step,27,213),
          y:clamp(p.y+dy/d*speed*step+Math.cos(clock*.65+phase)*(.9+level*.7)*step,81,132)};
        danger=[reef,{x:120+Math.sin(clock*.55+phase)*7,y:bank,rx:17,ry:5}].find(o=>touches(p,o));
        if(danger||d<=speed*step)break;
      }
    }
    if(danger&&!warning)emit('sniff');
    warning=danger||null;
  }
  function waypoint(lane){
    const p=count<3?position(count):boat,y=lane===0?81:132;
    const crossed=count===1?boat.x<=62:boat.x>=178;
    if(crossed)return {label:lane===0?'从上侧靠近':'从下侧靠近',x:p.x,y:clamp(p.y+(lane===0?-6:6),81,132)};
    return {label:lane===0?'上侧水路':'下侧水路',
      x:Math.abs(boat.y-y)<5?p.x:count===1?184:56,y};
  }
  function anchor(){target=null;held=false;catchClock=0;lastReady=false;warning=null;}
  function miss(message){
    misses++;anchor();recovery=.58;notice=message;noticeTime=1.35;emit('water');
  }
  function act(){
    if(target){anchor();emit('paw');return;}
    if(!near()){miss('离星星还远，先选水路划近。');return;}
    if(!ready()){miss('没捞住，等金色星圈再试。');return;}
    catching=.58;anchor();emit('paw');
  }
  function steer(x,y){
    if(!Number.isFinite(x)||!Number.isFinite(y)||y<70)return false;
    const wasStopped=!target;
    target={x:clamp(x,27,213),y:clamp(y,81,132)};
    catchClock=0;lastReady=false;hasMoved=true;noticeTime=0;
    if(wasStopped)emit('paw');
    watchRoute();
    return true;
  }
  function input(kind,x,y){
    if(kind==='cancel'){anchor();return;}
    if(kind==='up'){held=false;return;}
    if(count===3||catching||recovery||!Number.isFinite(x)||!Number.isFinite(y))return;
    if(kind==='down'){
      const p=paw();
      if(Math.abs(x-p.x)<=10&&Math.abs(y-p.y)<=9){held=false;act();}
      else held=steer(x,y);
    }else if(kind==='move'&&held)steer(x,y);
  }
  function update(dt){
    if(!Number.isFinite(dt)||dt<=0)return;
    dt=Math.min(dt,.1);time+=dt;glow=Math.max(0,glow-dt);noticeTime=Math.max(0,noticeTime-dt);
    if(count===3)return;
    // A catch turns the eddy. The log starts visibly changing bank during the
    // catch animation, so the next route is readable before rowing again.
    logY+=clamp(logBank()-logY,-26*dt,26*dt);
    if(catching){
      catching=Math.max(0,catching-dt);
      if(!catching){count++;glow=1.15;collisionStreak=0;anchor();emit('found');}
      return;
    }
    recovery=Math.max(0,recovery-dt);
    if(target&&!recovery){
      // Rowing is stronger than the visible current at every difficulty.
      waterTime+=dt;
      const dx=target.x-boat.x,dy=target.y-boat.y,d=Math.hypot(dx,dy),step=(50+level*2)*dt;
      const flowX=Math.sin(waterTime*.8+phase)*(1.8+level*2.2);
      const flowY=Math.cos(waterTime*.65+phase)*(.9+level*.7);
      const next=d<=step?{...target}:{x:clamp(boat.x+dx/d*step+flowX*dt,27,213),
        y:clamp(boat.y+dy/d*step+flowY*dt,81,132)};
      const hit=obstacles().find(o=>touches(next,o));
      if(hit){
        // Back away from the contact, stop the current, and leave all caught stars aboard.
        const retreat={x:clamp(boat.x-(d?dx/d:0)*7,27,213),y:clamp(boat.y-(d?dy/d:0)*7,81,132)};
        if(!obstacles().some(o=>touches(retreat,o)))Object.assign(boat,retreat);
        else{
          // A moving log can reach an anchored hull. Push it to the nearest
          // clear edge instead of trapping every subsequent steering attempt.
          const escapes=Array.from({length:16},(_,i)=>({
            x:clamp(hit.x+Math.cos(i*Math.PI/8)*(hit.rx+22),27,213),
            y:clamp(hit.y+Math.sin(i*Math.PI/8)*(hit.ry+9),81,132)}));
          const safe=escapes.filter(p=>!obstacles().some(o=>touches(p,o)))
            .sort((a,b)=>Math.hypot(a.x-boat.x,a.y-boat.y)-Math.hypot(b.x-boat.x,b.y-boat.y));
          if(safe.length)Object.assign(boat,safe[0]);
        }
        collisionStreak++;
        miss(hit===reef?'碰到礁石了！已停船，换条水路。':'撞到漂木了！已停船，换另一侧。');
        return;
      }
      Object.assign(boat,next);
      if(d<=step)anchor();
    }else if(!recovery&&near())catchClock+=dt;
    watchRoute();
    const canCatch=ready();
    if(canCatch&&!lastReady){noticeTime=0;emit('sniff');}
    lastReady=canCatch;
    if(!target&&!near()&&!recovery&&time-lastSniff>5){lastSniff=time;emit('sniff');}
  }
  function draw(g){
    const t=reduced?0:time,bob=reduced?0:Math.round(Math.sin(time*2)*1.2);
    box(g,0,0,240,152,'#19263c');box(g,0,39,240,31,'#263b50');
    for(let i=0;i<27;i++){
      const x=(i*67+13)%240,y=5+(i*19)%48;
      box(g,x,y,1+(i%7===0),1,i%3===0?'#b9d1c8':'#657f96');
    }
    box(g,185,10,14,18,'#cbdac1');box(g,182,14,20,10,'#cbdac1');
    box(g,181,9,13,13,'#19263c');box(g,197,17,2,5,'#edf0cf');
    box(g,8,47,45,17,'#354554');box(g,5,44,51,4,'#50656b');
    box(g,15,51,6,6,'#d7bd85');box(g,30,51,6,6,'#d7bd85');
    box(g,61,55,49,9,'#51616a');box(g,64,52,13,5,'#67756c');
    for(let i=0;i<4;i++){box(g,66+i*11,56,5,3,'#b8b699');box(g,67+i*11,63,3,3,'#1b2b3c');}
    box(g,0,66,240,4,'#6b796b');box(g,0,70,240,82,'#31546b');
    box(g,0,76,240,2,'#416676');box(g,0,137,240,15,'#2c4b60');
    for(let i=0;i<16;i++){
      const x=170+Math.sin(i*3.1+t*.3)*13-i*.6,y=77+i*4;
      box(g,x,y,7+(i%4)*3,1,i%3===0?'#aabca0':'#6d9094');
    }
    for(let i=0;i<37;i++){
      const x=((i*43+t*(2+level*2))%252)-10,y=81+(i*17)%65;
      box(g,x,y,4+i%6,1,i%4?'#416579':'#577d89');
    }
    box(g,226,17,5,64,'#3a4a4b');box(g,214,21,15,3,'#3a4a4b');
    for(let i=0;i<7;i++){
      const x=204+i*5,y=23+(i%3)*3;
      box(g,x,y,2,23+(i%3)*8,'#57776c');box(g,x+2,y+7,2,18,'#405e5c');
    }
    for(let i=0;i<7;i++){
      const x=3+i*5;box(g,x,143-i%3*3,2,12,'#51776e');
      box(g,x-2,139-i%3*3,3,5,'#8e967c');
    }
    // Two recognizable obstructions, with water visible on both sides of the reef.
    ripple(g,reef.x,reef.y+7,22,'#7a989b');
    box(g,105,102,31,9,'#4e6673');box(g,110,97,20,8,'#7c9090');
    box(g,116,94,10,5,'#a1aaa0');box(g,109,102,8,3,'#899b98');box(g,126,104,10,7,'#405562');
    const timber=log();
    ripple(g,timber.x,timber.y+5,23,'#688f97');
    box(g,timber.x-17,timber.y-4,34,8,'#5e5346');box(g,timber.x-15,timber.y-4,30,3,'#ad9878');
    box(g,timber.x-12,timber.y,25,2,'#877453');box(g,timber.x-8,timber.y-7,4,5,'#85765c');
    box(g,timber.x+9,timber.y-3,2,6,'#4d493f');
    const drift=Math.sign(logBank()-logY);
    if(drift){
      box(g,timber.x+23,timber.y-4,1,9,'#a5c1bd');
      box(g,timber.x+21,timber.y+drift*4,5,1,'#a5c1bd');
      box(g,timber.x+22,timber.y+drift*3,3,1,'#a5c1bd');
    }
    if(count<3){
      for(const lane of [0,1]){
        const p=waypoint(lane);
        box(g,p.x-3,p.y,7,1,'#6c9caa');box(g,p.x,p.y-3,1,7,'#6c9caa');
      }
      const arrow=Math.sin(waterTime*.8+phase)>=0?1:-1;
      for(const x of [76,163]){
        box(g,x-4,114,9,1,'#86a5a9');box(g,x+arrow*4,112,1,5,'#86a5a9');
        box(g,x+arrow*3,113,1,3,'#86a5a9');
      }
    }
    for(let i=count;i<3;i++){
      const p=position(i),active=i===count,bright=active&&ready();
      ripple(g,p.x,p.y+5,9+(reduced?0:Math.floor(time*2+i)%3),active?'#8aa59a':'#476a79');
      star(g,p.x,p.y,active?'#ffe3a0':'#929c8f');
      if(active&&!near())catchRing(g,p,bright?'#fff5b4':'#6e939d');
    }
    if(target&&!catching){
      box(g,target.x-3,target.y,7,1,'#b1d3cb');box(g,target.x,target.y-3,1,7,'#b1d3cb');
    }
    const bx=Math.round(boat.x),by=Math.round(boat.y)+bob,helping=reaching(),p=helping?position(count):null;
    const dir=helping?(p.x<boat.x?'left':'right'):warning?(warning.x<boat.x?'left':'right'):count===1?'left':'right';
    ripple(g,bx,by+10,25,'#537a85');ripple(g,bx-2,by+15,29,'#3d687d');
    if(target&&!reduced){for(let i=0;i<3;i++)ripple(g,bx-(dir==='right'?1:-1)*(26+i*7),by+5,5+i*2,'#537d88');}
    box(g,bx-22,by-5,44,6,'#b29877');box(g,bx-19,by-8,38,5,'#756951');
    const lean=catching?Math.sin((1-catching/.58)*Math.PI)*6:0;
    // A held, four-pixel stretch is readable even with reduced motion enabled.
    const reachX=helping?(p.x-boat.x)/distance()*4:0,reachY=helping?(p.y-boat.y)/distance()*4:0;
    drawDog(g,pet?.breed||'hana',bx+(dir==='right'?lean:-lean)+reachX,by-5+Math.round(lean*.3)+reachY,
      {pet,scarf,dir,pose:count===3?'happy':catching?'sniff':ready()||helping||warning?'paw':'idle',time:t});
    if(warning){
      // An original, steady pixel alert above the dog's ears, clear of the paw.
      const wx=bx+(dir==='right'?12:-12),wy=by-47;
      box(g,wx-3,wy-2,7,12,'#1c344b');box(g,wx-1,wy,3,5,'#f4c985');
      box(g,wx-1,wy+7,3,2,'#f4c985');
      box(g,wx-6,wy+1,2,2,'#f4c985');box(g,wx+5,wy+1,2,2,'#f4c985');
    }
    box(g,bx-24,by-2,48,3,'#cfb28a');box(g,bx-22,by+1,44,5,'#967452');
    box(g,bx-17,by+6,34,3,'#6f5947');box(g,bx-18,by+2,36,1,'#b28b60');box(g,bx-2,by-2,3,9,'#6b5647');
    const stroke=target&&!reduced?Math.round(Math.sin(time*5)*3):0;
    box(g,bx-20,by-1,3,14+stroke,'#a89170');box(g,bx-22,by+10+stroke,6,6,'#c1aa82');
    for(let i=0;i<count;i++)star(g,bx-11+i*10,by+2,'#edcd83');
    if(recovery){
      for(let i=0;i<5;i++)box(g,bx-19+i*9,by-9-(i%2)*4,3,3,'#c4d9d4');
    }
    if(glow>0){for(let i=0;i<5;i++){
      const spread=reduced?6:(1.15-glow)*13;
      box(g,bx+(i-2)*(3+spread*.3),by-29-spread-(i%2)*5,2,2,'#ffe8a6');
    }}
    if(count<3){
      // The timing cue stays visible even when the dog or hull overlaps a star.
      if(near())catchRing(g,position(count),ready()?'#fff5b4':'#6e939d');
      const p=paw(),c=recovery?'#c59685':ready()?'#ffe3a0':'#a7c4c0';
      box(g,p.x-9,p.y-8,19,17,'#1c344b');box(g,p.x-8,p.y-7,17,15,'#46677a');
      if(target){box(g,p.x-3,p.y-3,7,7,c);}
      else{
        box(g,p.x-3,p.y,7,4,c);box(g,p.x-5,p.y-3,2,3,c);
        box(g,p.x-2,p.y-5,2,3,c);box(g,p.x+1,p.y-5,2,3,c);box(g,p.x+4,p.y-3,2,3,c);
      }
      const side=count===1?-1:1;
      box(g,bx+side*22,by-25,3,2,c);box(g,bx+side*27,by-25,2,2,c);
    }
  }
  return {draw,update,input,get count(){return count;},get done(){return count===3;},get misses(){return misses;},
    get hint(){
      if(count===3)return '三颗星星都上船啦，和小狗一起看月亮。';
      if(catching)return '小狗探出爪子，把星星捞上船。';
      if(noticeTime)return notice;
      if(warning)return '小狗发现前方有障碍，换条水路。';
      if(near())return target?'到星星旁了，点爪印停船。':ready()?'星圈亮了！点爪印捞星。':'等星圈变金，再点爪印捞星。';
      if(level===0||collisionStreak>=2){
        if(logBank()===82)return '漂木往上边漂，走下侧水路绕礁石。';
        return hasMoved?'漂木在下边，沿上侧绕过礁石再靠近。':'点上侧水路绕礁石；也可拖动选航线。';
      }
      return '看漂木的位置，选上下水道绕礁石；可拖动改航线。';
    },
    get controls(){const p=paw();return [waypoint(0),waypoint(1),
      {label:target?'停船':ready()?'捞星！':'让小狗捞',x:p.x,y:p.y}];}};
}
