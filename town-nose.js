import {drawDog} from './town-dogs.js?v=release10';
import {drawItem} from './town-items.js?v=release10';
import {start,distance,gifts,giftNames,preset} from './town-days.js?v=snout14';

const W=184,H=154,{round,sin,cos,min,max}=Math;
const mix=(a,b,k)=>a.map((x,i)=>x+(b[i]-x)*k);
const clamp=(x,a,b)=>min(b,max(a,x));
const tints=[
  ['#ffd082','#fffac5','烤栗子'],['#85e5ee','#eaffff','海盐'],['#ff99b9','#fff1e0','桃花'],
  ['#aff28f','#fffde3','青草'],['#c2a2ff','#ffedf9','紫藤'],['#ff9977','#fff6ae','橘子']
];
export function perfume(id){
  let h=0;
  for(const c of id)h=(Math.imul(h,31)+c.charCodeAt(0))>>>0;
  return tints[h%tints.length];
}
const facing=(a,b)=>Math.abs(a[0]-b[0])<15?(a[1]>b[1]?'up':'down'):a[0]<b[0]?'right':'left';
function brushes(g){
  const r=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(round(x),round(y),round(w),round(h));};
  function puff(x,y,w,h,c){
    for(let i=-h;i<=h;i+=2){
      const dx=round(w*Math.sqrt(1-(i/(h+.5))**2));
      r(x-dx,y+i,2*dx+1,2,c);
    }
  }
  function paw(x,y,c){
    r(x-2,y-1,5,3,c);r(x-1,y-2,3,1,c);
    for(const i of [-1,1]){r(x+3*i-1,y-4,2,2,c);r(x+i-1,y-6,2,2,c);}
  }
  return {r,puff,paw};
}
function meadow(g,t,season){
  const {puff,r}=brushes(g);
  const [sky,hill,leaf,light,lawn,bright,deep]=[
    ['#93d0ce','#90bd96','#bb7f87','#ffb8af','#a9ce75','#c6df7e','#72a35c'],
    ['#8ccdcf','#7bb396','#448163','#92bc56','#9ec562','#bedb79','#689856'],
    ['#ffcc91','#b99b6c','#aa5d47','#efa650','#dbb266','#f2ca78','#af854c'],
    ['#b2d8de','#8bb1af','#528487','#daecdd','#cce4de','#fff8e9','#97bdc6']
  ][season];
  r(0,0,W,H,sky);puff(127,10,9,9,'#fff7c0');
  for(const x of [51,110,161]){r(x-10,9,21,3,'#fff4d6');r(x-5,6,9,4,'#fff4d6');}
  for(let i=0;i<8;i++)puff(i*30,26,30,7+(i*7)%11,hill);
  r(0,24,W,12,'#72b7ae');r(0,28,W,6,'#93d1c5');
  for(let i=0;i<17;i++)r((i*37+3*sin(t+i))%W,25+i%8,i%5+3,1,'#d7f0d7');
  r(0,35,W,H,lawn);
  for(let i=0;i<32;i++)puff((i*73)%W,41+(i*59)%114,7+i%14,3+i%3,bright);
  for(let i=0;i<215;i++){
    const x=(i*67+i*i*3)%187,y=37+(i*83+i*i)%119;
    r(x,y,2,1,i%3?bright:deep);
    if(!(i%5)){r(x-1,y-2,1,2,deep);r(x+2,y-1,1,1,deep);}
  }
  for(const y of [31,36]){r(35,y,120,3,'#926145');r(35,y,120,1,'#ffdea4');}
  for(let x=34;x<156;x+=14){r(x,28,5,13,'#986d49');r(x,28,3,12,'#e5af77');r(x,27,5,2,'#ffe7b0');}
  for(const side of [0,1]){
    const x=side?172:11;
    puff(x,48,20,6,deep);r(x-5,6,11,40,'#654838');r(x-3,18,6,28,'#996341');
    r(x-9,43,20,4,'#79503a');r(x-1,26,2,15,'#af7840');
    for(let i=0;i<9;i++){
      const u=x+(side?-1:1)*((i*19)%54-13),y=(i*5)%13+5-(i%3)*7;
      puff(u,y,19,15,'#356553');puff(u,y-3,18,14,leaf);puff(u+2,y-8,16,11,light);
      for(let j=0;j<5;j++)r(u-8+(j*17)%19,y+(i*j)%8,3,2,i%3?light:'#ffe6ad');
    }
    for(let i=0;i<12;i++){
      const u=(side?183:0)+(side?-1:1)*(i%4)*3,y=53+i*10;
      puff(u,y,9,7,'#406d4d');puff(u,y-2,8,6,deep);puff(u,y-5,6,4,bright);
    }
  }
  for(let i=0;i<41;i++){
    const x=(i*41)%179,y=i<19?40+(i*3)%10:147+(i%7);
    puff(x,y,9,6,deep);puff(x,y-2,8,4,lawn);
    for(let k=0;k<2;k++){
      const u=x-4+k*6,v=y-4+(i*k)%4;
      r(u,v,1,5,deep);r(u-2,v-1,5,2,i%3?'#fffbd8':'#ef937e');r(u-1,v-2,2,4,i%3?'#fffbd8':'#ef937e');r(u-1,v-1,2,2,'#e59e38');
    }
  }
  for(let i=0;i<16;i++){
    const x=(i*83+sin(t*.7+i)*8+10)%W,y=(i*13+t*(2+i%4))%H;
    r(x,y,2,1,season===0?'#ffdde1':'#fffad4');
  }
}
function trail(g,a,b,t,tint,loud){
  const {r,paw,puff}=brushes(g);
  const len=distance(a,b),ux=(a[1]-b[1])/len,uy=(b[0]-a[0])/len;
  for(let j=0;j<3;j++){
    const n=round(len/2);
    for(let i=0;i<n;i++){
      const q=(i+1)/n,[x,y]=mix(a,b,q);
      const bend=sin(q*6.28+t*3+j*2)*sin(q*3.14)*(j===2?9:5);
      g.globalAlpha=j===0 ? .85 : j===1 ? .4 : .24;
      r(x+ux*bend,y+uy*bend,j?2:3,2,tint[j%2]);
    }
  }
  g.globalAlpha=1;
  for(let i=0;i<5;i++){
    const q=(i*.2+t*.46)%1,[x,y]=mix(a,b,q),size=i%2?2:1;
    const h=sin(q*6.28+t*3)*sin(q*3.14)*5;
    r(x+h*ux,y+h*uy,1+size,1+size,tint[1]);
  }
  const [x,y]=b;
  g.globalAlpha=.22;puff(x,y,15+round(2*sin(t*4)),10,tint[0]);g.globalAlpha=1;
  puff(x,y,9,7,loud?'#364068':'#456555');paw(x,y+2,tint[1]);
}
export function drawMeadow(g,{pet,friend,tag,path=[],step=0,mode='play',gift=0,season=1,t=0,q=0,known=false,probing=false,tip}){
  const {puff,paw,r}=brushes(g),tint=perfume(tag);
  const home=step?path[step-1]:start,goal=path[step],dig=mode==='dig',done=mode==='found',hide=mode==='hide';
  const sniff=mode==='sniff'||probing||mode==='go',move=mode==='go';
  const warm=tip&&goal?clamp(1-distance(tip,goal)/68,0,1):0;
  // Follow the finger with the whole body. Only move a few steps until
  // release. Landing on a paw is a play bow, never a stretched sprite.
  const here=move?mix(home,goal,q):warm?mix(home,goal,min(.17,7/distance(home,goal))*warm):home;
  meadow(g,t,season);
  if(sniff){
    r(0,0,W,H,'#15143bbd');
    for(let i=0;i<38;i++)r((i*31)%W,(i*17+2*sin(t+i))%H,1,1,'#cdedff');
  }
  for(let i=0;i<step;i++){
    const a=i?path[i-1]:start,b=path[i];
    for(let j=1;j<=4;j++){const [x,y]=mix(a,b,j/4);paw(x,y+(j%2?2:-2),sniff?'#819aa3':'#66915799');}
  }
  if(goal&&sniff)trail(g,home,goal,t,tint,true);
  if(tip&&sniff){
    const size=clamp(16-distance(tip,goal)*.19,3,15);
    g.globalAlpha=.32;puff(...tip,round(size),round(size),tint[0]);g.globalAlpha=1;
    r(tip[0]-1,tip[1]-1,3,3,tint[1]);
  }
  const [x,y]=here,side=x>92?-1:1;
  const dir=done?(side>0?'right':'left'):goal?facing(home,goal):'down';
  const dog=(p,X,Y,pose,dir)=>{
    puff(X,Y,14,3,'#243b4c42');
    drawDog(g,p.breed,X,Y,{pet:p,scarf:p.scarf,dir,time:t,pose,look:tip?Math.sign(tip[0]-X):0});
  };
  if(dig||done){
    puff(x,y,12,4,'#997143');puff(x,y,9,3,'#6b5034');
    if(dig)for(let k=0;k<10;k++){const a=(t*2+k*.1)%1;r(x+(k%2?1:-1)*a*23,y-13*sin(a*3.14),3,2,k%2?'#9c6443':'#eec278');}
  }
  if(done){
    dog(friend,x+36*side,y,known?'bow':'paw',side===1?'left':'right');
    for(let j=0;j<14;j++){
      const a=j*6.28/14;
      r(x+18*side+sin(a)*(14+sin(t*3)*3),y-37+cos(a)*12,2,2,j%2?'#fff7d1':tint[0]);
    }
  }
  dog(pet,x,y,done?'happy':dig?'dig':move?'walk':warm>.66?'bow':warm>.32?'paw':sniff?'sniff':hide?'idle':known?'bow':'sniff',dir);
  if(warm>.66)for(let i=-1;i<2;i++){
    const u=x+i*7,v=y-40+round(sin(t*6+i)*2);
    r(u,v,2,5,tint[1]);r(u-1,v+2,4,1,tint[0]);
  }
  if(done||hide){
    const u=x+(done?18*side:0),v=y-38+round(sin(t*3));
    puff(u,v,10,10,'#785138');puff(u,v,9,9,'#ffefb5');drawItem(g,gifts[gift],u,v);
  }else if(goal&&!sniff){
    const [u,v]=mix(home,goal,.29);
    for(let i=0;i<4;i++){
      const k=(i*.25+t*.8)%1;
      r(u+(x-u)*k-1,v-14+(y-v)*k+sin(k*7)*2,2,2,tint[i%2]);
    }
  }
}
// Draw the sender's walk and the receiver's nose following it. This is
// the actual shared drawing, played in either direction with the finger.
export function drawMemory(g,{pet,friend,tag,path,gift,season,time=0,progress=1}){
  const u=clamp(progress,0,1)*3;
  const step=Math.min(3,Math.floor(u)),q=u-step;
  const {puff,r}=brushes(g),tint=perfume(tag);
  drawMeadow(g,{pet,friend,tag,path,season,gift,step,q,t:time,mode:step===3?'found':'go',known:true});
  if(step===3)return;
  const ahead=min(u+.78,3),leg=min(2,Math.floor(ahead));
  const a=leg?path[leg-1]:start,b=path[leg],[x,y]=mix(a,b,ahead-leg);
  g.globalAlpha=.7;
  puff(x,y,13,3,'#35415f');
  drawDog(g,friend.breed,x,y,{dir:facing(a,b),time:time+.2,pet:friend,scarf:friend.scarf,pose:ahead===3?'dig':'walk'});
  g.globalAlpha=1;
  for(let i=0;i<6;i++)r(x-12+4*i,y-34+sin(i+time*5)*3,2,2,tint[i%2]);
}
// Stop at every turn. A finger can explore until it finds the luminous paw,
// or the accessible button can follow a remembered turn. No time limits.
export function mountNose(root,{pet,friend,tag,path:route,season,gift=0,known,reduce,signal,finish,back}){
  const hide=!route,path=route||[];
  const state={pet,friend,tag,path,gift,season,known,step:0,mode:hide?'hide':'play',q:0,t:0};
  root.innerHTML='<canvas class="noseField" width="184" height="154" aria-label="草地上的气味"></canvas>'+
    '<div class="growHint" role="status"></div><button class="row primary noseGo"></button>'+
    (hide?'<div class="growPair"><button class="row noseUndo">退一步</button><button class="row nosePlan">换条小路</button></div>':'')+
    '<button class="row growBack">回到闻见你</button>';
  const $=sel=>root.querySelector(sel),field=$('canvas'),g=field.getContext('2d'),go=$('.noseGo');
  let alive=true,frame,last=0,age=0,holding=null,plan=0,sample=null;
  const draw=()=>drawMeadow(g,state);
  const here=()=>path.at(-1)||start;
  function show(){
    const n=state.step,mode=state.mode;
    $('.growHint').textContent=hide?(n===3?'想换个藏处？点草地就能挪动。':'划过草地，留三枚爪印　'+n+' / 3'):
      mode==='found'?friend.name+'藏的'+giftNames[gift]+'！':mode==='dig'?'就在脚下！':
      mode==='go'?'跟上啦！':mode==='sniff'?'点亮起的爪印，或让它带路':(n?'气味更近了…':known?'它认出了'+friend.name+'！':'按住草地闻一闻，滑向发光的爪印');
    go.textContent=hide?(n===3?'藏在这里':'帮我画完'):mode==='found'?'收下礼物':mode==='sniff'?'跟着它走':'闻一闻　'+min(3,n+1)+' / 3';
    go.disabled=['go','dig'].includes(mode);
    if(hide)$('.noseUndo').disabled=!n;
    draw();
  }
  function set(mode){age=0;state.mode=mode;state.q=0;state.tip=null;show();}
  function place(p,drag){
    const v=[clamp(round(p[0]),23,161),clamp(round(p[1]),53,137)];
    if(path.length===3){
      if(distance(path[1],v)>=25)path[2]=v;
    }else if(distance(here(),v)>=(drag?36:25)){path.push(v);signal('paw');}
    state.step=path.length;show();
  }
  const pos=e=>{
    const b=field.getBoundingClientRect();
    return [(e.clientX-b.left)*W/b.width,(e.clientY-b.top)*H/b.height];
  };
  function follow(){signal('paw');set('go');}
  function probe(e){
    state.tip=pos(e);
    const near=distance(state.tip,path[state.step])<23;
    if(near&&!sample)signal('stroke');
    if(near!==sample)$('.growHint').textContent=near?'尾巴摇起来了，松手！':'跟着鼻尖，滑到亮爪印上';
    sample=near;draw();
  }
  field.onpointerdown=e=>{
    if(!alive||holding!=null||e.button!==0||!['hide','play','sniff'].includes(state.mode))return;
    field.setPointerCapture?.(e.pointerId);holding=e.pointerId;
    if(hide)return place(pos(e),false);
    signal('paw');set('sniff');probe(e);
  };
  field.onpointermove=e=>{if(holding===e.pointerId)hide?place(pos(e),true):probe(e);};
  field.onpointerup=e=>{
    if(holding!==e.pointerId)return;
    holding=null;
    if(hide)return;
    state.tip=null;
    if(sample&&state.mode==='sniff')follow();
    sample=null;show();
  };
  field.onpointercancel=()=>{holding=null;state.tip=null;sample=null;show();};
  if(hide){
    $('.noseUndo').onclick=()=>{path.pop();state.step=path.length;show();};
    $('.nosePlan').onclick=()=>{path.splice(0,3,...preset(plan++));state.step=3;show();};
  }
  go.onclick=()=>{
    if(!alive||holding!=null)return;
    if(hide&&path.length<3){
      for(const v of preset(plan++))if(distance(here(),v)>=25&&path.length<3)path.push(v);
      if(path.length<3)path.push(here()[0]>90?[32,89]:[150,86]);
      state.step=3;show();return;
    }
    if(hide||state.mode==='found')return finish({hits:3,path,gift});
    if(state.mode==='play'){signal('paw');set('sniff');}
    else if(state.mode==='sniff')follow();
  };
  $('.growBack').onclick=back;
  function tick(ms){
    if(!alive)return;
    const dt=min(.08,(ms-last)/1000);
    if(dt<.032){frame=requestAnimationFrame(tick);return;}
    last=ms;age+=dt;state.t=reduce?0:state.t+dt;
    if(state.mode==='go'){
      state.q=reduce?1:min(1,age/(.22+distance(path[state.step],state.step?path[state.step-1]:start)*.005));
      if(state.q===1){
        state.step++;signal(state.step===3?'stroke':'paw');set(state.step===3?'dig':'play');
      }
    }else if(state.mode==='dig'&&age>(reduce ? .13 : .73)){signal('found');set('found');}
    if(!reduce)draw();
    frame=requestAnimationFrame(tick);
  }
  show();frame=requestAnimationFrame(tick);
  return ()=>{alive=false;cancelAnimationFrame(frame);};
}
