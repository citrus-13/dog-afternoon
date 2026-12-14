import {drawDog} from './town-dogs.js?v=release10';
import {drawItem} from './town-items.js?v=release10';

/* A tiny side-scrolling walk. A tap invites both dogs to play; there is no
 * correct location, deadline, or score to lose. All art is painted at 168×104. */
const W=168,H=104,STRIDE=144;
export const RAMBLE_KINDS=Object.freeze(['morning','sea','firefly','rain','snow','party']);
const THEMES={
  morning:{title:'晨光追球',action:'踢球，一起追',cue:'小伙伴把球推过来，轮到你啦。',reply:'追到了！它把球留给你。',sky:'#f6cdb1',haze:'#f6e2b9',hill:'#a3b8a0',far:'#8eaa91',land:'#bac68e',shade:'#91a36c',path:'#e5d5a4',ink:'#536b48',light:'#fff2c6'},
  sea:{title:'海边寻宝',action:'一起挖贝壳',cue:'这堆沙在发亮，一起挖挖看。',reply:'一枚贝壳，两只开心的小鼻子。',sky:'#b8dfdc',haze:'#e1efda',hill:'#85c9c1',far:'#4fadae',land:'#efd9aa',shade:'#d5b987',path:'#f6e4b7',ink:'#476f70',light:'#fff5ce'},
  firefly:{title:'萤火夜游',action:'跟着亮光跳一下',cue:'它发现一颗亮光，轻轻跟上。',reply:'亮光绕了一圈，又回到你们身边。',sky:'#28364c',haze:'#3a4b60',hill:'#405e67',far:'#2c5054',land:'#3d655b',shade:'#294d4b',path:'#62816b',ink:'#385c54',light:'#e4f6b6'},
  rain:{title:'雨天踩水',action:'一起踩水坑',cue:'小伙伴抬起一只脚：一起？',reply:'噗嗒！两圈水花碰到了一起。',sky:'#a8b8c4',haze:'#c4d2d3',hill:'#819ea1',far:'#6d9292',land:'#91aa9c',shade:'#6d9088',path:'#b7bcaa',ink:'#476f6b',light:'#f1e7b5'},
  snow:{title:'雪地寻宝',action:'一起刨雪',cue:'雪下面藏了什么？它在等你。',reply:'找到啦！留下一对小爪印。',sky:'#b7c9df',haze:'#e3dce2',hill:'#b4c5d5',far:'#8fa8bd',land:'#eff1ed',shade:'#c2d3df',path:'#e3e9e9',ink:'#586b82',light:'#fff4d2'},
  party:{title:'小镇派对',action:'顶起彩球',cue:'彩球落下来啦，和它接住！',reply:'你顶一下，它再顶一下。',sky:'#ebbec1',haze:'#f6d5bd',hill:'#ad9baa',far:'#84968e',land:'#c7c394',shade:'#9aa77b',path:'#e8d2a4',ink:'#805e67',light:'#fff2c5'},
};
const kindOf=kind=>RAMBLE_KINDS.includes(kind)?kind:'morning';
const patternOf=n=>Number.isInteger(n)&&n>=0&&n<6?n:0;
const clamp=n=>Math.max(0,Math.min(1,n));
const ease=n=>{n=clamp(n);return n*n*(3-2*n);};
const lerp=(a,b,q)=>a+(b-a)*q;
const between=(a,b,q)=>({x:lerp(a.x,b.x,q),y:lerp(a.y,b.y,q)});
const actor=(x,y,dir,pose='idle')=>({x,y,dir,pose});

