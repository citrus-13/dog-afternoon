import {drawDog} from './town-dogs.js?v=release10';

/* Original, hand-pixelled afternoon pasture. The camera is 240 × 216; every
 * position is a foot anchor. Rendering only: no DOM, assets, fonts, random
 * state, timers, movement or changes to the caller's game data. */
const W=240,H=216,R=Math.round;
const finite=(n,fallback=0)=>Number.isFinite(n)?n:fallback;
const limit=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
const clock=t=>Math.max(0,finite(t))%3600;
const direction=d=>['left','right','up','down'].includes(d)?d:'down';
const C={
  sky:'#c3ddd7',haze:'#e5e6ca',sun:'#fff0bb',cloud:'#f8f2d9',
  hill:'#abc2a0',ridge:'#87a88b',hillShade:'#78967e',
  grass:'#accb83',light:'#b9d48c',sunGrass:'#c5d994',shade:'#99ba73',
  darkGrass:'#89aa6b',deepGrass:'#71905e',blade:'#90b16e',
  fence:'#f6efd6',fenceLight:'#fff9e3',fenceShade:'#bcc6a5',
  fenceEdge:'#84967c',wood:'#937951',woodDark:'#6d6c53',
  earth:'#c9bd84',earthLight:'#dfd298',earthShade:'#b3ad77',
};
function box(g,x,y,w,h,c){w=R(w);h=R(h);if(w<1||h<1)return;g.fillStyle=c;g.fillRect(R(x),R(y),w,h);}
function dot(g,x,y,c){box(g,x,y,1,1,c);}
function oval(g,x,y,rx,ry,c){
  rx=Math.max(0,R(rx));ry=Math.max(0,R(ry));
  for(let j=-ry;j<=ry;j++){const a=R(rx*Math.sqrt(Math.max(0,1-j*j/(ry+.35)**2)));box(g,x-a,y+j,a*2+1,1,c);}
}
function line(g,x,y,u,v,c){
  x=R(x);y=R(y);u=R(u);v=R(v);
  const n=Math.max(Math.abs(u-x),Math.abs(v-y),1);
  for(let i=0;i<=n;i++)dot(g,x+(u-x)*i/n,y+(v-y)*i/n,c);
}
function stamp(g,rows,x,y,palette){
  rows.forEach((row,j)=>{
    for(let i=0;i<row.length;){
      const key=row[i];let end=i+1;while(row[end]===key)end++;
      if(key!=='.')box(g,x+i,y+j,end-i,1,palette[key]);i=end;
    }
  });
}
function cloud(g,x,y,w){
  box(g,x+3,y,w-6,1,'#d7e3ce');box(g,x,y-2,w,2,C.cloud);
  box(g,x+3,y-4,w-7,3,C.cloud);box(g,x+8,y-6,w-17,3,'#fff7dd');
}
function mountain(g,x,y,w,h,c){
  for(let j=0;j<h;j++){const half=R(w*j/h);box(g,x-half,y+j,2*half+1,1,c);}
}
function shrub(g,x,y,size=5){
  oval(g,x+1,y+1,size+1,2,C.shade);
  oval(g,x,y-3,size,4,'#7d9d65');oval(g,x-2,y-4,size-2,3,'#95b878');
  box(g,x-3,y-6,4,1,'#b3ca85');dot(g,x+3,y-2,'#b3ca85');
}
function cottage(g){
  oval(g,105,30,29,2,'#8eaa78');
  box(g,84,17,35,13,'#c7c7a2');box(g,85,17,27,12,'#f1dfb8');
  box(g,85,18,26,2,'#fff0c8');box(g,112,18,6,11,'#cebd96');
  box(g,110,5,4,8,'#9b8064');box(g,109,4,6,2,'#c6a889');
  box(g,111,6,1,4,'#d5baa0');
  for(let j=0;j<8;j++)box(g,88-j,9+j,25+j*2,1,j%2?'#b57c62':'#9e6d59');
  box(g,80,17,43,2,'#785f4f');box(g,82,16,39,1,'#dbac7d');
  for(const [x,y] of [[88,12],[99,11],[108,14],[92,15]])box(g,x,y,5,1,'#ce9670');
  box(g,101,21,6,9,'#81765a');box(g,102,22,4,8,'#a49468');dot(g,105,26,'#edce8f');
  for(const x of [88,112]){
    box(g,x,21,5,5,'#7d8b72');box(g,x+1,22,3,3,'#b9d9c2');
    dot(g,x+1,22,'#fff2bf');box(g,x-1,26,7,1,'#ac8c63');
  }
  box(g,86,29,32,1,'#acaa85');
  for(const x of [83,121]){shrub(g,x,30,4);dot(g,x-1,26,'#edc399');dot(g,x+1,28,'#f7e0b0');}
}
function mill(g,t){
  oval(g,43,30,11,2,'#91aa7f');
  for(let j=0;j<17;j++)box(g,40-R(j/8),13+j,6+R(j/8)*2,1,j>11?'#d8cda7':'#eadcba');
  box(g,39,15,2,14,'#faf0ce');box(g,45,15,2,14,'#bfb997');
  box(g,42,24,3,6,'#7f8268');box(g,42,18,2,3,'#8ca297');
  for(let j=0;j<5;j++)box(g,43-j,8+j,j*2+1,1,j%2?'#927362':'#a68168');
  box(g,38,12,11,1,'#6e6f5a');
  const a=t*.22+.37;
  for(let k=0;k<4;k++){
    const ang=a+k*Math.PI/2,dx=Math.cos(ang),dy=Math.sin(ang);
    line(g,43,15,43+dx*11,15+dy*11,'#8d7e5d');
    for(let n=4;n<=11;n++){
      line(g,43+dx*n-dy*1,15+dy*n+dx*1,43+dx*n-dy*3,15+dy*n+dx*3,n%3?'#f4e9c6':'#b7ae88');
    }
    line(g,43+dx*4-dy*3,15+dy*4+dx*3,43+dx*11-dy*3,15+dy*11+dx*3,'#c7bf98');
  }
  box(g,42,14,3,3,'#ad8e61');dot(g,42,14,'#fff1c8');
}
function horizon(g,t){
  box(g,0,0,W,H,C.grass);box(g,0,0,W,30,C.sky);
  box(g,0,18,W,12,C.haze);oval(g,170,8,7,7,'#eee8ba');oval(g,170,8,5,5,C.sun);
  cloud(g,9+R(Math.sin(t*.12)),9,26);cloud(g,137,6,25);cloud(g,191+R(Math.sin(t*.09)),14,37);
  mountain(g,17,12,38,18,'#b7c9ae');mountain(g,68,6,39,24,C.hill);
  mountain(g,143,10,46,20,'#b1c5a5');mountain(g,221,5,48,25,'#a0b99b');
  mountain(g,227,10,25,20,'#90ad90');
  for(const [x,y,rx,ry] of [[3,29,30,9],[64,29,40,9],[133,30,33,8],[182,31,42,12],[237,32,38,9]]){
    oval(g,x,y,rx,ry,C.ridge);oval(g,x-5,y+2,rx-2,ry-1,'#94b18b');
  }
  box(g,0,28,W,9,'#a8bd87');
  for(let i=0;i<16;i++){const x=8+i*17%234;oval(g,x,27+i%3,3+i%2,3,'#789b76');dot(g,x-1,25+i%3,'#acc18b');}
  cottage(g);mill(g,t);
  line(g,146,16,148,15,'#7f9e92');line(g,148,15,150,16,'#7f9e92');
  line(g,154,12,156,11,'#90aa9b');line(g,156,11,158,12,'#90aa9b');
}
function grassTuft(g,x,y,c=C.blade,sway=0){
  box(g,x,y-2,1,3,c);dot(g,x-2,y-1,c);dot(g,x-1,y,c);dot(g,x+1+sway,y-3,c);dot(g,x+1,y-1,c);
}
function flower(g,x,y,color,t=0){
  const sway=R(Math.sin(t*.8+x)*.7);
  box(g,x,y-3,1,4,C.deepGrass);dot(g,x-1,y-1,'#96b773');
  box(g,x-1+sway,y-5,3,2,color);dot(g,x+sway,y-6,color);dot(g,x+sway,y-4,'#dfba63');
}
function meadow(g,t,level,gate){
  box(g,0,33,W,180,C.grass);
  // Wide, quiet colour patches keep the little wool silhouettes readable.
  oval(g,51,59,61,24,C.light);oval(g,17,89,37,29,C.light);
  oval(g,119,124,71,30,'#b4d087');oval(g,60,184,66,23,'#b7d18a');
  oval(g,173,63,34,22,'#a2c27a');oval(g,152,183,48,26,'#a4c17a');
  oval(g,70,100,35,13,'#b0ce85');oval(g,66,43,43,7,C.sunGrass);
  for(let i=0;i<115;i++){
    const x=9+(i*61)%178,y=41+(i*47)%165;
    if(i%4===0)box(g,x,y,3+i%5,1,i%3?C.light:C.sunGrass);
    else grassTuft(g,x,y,i%3?C.blade:'#a1bf79',i%5===0?R(Math.sin(t+x)) :0);
  }
  // Paddock straw is warm but still reads as soft ground, never as a wall.
  box(g,199,33,41,180,'#b9c68a');oval(g,225,gate.y+4,24,gate.half+9,'#ccd194');
  oval(g,221,gate.y+5,18,gate.half+3,'#d7d79a');
  for(let i=0;i<57;i++){
    const x=202+i*13%36,y=39+i*29%169;
    box(g,x,y,2+i%4,1,i%3?'#b3bc7d':'#e5dda4');
    if(i%8===0)grassTuft(g,x,y,'#96ad70');
  }
  oval(g,197,gate.y+3,23,11,'#b9c486');oval(g,201,gate.y+2,19,8,'#cbd096');
  for(let i=0;i<13;i++)box(g,181+i*11%36,gate.y-3+i*5%12,2+i%4,1,i%2?'#ded6a0':'#b6bc80');
  const blossoms=[['#fff2cb','#ebbd9d'],['#e3d5e0','#f4e4bc'],['#f5d69c','#d4e5cf']][level%3];
  for(const [x,y] of [[14,48],[20,51],[10,115],[14,121],[11,176],[16,180],[179,43],[184,47],[169,207],[176,209],[47,206],[55,207],[230,197]]){
    flower(g,x,y,blossoms[(x+y)%2],t);
  }
  for(const [x,y] of [[36,67],[158,79],[63,141],[110,182],[160,147],[81,199]]){
    dot(g,x,y,'#f1e5b3');dot(g,x+3,y+1,'#d5dfa3');grassTuft(g,x-3,y+2,'#98b571');
  }
}
function shelter(g){
  oval(g,224,53,15,3,'#a5b67b');
  box(g,209,35,26,15,'#b2aa7c');box(g,210,35,22,14,'#e1cba0');
  box(g,232,36,3,14,'#a5946d');box(g,214,39,14,11,'#7b8162');
  box(g,215,40,12,9,'#92936c');box(g,217,46,9,3,'#c4b776');
  for(let j=0;j<6;j++)box(g,214-j,28+j,17+j*2,1,j%2?'#8f8e71':'#6e8070');
  box(g,207,34,30,2,'#5e7567');box(g,210,34,24,1,'#bbc29a');
  box(g,210,37,2,13,'#f6dfae');box(g,230,37,2,13,'#c1ad82');
  box(g,211,38,21,1,'#efdaad');box(g,209,50,27,1,'#b4ad7e');
  for(let i=0;i<6;i++)line(g,216+i*2,48,214+i*2,50,'#e6d18b');
  // A low enamel drinking trough in the far corner.
  box(g,227,61,9,5,'#8f9e88');box(g,226,60,11,2,'#d5d9bb');
  box(g,228,60,7,1,'#81b5ad');box(g,229,60,4,1,'#b8d5bc');box(g,229,65,6,1,'#718b78');
}
function fencePost(g,x,y,side=false){
  if(side){
    box(g,x+2,y,4,7,'#8da770');box(g,x-2,y-4,4,8,C.fenceEdge);
    box(g,x-2,y-4,3,7,C.fence);box(g,x-1,y-5,2,1,C.fenceLight);
    box(g,x,y-3,1,6,C.fenceShade);dot(g,x-1,y-3,C.fenceLight);
  }else{
    box(g,x+1,y+1,5,5,'#93ad76');box(g,x-2,y-7,4,10,C.fenceEdge);
    box(g,x-2,y-7,3,9,C.fence);box(g,x-1,y-8,2,1,C.fenceLight);
    box(g,x,y-6,1,8,C.fenceShade);dot(g,x-1,y-5,C.fenceLight);
  }
}
function horizontalFence(g,y){
  box(g,0,y+3,W,2,'#9db67a');box(g,0,y-3,W,2,C.fenceShade);
  box(g,0,y-4,W,1,C.fenceLight);box(g,0,y,W,2,C.fenceShade);box(g,0,y,W,1,C.fence);
  for(let x=2;x<W;x+=15)fencePost(g,x,y);
}
function verticalFence(g,x,y0,y1){
  if(y1<=y0)return;
  box(g,x+2,y0,4,y1-y0,'#98b078');box(g,x-1,y0,2,y1-y0,C.fenceShade);
  box(g,x-1,y0,1,y1-y0,C.fenceLight);
  for(let y=y0+6;y<y1-3;y+=15)fencePost(g,x,y,true);
}
function gatePost(g,y,lower,t){
  // Both terminal posts sit OUTSIDE the aperture, including their shadows.
  const top=lower?y:y-8;
  box(g,193,top,7,8,C.fenceEdge);box(g,194,top,5,7,C.fence);
  box(g,194,top,2,6,C.fenceLight);box(g,198,top+1,1,6,C.fenceShade);
  box(g,192,top,9,2,'#d8b46c');box(g,193,top-1,7,1,'#f7df99');
  box(g,195,top+2,3,3,'#b87960');box(g,195,top+2,2,1,'#edb08b');
  const flutter=R(Math.sin(t*2+(lower?1:0)));
  box(g,198,top+2,4,2,'#db9b75');box(g,201,top+2+flutter,3,2,'#efc395');
}
function boundaries(g,gate,t){
  horizontalFence(g,29);verticalFence(g,1,31,212);verticalFence(g,239,31,212);
  const upper=gate.y-gate.half,lower=gate.y+gate.half;
  verticalFence(g,196,31,upper);verticalFence(g,196,lower,212);
  gatePost(g,upper,false,t);gatePost(g,lower,true,t);
  for(const [x,y] of [[7,37],[190,38],[235,37],[4,204]]){grassTuft(g,x,y,'#7c9d65');}
}
function bale(g,b){
  const x=R(b.x),y=R(b.y),r=limit(R(finite(b.r,11)),5,24),ry=R(r*.72),cy=y-ry-1;
  oval(g,x+3,y-2,r+3,3,'#8eaa6c');oval(g,x+1,y-2,r,2,'#a4ae70');
  const left=x-R(r*.45),right=x+R(r*.43),rx=R(r*.55);
  oval(g,left,cy,rx,ry,'#bc914f');box(g,left,cy-ry,right-left,ry*2+1,'#d8ae61');
  for(let j=-ry+2;j<ry;j+=3){
    line(g,left-2,cy+j,right,cy+j-1,j<0?'#edc77a':'#bb914c');
    dot(g,left-3,cy+j+1,'#f1cd7b');
  }
  line(g,left-2,cy-ry+1,right,cy-ry,'#f4d38b');
  line(g,left-2,cy+ry,right,cy+ry,'#a28148');
  // A bound, spiral-cut end makes the roll legible at thumbnail size.
  oval(g,right,cy,rx,ry,'#a98148');oval(g,right,cy-1,rx-1,ry-1,'#e6bc6d');
  for(let i=0;i<=28;i++){
    const a=i*.47,rr=(1-i/32);
    dot(g,right+Math.cos(a)*(rx-2)*rr,cy+Math.sin(a)*(ry-2)*rr,'#bb914f');
  }
  box(g,right-1,cy,2,2,'#c49a51');dot(g,right-2,cy-ry+2,'#ffdea0');
  line(g,left+1,cy-ry+1,left-1,cy+ry-1,'#a88a53');
  line(g,left+2,cy-ry+1,left,cy+ry-1,'#f1d293');
  for(let i=0;i<4;i++)line(g,x-r+3+i*4,y-2,x-r+i*4,y-1,'#e4c47d');
}
const WOOL=[
  '...oo..ooo.....',
  '.oohhoohhhoo...',
  'ohHHhhhhhhhhho.',
  'ohHhhhhHhhhhho.',
  'ohhhHhhhhhhhho.',
  '.ohhhhhhhhhhhso',
  'ohhhhhhhhhhhso.',
  '.ohhhhhhhshsso.',
  '..oshhshsssoo..',
  '...ossssoo.....',
];
const FLEECES=[
  {o:'#a6ad91',s:'#d1d1b3',h:'#f7f1d7',H:'#fffbe5',f:'#e3ccb0',d:'#b49a7e',e:'#514c42',p:'#d8a693',a:'#b98353'},
  {o:'#99a48e',s:'#c4ccb7',h:'#ecefd9',H:'#faf9e5',f:'#7b8276',d:'#626e64',e:'#343f3b',p:'#b89d91',a:'#bc8171'},
  {o:'#b0aa88',s:'#d3c8a4',h:'#f5e6c6',H:'#fff4d8',f:'#d4b28d',d:'#aa8b6b',e:'#584c3e',p:'#d3a08a',a:'#749b8b'},
];
function sheep(g,s,t,icon=false){
  const x=R(s.x),y=R(s.y),id=Math.abs(Math.floor(finite(s.id)))%3,c=FLEECES[id],dir=direction(s.dir);
  const beat=Math.floor(t*9+id)%4,step=s.moving?[0,1,0,-1][beat]:0,bob=s.moving&&beat%2?-1:0;
  const side=dir==='left'||dir==='right',flip=dir==='left';
  oval(g,x+1,y-2,side?8:7,1,'#89a46c');
  const p={fillStyle:c.h,fillRect(a,b,w,h){box(g,x+(flip?-a-w:a),y+b,w,h,this.fillStyle);}};
  const leg=(px,lift,back=false)=>{
    box(p,px,-5+lift,2,4,back?c.d:c.f);box(p,px,-2+lift,2,2,back?c.d:c.e);dot(p,px,-4+lift,c.H);
  };
  if(side){
    leg(-3,-Math.max(0,-step),true);leg(4,-Math.max(0,step),true);
    box(p,-9,-11+bob,3,3,c.s);box(p,-9,-12+bob,2,2,c.h);
    leg(-6,-Math.max(0,step));leg(2,-Math.max(0,-step));
    stamp(p,WOOL,-8,-14+bob,c);
    if(id===2){box(p,-6,-10+bob,2,2,'#e0c999');dot(p,-4,-9+bob,'#e0c999');}
    // The far ear and muzzle sit behind a scalloped fleece cap.
    box(p,6,-14+bob,2,3,c.d);box(p,4,-13+bob,4,6,c.d);
    box(p,5,-12+bob,3,5,c.f);box(p,7,-10+bob,2,3,c.f);dot(p,8,-9+bob,c.e);
    box(p,2,-13+bob-(s.scared?1:0),4,2,c.f);box(p,2,-12+bob-(s.scared?1:0),2,1,c.p);
    stamp(p,['..hh..','.hHHh.','hhHhhh','.hh.h.'],3,-17+bob,c);
    if(s.scared){box(p,6,-12+bob,2,2,c.H);dot(p,7,-12+bob,c.e);dot(p,7,-7+bob,c.e);}
    else if(s.home){box(p,6,-11+bob,2,1,c.e);dot(p,6,-12+bob,c.f);}
    else{box(p,6,-11+bob,1,2,c.e);dot(p,6,-11+bob,c.H);}
    box(p,4,-7+bob,2,1,c.a);dot(p,4,-6+bob,id===2?'#abd0b2':'#ecd297');
  }else{
    leg(-5,-Math.max(0,step));leg(3,-Math.max(0,-step));
    stamp(p,WOOL,-7,-14+bob,c);
    if(dir==='up'){
      box(p,-7,-13+bob-(s.scared?1:0),3,3,c.d);box(p,5,-13+bob-(s.scared?1:0),3,3,c.d);
      stamp(p,['..hhh..','.hHHHh.','hhHHhhh','.hhhhh.','..hhh..'],-3,-17+bob,c);
      box(p,-2,-6+bob,4,3,c.s);box(p,-2,-7+bob,3,3,c.h);dot(p,-1,-7+bob,c.H);
      if(id===2){box(p,3,-10+bob,2,2,'#e0c999');dot(p,2,-9+bob,'#e0c999');}
      if(s.scared){dot(p,-8,-15,c.H);dot(p,8,-15,c.H);}
    }else{
      const ears=s.scared?-1:0;
      box(p,-8,-12+bob+ears,4,3,c.d);box(p,5,-12+bob+ears,4,3,c.d);
      box(p,-8,-12+bob+ears,3,2,c.f);box(p,6,-12+bob+ears,3,2,c.f);
      dot(p,-7,-11+bob+ears,c.p);dot(p,7,-11+bob+ears,c.p);
      stamp(p,['.ddddd.','dfffffd','dfffffd','.fffff.','.fffff.','..fff..','...d...'],-3,-12+bob,c);
      stamp(p,['..hhh..','.hHHhh.','hhHHhhh','.hh.h..'],-3,-16+bob,c);
      if(s.scared){box(p,-2,-10+bob,2,2,c.H);box(p,2,-10+bob,2,2,c.H);dot(p,-1,-9+bob,c.e);dot(p,2,-9+bob,c.e);}
      else if(s.home&&!icon){box(p,-2,-9+bob,2,1,c.e);box(p,2,-9+bob,2,1,c.e);}
      else{box(p,-2,-10+bob,1,2,c.e);box(p,2,-10+bob,1,2,c.e);}
      box(p,0,-7+bob,2,1,c.e);dot(p,0,-6+bob,s.scared?c.e:c.d);
      dot(p,-2,-7+bob,c.p);dot(p,3,-7+bob,c.p);box(p,-1,-5+bob,3,1,c.a);
      dot(p,0,-4+bob,id===2?'#abd0b2':'#ecd297');
    }
  }
}
function pawprint(g,x,y,dx,dy){
  box(g,x-1,y-1,2,2,'#e5dfac');
  dot(g,x+dx*2-dy,y+dy*2+dx,'#f4e8bd');dot(g,x+dx*2+dy,y+dy*2-dx,'#f4e8bd');
}
function route(g,points,t){
  if(!points.length)return;
  let spacing=6,side=1;
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy);
    if(len<.1)continue;
    for(;spacing<len;spacing+=10){
      const q=spacing/len,px=a.x+dx*q-dy/len*2*side,py=a.y+dy*q+dx/len*2*side;
      pawprint(g,px,py,R(dx/len),R(dy/len));side=-side;
    }
    spacing-=len;
  }
  const end=points[points.length-1],x=R(end.x),y=R(end.y),flutter=R(Math.sin(t*3));
  oval(g,x+1,y-1,3,1,'#99b176');box(g,x,y-13,1,13,'#8c8260');dot(g,x,y-14,'#fff0bd');
  box(g,x+1,y-13,6,2,'#c58a68');box(g,x+1,y-11,4+flutter,2,'#edba83');
  box(g,x+1,y-9,2,1,'#f7d49e');
}
function bark(g,d){
  const remaining=limit(finite(d.bark),0,.5);if(remaining===0)return;
  const progress=1-remaining/.5,radius=10+progress*50,cx=R(d.x),cy=R(d.y)-7;
  const clipped={fillStyle:C.sun,fillRect(x,y,w,h){
    if(x>=6&&x+w<=238&&y>=35&&y+h<=210)box(g,x,y,w,h,this.fillStyle);
  }};
  for(let i=0;i<88;i++){
    if((i%11>7)||(progress>.75&&i%2))continue;
    const a=i/88*Math.PI*2;
    dot(clipped,cx+Math.cos(a)*radius,cy+Math.sin(a)*radius,progress>.6?'#d3dfa1':'#f3edc2');
    if(progress<.7&&i%2===0)dot(clipped,cx+Math.cos(a)*(radius-4),cy+Math.sin(a)*(radius-4),'#c9dba0');
  }
}
function shepherd(g,d,pet,scarf,t){
  const x=R(d.x),y=R(d.y);
  oval(g,x+1,y-1,10,2,'#829f6a');oval(g,x,y-2,7,1,'#779565');
  if(d.moving){
    const drift=Math.floor(t*(d.slow?3:7))%3;
    const sign=d.dir==='left'?1:-1;
    box(g,x+sign*(10+drift),y-2,2,1,'#d0d69a');
    if(!d.slow)dot(g,x+sign*(13+drift),y-4,'#e0dda7');
  }
  // Round transformed EDGES, not widths. Every source rectangle shares the
  // same 0.68 × 0.68 mapping, preserving the original dog's proportions and
  // adjacent pixel boundaries without stretching narrow features to 1 px.
  const ink={fillStyle:g.fillStyle,fillRect(a,b,w,h){
    const left=R(a*.68),top=R(b*.68),right=R((a+w)*.68),bottom=R((b+h)*.68);
    if(right>left&&bottom>top)box(g,x+left,y+top,right-left,bottom-top,this.fillStyle);
  }};
  drawDog(ink,'hana',0,0,{pet,scarf,dir:direction(d.dir),pose:d.moving?'walk':'idle',time:t*(d.slow?.5:1)});
}
function foreground(g,t){
  horizontalFence(g,212);
  for(const [x,y] of [[8,215],[24,215],[185,215],[233,215]]){
    grassTuft(g,x,y,'#73965f');grassTuft(g,x+3,y,'#88a566');
    if(x===24||x===233)flower(g,x+1,y,'#f1d89d',t);
  }
  // A pair of quiet butterflies stays out of the playable centre.
  for(let i=0;i<2;i++){
    const x=20+i*154+R(Math.sin(t*.8+i)*3),y=72+i*112+R(Math.cos(t+i)*2),open=Math.floor(t*5+i)%2;
    dot(g,x,y,'#927b58');box(g,x-2,y-1,open?2:1,2,'#f5d896');box(g,x+1,y-1,open?2:1,2,'#fbe7ad');
  }
}

