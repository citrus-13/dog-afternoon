/* Original pixel props for the puppy's scent trail. Coordinates are world
 * coordinates; the caller owns the camera transform and the animation clock.
 * Both public painters preserve canvas state and never touch the DOM. */
const R=Math.round,S=Math.sin,PI=Math.PI;
const INK='#674b3e',CREAM='#fff4d1',GOLD='#edba58',LIGHT='#fff1ab';
const finite=(n,fallback=0)=>Number.isFinite(n)?n:fallback;
const clock=t=>Math.max(0,finite(t));
const point=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y);
const kinds=new Set(['boat','bell','ribbon','lamp','shell','letter']);
const kindOf=kind=>kinds.has(kind)?kind:'boat';

function box(g,x,y,w,h,c){
  w=R(w);h=R(h);if(w<1||h<1)return;
  g.fillStyle=c;g.fillRect(R(x),R(y),w,h);
}
function oval(g,x,y,a,b,c){
  for(let j=-b;j<=b;j++){
    const r=R(a*Math.sqrt(Math.max(0,1-j*j/(b+.35)**2)));
    box(g,x-r,y+j,r*2+1,1,c);
  }
}
function line(g,x,y,u,v,c){
  const n=Math.max(Math.abs(R(u)-R(x)),Math.abs(R(v)-R(y)),1);
  for(let i=0;i<=n;i++)box(g,x+(u-x)*i/n,y+(v-y)*i/n,1,1,c);
}
function stamp(g,x,y,rows,colors){
  for(let j=0;j<rows.length;j++)for(let i=0;i<rows[j].length;){
    const c=rows[j][i];let end=i+1;while(rows[j][end]===c)end++;
    if(colors[c])box(g,x+i,y+j,end-i,1,colors[c]);i=end;
  }
}
function glint(g,x,y,size=1){
  box(g,x-size,y,2*size+1,1,'#936235');
  box(g,x,y-size,1,2*size+1,'#936235');
  box(g,x-size+1,y,Math.max(1,2*size-1),1,LIGHT);
  box(g,x,y-size+1,1,Math.max(1,2*size-1),LIGHT);
  box(g,x,y,1,1,CREAM);
}