function actors(kind,q,quiet=false){
  const approach=quiet?1:ease(q/.28),p=actor(lerp(47,70,approach),lerp(89,93,approach),'right'),f=actor(lerp(111,118,approach),lerp(85,89,approach),'left');
  p.pose=q<.28&&!quiet?'walk':'paw';f.pose=q<.15?'bow':'paw';
  if(kind==='morning'){
    const chase=quiet?1:ease((q-.23)/.65);
    p.x=lerp(47,99,chase);p.y=91;f.x=lerp(111,139,chase);f.y=86;
    p.pose=quiet?'paw':q<.23?'bow':q<.9?'walk':'happy';f.pose=quiet?'paw':q<.23?'paw':q<.82?'walk':'bow';f.dir=q<.23||q>.82?'left':'right';
  }else if(kind==='sea'||kind==='snow'){
    p.pose=q<.28&&!quiet?'walk':'dig';f.pose=q<.33?'sniff':'dig';
  }else if(kind==='rain'){
    if(!quiet){p.y-=Math.sin(clamp((q-.25)/.35)*Math.PI)*10;f.y-=Math.sin(clamp((q-.56)/.32)*Math.PI)*8;}
    p.pose=q<.28&&!quiet?'walk':q<.63?'paw':'happy';f.pose=q<.56?'paw':'happy';
  }else if(kind==='firefly'){
    if(!quiet){f.y-=Math.sin(clamp((q-.17)/.35)*Math.PI)*11;p.y-=Math.sin(clamp((q-.49)/.35)*Math.PI)*9;}
    p.pose=q>.49?'paw':'idle';f.pose=q>.17?'paw':'idle';
  }else if(kind==='party'){
    p.x=lerp(47,66,approach);f.x=lerp(111,120,approach);
    if(!quiet){p.y-=Math.sin(clamp((q-.15)/.36)*Math.PI)*6;f.y-=Math.sin(clamp((q-.55)/.36)*Math.PI)*7;}
    p.pose=q<.5?'paw':'happy';f.pose=q<.55?'bow':'paw';
  }
  return {pet:p,friend:f};
}

/** Pure, deterministic state machine. Only tap() starts one of three plays. */
export function rambleRound(kind='morning',pattern=0,{reduce=false}={}){
  kind=kindOf(kind);pattern=patternOf(pattern);
  let mode='ready',stage=0,hits=0,elapsed=0,time=0;
  const quiet=()=>typeof reduce==='function'?Boolean(reduce()):Boolean(reduce);
  const duration=()=>mode==='play'?(quiet() ? .28 : 1.75):mode==='react'?(quiet() ? .35 : .68):mode==='travel'?(quiet() ? .12 : 1.1):Infinity;
  function tap(){if(mode!=='ready')return {type:'wait'};mode='play';elapsed=0;return {type:'play',kind,stage};}
  function step(dt){
    if(!Number.isFinite(dt)||dt<=0||mode==='done')return [];
    dt=Math.min(.1,dt);time+=dt;elapsed+=dt;
    if(elapsed+1e-8<duration())return [];
    elapsed=0;
    if(mode==='play'){mode='react';hits++;return [{type:'shared',hits}];}
    if(mode==='react'){
      if(hits===3){mode='done';return [{type:'done',hits:3}];}
      mode='travel';return [{type:'walk',stage:stage+1}];
    }
    if(mode==='travel'){stage++;mode='ready';return [{type:'ready',stage}];}
    return [];
  }
  function state(){
    const q=clamp(elapsed/duration()),base=stage*STRIDE,still=quiet();
    let pair={pet:actor(47,89,'right'),friend:actor(111,85,'left','paw')},camera=base;
    if(mode==='play')pair=actors(kind,still ? .76 : q,still);
    else if(mode==='react'||mode==='done'){
      pair=actors(kind,1,true);pair.pet.pose='happy';pair.friend.pose='happy';pair.friend.dir='left';
    }else if(mode==='travel'){
      const end=actors(kind,1,true),travel=still?1:ease(q);
      pair={pet:{...between(end.pet,{x:STRIDE+47,y:89},travel),dir:'right',pose:still?'idle':'walk'},friend:{...between(end.friend,{x:STRIDE+111,y:85},travel),dir:'right',pose:still?'idle':'walk'}};
      camera+=STRIDE*travel;
    }
    pair.pet.x+=base;pair.friend.x+=base;
    return {kind,pattern,mode,stage,hits,elapsed,time,q,camera,focus:base+98,pet:pair.pet,friend:pair.friend};
  }
  return {tap,step,state};
}

