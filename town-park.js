import {seasonal} from './town-weather.js?v=release10';
/** Original pixel-art sports meadow. World: 480 × 520; feet lanes: 273 / 336.
 * The full-width arena (y=227..360) is deliberately free of fixed props.
 * No browser objects are created at import. Static art is cached lazily.
 */
const W=480,H=520;
const cache=new Map();
const round=Math.round;
function rect(g,x,y,w,h,c){g.fillStyle=c;g.fillRect(round(x),round(y),round(w),round(h));}
function oval(g,x,y,w,h,c){
  for(let dy=-h;dy<=h;dy++){
    const dx=round(w*Math.sqrt(Math.max(0,1-dy*dy/((h+.4)*(h+.4)))));
    rect(g,x-dx,y+dy,dx*2+1,1,c);
  }
}
function rng(seed){return()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}
function tint(c,night){
  if(!night)return c;
  const n=parseInt(c.slice(1),16);
  return '#'+[n>>16,n>>8&255,n&255].map((v,i)=>round(v*[.56,.64,.82][i]).toString(16).padStart(2,'0')).join('');
}
function paint(g,night){
  const colors=new Map();
  const color=c=>{if(!colors.has(c))colors.set(c,tint(c,night));return colors.get(c);};
  return {r:(x,y,w,h,c)=>rect(g,x,y,w,h,color(c)),o:(x,y,w,h,c)=>oval(g,x,y,w,h,color(c))};
}
function bloom(p,x,y,c){
  p.r(x,y-2,1,5,'#4d824c');p.r(x-2,y+1,2,1,'#6da24e');
  p.r(x-2,y-3,5,2,c);p.r(x-1,y-4,3,4,c);p.r(x,y-3,1,1,'#ffe9a4');
}
function tuft(p,x,y,c){p.r(x-2,y,4,1,c);p.r(x-2,y-2,1,2,c);p.r(x+1,y-1,1,1,c);}
function shrub(p,x,y,w,seed,flowers=true){
  const rand=rng(seed),n=m=>Math.floor(rand()*m);
  p.o(x+2,y+2,w,5,'#699952');
  for(let i=0;i<Math.ceil(w/4);i++){
    const u=x-w+5+i*7,v=y-2-n(5);
    p.o(u,v,7,5,'#3f7546');p.o(u-1,v-2,6,4,'#67a04b');p.o(u-2,v-3,4,2,'#90bb59');
    p.r(u-3,v-4,3,1,'#b4d471');
    if(flowers)bloom(p,u+n(5)-2,v-4,['#ef9f9e','#ffe1a0','#f4bdcc'][i%3]);
  }
}
function tree(p,x,y,seed,variant=0){
  const rand=rng(seed),n=m=>Math.floor(rand()*m);
  p.o(x+5,y,30,7,'#6b9b50');p.o(x+3,y-1,19,4,'#5e8e4a');
  p.r(x-5,y-37,10,37,'#644736');p.r(x-3,y-36,6,34,'#a87545');p.r(x-3,y-32,2,29,'#d7a065');
  for(let k=0;k<15;k++){p.r(x-4-k,y-24-k,5,2,'#75503a');p.r(x+1+k,y-27-k,4,2,'#79543d');}
  p.r(x-8,y-2,16,2,'#75533c');p.r(x-10,y,9,1,'#75533c');p.r(x+3,y-1,9,2,'#75533c');
  const dark=variant?'#395d43':'#315f47',mid=variant?'#56854a':'#44884f',light=variant?'#8bb652':'#72ad52';
  const groups=[[-19,-35,16,12],[0,-34,22,14],[21,-36,15,12],[-22,-51,15,13],[0,-54,23,17],[21,-54,16,14],[-12,-69,17,14],[10,-71,17,14],[0,-83,13,9]];
  for(const [a,b,w,h] of groups)p.o(x+a,y+b,w+1,h+1,dark);
  for(const [a,b,w,h] of groups){
    p.o(x+a,y+b-1,w,h,mid);p.o(x+a-2,y+b-4,w-2,h-4,light);
    for(let i=0;i<16;i++){
      const u=x+a+n(w*2-5)-w+2,v=y+b+n(h+3)-h+1;
      p.o(u,v,2+n(3),1+n(2),['#91bc59','#acd071',light,mid][n(4)]);
      if(i%5===0)p.r(u-1,v-1,2,1,'#c7dd85');
    }
  }
  shrub(p,x-19,y+1,13,seed+3);shrub(p,x+17,y+2,11,seed+4);
}
function fence(p,x,y,length){
  p.r(x,y-12,length,3,'#9b7049');p.r(x,y-12,length,1,'#ead2a0');
  p.r(x,y-5,length,3,'#b98b57');p.r(x,y-5,length,1,'#e7c68b');
  for(let u=x;u<=x+length;u+=16){
    p.r(u-2,y-17,5,19,'#78553e');p.r(u-1,y-18,3,18,'#d3a771');p.r(u-1,y-17,1,15,'#ffdea1');p.r(u-2,y-14,5,1,'#b98b57');
  }
}
function pennant(p,x,y,c){
  for(let k=0;k<9;k++){const w=9-Math.floor(k/2)*2;p.r(x+Math.floor(k/2),y+k,w,1,c);}
  p.r(x+1,y+1,1,4,'#ffe2aa');
}
function bunting(p,x1,x2,y,sag){
  for(let x=x1;x<=x2;x++){
    const t=(x-x1)/(x2-x1);p.r(x,y+round(Math.sin(t*Math.PI)*sag),1,1,'#7c6347');
  }
  for(let x=x1+7,i=0;x<x2-6;x+=16,i++){
    const t=(x-x1)/(x2-x1),v=y+round(Math.sin(t*Math.PI)*sag)+1;
    pennant(p,x-4,v,['#df806e','#f2ca78','#78b8b2','#b59bc3'][i%4]);
  }
}
function podium(p){
  // Rounded gravel apron and a small timber winners' dais, entirely above 218.
  p.o(240,207,61,11,'#78a34e');p.o(240,205,58,9,'#b4bb72');p.o(240,203,55,7,'#ddcf98');
  for(let i=0;i<18;i++)p.r(190+(i*29)%102,202+(i*7)%7,2,1,i%2?'#f4dfae':'#b6ad78');
  const block=(x,y,w,h,c)=>{
    p.r(x,y,w,h,'#684d3c');p.r(x+1,y+2,w-2,h-3,c);p.r(x+2,y+2,2,h-4,'#f4d296');
    p.r(x+1,y,w-2,3,'#e9c184');p.r(x+2,y,w-4,1,'#ffe5af');p.r(x+w-4,y+3,2,h-5,'#b08755');
    for(let u=x+9;u<x+w-3;u+=9)p.r(u,y+4,1,h-6,'#ba935e');
    p.r(x+3,y+h-4,w-6,1,'#edc486');
  };
  block(196,189,29,20,'#c9a76b');block(255,194,29,15,'#c9a76b');block(224,179,32,31,'#d9b677');
  // Inset rosettes: no numerals or text.
  for(const [x,y,c] of [[210,199,'#b9c9c4'],[269,200,'#d89d6b'],[240,194,'#f5d477']]){
    p.r(x-4,y,3,7,'#688e87');p.r(x+1,y,3,7,'#dd8773');p.o(x,y-1,5,5,'#94754b');p.o(x,y-2,4,4,c);p.r(x-1,y-4,2,3,'#fff0c1');
  }
}
function makeGround(g,night){
  const p=paint(g,night),rand=rng(61294),n=m=>Math.floor(rand()*m);
  p.r(0,0,W,H,'#92bf62');
  for(let i=0;i<1800;i++){
    const x=n(W),y=n(H);if(y>=225&&y<=362)continue;
    p.o(x,y,3+n(10),1+n(3),['#94c265','#9cc96a','#8db95e','#89b85d'][n(4)]);
  }
  // Mown, uninterrupted grass; the two very subtle stripes track dog feet.
  p.r(0,227,W,134,'#9ac66c');p.r(0,247,W,40,'#a0ca70');p.r(0,310,W,40,'#a0ca70');
  p.r(0,226,W,1,'#83ad58');p.r(0,361,W,2,'#80aa55');
  for(const y of [239,302,358])for(let x=0;x<W;x+=18)p.r(x,y,8,1,'#c4d991');
  for(let i=0;i<1200;i++){
    const x=n(W),y=n(H);if(y>=227&&y<=360){if(i%8===0)p.r(x,y,2,1,i%2?'#afd07e':'#8cba61');continue;}
    tuft(p,x,y,['#79a952','#b6d77b','#83b45a'][n(3)]);
  }
  // Winding garden paths soften the mobile portrait extension above and below.
  for(let y=0;y<125;y++){
    const x=240+round(Math.sin(y*.025)*23),w=20+round(y*.12);
    p.r(x-w,y,w*2,1,'#baab72');p.r(x-w+2,y,w*2-4,1,'#e7cf92');p.r(x-w+4,y,w*2-8,1,'#f0dba2');
  }
  for(let y=397;y<H;y++){
    const x=241+round(Math.sin((y-397)*.024)*30),w=20+round((y-397)*.06);
    p.r(x-w,y,w*2,1,'#b6a36b');p.r(x-w+2,y,w*2-4,1,'#e3c88a');p.r(x-w+4,y,w*2-8,1,'#ecd399');
  }
  for(let i=0;i<200;i++){
    const y=n(2)?n(120):400+n(120),x=240+round(Math.sin(y<125?y*.025:(y-397)*.024)* (y<125?23:30))+n(30)-15;
    p.r(x,y,1+n(3),1,i%3?'#dac28a':'#fbe5b3');
  }
  // Back garden, picket enclosure, and varied layered groves.
  fence(p,0,124,170);fence(p,310,124,170);
  for(const [x,y,s,v] of [[28,101,20,1],[88,128,21,0],[158,112,22,1],[329,113,23,0],[405,124,24,1],[466,96,25,0],[46,208,26,0],[112,214,27,1],[369,214,28,0],[439,211,29,1]])tree(p,x,y,s,v);
  // Festival uprights are inside the guaranteed central crop.
  for(const x of [148,332]){
    p.o(x+3,211,8,3,'#6b9850');p.r(x-2,140,5,72,'#78523b');p.r(x-1,140,2,70,'#d1a26a');p.r(x-1,141,1,66,'#f6d496');
    p.r(x-4,139,9,3,'#7a593b');p.r(x-3,137,7,3,'#d6a95f');p.r(x-1,135,3,2,'#ffe4a0');
    for(let y=178;y<202;y+=8){p.r(x-3,y,7,3,'#e6c690');p.r(x-2,y,5,1,'#fff0b7');}
    shrub(p,x,213,10,x);
  }
  bunting(p,148,240,146,11);bunting(p,240,332,146,11);bunting(p,16,148,154,14);bunting(p,332,464,154,14);
  // Suspended carved bone emblem, with ribbon tails, above the winners' dais.
  p.r(239,126,2,19,'#8a6b45');p.r(225,144,6,24,'#c56e63');p.r(249,144,6,24,'#c56e63');
  p.r(226,145,2,20,'#f3a18a');p.r(250,145,2,20,'#f3a18a');
  p.o(240,144,18,14,'#745340');p.o(240,142,17,13,'#e1b573');p.o(240,142,14,10,'#769c81');p.o(240,142,12,8,'#50816f');
  p.r(233,140,14,4,'#ffe2a1');
  for(const x of [230,246]){p.r(x,137,5,5,'#fff1c1');p.r(x,142,5,5,'#fff1c1');p.r(x+1,137,3,1,'#fff8dd');}
  p.r(233,148,14,1,'#355e54');p.r(233,130,13,1,'#ffe0a2');
  podium(p);
  // Low flower border leaves a six-pixel green margin before the arena.
  for(const [x,w] of [[18,18],[73,21],[127,14],[171,9],[307,9],[352,14],[407,21],[463,17]])shrub(p,x,219,w,100+x);
  for(let i=0;i<38;i++){
    const x=10+i*12,y=373+n(5);bloom(p,x,y,['#f8e4aa','#efaca8','#e6bbd1'][i%3]);
  }
  // The near garden has a central opening so portrait screens still feel airy.
  fence(p,0,400,176);fence(p,304,400,176);
  shrub(p,137,394,29,61);shrub(p,343,394,28,62);
  for(const [x,y,s,v] of [[37,469,31,1],[105,511,32,0],[379,510,33,1],[451,467,34,0]])tree(p,x,y,s,v);
  for(const [x,y] of [[173,441],[310,462],[167,498],[321,514]])shrub(p,x,y,13,x+y);
  // Small side benches, safely beyond the central running strip.
  for(const x of [33,413]){
    p.o(x+17,386,23,4,'#6c9852');p.r(x,367,35,3,'#78513a');p.r(x+1,367,33,1,'#edc18a');
    p.r(x+2,372,31,3,'#a97847');p.r(x+2,372,31,1,'#e5b97c');p.r(x-1,378,37,4,'#97663e');p.r(x,378,35,1,'#f0cc91');
    p.r(x+3,381,3,6,'#6d503a');p.r(x+29,381,3,6,'#6d503a');p.r(x+3,369,2,10,'#8c613e');p.r(x+29,369,2,10,'#8c613e');
  }
}
function layer(night){
  if(cache.has(night))return cache.get(night);
  const c=typeof OffscreenCanvas!=='undefined'?new OffscreenCanvas(W,H):typeof document!=='undefined'?document.createElement('canvas'):null;
  if(!c)return null;
  c.width=W;c.height=H;
  const g=c.getContext('2d');if(!g)return null;
  g.imageSmoothingEnabled=false;makeGround(g,night);cache.set(night,c);return c;
}
let currentSeason=1,seasonLayers=[];
function parkLayer(dark,season){
  if(currentSeason!==season){currentSeason=season;seasonLayers=[];}
  const base=layer(dark);
  if(!base||season===1||typeof document==='undefined')return base;
  return seasonLayers[dark]??=seasonal(base,season,false);
}
/** Draw the fixed 480×520 scene. Preserves caller transform, alpha and styles. */
export function drawPark(ctx,{night=0,time=0,season=1}={}){
  const dusk=Math.max(0,Math.min(1,Number(night)||0)),t=Number.isFinite(time)?time:0;
  ctx.save();ctx.imageSmoothingEnabled=false;
  const day=parkLayer(0,season),dark=dusk?parkLayer(1,season):null;
  if(day){ctx.drawImage(day,0,0);if(dark){ctx.globalAlpha*=dusk;ctx.drawImage(dark,0,0);ctx.globalAlpha/=dusk;}}
  else makeGround(ctx,dusk>.5?1:0);
  // Tiny bulbs on the two garlands; twinkle changes brightness, never layout.
  for(let i=0;i<13;i++){
    const x=148+i*15.3,u=x<240?(x-148)/92:(x-240)/92,y=147+round(Math.sin(u*Math.PI)*11);
    if(dusk>.35){rect(ctx,x-1,y-1,4,4,'#d9a761');rect(ctx,x,y,2,2,(Math.floor(t*2)+i)%5?'#ffe6a3':'#fff5cf');}
    else rect(ctx,x,y,2,2,'#fff0bf');
  }
  // Four unhurried drifting petals, kept outside the running area.
  for(let i=0;i<4;i++){
    const phase=((t*.12+i*.27)%1+1)%1,x=126+i*74+round(Math.sin(t*.8+i)*5),y=174+round(phase*43);
    rect(ctx,x,y,2,1,dusk>.5?'#c5adab':'#f4d4bc');rect(ctx,x+1,y-1,1,1,dusk>.5?'#d8c6b7':'#fff0cf');
  }
  ctx.restore();
}