// Every prop fits a 20 × 20 cell, with the origin at its centre. Scaling uses
// shared pixel boundaries, so the larger discovery prop never develops gaps.
function token(g,kind,x,y,time,scale=1){
  x=R(x);y=R(y);
  const p={fillStyle:INK,fillRect(a,b,w,h){
    const l=R(x+a*scale),top=R(y+b*scale);
    box(g,l,top,R(x+(a+w)*scale)-l,R(y+(b+h)*scale)-top,this.fillStyle);
  }};
  if(kind==='boat'){
    box(p,0,-9,2,14,INK);box(p,0,-8,1,12,'#d7aa69');
    box(p,2,-9,4,2,'#b7554c');box(p,2,-9,3,1,'#f19271');
    for(let j=0;j<9;j++){
      const w=2+Math.floor(j*.65);
      box(p,2,-7+j,w,1,INK);box(p,2,-7+j,w-1,1,j<5?CREAM:'#ead5a3');
      if(j>2)box(p,3,-7+j,1,1,'#fffbe4');
    }
    for(let j=0;j<6;j++){
      const w=2+Math.floor(j*.6);
      box(p,-w,-4+j,w,1,'#3f7375');box(p,1-w,-4+j,w-1,1,'#89c6bd');
    }
    box(p,-9,3,19,2,INK);box(p,-8,3,17,1,'#ffe0a0');
    box(p,-8,5,17,1,'#b6754b');box(p,-7,6,15,1,'#dc9d5a');
    box(p,-5,7,11,1,INK);box(p,-6,5,4,1,'#f2bd78');
    box(p,-8,9,6,1,'#5c9b9d');box(p,1,9,7,1,'#a5d8ce');
  }else if(kind==='bell'){
    box(p,-2,-9,5,4,INK);box(p,-1,-8,3,2,GOLD);box(p,0,-8,1,1,CREAM);
    for(let j=0;j<9;j++){
      const a=[3,4,4,5,5,5,6,6,7][j];
      box(p,-a,-6+j,2*a+1,1,INK);box(p,1-a,-6+j,2*a-1,1,'#d99a3f');
      box(p,1-a,-6+j,a+1,1,j<5?'#f5cb6b':'#efb950');
    }
    box(p,-3,-4,2,5,CREAM);box(p,-4,-1,1,2,'#ffde87');
    box(p,4,-2,1,4,'#b67b36');box(p,0,0,1,2,'#c78c3b');
    box(p,-8,3,17,3,INK);box(p,-7,3,15,1,CREAM);box(p,-7,4,15,1,GOLD);
    box(p,-1,6,3,3,INK);box(p,-1,6,2,2,'#df9f45');box(p,-1,6,1,1,LIGHT);
  }else if(kind==='ribbon'){
    // Two rounded loops and two notched tails keep the bow readable at 1×.
    for(let j=0;j<9;j++){
      const dx=Math.floor(j/4);
      box(p,-4-dx,j,5,1,'#873f43');box(p,-3-dx,j,3,1,'#d96f6c');
      box(p,1+dx,j,4,1,'#873f43');box(p,2+dx,j,2,1,'#ef9990');
    }
    box(p,-5,8,2,1,'#873f43');box(p,5,8,2,1,'#873f43');
    for(const side of [-1,1]){
      const x=side<0?-9:1;
      box(p,x+2,-7,5,1,'#873f43');box(p,x,-6,8,6,'#873f43');
      box(p,x+1,-6,6,5,side<0?'#e9847c':'#d96f6c');
      box(p,x+1,-5,3,2,'#ffb5a0');box(p,x+2,-1,5,2,'#873f43');
      box(p,x+2,-1,4,1,'#eb8d80');box(p,x+4,-3,2,1,'#aa4b52');
    }
    box(p,-2,-3,5,5,INK);box(p,-1,-2,3,3,'#e7b65f');
    box(p,-1,-2,2,1,CREAM);box(p,0,0,2,1,'#c88648');
  }else if(kind==='lamp'){
    box(p,-2,-10,5,1,INK);box(p,-3,-9,1,4,INK);box(p,3,-9,1,4,INK);
    box(p,-2,-9,4,1,'#dbbb78');box(p,-4,-6,9,1,'#b28b4f');
    box(p,-6,-5,13,2,INK);box(p,-5,-5,11,1,'#e1bd71');
    box(p,-6,-3,13,9,INK);box(p,-4,-3,9,8,'#d99d4e');
    box(p,-3,-2,7,6,'#f6d580');box(p,-2,-1,5,5,'#ffebb0');
    box(p,-3,-2,1,5,'#fffce2');box(p,3,-2,1,6,'#b77f41');
    const flicker=Math.floor(time*2)%2;
    box(p,0,-1-flicker,1,3+flicker,'#fffce7');box(p,-1,1,3,2,'#fffce7');
    box(p,0,3,1,2,'#ad7443');box(p,-5,-2,1,7,'#c29b5d');
    box(p,-7,6,15,2,INK);box(p,-6,6,13,1,'#ebcc83');box(p,-5,8,11,1,INK);
  }else if(kind==='shell'){
    stamp(p,-9,-9,[
      '......ddd.ddd......',
      '...dddplldpllddd...',
      '..dplldpldplldpld..',
      '.dpllldpldpldpllld.',
      'dplllldpldpldplllpd',
      'dplllldpldpldplllpd',
      'dplllpdpldpldplllpd',
      '.dpllpdpplpdppllpd.',
      '.dpplpdpplpdpplpd..',
      '..dpplpdpdpdpplpd..',
      '...dpplpdpdpplpd...',
      '....dpplpppplpd....',
      '.....dpppppppd.....',
      '......dpppppd......',
      '......ddddddd......',
      '......dllllld......',
      '.......ddddd.......',
    ],{d:'#95635b',p:'#e6a18b',l:'#ffddbb'});
    box(p,-4,-6,1,2,'#fff5d8');box(p,2,-7,1,2,'#fff5d8');
  }else{
    box(p,-9,-6,19,13,INK);box(p,-8,-5,17,11,'#f9e9bd');
    box(p,-8,-5,17,2,CREAM);box(p,-8,5,17,1,'#d4b780');
    for(let i=0;i<9;i++){
      const yy=-5+Math.floor(i*.63);
      box(p,-8+i,yy,1,1,'#b69b72');box(p,8-i,yy,1,1,'#b69b72');
      if(i<6){box(p,-8+i,4-Math.floor(i*.6),1,1,'#ddc796');box(p,8-i,4-Math.floor(i*.6),1,1,'#ddc796');}
    }
    box(p,5,-4,3,3,'#649a9c');box(p,5,-4,2,2,'#bce0ce');
    box(p,-2,0,5,3,'#963e40');box(p,-1,-1,3,5,'#963e40');
    box(p,-1,0,3,3,'#dc7666');box(p,-1,0,1,1,'#ffbf95');box(p,1,2,1,1,'#b5524e');
  }
}