function box(g,x,y,w,h,c){w=Math.round(w);h=Math.round(h);if(w<1||h<1)return;g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),w,h);}
function dot(g,x,y,c){box(g,x,y,1,1,c);}
function oval(g,x,y,rx,ry,c){for(let j=-ry;j<=ry;j++){const v=Math.round(rx*Math.sqrt(Math.max(0,1-j*j/(ry+.35)**2)));box(g,x-v,y+j,2*v+1,1,c);}}
function star(g,x,y,c){box(g,x-2,y,5,1,c);box(g,x,y-2,1,5,c);}
function heart(g,x,y,c){box(g,x-3,y-2,2,2,c);box(g,x+1,y-2,2,2,c);box(g,x-3,y,6,2,c);box(g,x-2,y+2,4,1,c);box(g,x-1,y+3,2,1,c);}
function cloud(g,x,y,c){box(g,x-13,y,31,3,c);box(g,x-8,y-3,21,3,c);box(g,x-2,y-5,10,2,c);}
function tree(g,x,y,kind,small=false){
  const night=kind==='firefly',snow=kind==='snow',rain=kind==='rain',bark=night?'#294448':rain?'#637f78':'#847d60',dark=night?'#294d51':snow?'#8aa5af':rain?'#618785':'#70946e',mid=night?'#3b655d':snow?'#c9d8db':rain?'#87a398':'#93ad7c',light=night?'#4b7867':snow?'#f4f3ec':rain?'#abc0a5':'#c0c991';
  const h=small?20:30;box(g,x-1,y-h,3,h,bark);box(g,x,y-h+5,1,h-5,mid);
  for(const [a,b,r]of [[-7,-h+3,9],[7,-h+1,10],[0,-h-8,11]]){oval(g,x+a,y+b,r,6,dark);oval(g,x+a-1,y+b-2,r-2,4,mid);box(g,x+a-4,y+b-5,6,2,light);}
}
function pine(g,x,y,snow){
  box(g,x-1,y-25,3,26,snow?'#8995a0':'#3e5a56');
  for(let i=0;i<4;i++){const w=5+i*3;for(let j=0;j<6;j++)box(g,x-w+j,y-29+i*6-j,2*(w-j)+1,1,snow?'#8ca9b4':'#41685c');if(snow){box(g,x-w+1,y-29+i*6,2*w-1,2,'#edf1ee');box(g,x-w+4,y-31+i*6,2*w-7,2,'#f9f6ec');}}
}
function cottage(g,x,y,snow=false,night=false){
  box(g,x,y,28,21,night?'#3c535d':snow?'#b49794':'#e0c49f');box(g,x+23,y,5,21,night?'#344750':'#ab8f79');
  for(let j=0;j<7;j++)box(g,x-3+j,y-1-j,34-j*2,1,snow?'#eaf0ed':night?'#344851':'#8c7c70');
  box(g,x+19,y-9,3,7,night?'#344851':'#a48a7b');
  box(g,x+5,y+5,7,8,night?'#e7c879':'#fff0c1');box(g,x+8,y+5,1,8,'#ab9a7e');box(g,x+5,y+9,7,1,'#ab9a7e');box(g,x+17,y+8,6,13,night?'#8e8d6c':'#9b8c75');
  if(snow){box(g,x-3,y-2,34,2,'#fbf8ee');box(g,x+3,y+21,24,2,'#d4dfe2');}
}
function flower(g,x,y,c='#f7e3ab'){box(g,x,y,1,5,'#718f65');box(g,x-2,y-2,5,3,c);box(g,x-1,y-3,3,5,c);dot(g,x,y-1,'#d4a75d');}
function shell(g,x,y){drawItem(g,'shell',Math.round(x),Math.round(y));}
function ball(g,x,y,party=false,turn=0){
  if(!party){drawItem(g,'ball',Math.round(x),Math.round(y));return;}
  oval(g,x,y,7,7,'#a46b71');oval(g,x,y-1,6,6,'#f5d477');
  box(g,x-5,y-3,4,6,'#e3898e');box(g,x-3,y-5,3,10,'#eea1a0');box(g,x+1,y-5,3,10,'#85b9b1');box(g,x+4,y-3,2,6,'#63a6a8');box(g,x-2+(turn%2),y-5,3,2,'#fff0c3');
}
function bunting(g,offset,y){
  for(let x=-32;x<208;x+=1){const dip=Math.round(Math.sin((x+offset)*Math.PI/76)*3);box(g,x,y+dip,1,1,'#927d7e');}
  for(let i=-1;i<7;i++){const x=i*31-offset%31,dip=Math.round(Math.sin((x+offset)*Math.PI/76)*3),c=['#dc8c91','#e6bd70','#85a99f'][((i+7)%3)];for(let j=0;j<6;j++)box(g,x+j,y+dip+1+j,12-j*2,1,c);}
}
function landscape(g,s,t){
  const kind=s.kind,a=THEMES[kind],cam=s.camera,seed=s.pattern*11;
  box(g,0,0,W,H,a.sky);box(g,0,28,W,30,a.haze);
  if(kind==='firefly'){
    oval(g,135,17,8,8,'#eee8b7');oval(g,139,14,7,7,a.sky);
    for(let i=0;i<17;i++)dot(g,(i*31+seed)%168,5+i*17%32,i%3?'#8ca3a6':'#d9dab5');
  }else{oval(g,kind==='snow'?40:132,18,kind==='party'?10:9,kind==='party'?10:9,kind==='rain'?'#d8ddcd':'#fff0c5');cloud(g,34-cam*.08%42,13,a.haze);cloud(g,113-cam*.12%36,28,a.haze);}
  for(let i=-1;i<6;i++)oval(g,i*51+25-cam*.19%51,49+(i%2)*2,35,13,a.hill);
  if(kind==='sea'){
    box(g,0,40,W,30,'#6fbab9');box(g,0,47,W,23,'#8bd2c8');box(g,0,59,W,14,'#b7dfcc');
    for(let j=0;j<4;j++)for(let i=-1;i<8;i++){const x=i*31+Math.sin(t*.8+j)*6+(j%2)*13-cam*.35%31;box(g,x,44+j*7,18+j*2,1,j===3?'#edf0d9':'#c3e9d8');}
    for(let j=0;j<3;j++)box(g,0,69+j,168,1,['#e7efcf','#f9efd0','#eedcaf'][j]);
    const sailX=112-cam*.06;box(g,sailX,28,1,12,'#719795');for(let j=0;j<9;j++)box(g,sailX-8+j,29+j,8-j,1,'#f8eaca');box(g,sailX-9,40,17,2,'#5e999a');
  }else{
    for(let i=-1;i<7;i++)oval(g,i*32+12-cam*.35%32,52,22,10,a.far);
    if(kind==='snow'){cottage(g,108-cam*.3%180,33,true);for(let i=-1;i<6;i++)pine(g,i*46+11-cam*.48%46,58,true);}
    else if(kind==='firefly'){cottage(g,135-cam*.28%220,38,false,true);for(let i=-1;i<5;i++)pine(g,i*55-cam*.4%55,57,false);}
    else{cottage(g,120-cam*.3%205,33);for(let i=-1;i<5;i++)tree(g,i*60+2-cam*.42%60,57,kind,true);}
  }
  const horizon=kind==='sea'?73:60;
  box(g,0,horizon,W,H-horizon,a.land);
  box(g,0,76,W,24,a.path);box(g,0,76,W,2,kind==='firefly'?'#76907a':kind==='snow'?'#f7f7ee':a.light);
  for(let i=0;i<62;i++){const x=((i*43+seed-cam)%201+201)%201-16,y=horizon+3+(i*19%(H-horizon-3));box(g,x,y,2+i%3,1,i%4?a.shade:a.light);}
  for(let i=-1;i<6;i++){
    const x=i*68+12-cam%68;
    if(kind==='snow'){oval(g,x,66,17,4,'#d9e3e7');oval(g,x-2,65,14,3,'#f6f7ee');}
    else if(kind==='sea'){box(g,x,79,2,6,'#93a778');box(g,x+3,77,1,6,'#a8b48a');dot(g,x-3,85,'#d2ad80');}
    else if(kind==='firefly'){box(g,x,63,1,9,'#94b58a');box(g,x+3,66,1,6,'#94b58a');box(g,x-2,64,2,3,'#c7cba2');}
    else{flower(g,x,69,kind==='rain'?'#ead9af':kind==='party'?'#f3bfad':'#f9edba');flower(g,x+5,70,kind==='party'?'#d09baa':'#e8c298');}
  }
  if(kind==='morning'){
    for(let i=-1;i<4;i++){const x=i*86+3-cam*.9%86;box(g,x,58,3,14,'#c6b890');box(g,x+24,58,3,14,'#c6b890');box(g,x-1,61,29,2,'#e4d7ae');box(g,x-1,67,29,2,'#e4d7ae');}
  }else if(kind==='rain'){
    const x=18-cam*.7%220;box(g,x-2,47,2,22,'#977f62');for(let j=0;j<8;j++)box(g,x-15+j,45-j,29-j*2,1,j%2?'#e6c57f':'#ebd396');box(g,x-15,45,29,2,'#ad9d76');
  }else if(kind==='party'){
    bunting(g,cam*.3,12);for(let i=-1;i<5;i++){const x=i*53+23-cam*.45%53;box(g,x,19,1,16,'#a58c7d');oval(g,x,38,5,6,i%2?'#e7b67c':'#df9f9e');box(g,x-2,33,3,2,'#fff0c4');}
    const x=14-cam*.8%250;box(g,x-11,64,31,2,'#b28674');box(g,x-7,66,2,9,'#9b7d6a');box(g,x+14,66,2,9,'#9b7d6a');box(g,x-10,62,29,2,'#e2a99e');box(g,x,57,8,5,'#f0d9ab');box(g,x+1,56,6,2,'#f7ebc7');
  }
}
function feature(g,s,stage,t,quiet=false){
  const kind=s.kind,x=stage*STRIDE+98-s.camera,active=stage===s.stage,done=stage<s.hits,playing=active&&s.mode==='play',q=playing?(quiet ? .76 : s.q):1;
  if(x < -60||x>W+60)return;
  if(kind==='rain'){
    oval(g,x,92,32,7,'#7c9c9b');oval(g,x,90,30,6,'#a1c9c7');box(g,x-19,87,22,1,'#d9e6d9');box(g,x+4,92,16,1,'#d9e6d9');
    if(playing||done){const r=playing?9+Math.floor(q*19):23;oval(g,x,91,r,3,'#d5e8dc');oval(g,x,91,r-2,2,'#9ec5c3');}
  }else if(kind==='sea'||kind==='snow'){
    const snow=kind==='snow';oval(g,x,94,23,5,snow?'#c3d6e0':'#d3b181');oval(g,x,91,21,6,snow?'#ffffff':'#f3dfb2');box(g,x-11,87,10,2,snow?'#f6f8f2':'#fff0c7');
    if(done||(playing&&q>.68)){
      oval(g,x,93,11,3,snow?'#b6cad6':'#bfa37b');
      if(snow)drawItem(g,['carrot','pinecone','bell'][(stage+s.pattern)%3],Math.round(x),88);else shell(g,x,88);
    }
  }else if(kind==='morning'){
    oval(g,x,94,20,3,'#c4c58c');if(!active||s.mode==='ready')ball(g,x,86,false);
  }else if(kind==='firefly'){
    oval(g,x,93,24,4,'#6d8d6b');oval(g,x,93,18,2,'#8ba875');
    for(let i=0;i<6;i++){const angle=i*Math.PI/3+t*.6,fx=x+Math.cos(angle)*19,fy=59+Math.sin(angle)*9;box(g,fx-1,fy-1,3,3,'#6f9872');dot(g,fx,fy,'#e9f4ae');}
  }else if(kind==='party'){
    oval(g,x,94,30,4,'#c1aa89');box(g,x-26,92,51,2,'#e8b5a2');for(let i=0;i<12;i++)box(g,x-23+i*4,92,2,2,i%2?'#f4d3a9':'#dd9a91');
    if(!active||s.mode==='ready')ball(g,x,73,true,Math.floor(t));
  }
  if(done&&stage<s.stage){for(const offset of [-6,6]){box(g,x+offset-2,98,3,2,THEMES[kind].shade);dot(g,x+offset-2,96,THEMES[kind].shade);dot(g,x+offset,96,THEMES[kind].shade);}}
}
function dog(g,p,pet,t,camera,shade){
  const x=p.x-camera;oval(g,x,p.y+2,13,2,shade);
  const ink={fillStyle:g.fillStyle,fillRect(x,y,w,h){box(g,x,y,w,h,this.fillStyle);}};
  drawDog(ink,pet?.breed||'hana',x,p.y,{pet,scarf:pet?.scarf,dir:p.dir,pose:p.pose,time:t});
}
function playEffects(g,s,t,quiet){
  const kind=s.kind,x=s.focus-s.camera,playing=s.mode==='play',q=quiet ? .76 : s.q;
  if(kind==='morning'&&playing){
    const bx=q<.23?lerp(x,65-s.camera+s.stage*STRIDE,q/.23):lerp(65,151,ease((q-.23)/.65))-s.camera+s.stage*STRIDE;
    ball(g,bx,86-(quiet?0:Math.abs(Math.sin(q*15))*4),false);
    if(q>.25&&q<.9){box(g,bx-14,84,5,1,'#fff0bc');box(g,bx-18,87,6,1,'#fff0bc');}
  }else if(kind==='party'&&playing){
    const bx=q<.5?lerp(74,118,q/.5):lerp(118,89,(q-.5)/.5),arc=Math.abs(Math.sin(q*Math.PI*2));ball(g,bx+s.stage*STRIDE-s.camera,58-(quiet?8:arc*20),true,Math.floor(q*8));
  }
  if(playing&&['sea','snow','rain'].includes(kind)){
    for(let i=0;i<9;i++){
      const beat=(q*2.7+i*.19)%1,spread=(i%2?-1:1)*(9+beat*20),y=88-Math.sin(beat*Math.PI)*(8+i%3*3),c=kind==='snow'?'#ffffff':kind==='rain'?'#d8eee4':'#fff0c7';
      box(g,x+spread,y,2,2,c);
    }
  }
  if(kind==='firefly'&&(playing||s.mode==='react')){
    const fx=x+Math.sin((quiet?1:q)*Math.PI*2)*22,fy=43-Math.sin((quiet ? .5 : q)*Math.PI)*11;
    oval(g,fx,fy,5,4,'#799f77');star(g,fx,fy,'#f5f4b7');
  }
  if(s.mode==='ready'){
    const y=kind==='firefly'?40:kind==='party'?54:66,bob=quiet?0:Math.round(Math.sin(t*3)*2),c=THEMES[kind].light;
    box(g,x-2,y+bob,5,2,c);box(g,x-1,y+2+bob,3,2,c);dot(g,x,y+4+bob,c);
  }
  if(s.mode==='react'||s.mode==='done'){
    const mid=(s.pet.x+s.friend.x)/2-s.camera,bob=quiet?0:Math.round(Math.sin(t*4));heart(g,mid,48+bob,kind==='firefly'?'#f3df9e':'#d9807c');star(g,mid-15,43-bob,THEMES[kind].light);star(g,mid+16,46+bob,THEMES[kind].light);
    if(kind==='morning')ball(g,s.friend.x-s.camera-16,s.friend.y-17,false);
  }
}

