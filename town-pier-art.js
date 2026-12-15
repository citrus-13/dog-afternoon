import {drawDog} from './town-dogs.js?v=release10';

/* A little floating harbour, drawn by hand in native pixels. The puzzle owns
 * movement and switch rules; this painter only reads its 6 × 5 board. All
 * coordinates are shared with the hit targets: (25 + 38c, 32 + 38r).
 * No fonts, DOM, image assets, random state or mutation of caller data. */
const W=240,H=210,R=Math.round;
const TEAMS=[
  {ink:'#8f3d41',main:'#dc6554',light:'#ffb58b',pale:'#fff0c7'},
  {ink:'#345372',main:'#528db5',light:'#aadbe0',pale:'#e7f6de'},
];
const MECHANISMS=[
  {ink:'#79613b',main:'#d6aa50',light:'#ffe49b',shade:'#b88943'},
  {ink:'#66506f',main:'#aa80ba',light:'#ead2ee',shade:'#896697'},
];
const valid=i=>Number.isInteger(i)&&i>=0&&i<30;
const centre=i=>({x:25+(i%6)*38,y:32+Math.floor(i/6)*38});
const clamp=(v,a,b)=>Number.isFinite(v)?Math.max(a,Math.min(b,v)):a;
function box(g,x,y,w,h,c){w=R(w);h=R(h);if(w<1||h<1)return;g.fillStyle=c;g.fillRect(R(x),R(y),w,h);}
function dot(g,x,y,c){box(g,x,y,1,1,c);}
function oval(g,x,y,w,h,c){for(let j=-h;j<=h;j++){const a=R(w*Math.sqrt(Math.max(0,1-j*j/(h+.35)**2)));box(g,x-a,y+j,2*a+1,1,c);}}
function line(g,x,y,u,v,c){const n=Math.max(Math.abs(R(u)-R(x)),Math.abs(R(v)-R(y)),1);for(let i=0;i<=n;i++)dot(g,x+(u-x)*i/n,y+(v-y)*i/n,c);}
function cross(g,x,y,c,r=2){box(g,x-r,y,r*2+1,1,c);box(g,x,y-r,1,r*2+1,c);}
function ring(g,x,y,w,h,c){box(g,x-w+2,y-h,w*2-3,1,c);box(g,x-w+2,y+h,w*2-3,1,c);box(g,x-w,y-h+2,1,h*2-3,c);box(g,x+w,y-h+2,1,h*2-3,c);dot(g,x-w+1,y-h+1,c);dot(g,x+w-1,y-h+1,c);dot(g,x-w+1,y+h-1,c);dot(g,x+w-1,y+h-1,c);}
function badge(g,x,y,team,small=false){
  const p=TEAMS[team===1?1:0],r=small?3:4;
  if(team===1){for(let j=-r;j<=r;j++){const a=r-Math.abs(j);box(g,x-a,y+j,a*2+1,1,p.ink);}for(let j=-r+1;j<r;j++){const a=r-1-Math.abs(j);box(g,x-a,y+j,a*2+1,1,p.main);}}
  else{oval(g,x,y,r,r,p.ink);oval(g,x,y,r-1,r-1,p.main);}
  box(g,x-1,y-2,2,1,p.light);dot(g,x-1,y-1,p.pale);
}
function sun(g,x,y,c){box(g,x-2,y-2,5,5,c);box(g,x,y-4,1,2,c);box(g,x,y+3,1,2,c);box(g,x-4,y,2,1,c);box(g,x+3,y,2,1,c);}
function moon(g,x,y,c,bg){oval(g,x,y,3,4,c);oval(g,x+2,y-1,2,3,bg);dot(g,x+3,y+3,c);}
function sigil(g,x,y,kind,c,bg){if(kind===0)sun(g,x,y,c);else moon(g,x,y,c,bg);}
function grass(g,x,y,t,season){
  const sway=R(Math.sin(t*.8+x)*.8),c=season===2?'#a69860':'#5d9277',hi=season===2?'#d1b778':'#90b886';
  line(g,x,y,x-2+sway,y-6,c);line(g,x+2,y,x+3+sway,y-8,c);line(g,x+4,y,x+6+sway,y-5,hi);
  if(season===0){box(g,x-3+sway,y-7,3,2,'#efb9a7');dot(g,x+3+sway,y-8,'#fff0c8');}
  if(season===3){box(g,x-2+sway,y-6,3,1,'#e5e9d8');dot(g,x+3+sway,y-8,'#f3f1df');}
}
function sea(g,t,night,season,tiles){
  box(g,0,0,W,H,'#548e91');box(g,0,15,W,65,'#68aaa6');box(g,0,80,W,66,'#62a5a1');box(g,0,146,W,64,'#57999a');
  // The far shore fits above the first row and stays outside hit targets.
  box(g,0,0,W,8,'#aecbc1');box(g,0,8,W,2,'#8fb9ad');
  for(let i=0;i<9;i++){box(g,i*31-7,3+i%3,17+i%8,5-i%3,'#83a99b');box(g,i*31,2+i%3,5,3,'#90b5a3');}
  box(g,224,1,4,8,'#e4d7b8');box(g,224,4,4,2,'#b77165');box(g,223,0,6,2,'#516b6a');dot(g,225,2,'#fff2c4');
  for(let i=0;i<107;i++){
    const x=(i*67+R(t*(i%4===0?2:0)))%W,y=12+i*37%195;
    box(g,x,y,2+i%6,1,i%4===0?'#b0d7c3':i%3===0?'#438b91':'#79b9af');
    if(i%11===0)box(g,x+3,y+2,4,1,'#89c6b7');
  }
  // A tiny sail and a bobbing buoy live in sea cells, never on a path.
  for(let i=0;i<30;i++)if(tiles[i]==='~'){
    const {x,y}=centre(i);
    if(i%11===3){
      const b=R(Math.sin(t*1.6+i));oval(g,x+5,y+9,8,2,'#78b6ac');box(g,x,y+4+b,10,2,'#f4dfb2');box(g,x+2,y+6+b,6,2,'#bf9370');box(g,x+5,y-7+b,1,11,'#817f68');for(let j=0;j<8;j++)box(g,x+4-j,y-5+j+b,j+1,1,'#f3e8cd');box(g,x+6,y-2+b,3,5,'#dc9d7c');
    }else if(i%9===5){
      const b=R(Math.sin(t*1.7+i));oval(g,x+5,y+9,6,1,'#91c6b5');box(g,x+3,y+1+b,4,7,'#eee0bd');box(g,x+3,y+3+b,4,3,'#cc7663');box(g,x+4,y-2+b,2,3,'#657c73');
    }else if(i%7===0){
      oval(g,x-8,y+12,7,3,'#427e83');oval(g,x-8,y+10,5,3,'#83a49b');box(g,x-10,y+8,4,1,'#b6c4ac');grass(g,x-6,y+11,t,season);
    }
    if(i%4===1){box(g,x-9,y+8,4,1,'#418c8f');dot(g,x-5,y+7,'#418c8f');}
  }
  // Small shore reeds frame the water without covering the corner cells.
  grass(g,0,209,t,season);grass(g,234,209,t+.4,season);
  if(night>0){g.globalAlpha=night*.24;box(g,0,0,W,H,'#183858');g.globalAlpha=1;}
}
function piling(g,x,y){box(g,x-1,y,3,7,'#4d7370');box(g,x-1,y,1,6,'#7c8a6e');box(g,x-2,y-1,5,2,'#c7ab7b');}
function rope(g,x,y){
  oval(g,x,y,4,2,'#a27e55');oval(g,x,y-1,3,2,'#ead2a0');box(g,x-2,y-1,4,1,'#a68a62');line(g,x+2,y,x+5,y+3,'#e0c495');
}
function deck(g,i,tiles,season){
  const {x,y}=centre(i),c=i%6,r=Math.floor(i/6),solid=n=>valid(n)&&tiles[n]!=='~';
  // Shadow and submerged timber give the board a place in the harbour.
  box(g,x-17,y+15,35,7,'#44858a');box(g,x-15,y+21,31,2,'#65aaa2');
  piling(g,x-13,y+15);piling(g,x+13,y+15);
  box(g,x-18,y-16,37,35,'#806f57');box(g,x-18,y-17,37,33,'#dbbd85');box(g,x-17,y-16,35,31,'#dfc38d');
  box(g,x-18,y-17,37,1,'#fff0bc');box(g,x-18,y+15,37,2,'#bd9865');box(g,x+17,y-16,2,31,'#b79768');
  for(let j=0;j<5;j++){
    const yy=y-15+j*6;box(g,x-17,yy,34,1,j%2?'#ebd3a0':'#e9c994');box(g,x-17,yy+5,35,1,'#c2a474');
    const k=(i*11+j*7)%23;box(g,x-14+k,yy+2,3+j%3,1,'#d1af79');
    dot(g,x-14,yy+2,'#9b8e6a');dot(g,x+14,yy+2,'#a39068');
  }
  // Short joints connect neighbouring cells. Closed drawbridges remain sea.
  if(c<5&&solid(i+1)){box(g,x+18,y-11,2,24,'#c2a16f');box(g,x+18,y-10,2,1,'#efdaa7');}
  if(r<4&&solid(i+6)){box(g,x-12,y+17,25,4,'#c4a16d');box(g,x-11,y+17,23,1,'#efd5a1');}
  if((c===0||!solid(i-1))&&(r===0||!solid(i-6))){piling(g,x-16,y-14);dot(g,x-17,y-14,'#f9e9bd');}
  if((c===5||!solid(i+1))&&(r===4||!solid(i+6))){rope(g,x+11,y+10);}
  if(season===3&&i%3===0){box(g,x-12,y-17,9,2,'#edf0da');box(g,x-10,y-15,4,1,'#dce4cf');}
  if(season===2&&i%5===1){box(g,x+9,y-9,3,2,'#be815b');dot(g,x+12,y-10,'#e7b379');}
  if(season===0&&i%7===1){dot(g,x+10,y-9,'#f5c2b0');dot(g,x+12,y-7,'#f7d1b7');}
}
function pressure(g,x,y,kind,on,t){
  const p=MECHANISMS[kind];
  box(g,x-12,y-9,25,21,p.ink);box(g,x-13,y-7,27,17,p.ink);box(g,x-11,y-9,23,1,p.light);
  box(g,x-11,y-7+(on?1:0),23,on?16:15,on?p.main:'#b3aa8b');
  box(g,x-10,y-6+(on?1:0),21,13,on?p.light:kind===0?'#d4c081':'#bfaac0');
  box(g,x-8,y-5+(on?1:0),17,11,on?p.main:kind===0?'#b39459':'#9c7da6');
  sigil(g,x,y+1,kind,on?p.light:'#eee0b9',on?p.main:kind===0?'#b39459':'#9c7da6');
  for(const a of [-9,9]){dot(g,x+a,y-6,p.light);dot(g,x+a,y+7,p.ink);}
  // Lamps stay visible when the dog is sitting on the pressure plate.
  for(const a of [-15,15]){box(g,x+a-1,y-4,3,8,p.ink);box(g,x+a,y-2,1,4,on?p.light:p.shade);if(on&&Math.sin(t*3)>.1)dot(g,x+a,y-5,p.light);}
}
function drawbridge(g,i,kind,on,tiles){
  const {x,y}=centre(i),p=MECHANISMS[kind],c=i%6,r=Math.floor(i/6);
  const horizontal=(c>0&&tiles[i-1]!=='~'||c<5&&tiles[i+1]!=='~')&&!(r>0&&tiles[i-6]!=='~'&&r<4&&tiles[i+6]!=='~');
  const block=(u,v,w,h,color)=>horizontal?box(g,x+u,y+v,w,h,color):box(g,x+v,y+u,h,w,color);
  oval(g,x,y+16,16,3,'#3f858a');
  if(on){
    block(-19,-13,38,28,p.ink);block(-19,-12,38,25,'#d5b67e');
    for(let k=-18;k<19;k+=6){block(k,-11,5,23,'#e3c88e');block(k,-10,5,1,'#f1deb0');block(k+4,-10,1,22,'#bb985f');}
    block(-19,-14,38,2,p.main);block(-19,13,38,2,p.main);block(-19,-14,38,1,p.light);
    box(g,x-6,y-5,13,12,p.ink);box(g,x-5,y-4,11,10,p.main);sigil(g,x,y+1,kind,p.light,p.main);
  }else{
    // Two folded leaves expose a broad gap. The dashed chain crosses that gap.
    for(const side of [-1,1]){
      const u=side===-1?-18:11;block(u,-12,8,27,p.ink);block(u,-12,7,23,p.main);block(u+1,-11,2,21,p.light);
      for(let j=-7;j<12;j+=5)block(u+3,j,4,1,p.shade);
    }
    for(let k=-8;k<=8;k+=4)block(k,-9,2,1,p.light);
    box(g,x-6,y-5,13,12,p.ink);box(g,x-5,y-4,11,10,p.shade);sigil(g,x,y+1,kind,p.light,p.shade);
    // Submerged foamy slashes make the missing floor unambiguous.
    box(g,x-6,y+11,6,1,'#a3d0bd');box(g,x+2,y+13,5,1,'#7ebcae');
  }
  for(const k of [-16,16]){block(k,-16,3,4,p.ink);block(k,-16,2,2,on?p.light:p.main);block(k,14,3,4,p.ink);block(k,14,2,2,on?p.light:p.main);}
}
function goal(g,x,y,team,arrived,t){
  const p=TEAMS[team];
  ring(g,x,y+1,12,10,p.ink);ring(g,x,y+1,11,9,arrived?p.light:p.main);
  for(const dx of [-5,5]){box(g,x+dx-1,y+7,3,2,p.main);dot(g,x+dx,y+6,p.light);}
  // Each landing has a real flag and a matching floor medallion.
  box(g,x+12,y-16,2,25,'#705f4d');box(g,x+12,y-17,1,25,'#f1dfb3');
  box(g,x+7,y-14,11,8,p.ink);box(g,x+8,y-13,9,6,p.main);badge(g,x+12,y-10,team,true);
  box(g,x+10,y+8,6,3,'#907d59');box(g,x+10,y+8,5,1,'#e7ce96');
  badge(g,x,y+1,team);
  grass(g,x-16,y+12,t,1);
  if(arrived){cross(g,x+12,y-22,p.light,2);dot(g,x-14,y-10,p.light);}
}
function star(g,x,y,t){
  y+=R(Math.sin(t*2)*1);oval(g,x,y+8,5,1,'#b99b6b');
  const rows=['....o....','...ogo...','ooogfgooo','.gfffffg.','..gfffg..','..gfffg..','.ogg.ggo.','.oo...oo.'];
  const p={o:'#a77d42',g:'#ebba52',f:'#ffedab'};
  rows.forEach((row,j)=>{for(let i=0;i<row.length;i++)if(p[row[i]])dot(g,x-4+i,y-5+j,p[row[i]]);});
  if(Math.sin(t*2.7)>.1)cross(g,x+8,y-7,'#fff5ce',1);
}
function corners(g,x,y,color,outer=false){
  const a=outer?17:15,b=outer?16:14;
  for(const dx of [-1,1])for(const dy of [-1,1]){box(g,x+dx*a-(dx>0?5:0),y+dy*b,6,2,color);box(g,x+dx*a,y+dy*b-(dy>0?4:0),2,6,color);}
}
function lantern(g,x,y,t,night){
  box(g,x,y-9,1,8,'#667b6b');box(g,x-3,y-2,7,1,'#a17a50');box(g,x-3,y,7,7,'#a65f49');box(g,x-2,y,5,6,'#dd9b60');box(g,x-1,y+1,2,4,'#ffe0a0');box(g,x-3,y+7,7,1,'#9f7750');dot(g,x,y+9,'#e5bf7c');
  if(night>0){for(let j=0;j<3;j++)box(g,x-2-j,y+13+j*3,5+j*2,1,j%2?'#8bafa0':'#c3c4a0');if(Math.sin(t*2)>0)dot(g,x+4,y+2,'#ffe7ac');}
}
function actor(g,x,y,team,{pet,scarf,active,t,pose,dir}){
  const p=TEAMS[team];
  oval(g,x,y+10,11,3,'#a38f68');oval(g,x,y+10,8,2,'#8e8262');
  if(active){corners(g,x,y+1,'#766d55',true);corners(g,x,y,'#fff5d5',true);box(g,x-6,y+16,13,2,p.main);box(g,x-4,y+16,9,1,p.light);}
  const scale=.83,feet=y+11;
  const ink={fillStyle:g.fillStyle,fillRect(a,b,w,h){const xx=R(x+(a-x)*scale),yy=R(feet+(b-feet)*scale);box(g,xx,yy,Math.max(1,R(x+(a+w-x)*scale)-xx),Math.max(1,R(feet+(b+h-feet)*scale)-yy),this.fillStyle);}};
  drawDog(ink,pet?.breed||(team===1?'puff':'hana'),x,feet,{pet,scarf,dir,pose,time:t});
  // Small pennants are attached to the dog, including while walking.
  box(g,x-11,y-17,1,9,p.ink);box(g,x-11,y-17,1,5,'#fff0c8');badge(g,x-11,y-19,team,true);
  if(active){box(g,x-3,y-23,7,2,'#fff7d9');box(g,x-2,y-21,5,1,'#fff7d9');box(g,x-1,y-20,3,1,p.main);}
}