function prepare(g){g.imageSmoothingEnabled=false;g.globalAlpha=1;g.globalCompositeOperation='source-over';}

/** Paint one centred 20 × 20 album icon, without clearing its background. */
export function drawToken(g,kind,x,y,time=0){
  if(!Number.isFinite(x)||!Number.isFinite(y))return;
  g.save();try{prepare(g);token(g,kindOf(kind),x,y,clock(time));}finally{g.restore();}
}

function paw(g,x,y){
  stamp(g,R(x)-4,R(y)-4,[
    '..dd.dd..','.dggdggd.','.dlgdlgd.','dd.ddd.dd',
    'dgddgddgd','.ddgggdd.','..dglgd..','...ddd...',
  ],{d:'#916537',g:'#ebbb61',l:'#fff0af'});
}
function nose(hero){
  if(hero.dir==='left')return {x:hero.x-20,y:hero.y-18,dir:-1};
  if(hero.dir==='up')return {x:hero.x+7,y:hero.y-29,dir:1};
  if(hero.dir==='down')return {x:hero.x+10,y:hero.y-11,dir:1};
  return {x:hero.x+20,y:hero.y-18,dir:1};
}
function curl(g,x,y,dir=1){
  const dots=[[0,0],[1,-1],[2,-1],[3,-2],[3,-3],[2,-4],[1,-4]];
  for(const [u,v] of dots){
    box(g,x+u*dir,y+v+1,1,1,'#977849');
    box(g,x+u*dir,y+v,1,1,'#f7d88e');
  }
}
function sniff(g,hero,t){
  const n=nose(hero);
  for(let i=0;i<2;i++){
    const drift=(t*.65+i*.5)%1;
    curl(g,n.x+n.dir*(3+R(drift*7)),n.y-2-R(drift*7)-i*3,n.dir);
  }
}
function bubble(g,hero,kind,t,reduced){
  const x=R(hero.x),y=R(hero.y-47)+(reduced?0:R(S(t*2.6)));
  // The stepped cream edge remains separate from snow and dark tree canopies.
  box(g,x-2,y+11,5,2,INK);box(g,x-1,y+13,3,1,INK);box(g,x,y+14,1,1,INK);
  oval(g,x,y,15,13,INK);oval(g,x,y-1,14,11,'#c49b62');oval(g,x,y-1,13,10,CREAM);
  box(g,x-1,y+11,3,1,CREAM);box(g,x,y+12,1,1,CREAM);
  box(g,x-7,y-11,9,1,'#fffdeb');
  token(g,kind,x,y-1,t,.9);
  // A tiny tapping hand makes the invitation actionable without any text.
  const tap=reduced?0:Math.floor(t*2)%2;
  stamp(g,x+10,y+5+tap,[
    '..oo...','..oh...','..oh...','..ohoo.','ooohhho',
    'ohhhhho','.ohhhho','.ohggo.','..ooo..',
  ],{o:INK,h:CREAM,g:GOLD});
  box(g,x+11,y+2,1,2,GOLD);box(g,x+8,y+4,2,1,LIGHT);
  if(!tap)box(g,x+15,y+3,1,2,GOLD);
}