/** Paint one complete 240 × 216 pasture. `t` is seconds; `reduced` freezes
 * decorative and gait clocks. A bark's remaining duration still determines
 * its static ripple. Input arrays and pet identity are never modified. */
export function drawPasture(g,data={}){
  const t=data.reduced?0:clock(data.t),level=Math.max(0,Math.floor(finite(data.level)));
  const gate={y:limit(finite(data.gate?.y,116),76,167),half:limit(finite(data.gate?.half,30),22,42)};
  const valid=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y);
  const dog=data.dog&&valid(data.dog)?data.dog:null;
  const bales=Array.isArray(data.bales)?data.bales.filter(valid):[];
  const flock=Array.isArray(data.sheep)?data.sheep.filter(valid):[];
  const path=Array.isArray(data.path)?data.path.filter(valid):[];
  g.save();
  try{
    g.imageSmoothingEnabled=false;g.globalAlpha=1;g.globalCompositeOperation='source-over';
    g.beginPath();g.rect(0,0,W,H);g.clip();g.clearRect(0,0,W,H);
    horizon(g,t);meadow(g,t,level,gate);shelter(g);boundaries(g,gate,t);route(g,path,t);
    if(dog)bark(g,dog);
    const actors=[...bales.map(value=>({kind:'bale',value})),...flock.map(value=>({kind:'sheep',value}))];
    if(dog)actors.push({kind:'dog',value:dog});
    actors.sort((a,b)=>a.value.y-b.value.y);
    for(const actor of actors){
      if(actor.kind==='bale')bale(g,actor.value);
      else if(actor.kind==='sheep')sheep(g,actor.value,t);
      else shepherd(g,actor.value,data.pet,data.scarf,t);
    }
    foreground(g,t);
  }finally{g.restore();}
}

/** Small lamb for the village entrance: centred on (x,y), entirely inside
 * [x-12,x+12) × [y-24,y). Leaves the background and caller style untouched. */
export function drawLamb(g,x,y){
  x=R(finite(x));y=R(finite(y));const previous=g.fillStyle;
  try{sheep(g,{id:0,x,y,dir:'down',moving:false,scared:false,home:false},0,true);}
  finally{g.fillStyle=previous;}
}