/** Paint 240 × 210 logical pixels. `time` is seconds; movement uses the exact
 * supplied 0..1 progress with no extra easing. Reduced motion freezes ambient
 * animation but preserves that authoritative position. Saves/restores context. */
export function drawPier(g,board,state,{pet,scarf,partner,active=0,time=0,season=1,night=0,reduced=false,move=null,hint=null,path=[],won=false}={}){
  const t=reduced?0:clamp(time,0,1e9)%3600,s=Math.floor(clamp(season,0,3)),n=night===true?1:clamp(night,0,1);
  const tiles=typeof board?.tiles==='string'?board.tiles.padEnd(30,'~').slice(0,30):'~'.repeat(30);
  const dogs=[0,1].map(k=>valid(state?.dogs?.[k])?state.dogs[k]:valid(board?.starts?.[k])?board.starts[k]:k);
  const on=[dogs.some(i=>tiles[i]==='a'),dogs.some(i=>tiles[i]==='b')];
  const moving=move&&(move.dog===0||move.dog===1)&&valid(move.from)&&valid(move.to)?move:null;
  const progress=moving?clamp(moving.progress,0,1):0;
  const positions=dogs.map((i,k)=>{
    const pos=centre(i);let dir=k===0?'right':'left';
    if(moving?.dog===k){const a=centre(moving.from),b=centre(moving.to);pos.x=a.x+(b.x-a.x)*progress;pos.y=a.y+(b.y-a.y)*progress;dir=b.x>a.x?'right':b.x<a.x?'left':b.y>a.y?'down':'up';}
    return {...pos,team:k,dir};
  });
  const previousFill=g.fillStyle;
  g.save();
  try{
    g.imageSmoothingEnabled=false;g.globalAlpha=1;g.globalCompositeOperation='source-over';g.beginPath();g.rect(0,0,W,H);g.clip();g.clearRect(0,0,W,H);
    sea(g,t,n,s,tiles);
    for(let i=0;i<30;i++)if(tiles[i]!=='~'&&tiles[i]!=='A'&&tiles[i]!=='B')deck(g,i,tiles,s);
    for(let i=0;i<30;i++){
      const tile=tiles[i],{x,y}=centre(i);
      if(tile==='A'||tile==='B'){const k=tile==='A'?0:1;drawbridge(g,i,k,on[k],tiles);}
      if(tile==='a'||tile==='b'){const k=tile==='a'?0:1;pressure(g,x,y,k,on[k],t);}
    }
    for(let k=0;k<2;k++)if(valid(board?.goals?.[k])){const {x,y}=centre(board.goals[k]);goal(g,x,y,k,dogs[k]===board.goals[k],t);}
    for(const i of Array.isArray(path)?path:[])if(valid(i)&&tiles[i]!=='~'){
      const {x,y}=centre(i);oval(g,x,y+4,2,2,'#9d8760');box(g,x-1,y+2,3,3,'#fff1c8');
    }
    for(let i=0;i<30;i++)if(tiles[i]==='s'&&!state?.star){const {x,y}=centre(i);star(g,x,y-2,t);}
    if(hint&&(hint.dog===0||hint.dog===1)&&valid(hint.to)){
      const {x,y}=centre(hint.to),p=TEAMS[hint.dog];corners(g,x,y,p.ink,true);corners(g,x,y-1,p.light,true);badge(g,x-11,y-11,hint.dog,true);cross(g,x,y+7,p.pale,2);
    }
    // Paint in screen depth order, even during a vertical move.
    positions.sort((a,b)=>a.y-b.y||a.team-b.team).forEach(({x,y,team,dir})=>actor(g,x,y,team,{pet:team===0?pet:partner,scarf:team===0?scarf:partner?.scarf,active:team===active,t:t+(!reduced?team*.31:0),pose:won?'happy':moving?.dog===team&&!reduced?'walk':'idle',dir:won?'down':dir}));
    if(!won&&hint&&valid(hint.to)&&(hint.dog===0||hint.dog===1)){
      const {x,y}=centre(hint.to),dog=dogs[hint.dog]===hint.to;
      const top=y-(dog?30:19)+(reduced?0:R(Math.sin(t*5)));
      // Bright pixel arrow points at the exact tile, including on dark decks.
      for(let j=0;j<7;j++){
        const w=6-j;
        box(g,x-w,top+j,w*2+1,1,'#663924');
        if(j>0&&w>0)box(g,x-w+1,top+j,w*2-1,1,j===1?'#fffbd9':'#ffce44');
      }
    }
    // A lantern hanging from the harbour edge reflects into the lower margin.
    lantern(g,4,196,t,n);lantern(g,236,14,t+.4,n);
    if(n>0){g.globalAlpha=n*.11;box(g,0,0,W,H,'#203c60');g.globalAlpha=1;}
    if(won){
      for(let i=0;i<26;i++){
        const x=8+i*47%224,y=12+(i*29+R(t*12))%184,c=['#ffe2a0','#ec9b88','#b8ddd0','#cbb3d6'][i%4];
        if(i%5===0)cross(g,x,y,c,2);else box(g,x,y,i%2?2:1,i%2?1:3,c);
      }
      for(const {x,y,team}of positions){const p=TEAMS[team];cross(g,x-15,y-13,p.light,2);cross(g,x+13,y-21,'#fff0c7',2);}
    }
  }finally{g.restore();g.fillStyle=previousFill;}
}
