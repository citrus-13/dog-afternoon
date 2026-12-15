import {drawDog} from './town-dogs.js?v=release10';

const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const HOME={x:49,y:125},HAND={x:33,y:103};
const rect=(g,x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));};
function oval(g,x,y,rx,ry,c){for(let j=-ry;j<=ry;j++){const w=Math.round(rx*Math.sqrt(Math.max(0,1-j*j/(ry*ry))));rect(g,x-w,y+j,w*2+1,1,c);}}
function disc(g,x,y){oval(g,x,y,8,2,'#ac593c');oval(g,x,y-1,8,2,'#f5cb6b');rect(g,x-4,y-2,7,1,'#fff0b0');}
function leaf(g,x,y,c,flip=0){rect(g,x,y,4,2,c);rect(g,x+1,y-1,2,4,c);rect(g,x+(flip?3:0),y+2,1,2,'#967149');}

// Self-contained canvas activity. Inputs are in the native 240 × 152 coordinates.
// A tap throws; a held pointer previews an aim. The dog always gets a fair catch.
export function discGame({pet,scarf,level=0,seed=0,reduced=false,signal}={}){
  level=Number.isFinite(level)?clamp(Math.floor(level),0,2):0;
  seed=Number.isFinite(seed)?Math.trunc(seed)>>>0:0;
  const seedPhase=(seed%997)/997*Math.PI*2;
  let phase='ready',elapsed=0,time=0,count=0,held=false,aim={x:162,y:112};
  let target={...aim},dog={...HOME},flight=0,feedback=0;
  const notify=kind=>{if(typeof signal==='function')signal(kind);};
  const wind=()=>level===0?0:Math.sin(seedPhase+count*2.7+.9)*(level===1?7:13);
  const landing=p=>({x:clamp(p.x+wind(),93,211),y:clamp(p.y,103,127)});
  const arc=(p,q)=>({x:HAND.x+(p.x-HAND.x)*q,y:HAND.y+(p.y-18-HAND.y)*q-Math.sin(q*Math.PI)*39});
  const valid=(x,y)=>Number.isFinite(x)&&Number.isFinite(y);
  function input(kind,x,y){
    if(kind==='cancel'){held=false;return;}
    if(phase!=='ready'||!valid(x,y))return;
    if(kind==='down'){
      held=true;aim={x:clamp(x,93,211),y:clamp(y,103,127)};
    }else if(kind==='move'&&held){aim={x:clamp(x,93,211),y:clamp(y,103,127)};}
    else if(kind==='up'&&held){
      held=false;aim={x:clamp(x,93,211),y:clamp(y,103,127)};
      target=landing(aim);elapsed=0;flight=0;phase='flight';notify('sniff');
    }
  }
  function update(dt){
    if(!Number.isFinite(dt)||dt<=0)return;
    dt=Math.min(dt,.1);time+=dt;feedback=Math.max(0,feedback-dt);
    if(phase==='ready'||phase==='done')return;
    elapsed+=dt;
    if(phase==='flight'){
      flight=clamp(elapsed/4,0,1);
      // The dog first follows the throw, then catches up and jumps beneath it.
      const run=clamp((flight-.08)/.88,0,1);
      dog={x:HOME.x+(target.x-HOME.x)*run,y:HOME.y+(target.y-HOME.y)*run};
      if(elapsed>=4){count++;feedback=1.1;elapsed=0;dog={...target};phase=count===3?'done':'return';notify(count===3?'found':'paw');}
    }else if(phase==='return'){
      const q=clamp(elapsed/2.2,0,1);
      dog={x:target.x+(HOME.x-target.x)*q,y:target.y+(HOME.y-target.y)*q};
      if(q===1){phase='ready';elapsed=0;flight=0;}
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
    // Slender autumn trees frame an open, readable throwing lane.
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
      const period=(t*(reduced?0:6+level*2)+i*17)%94;
      const x=(i*37+18+Math.sin(t*.8+i)*5+period*(.15+level*.1))%235;
      leaf(g,x,34+period,['#c4854a','#e3b766','#af7448'][i%3],i%2);
    }
    // A small pennant shows wind direction; the aim preview includes its drift.
    rect(g,76,82,2,25,'#89734e');
    const w=wind(),side=w<0?-1:1;
    for(let j=0;j<4;j++)rect(g,77+(side<0?-10+j:0),82+j*2,10-j*2,2,'#d58d60');
    if(level>0)for(let i=0;i<3;i++)rect(g,86+i*8+Math.sin(t+i)*2,89+i*3,5,1,'#f2dfae');
    if(phase==='ready'){
      const end=landing(aim);
      oval(g,end.x,end.y+1,14,4,'#e8cf93');oval(g,end.x,end.y+1,10,2,'#b4a063');
      for(let i=1;i<=8;i++){const p=arc(end,i/9);rect(g,p.x,p.y,held?3:2,2,held?'#fff0bb':'#e4d7ad');}
      disc(g,HAND.x,HAND.y);
    }
    const jump=phase==='flight'&&!reduced?Math.sin(clamp((flight-.77)/.23,0,1)*Math.PI)*12:0;
    oval(g,dog.x,dog.y+2,15,3,'#a39261');
    drawDog(g,pet?.breed||'hana',Math.round(dog.x),Math.round(dog.y-jump),{
      pet,scarf,dir:phase==='return'?'left':'right',time:t,
      pose:phase==='flight'||phase==='return'?'walk':phase==='done'?'happy':'idle',
    });
    if(phase==='flight'){
      const p=arc(target,flight);disc(g,p.x,p.y);
      if(!reduced){const q=arc(target,Math.max(0,flight-.04));rect(g,q.x-4,q.y,5,1,'#f0d7a0');}
    }else if(phase==='return'||phase==='done')disc(g,dog.x+(phase==='return'?-13:13),dog.y-17);
    if(feedback>0){
      const q=reduced?0:1-feedback/1.1;
      for(let i=0;i<7;i++){const a=i*Math.PI*2/7;rect(g,dog.x+Math.cos(a)*(16+q*10),dog.y-18+Math.sin(a)*(14+q*8),2,3,i%2?'#fff0b8':'#dd944f');}
    }
    // Three picnic pebbles turn into little golden discs, without canvas text.
    for(let i=0;i<3;i++){
      oval(g,18+i*19,143,6,2,i<count?'#f7d781':'#aa956d');
      if(i<count)rect(g,15+i*19,141,5,1,'#fff3be');
    }
  }
  return {
    draw,update,input,
    get count(){return count;},get done(){return count===3;},
    get hint(){
      if(phase==='done')return '三次都接住啦！把秋天带回家。';
      if(phase==='flight')return flight>.75?'跳起来——接住！':'飞盘划过落叶，小狗追上去啦。';
      if(phase==='return')return `接住第${count}次！它正叼着飞盘跑回来。`;
      return held?'松开手，轻轻抛给它。':level>0?'微风会带偏一点，点落点或拖动瞄准。':'点一片草地轻抛，也可以按住拖动瞄准。';
    },
    get controls(){return [{label:'轻轻抛近处',x:130,y:119},{label:'抛向山坡',x:196,y:105}];},
  };
}