function blade(g,x,y,dx,h,dark,light){
  line(g,x,y,x+dx,y-h,dark);line(g,x+1,y,x+dx+1,y-h+1,light);
  box(g,x+dx,y-h,1,2,light);
}
function tuft(g,spot,index,{kind,time,reduced,focus,progress}){
  const x=R(spot.x),y=R(spot.y),active=index===focus;
  const touch=active?progress:0;
  const sway=reduced?0:R(S(time*2.1+index*2)*.7+S(time*18+touch*7)*touch*1.7);
  const u=x+sway,spread=R(touch*2);
  oval(g,x,y+8,12,3,'#314b413d');oval(g,x,y+7,10,2,'#64724d');
  if(index===0){
    // A round clover cushion, with large overlapping leaves and honey flowers.
    oval(g,u-6,y+1,5,5,'#365b46');oval(g,u+6,y,5,6,'#365b46');
    oval(g,u,y-3,6,7,'#365b46');oval(g,u-1,y-5,4,4,'#6d9c5e');
    box(g,u-3,y-8,3,1,'#bdd68b');
    blade(g,x-7,y+6,-3+sway,12,'#365b46','#85ae68');
    blade(g,x+6,y+5,3+sway,12,'#365b46','#9dba70');
  }else{
    // A blue-green fern fan, with two amber seed heads as its landmark.
    for(const [dx,h,bend] of [[-8,13,-2],[-4,17,-2],[0,18,1],[4,15,3],[8,12,2]]){
      blade(g,x+dx,y+8,bend+sway,h,'#325b55','#73a894');
      box(g,x+dx+bend+sway-1,y+8-h,2,3,'#c6ba77');
    }
    line(g,u-3,y+4,u-7,y-8,'#80b4a1');line(g,u+2,y+5,u+6,y-5,'#9cc4a5');
  }
  if(active){
    // Foreground foliage hides most of the real sprite, leaving its own tip.
    token(g,kind,u+2,y-2-R(touch*3),time,.7);
  }
  if(index===0){
    for(const [dx,dy,a,b] of [[-7,3,4,4],[6,2,5,4],[-2,1,5,4],[1,5,6,3]]){
      const xx=u+dx+(dx<0?-spread:spread);
      oval(g,xx,y+dy,a,b,'#365b46');oval(g,xx-1,y+dy-1,a-1,b-1,'#60945a');
      box(g,xx-2,y+dy-3,3,1,'#a7c77b');box(g,xx,y+dy-1,1,2,'#7fa964');
    }
    box(g,x-10,y+2,3,1,'#f2d89a');box(g,x-9,y+1,1,3,CREAM);box(g,x-9,y+2,1,1,'#d39b4a');
    box(g,x+8,y+6,3,1,'#b8cd7e');box(g,x+9,y+5,1,3,'#b8cd7e');
  }else{
    // A broad central frond covers the lower part of the hidden keepsake;
    // the fine side leaflets alone would let the whole object show through.
    for(let j=0;j<10;j++){
      const a=Math.min(4,1+j,10-j),xx=u+2+R(j*.1);
      box(g,xx-a,y-4+j,2*a+1,1,'#31564e');
      box(g,xx-a+1,y-4+j,Math.max(1,2*a-1),1,j<4?'#75aa91':'#528b73');
    }
    line(g,u+2,y-3,u+3,y+6,'#a4c7a6');
    for(const [dx,dy,h,bend] of [[-9,7,10,-2],[-5,8,12,-2],[0,8,12,0],[5,7,11,2],[9,7,9,2]]){
      const xx=x+dx+(dx<0?-spread:spread),end=xx+bend+sway;
      line(g,xx,y+dy,end,y+dy-h,'#31564e');
      for(let j=2;j<h;j+=3){
        const q=j/h,c=j>6?'#9cc4a5':'#5c9580';
        const a=xx+(end-xx)*q,b=y+dy-j;
        box(g,a-2,b-1,2,1,c);box(g,a+1,b-2,2,1,c);box(g,a,b-1,1,2,'#7db09a');
      }
    }
    oval(g,x,y+7,8,2,'#477b64');box(g,x-5,y+5,5,1,'#7db095');
    box(g,x-8,y+7,2,1,'#d9c889');box(g,x+7,y+6,2,2,'#d9c889');
  }
  if(active){
    glint(g,u+7,y-11-R(touch*2),reduced?2:1+(Math.floor(time*2)%2));
    if(touch>0){
      box(g,x-13,y+2-R(touch*5),2,1,GOLD);box(g,x+12,y+3-R(touch*4),2,1,LIGHT);
    }
  }
}
function scent(g,spot,hero,t,reduced){
  const n=nose(hero),dx=n.x-spot.x,dy=n.y-(spot.y-8);
  const length=Math.hypot(dx,dy);
  if(length<14)return;
  for(let i=0;i<3;i++){
    const q=(i*.29+.12+(reduced?0:t*.18))%1;
    const x=spot.x+dx*q,y=spot.y-8+dy*q-S(q*PI)*7;
    box(g,x,y+1,2,1,'#a37b45');box(g,x,y,2,1,'#f8d78b');
    if(i===1)box(g,x+1,y-1,1,1,CREAM);
  }
  curl(g,n.x+n.dir*3,n.y-1,n.dir);
}
function discovery(g,hero,kind,t,reduced){
  const x=R(hero.x),y=R(hero.y-49)+(reduced?0:R(S(t*2.4)));
  // A sparse halo leaves the world visible around the keepsake.
  for(let i=0;i<6;i++){
    const a=i*PI/3-PI/2,r=19+(reduced?0:R(S(t*2+i)));
    const u=x+Math.cos(a)*r,v=y+S(a)*(r-2);
    glint(g,u,v,i%2?1:2);
  }
  box(g,x-6,y+19,4,1,GOLD);box(g,x+2,y+19,4,1,GOLD);
  token(g,kind,x,y,t,1.4);
}

