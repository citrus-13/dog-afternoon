import {drawDog} from './town-dogs.js?v=release10';

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const box=(g,x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),w,h);};
function star(g,x,y,c='#ffe8a6'){
  box(g,x-1,y-5,3,11,c);box(g,x-5,y-1,11,3,c);
  box(g,x-2,y-2,5,5,c);box(g,x,y-1,2,2,'#fff9df');
}
function ripple(g,x,y,r,c){
  box(g,x-r,y,Math.max(2,r-2),1,c);box(g,x+3,y,Math.max(2,r-2),1,c);
  box(g,x-r+3,y+3,r*2-6,1,c);
}

/** A self-contained, 240 × 152 river. Input coordinates use canvas pixels.
 * A tap keeps rowing after release; cancel stops rowing and ends the gesture.
 * Buttons return fresh positions so hosts can render them after each catch. */
export function skiffGame({pet,scarf,level=0,seed=1,reduced=false,signal=()=>{}}={}){
  level=Number.isFinite(level)?clamp(Math.trunc(level),0,2):0;
  const phase=(Number.isInteger(seed)?seed>>>0:1)%997/997*Math.PI*2;
  const stars=[{x:193,y:91},{x:52,y:125},{x:192,y:119}];
  let time=0,count=0,held=false,target=null,boat={x:36,y:117},catching=0,glow=0,pointAt=0;
  let dir='right',lastSniff=-10,hasMoved=false;
  const emit=kind=>{if(typeof signal==='function')signal(kind);};
  const position=(i,t=time)=>({x:stars[i].x+Math.sin(t*.55+phase+i)*level*2,
    y:stars[i].y+Math.sin(t*.7+phase+i*2)*(level+1)*1.5});
  function steer(x,y){
    if(!Number.isFinite(x)||!Number.isFinite(y))return false;
    target={x:clamp(x,27,213),y:clamp(y,83,133)};
    if(!hasMoved){hasMoved=true;emit('paw');}
    return true;
  }
  function input(kind,x,y){
    if(kind==='cancel'){held=false;target=null;return;}
    if(kind==='up'){held=false;return;}
    if(count===3||catching)return;
    if(kind==='down'){held=steer(x,y);}
    else if(kind==='move'&&held)steer(x,y);
  }
  function update(dt){
    if(!Number.isFinite(dt)||dt<=0)return;
    dt=Math.min(dt,.1);time+=dt;glow=Math.max(0,glow-dt);
    if(count===3)return;
    if(catching){
      catching=Math.max(0,catching-dt);
      if(!catching){count++;glow=1.5;target=null;held=false;emit('found');pointAt=time;}
      return;
    }
    const p=position(count);
    dir=p.x>=boat.x?'right':'left';
    if(target){
      const dx=target.x-boat.x,dy=target.y-boat.y,d=Math.hypot(dx,dy);
      if(d>1){
        // The current changes direction, but steering remains stronger at every level.
        const n=Math.min(d,23*dt),flow=Math.sin(time*.9+phase)*level*2.7;
        boat.x=clamp(boat.x+dx/d*n+flow*dt,27,213);
        boat.y=clamp(boat.y+dy/d*n+Math.cos(time*.65+phase)*level*dt,83,133);
      }
      if(Math.hypot(p.x-boat.x,p.y-boat.y)<15){catching=.9;emit('paw');}
    }else if(time-lastSniff>5){lastSniff=time;pointAt=time;emit('sniff');}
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
    // A distant station and a sleeping train connect the river to the night line.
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
    // Willow branches and reeds frame the water without hiding its targets.
    box(g,226,17,5,64,'#3a4a4b');box(g,214,21,15,3,'#3a4a4b');
    for(let i=0;i<7;i++){
      const x=204+i*5,y=23+(i%3)*3;
      box(g,x,y,2,23+(i%3)*8,'#57776c');box(g,x+2,y+7,2,18,'#405e5c');
    }
    for(let i=0;i<7;i++){
      const x=3+i*5;box(g,x,143-i%3*3,2,12,'#51776e');
      box(g,x-2,139-i%3*3,3,5,'#8e967c');
    }
    for(let i=count;i<3;i++){
      const p=position(i,reduced?0:time),active=i===count;
      ripple(g,p.x,p.y+5,9+(reduced?0:Math.floor(time*2+i)%3),active?'#8aa59a':'#476a79');
      star(g,p.x,p.y,active?'#ffe3a0':'#929c8f');
      if(active){box(g,p.x-8,p.y-8,1,1,'#eee4b6');box(g,p.x+8,p.y+1,1,1,'#eee4b6');}
    }
    if(target&&!catching){
      box(g,target.x-3,target.y,7,1,'#93b7b2');box(g,target.x,target.y-3,1,7,'#93b7b2');
    }
    const bx=Math.round(boat.x),by=Math.round(boat.y)+bob;
    ripple(g,bx,by+10,25,'#537a85');ripple(g,bx-2,by+15,29,'#3d687d');
    if(target&&!reduced){for(let i=0;i<3;i++)ripple(g,bx-(dir==='right'?1:-1)*(26+i*7),by+5,5+i*2,'#537d88');}
    box(g,bx-22,by-5,44,6,'#b29877');box(g,bx-19,by-8,38,5,'#756951');
    const lean=catching?Math.sin((1-catching/.9)*Math.PI)*6:0;
    drawDog(g,pet?.breed||'hana',bx+(dir==='right'?lean:-lean),by-5+Math.round(lean*.3),
      {pet,scarf,dir,pose:count===3?'happy':catching?'sniff':!target&&time-pointAt<1.6?'paw':'idle',time:t});
    // Front gunwale overlaps the paws: the dog stays securely inside its boat.
    box(g,bx-24,by-2,48,3,'#cfb28a');box(g,bx-22,by+1,44,5,'#967452');
    box(g,bx-17,by+6,34,3,'#6f5947');box(g,bx-18,by+2,36,1,'#b28b60');
    box(g,bx-2,by-2,3,9,'#6b5647');
    const stroke=target&&!reduced?Math.round(Math.sin(time*5)*3):0;
    box(g,bx-20,by-1,3,14+stroke,'#a89170');box(g,bx-22,by+10+stroke,6,6,'#c1aa82');
    for(let i=0;i<count;i++)star(g,bx-11+i*10,by+2,'#edcd83');
    if(glow>0){for(let i=0;i<5;i++){const spread=reduced?6:(1.5-glow)*13;
      box(g,bx+(i-2)*(3+spread*.3),by-29-spread-(i%2)*5,2,2,'#ffe8a6');}}
    if(count<3&&!target&&!catching){
      const p=position(count,reduced?0:time),side=p.x>=boat.x?1:-1;
      box(g,bx+side*22,by-25,3,2,'#c7dabd');box(g,bx+side*27,by-25,2,2,'#90b8af');
    }
  }
  return {draw,update,input,get count(){return count;},get done(){return count===3;},
    get hint(){return count===3?'三颗星星都上船啦，和小狗一起看月亮。':catching?'小狗探出脑袋，轻轻捞起星星。':
      !hasMoved?'点一颗星星，小狗陪你慢慢划过去。':count===1?'捞到一颗！小狗望向了另一边。':count===2?'还有最后一颗，跟着小狗的鼻尖走。':
      level>0?'水流转弯啦，点星星或拖动带小船过去。':'水面亮晶晶的，小狗已经发现星星了。';},
    get controls(){const p=count<3?position(count):{x:120,y:113};return [
      {label:count===3?'一起看月亮':'跟着小狗',x:p.x,y:p.y},{label:'到河中央',x:120,y:110}];}};
}