/** Bottom-centred sprites. Bounds: x ±14, y -29..0 (including shadow).
 * Unknown IDs draw nothing. All geometry is integer fillRect pixels.
 */
export function drawObstacle(ctx,id,x,y,time=0){
  if(!['hurdle','flag','medal','cone','trophy'].includes(id))return;
  const ox=round(x),oy=round(y),r=(a,b,w,h,c)=>rect(ctx,ox+a,oy+b,w,h,c);
  ctx.save();
  oval(ctx,ox,oy-1,id==='hurdle'?14:10,1,'#547c4b');
  if(id==='hurdle'){
    for(const a of [-12,9]){
      r(a-2,-3,7,3,'#6c5841');r(a-1,-3,5,1,'#e8c68b');r(a,-25,3,23,'#8c6451');r(a,-25,2,21,'#f3dfb2');r(a,-26,3,2,'#6b8d84');
      r(a,-21,3,3,'#d98070');r(a,-10,3,3,'#d98070');
    }
    r(-11,-20,23,5,'#765c45');r(-11,-20,23,3,'#f6e5bb');
    for(const a of [-10,-2,6]){r(a,-20,4,3,'#df8a77');r(a,-20,4,1,'#f9b297');}
    r(-11,-16,23,1,'#bca975');
  }else if(id==='flag'){
    r(-10,-3,8,3,'#785c43');r(-9,-3,6,1,'#e0c48c');r(-7,-28,3,26,'#7b634a');r(-7,-28,1,26,'#ffe0a0');r(-8,-29,5,2,'#e7bb67');
    const wave=Math.sin((Number(time)||0)*3)>0?1:0;
    r(-4,-27,15,12,'#617b71');r(-4,-27,14,11,'#f3e5b9');
    for(let row=0;row<3;row++)for(let col=0;col<4;col++)if((row+col)%2===0)r(-4+col*3,-27+row*3,3,3,'#577c75');
    r(9,-26+wave,3,10,'#e7d49e');r(9,-26+wave,3,3,'#577c75');r(9,-20+wave,3,3,'#577c75');
  }else if(id==='cone'){
    r(-12,-4,25,4,'#7f633e');r(-11,-4,23,2,'#f0b666');
    for(let k=0;k<21;k++){
      const w=2+Math.floor(k*.36);r(-w,-25+k,w*2+1,1,'#bd7050');r(-w+1,-25+k,w*2-2,1,k>8&&k<13?'#fff0cb':'#eea167');
      if(k<9||k>12)r(-w+1,-25+k,2,1,'#ffd092');
    }
    r(-1,-26,3,1,'#ffdea1');
  }else if(id==='medal'){
    r(-7,-28,5,14,'#608c9d');r(2,-28,5,14,'#d68478');r(-6,-28,2,12,'#97c2c1');r(3,-28,2,12,'#ffc4a0');
    oval(ctx,ox,oy-10,10,10,'#9e7547');oval(ctx,ox,oy-11,9,9,'#d8ae5b');oval(ctx,ox,oy-12,7,7,'#f4d783');oval(ctx,ox,oy-12,5,5,'#d4a756');
    r(-1,-16,3,8,'#ffedac');r(-4,-13,9,2,'#ffedac');r(-6,-17,2,2,'#fff4c4');r(5,-6,2,1,'#b68c49');
  }else if(id==='trophy'){
    r(-9,-4,19,4,'#735540');r(-8,-4,17,2,'#c28f56');r(-6,-2,13,1,'#e2ba76');r(-5,-7,11,3,'#e1b763');r(-2,-13,5,7,'#bc8c43');r(-1,-13,2,6,'#ffe19a');
    for(const d of [-1,1]){
      r(d<0?-13:8,-26,6,3,'#c18c43');r(d<0?-13:11,-24,3,8,'#e9bd64');r(d<0?-11:8,-17,4,3,'#a7793e');r(d<0?-12:11,-24,1,6,'#ffdfa0');
    }
    r(-9,-28,19,3,'#8e6c3e');r(-8,-28,17,2,'#ffdf89');
    for(let k=0;k<13;k++){const w=8-Math.floor(k*.35);r(-w,-25+k,w*2+1,1,'#c79747');r(-w+1,-25+k,w*2-2,1,'#edc469');r(-w+1,-25+k,2,1,'#ffe6a1');}
    r(-2,-22,5,5,'#d09f4b');r(-1,-23,3,6,'#fff0ae');r(-2,-21,5,2,'#fff0ae');
  }
  ctx.restore();
}
