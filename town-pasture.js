// Coordinates are feet on a 240 × 216 field. Sheep respond to the dog's
// position and speed. A command only ever sets the dog's path, never a sheep's.
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(n,hi));
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const inside=(x,y)=>({x:clamp(x,10,186),y:clamp(y,42,201)});
const facing=(dx,dy)=>Math.abs(dx)>.7*Math.abs(dy)?dx<0?'left':'right':dy<0?'up':'down';
const copy=o=>JSON.parse(JSON.stringify(o));

function freePoint(p,bales){
  for(const b of bales){
    const d=dist(p,b),r=b.r+8;
    if(d<r){
      if(d<.001)return {x:b.x-r,y:b.y};
      p=inside(b.x+(p.x-b.x)*r/d,b.y+(p.y-b.y)*r/d);
    }
  }
  return p;
}
function clear(a,b,bales){
  const x=b.x-a.x,y=b.y-a.y;
  return bales.every(c=>{
    const f=clamp(((c.x-a.x)*x+(c.y-a.y)*y)/(x*x+y*y||1),0,1);
    return Math.hypot(a.x+f*x-c.x,a.y+f*y-c.y)>=c.r+6.85;
  });
}
// A small visibility graph lets the dog round straw bales without cutting
// through them. Dragged bends are mandatory waypoints, never shortcuts.
function detour(a,b,bales){
  if(clear(a,b,bales))return [b];
  const nodes=[a,b];
  for(const c of bales)for(let i=0;i<10;i++){
    const angle=i*Math.PI/5,r=c.r+10;
    nodes.push(inside(c.x+r*Math.cos(angle),c.y+r*Math.sin(angle)));
  }
  const cost=nodes.map(()=>Infinity),via=[],done=new Set();
  cost[0]=0;
  while(done.size<nodes.length){
    let u=-1;
    for(let i=0;i<nodes.length;i++)if(!done.has(i)&&cost[i]<(u<0?Infinity:cost[u]))u=i;
    if(u<0)return [];
    if(u===1){
      const path=[];
      while(u){path.unshift(nodes[u]);u=via[u];}
      return path;
    }
    done.add(u);
    for(let j=1;j<nodes.length;j++){
      const n=cost[u]+dist(nodes[u],nodes[j]);
      if(!done.has(j)&&n<cost[j]&&clear(nodes[u],nodes[j],bales)){cost[j]=n;via[j]=u;}
    }
  }
  return [];
}
export function pastureGame({pet,scarf,reduced,level=0,seed=1,signal=()=>{},paint}={}){
  level=[0,1,2].includes(level)?level:0;
  const variant=(seed>>>0)%6,flip=variant%2===1,dy=(Math.floor(variant/2)-1)*6;
  const y=v=>flip?244-v:v;
  const gate={y:y([119,94,83][level]+dy),half:[41,32,24][level]};
  const bales=level===0?[]:[{x:128,y:y(117+dy),r:12}];
  if(level===2)bales.push({x:78,y:y(152+dy),r:11});
  const groups=[[[89,77],[105,122],[77,151]],[[72,74],[93,118],[63,164]],[[86,70],[61,108],[121,178]]];
  let sheep=groups[level].map(([x,v],id)=>({id,x,y:y(v+dy),dir:id===1?'left':'right',
    vx:0,vy:0,moving:false,home:false,fear:0,scared:false}));
  let dog={x:26,y:y(158),dir:'right',moving:false,bark:0,slow:true},path=[],t=0,acc=0;
  let stroke=null,alert='',until=0,drive=0,marks=0,calls=0,scares=0,undoCount=0,cue=null;
  const history=[];
  const count=()=>sheep.reduce((n,a)=>n+Number(a.home),0);
  const say=(text,seconds=1.6)=>{alert=text;until=t+seconds;};
  function keep(){
    history.push(copy({dog,sheep,path,drive,calls,scares,marks}));
    if(history.length>18)history.shift();
  }
  function behind(a){
    // Sniffing suggests a pressure point. Never send the dog there on its own.
    let target={x:198,y:gate.y};
    for(const b of bales)if(!clear(a,target,[b])&&a.x<=b.x+10){
      target={x:b.x,y:b.y+(gate.y<b.y?-1:1)*(b.r+21)};break;
    }
    const d=dist(a,target)||1;
    return freePoint(inside(a.x+(a.x-target.x)*29/d,a.y+(a.y-target.y)*29/d),bales);
  }
  function sniff(a){
    cue={id:a.id,until:t+4};
    if(!path.length)dog.dir=facing(a.x-dog.x,a.y-dog.y);
    signal('sniff');say('到爪印那一侧，慢慢往羊靠近',3);
  }
  function order(p,start){
    if(start){keep();path=[];marks++;cue=null;}
    const last=path.at(-1)||dog;
    if(dist(last,p)<(start?2:4)||path.length>60)return;
    const goal=freePoint(p,bales);
    path.push(...detour(last,goal,bales));
    if(start){alert='';until=0;}
  }
  function command(id){
    if(count()===3)return;
    if(id==='undo'){
      const prev=history.pop();
      if(!prev){say('还没出发，先点一处草地');return;}
      ({dog,sheep,path,drive,calls,scares,marks}=prev);
      cue=null;stroke=null;undoCount++;
      say('回到上一步，换个方向试试');signal('pick');return;
    }
    if(id==='pace'){
      dog.slow=!dog.slow;signal('brush');
      say(dog.slow?'慢步 · 从侧后方稳稳推近':'快跑 · 先绕远，再切回慢步');return;
    }
    if(id!=='bark'||dog.bark>0)return;
    keep();dog.bark=.5;calls++;drive=1.1;cue=null;signal('bark');
    let heard=0;
    for(const a of sheep){
      const d=dist(a,dog);
      if(a.home||d>62||!clear(a,dog,bales))continue;
      heard++;
      const force=d<23?58:42;
      a.vx+=(a.x-dog.x)/(d||1)*force;
      a.vy+=(a.y-dog.y)/(d||1)*force;
      if(d<23)startle(a);
    }
    say(!heard?'离得太远，靠近一点再叫':sheep.some(a=>a.scared)?'吓着了，拉开距离再赶':'听到啦，留意它们往哪跑');
  }
  function input(kind,x,y){
    if(count()===3)return;
    if(kind==='cancel'){stroke=null;path=[];drive=0;dog.moving=false;return;}
    if(!Number.isFinite(x)||!Number.isFinite(y))return;
    const p=inside(x,y);
    if(kind==='down'){
      if(stroke)return;
      const a=sheep.find(a=>!a.home&&Math.hypot(x-a.x,y-a.y+7)<11);
      stroke={p,moved:false,animal:a,stop:Math.hypot(x-dog.x,y-dog.y+9)<10};
      if(!a&&!stroke.stop)order(p,true);
    }else if(stroke&&(kind==='move'||kind==='up')){
      if(!stroke.moved&&dist(p,stroke.p)>4){
        stroke.moved=true;
        if(stroke.stop||stroke.animal)order(p,true);
      }
      if(stroke.moved)order(p,false);
      if(kind==='up'){
        if(!stroke.moved){
          if(stroke.animal)sniff(stroke.animal);
          else if(stroke.stop){keep();path=[];drive=0;dog.moving=false;say('原地等你');}
        }
        stroke=null;
      }
    }
  }
  function startle(a){
    if(a.fear<=0){
      scares++;say('跑太近了，羊会散开');signal('brush');
      a.vy+=(a.y>=dog.y?1:-1)*21;
    }
    a.fear=.86;a.scared=true;
  }
  function tick(dt){
    t+=dt;
    dog.bark=Math.max(0,dog.bark-dt);
    drive=Math.max(0,drive-dt);
    if(cue&&(cue.until<t||sheep[cue.id].home))cue=null;
    dog.moving=path.length>0;
    if(dog.moving){
      const dest=path[0],d=dist(dog,dest),speed=dog.slow?34:87,k=Math.min(1,speed*dt/(d||1));
      if(d>.15)dog.dir=facing(dest.x-dog.x,dest.y-dog.y);
      dog.x+=(dest.x-dog.x)*k;dog.y+=(dest.y-dog.y)*k;
      if(k===1)path.shift();
      drive=1.24;
    }
    const free=sheep.filter(a=>!a.home);
    for(const a of free){
      a.fear=Math.max(0,a.fear-dt);a.scared=a.fear>0;
      const dx=a.x-dog.x,dy=a.y-dog.y,d=Math.hypot(dx,dy);
      const range=[47,42,51][a.id];
      const seen=d<range&&drive>0&&clear(a,dog,bales);
      if(seen&&dog.moving&&!dog.slow&&d<21)startle(a);
      let vx=0,vy=0;
      if(seen){
        const pressure=clamp((range-d)/23,0,1)*Math.min(1,drive*2.7);
        const speed=(a.scared?62:[39,36,43][a.id])*pressure;
        vx=dx/(d||1)*speed;vy=dy/(d||1)*speed;
        // Calm sheep prefer the herd's direction; rushing straight into a
        // group loses this alignment and sends the outside sheep scattering.
        if(!a.scared&&dx>0&&dog.slow){
          const w=level===0 ? .50 : .36;
          vx=vx*(1-w)+speed*w;
          vy=vy*(1-w)+clamp((gate.y-a.y)*.5,-speed,speed)*w;
        }
      }
      for(const b of free){
        if(a===b)continue;
        const sep=dist(a,b)||.1;
        if(sep<19){
          vx+=(a.x-b.x)/sep*(19-sep)*3;vy+=(a.y-b.y)/sep*(19-sep)*3;
        }else if(!a.scared&&sep<60&&sep>27){
          vx+=(b.x-a.x)*.075;vy+=(b.y-a.y)*.075;
        }
      }
      // Sheep drift from a fence back into reach. Near an open gate the
      // funnel only engages with forward pressure or a running start.
      vx+=Math.max(0,37-a.x)*1.2;
      vy+=Math.max(0,61-a.y)*1.3-Math.max(0,a.y-184)*1.3;
      const aligned=Math.abs(a.y-gate.y)<gate.half-3;
      if(a.x>162){
        if(aligned&&(vx>1||a.vx>2||a.x>=187)){
          vx=Math.max(vx,24);vy+=(gate.y-a.y)*.45;
        }else if(!aligned){
          vx-=Math.max(0,a.x-170)*1.55;
          if(seen&&dx>0)vy+=Math.sign(gate.y-a.y)*17;
        }
      }
      for(const b of bales){
        const gap=dist(a,b)-b.r-9;
        if(gap<8&&gap>=-1&&vx>0&&a.x<b.x)vy+=(a.y<b.y?-1:1)*(8-gap)*2.5;
      }
      const k=1-Math.exp(-dt*(a.scared?4.6:6.4));
      a.vx+=(vx-a.vx)*k;a.vy+=(vy-a.vy)*k;
    }
    for(const a of free){
      const pos=freePoint({x:clamp(a.x+a.vx*dt,12,199),y:clamp(a.y+a.vy*dt,43,201)},bales);
      if(Math.abs(pos.y-gate.y)>=gate.half-2&&pos.x>186){pos.x=186;a.vx=Math.min(0,a.vx);}
      a.moving=dist(pos,a)>.02;
      if(a.moving)a.dir=facing(pos.x-a.x,pos.y-a.y);
      a.x=pos.x;a.y=pos.y;
      if(a.x>=196){
        a.home=true;a.dir='left';a.moving=a.scared=false;
        a.x=a.id===1?227:212;a.y=gate.y+(a.id-1)*23;
        signal(count()===3?'found':'paw');
        say(count()===3?'三只羊都到家啦！':'进圈了！找找落单的羊');
      }
    }
    if(!path.length&&!dog.bark&&free.length&&drive<.1){
      const a=free.reduce((p,q)=>dist(q,dog)<dist(p,dog)?q:p);
      dog.dir=facing(a.x-dog.x,a.y-dog.y);
    }
  }
  const snapshot=()=>({t,level,gate,bales,dog,sheep,path});
  return {
    height:216,input,command,
    get controls(){return [{label:dog.slow?'换快跑':'换慢步',cmd:'pace'},{label:'汪一声',cmd:'bark'},{label:'退一步',cmd:'undo'}];},
    get count(){return count();},get done(){return count()===3;},
    get misses(){return scares+Math.max(0,calls-3)+Math.max(0,undoCount-1);},
    get hint(){
      if(count()===3)return '全都进圈了 · '+marks+' 次指路';
      if(until>t)return alert;
      if(!marks)return '拖动指路 · 绕到羊后面，赶进右门';
      if(dog.moving)return dog.slow?'慢慢靠近 · 点小狗停下':'快跑绕位，小心惊散羊群';
      return '点羊闻一闻，会标出建议站位';
    },
    inspect:()=>copy(snapshot()),
    update(dt){
      if(!Number.isFinite(dt)||dt<=0||count()===3)return;
      acc+=Math.min(.1,dt);
      while(acc>=1/60){tick(1/60);acc-=1/60;if(count()===3){path=[];dog.moving=false;break;}}
    },
    draw(g){
      paint(g,{...snapshot(),path:path.length?[dog,...path]:[],pet,scarf,reduced});
      if(!cue)return;
      const a=sheep[cue.id],p=behind(a);
      const x=Math.round(p.x),y=Math.round(p.y);
      g.fillStyle='#ffef9a';
      for(let j=1;j<5;j++)g.fillRect(Math.round(a.x+(p.x-a.x)*j/5),Math.round(a.y+(p.y-a.y)*j/5),2,2);
      for(const [u,v,w,h] of [[-3,-1,7,5],[-5,-4,2,3],[-1,-6,2,3],[3,-5,2,3]]){
        g.fillStyle='#74412b';g.fillRect(x+u-1,y+v-1,w+2,h+2);
        g.fillStyle='#ffe793';g.fillRect(x+u,y+v,w,h);
      }
    }
  };
}