/**
 * v = {hero:{x,y,dir}, phase:'invite'|'run'|'wait'|'search'|'found',
 *      kind, marks:[{x,y}], spots:[{x,y}], focus:-1|0|1,
 *      progress:0..1, time:seconds, reduced:boolean}.
 * Spot coordinates are tuft centres (roughly 24 × 20 pixels), not feet.
 */
export function drawLead(g,v={}){
  if(!v||!point(v.hero))return;
  const reduced=Boolean(v.reduced),time=reduced?0:clock(v.time);
  const kind=kindOf(v.kind),progress=Math.max(0,Math.min(1,finite(v.progress)));
  const focus=v.focus===0||v.focus===1?v.focus:-1;
  const spots=Array.isArray(v.spots)?v.spots.slice(0,2):[];
  g.save();try{
    prepare(g);
    if(Array.isArray(v.marks))for(const mark of v.marks)if(point(mark))paw(g,mark.x,mark.y);
    if(v.phase==='run')sniff(g,v.hero,time);
    else if(v.phase==='search'){
      if(point(spots[focus]))scent(g,spots[focus],v.hero,time,reduced);
      // Paint in depth order without changing the caller's spot ordering.
      const order=[0,1].filter(i=>point(spots[i])).sort((a,b)=>spots[a].y-spots[b].y);
      for(const i of order)tuft(g,spots[i],i,{kind,time,reduced,focus,progress});
    }else if(v.phase==='found')discovery(g,v.hero,kind,time,reduced);
    else if(v.phase==='invite'||v.phase==='wait'||v.phase===undefined)bubble(g,v.hero,kind,time,reduced);
  }finally{g.restore();}
}