/** Draw a complete opaque frame. Safe with a fillRect-only raster or canvas. */
export function drawRamble(g,s,{pet={},friend={},reduce=false}={}){
  const quiet=typeof reduce==='function'?Boolean(reduce()):Boolean(reduce),t=quiet?0:s.time;
  // The model owns coordinates, while the renderer owns palette and scenery.
  landscape(g,s,t);for(let stage=0;stage<3;stage++)feature(g,s,stage,t,quiet);
  const dogs=[{p:s.pet,pet},{p:s.friend,pet:friend}].sort((a,b)=>a.p.y-b.p.y);
  for(const d of dogs)dog(g,d.p,d.pet,t,s.camera,THEMES[s.kind].shade);
  playEffects(g,s,t,quiet);
  if(s.kind==='rain'){
    for(let i=0;i<29;i++){const x=(i*41+Math.floor(t*13))%176-4,y=(i*31+Math.floor(t*37))%101;box(g,x,y,1,3,'#d3dfe0');dot(g,x-1,y+3,'#baccd0');}
  }else if(s.kind==='snow'){
    for(let i=0;i<21;i++){const x=(i*47+Math.floor(Math.sin(t*.6+i)*3)+168)%168,y=(i*23+Math.floor(t*(3+i%3)))%100;box(g,x,y,1+i%2,1+i%2,'#ffffff');}
  }else if(s.kind==='firefly'){
    for(let i=0;i<12;i++){const x=(i*39+17+Math.sin(t*.55+i)*4)%168,y=35+i*17%58+Math.sin(t*.8+i)*3;dot(g,x,y,i%3?'#b1ce86':'#edf4b5');}
  }else if(s.kind==='party'){
    for(let i=0;i<17;i++){const x=(i*43+Math.floor(t*4))%168,y=(i*29+Math.floor(t*8))%98;box(g,x,y,1+i%2,2,['#e7989c','#efdb9c','#96bca6'][i%3]);}
  }
  // A low foreground edge gives the walk depth without covering either dog.
  for(let i=-1;i<12;i++){const x=i*18-s.camera%18;box(g,x,102,7,2,THEMES[s.kind].shade);}
}

export function mountRamble(root,{pet={},friend={},kind='morning',pattern=0,reduce=false,signal=()=>{},finish=()=>{}}={}){
  kind=kindOf(kind);const theme=THEMES[kind],quiet=typeof reduce==='function'?()=>Boolean(reduce()):()=>Boolean(reduce);
  const round=rambleRound(kind,pattern,{reduce:quiet});let live=true,finished=false,raf=0,last=null;
  const name=(p,fallback)=>typeof p?.name==='string'&&p.name.trim()?p.name:fallback;
  root.innerHTML='<section class="rambleGame"><div class="rambleTop"><span class="rambleTitle"></span><b class="rambleProgress"></b></div><p class="ramblePartners"></p><canvas class="rambleCanvas" width="336" height="208" tabindex="0" role="button"></canvas><p class="rambleMessage" role="status" aria-live="polite" aria-atomic="true"></p><button type="button" class="rambleAction"></button><p class="rambleHint">点画面也可以 · 慢慢走，不用赶</p></section>';
  const section=root.querySelector('.rambleGame'),canvas=root.querySelector('canvas'),g=canvas.getContext('2d'),message=root.querySelector('.rambleMessage'),progress=root.querySelector('.rambleProgress'),button=root.querySelector('.rambleAction');
  section.setAttribute('data-kind',kind);root.querySelector('.rambleTitle').textContent=theme.title;root.querySelector('.ramblePartners').textContent=`${name(pet,'你的小狗')} ＋ ${name(friend,'小伙伴')}`;
  if(g){g.imageSmoothingEnabled=false;g.setTransform(2,0,0,2,0,0);}
  const listeners=[];function on(el,type,fn){el.addEventListener(type,fn);listeners.push(()=>el.removeEventListener(type,fn));}
  function cue(){
    if(!live)return;const s=round.state(),ready=s.mode==='ready';progress.textContent=`${s.hits} / 3`;progress.setAttribute('aria-label',`一起玩了 ${s.hits} 次，共 3 次`);
    message.textContent=ready?theme.cue:s.mode==='play'?'它跟上来啦，你们一起！':s.mode==='travel'?'再往前走走，小伙伴跟着你。':s.mode==='done'?'走过三处风景，留下两串爪印。':theme.reply;
    button.disabled=!ready;button.textContent=ready?theme.action:s.mode==='done'?'一起走到这里啦':s.mode==='travel'?'一起往前走…':'两条尾巴，一起摇';
    section.setAttribute('data-mode',s.mode);canvas.setAttribute('aria-disabled',ready?'false':'true');canvas.setAttribute('aria-label',`${message.textContent} ${ready?`点画面，或按 Enter、空格，${theme.action}。`:''}`);
  }
  function draw(){if(live&&g)drawRamble(g,round.state(),{pet,friend,reduce:quiet()});}
  function feedback(value){if(live&&typeof signal==='function')signal(value);}
  function play(){if(!live)return;const e=round.tap();if(e.type==='wait')return;feedback('paw');cue();draw();}
  on(button,'click',play);
  on(canvas,'pointerup',e=>{if(e.button!==undefined&&e.button!==0)return;const r=canvas.getBoundingClientRect();if(!r.width||!r.height||e.clientX<r.left||e.clientY<r.top||e.clientX>r.left+r.width||e.clientY>r.top+r.height)return;e.preventDefault();play();});
  on(canvas,'keydown',e=>{if(!e.repeat&&(e.key==='Enter'||e.key===' '||e.key==='ArrowRight')){e.preventDefault();play();}});
  function tick(now){
    if(!live)return;const dt=last===null?0:Math.max(0,Math.min(.1,(now-last)/1000));last=now;
    for(const e of round.step(dt)){
      if(!live)return;if(e.type==='shared')feedback('happy');cue();
      if(e.type==='done'&&!finished&&live){finished=true;draw();finish({hits:3});}
    }
    draw();if(live&&!finished)raf=requestAnimationFrame(tick);
  }
  cue();draw();raf=requestAnimationFrame(tick);
  return ()=>{if(!live)return;live=false;cancelAnimationFrame(raf);for(const off of listeners)off();};
}
