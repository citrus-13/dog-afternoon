/** Original seaside pixel scenery, 480 x 520. No camera, UI or actor state.
 * drawCoast paints the complete surface; sand at x=150..310,y=235..380 is clear.
 * Item anchors are their visual centers; nominal item bounds are +/-9 pixels.
 */
const W=480,H=520;
const R=Math.round,S=Math.sin;
let background;
function rect(g,x,y,w,h,c){g.fillStyle=c;g.fillRect(R(x),R(y),R(w),R(h));}
function oval(g,x,y,a,b,c){
  for(let j=-b;j<=b;j++){const v=R(a*Math.sqrt(Math.max(0,1-j*j/((b+.4)**2))));rect(g,x-v,y+j,2*v+1,1,c);}
}
function rng(seed){return()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return(seed>>>0)/4294967296;};}
function shore(x){return 214+R(S(x*.022)*5+S(x*.061)*2);}
function rock(g,x,y,a,b){
  oval(g,x+2,y+2,a+2,3,'#b39d76');oval(g,x,y,a,b,'#526d6b');
  oval(g,x,y-2,a-1,b-1,'#78918a');oval(g,x-2,y-3,Math.max(1,a-3),Math.max(1,b-3),'#a6b8a2');
  rect(g,x-a+2,y-2,3,1,'#d7d2ab');rect(g,x+2,y,2,2,'#607e76');
}
function grass(g,x,y,seed=1){
  const random=rng(seed);
  oval(g,x,y+1,9,3,'#d4ba78');
  for(let i=0;i<9;i++){
    const u=x-8+i*2,h=5+Math.floor(random()*12),lean=i<4?-1:1;
    rect(g,u,y-h/2,1,R(h/2)+1,'#648457');rect(g,u+lean,y-h+2,1,R(h/2),'#829a5c');
    rect(g,u+lean*2,y-h,1,3,'#b7b76a');
    if(i%3===0){rect(g,u+lean*2-1,y-h-2,3,3,'#d0b278');rect(g,u+lean*2,y-h-3,1,2,'#f1d89a');}
  }
}
function lighthouse(g){
  // Small headland at the left of the safe viewport; the beach stays open.
  oval(g,143,212,31,9,'#b39e79');oval(g,142,208,29,9,'#718675');
  for(const [x,y,a,b] of [[121,210,9,5],[161,211,12,6],[133,216,8,4],[153,216,8,3]])rock(g,x,y,a,b);
  oval(g,143,207,18,4,'#59645a');
  for(let y=163;y<205;y++){
    const half=9+Math.floor((y-163)/12),c=y>178&&y<190?'#c86d53':'#f7e4ba';
    rect(g,143-half,y,half*2,1,'#665b51');rect(g,144-half,y,half*2-3,1,c);
    rect(g,144-half,y,3,1,y>178&&y<190?'#ee9670':'#fff3d1');
    rect(g,143+half-4,y,2,1,y>178&&y<190?'#a65349':'#c6bb99');
  }
  rect(g,137,194,10,12,'#66584c');rect(g,139,195,6,10,'#42767a');rect(g,139,195,2,9,'#78a49a');rect(g,143,200,1,1,'#f3ca79');
  rect(g,141,169,4,6,'#526e77');rect(g,141,169,2,4,'#bce3d6');
  rect(g,129,161,28,3,'#525e59');rect(g,130,161,26,1,'#e1c793');
  rect(g,133,148,20,13,'#665a4d');rect(g,135,150,16,10,'#f1cb7b');
  rect(g,136,150,4,8,'#fff0ae');rect(g,142,150,2,10,'#627575');rect(g,148,150,2,10,'#627575');
  for(let i=0;i<7;i++)rect(g,132+i,147-i,22-i*2,1,i<3?'#3e6e72':'#508386');
  rect(g,142,137,2,5,'#62594b');rect(g,141,137,4,1,'#e0c895');
  for(const x of [130,135,150,155])rect(g,x,157,1,5,'#52675f');rect(g,130,156,26,1,'#8fa090');
  rect(g,130,205,27,3,'#9b947e');rect(g,131,205,25,1,'#e2d0a6');
}
function pier(g){
  // Narrow weathered jetty leaves the central shore unobstructed.
  oval(g,336,199,15,50,'#286e7b');
  for(const y of [151,178,205,232])for(const x of [322,346]){
    rect(g,x,y,4,15,'#5c6558');rect(g,x+1,y+1,2,11,'#899482');
  }
  rect(g,324,148,23,97,'#6a5a46');
  for(let y=148;y<243;y+=5){
    rect(g,324,y,23,4,'#b18d61');rect(g,325,y,21,1,'#e6c58e');rect(g,325,y+3,21,1,'#8e7757');
    rect(g,328,y+2,1,1,'#655b4a');rect(g,343,y+2,1,1,'#655b4a');
    if(y%3===0)rect(g,333,y+1,6,1,'#c9ac78');
  }
  for(const x of [322,347]){
    rect(g,x,148,2,91,'#80684d');rect(g,x,148,1,91,'#d9b786');
    for(const y of [148,177,206,235]){rect(g,x-1,y-7,4,11,'#745c43');rect(g,x-1,y-7,4,2,'#e6cda0');rect(g,x,y-5,1,7,'#b89666');}
  }
  // Coiled rope and a tiny terracotta float.
  oval(g,337,157,5,3,'#715e48');oval(g,337,156,4,2,'#dec292');oval(g,337,156,2,1,'#927957');
  rect(g,349,195,1,12,'#e0c795');oval(g,349,207,3,4,'#ce7054');rect(g,347,205,4,2,'#ffe0a2');
}
function hut(g){
  oval(g,402,296,38,7,'#c4ab79');
  rect(g,375,254,51,38,'#567b78');rect(g,377,256,47,34,'#89b2a0');
  for(let x=378;x<424;x+=7){rect(g,x,256,1,33,'#bad0ac');rect(g,x+5,257,1,32,'#6f998c');}
  rect(g,376,288,50,5,'#6d6c53');rect(g,375,288,52,2,'#dec28b');
  for(let i=0;i<21;i++)rect(g,368+R(i*.7),254-i,67-R(i*1.4),1,i%4===0?'#e1a273':i%4===3?'#8f5d47':'#b77b57');
  rect(g,368,254,67,4,'#6b5947');rect(g,369,254,65,1,'#e7b884');
  rect(g,392,264,16,25,'#4e665f');rect(g,394,266,12,22,'#548c86');rect(g,395,267,2,21,'#8db6a0');rect(g,403,279,2,2,'#f3ce88');
  rect(g,379,264,10,12,'#6c6852');rect(g,380,265,8,9,'#d4e4bc');rect(g,383,265,1,9,'#71867b');rect(g,380,269,8,1,'#71867b');
  rect(g,414,264,7,18,'#e6cfa0');rect(g,415,266,5,3,'#ca785b');rect(g,415,276,5,3,'#ca785b');
  rect(g,389,291,22,3,'#a08d68');rect(g,387,294,26,2,'#e3c697');
  grass(g,429,292,52);
}
function pool(g,x,y){
  oval(g,x,y,24,12,'#b79c72');oval(g,x,y-1,22,11,'#647f71');oval(g,x,y-2,19,8,'#579e9a');
  oval(g,x-2,y-3,16,6,'#7fc4af');oval(g,x+3,y,10,3,'#5aaa9c');
  rect(g,x-12,y-5,10,1,'#d1eac5');rect(g,x-15,y-4,5,1,'#b4dfbd');rect(g,x+5,y+1,8,1,'#b6dfba');
  for(const [dx,dy,a,b] of [[-21,-1,8,5],[-13,-10,7,5],[8,-9,10,5],[23,1,7,6],[12,9,8,4],[-14,8,9,4]])rock(g,x+dx,y+dy,a,b);
  rect(g,x+7,y-3,3,2,'#edc9a0');rect(g,x+5,y-2,7,1,'#edc9a0');
  for(let j=0;j<4;j++)rect(g,x-8+j*2,y+3-j%2,1,4+j%3,'#4f8666');
}
function makeBackground(){
  let canvas;
  if(typeof OffscreenCanvas!=='undefined')canvas=new OffscreenCanvas(W,H);
  else if(typeof document!=='undefined'){canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;}
  else return null;
  const g=canvas.getContext('2d');if(!g)return null;
  paintStatic(g);return canvas;
}
function paintStatic(g){
  const rand=rng(73192),n=m=>Math.floor(rand()*m);
  rect(g,0,0,W,H,'#efd39a');
  for(let i=0;i<2900;i++){
    const x=n(W),y=220+n(300);
    rect(g,x,y,1+n(3),1,['#e2c28b','#f8e2af','#dcc08a','#f6dba2'][n(4)]);
  }
  // Pale foreground dunes frame, rather than fill, the playable sand.
  for(const [x,y,a,b] of [[20,375,49,15],[447,357,52,14],[69,451,72,20],[404,470,90,25],[230,506,75,10]]){
    oval(g,x,y,a,b,'#e4c489');oval(g,x-3,y-3,a-3,b-3,'#f5dba0');
    for(let i=0;i<12;i++)rect(g,x-a+n(a*2),y+n(6),3+n(7),1,'#dcbf84');
  }
  for(let x=0;x<W;x++){
    const y=shore(x);
    rect(g,x,0,1,y,'#2d899c');rect(g,x,75,1,y-75,'#399eaa');rect(g,x,136,1,y-136,'#58b8b8');
    rect(g,x,y-24,1,21,'#83cfc0');rect(g,x,y-8,1,11,'#b2ddc7');rect(g,x,y+3,1,7,'#d5c596');
    rect(g,x,y+10,1,5,'#e4c68e');
  }
  for(let i=0;i<1000;i++){
    const x=n(W),y=n(203);rect(g,x,y,2+n(8),1,['#68babc','#55adb4','#4097a7','#80c8c0'][n(4)]);
  }
  // Offshore reef stones are quiet details in the larger desktop view.
  for(const [x,y,a,b] of [[48,170,11,5],[62,176,7,4],[426,160,17,7],[446,164,9,4]])rock(g,x,y,a,b);
  lighthouse(g);pier(g);hut(g);pool(g,98,286);pool(g,396,343);
  for(const [i,[x,y]] of [[22,258],[61,330],[29,367],[112,388],[80,440],[42,485],[147,476],[328,430],[367,388],[453,326],[445,426],[399,480],[299,507],[466,506]].entries())grass(g,x,y,i+33);
  for(const [x,y] of [[49,398],[431,386],[94,483],[354,476]]){
    rock(g,x,y,6,3);rect(g,x-3,y-2,2,1,'#e2dcc0');
  }
  // Small washed-up seaweed curls and shell fragments, deliberately off-center.
  for(const [x,y] of [[48,233],[83,247],[423,237],[373,258],[122,356],[364,324],[38,435],[336,489]]){
    rect(g,x,y,6,2,'#889775');rect(g,x+4,y-2,5,2,'#9da77d');rect(g,x+8,y-4,2,3,'#8e9b73');
  }
  for(const [x,y] of [[185,229],[286,225],[311,356],[171,397],[236,455],[58,306],[444,302]]){
    oval(g,x,y,3,2,'#d2aa84');rect(g,x-2,y-2,4,2,'#fff0cb');rect(g,x,y-2,1,2,'#e4baa0');
  }
}
function gull(g,x,y,flap){
  const d=flap>0?1:-1;
  rect(g,x-1,y,3,2,'#e9eee0');rect(g,x-2,y+1,2,1,'#698f95');
  rect(g,x-6,y-d,4,1,'#fff8dd');rect(g,x+2,y-d,4,1,'#fff8dd');
  rect(g,x-8,y-d*2,3,1,'#e3e7d8');rect(g,x+5,y-d*2,3,1,'#e3e7d8');
}
export function drawCoast(ctx,{night=0,time=0,lit=true,route=0}={}){
  const dusk=Math.max(0,Math.min(1,Number(night)||0)),t=Number.isFinite(time)?time:0;
  ctx.save();ctx.imageSmoothingEnabled=false;
  if(!background)background=makeBackground();
  if(background)ctx.drawImage(background,0,0);else paintStatic(ctx);
  // Three broken foam bands advance independently, with integer stair-step edges.
  for(let band=0;band<3;band++){
    const phase=((t*.12+band/3)%1+1)%1,advance=R(phase*18);
    for(let x=0;x<W;x+=3){
      const y=shore(x)-23+advance-band*15+R(S(x*.07+t*1.2+band)*2);
      if((x+band*7)%29<22){rect(ctx,x,y,3,1,band===0?'#f8f6d8':'#c6ece0');if((x+band*5)%17<5)rect(ctx,x+1,y+1,2,1,'#e8f4dc');}
    }
  }
  for(let i=0;i<23;i++){
    const x=(i*67+31)%W,y=27+(i*31)%157;
    if(S(t*1.7+i*2)>.4)rect(ctx,x,y,3+(i%4),1,'#b1e4d7');
  }
  // Restore structures above the moving surf without repainting terrain.
  lighthouse(ctx);pier(ctx);
  if(!lit){
    rect(ctx,135,150,16,10,'#425d72');
    for(const x of [136,143,149])rect(ctx,x,151,1,7,'#93b7b9');
  }
  for(const [x,y,phase] of [[83,251,0],[374,307,2.1]])drawBeachItem(ctx,'crab',x+R(S(t*.35+phase)*7),y,t+phase);
  gull(ctx,218+R(S(t*.17)*34),164+R(S(t*.4)*3),S(t*4));
  gull(ctx,273+R(S(t*.13+2)*32),116+R(S(t*.3+1)*4),S(t*4+1));
  if(dusk){
    ctx.globalCompositeOperation='multiply';ctx.globalAlpha=dusk*.72;rect(ctx,0,0,W,H,'#6c8ab9');
    ctx.globalCompositeOperation='source-over';ctx.globalAlpha=dusk*.13;rect(ctx,0,0,W,H,'#102b54');ctx.globalAlpha=1;
  }
  if(lit){
    const blue=route===1;
    // Lantern glass and a pixelated sweep reflected onto the sea.
    rect(ctx,135,150,16,9,blue?'#75cbeb':'#f3bc64');rect(ctx,136,151,4,6,blue?'#e4fffc':'#ffe8a0');rect(ctx,142,150,2,10,'#626b64');rect(ctx,148,150,2,10,'#626b64');
    ctx.globalAlpha=.10+dusk*.15;
    const beam=R(S(t*.24)*28);
    for(let i=0;i<58;i++)rect(ctx,153+i,153+R(i*beam/58)-R(i*.1),1,2+R(i*.2),blue?'#aaf4ff':'#ffdf95');
    ctx.globalAlpha=1;
  }
  ctx.restore();
}

/** Seven inventory/shore sprites. All geometry uses integer rectangles.
 * starfish/conch/pearl/bottle/crab/coral/glint are <=19 x19 incl. shadow.
 */
export function drawBeachItem(ctx,id,x,y,time=0){
  x=R(x);y=R(y);const r=(a,b,w,h,c)=>rect(ctx,x+a,y+b,w,h,c);
  if(id==='starfish'){
    oval(ctx,x,y+5,8,2,'#b39b76');
    for(const [a,b,w,h] of [[-1,-8,3,9],[-8,-2,16,3],[-5,1,11,3],[-6,4,4,3],[3,3,3,4]])r(a,b,w,h,'#bd7051');
    for(const [a,b,w,h] of [[0,-7,1,7],[-7,-1,14,1],[-3,0,7,3],[-5,3,3,3],[3,3,2,2]])r(a,b,w,h,'#f0ab73');
    r(-1,-1,3,3,'#ffcc8d');for(const [a,b] of [[0,-4],[-4,-1],[4,-1],[-3,3],[3,3]])r(a,b,1,1,'#ffe0a1');
  }else if(id==='conch'){
    oval(ctx,x,y+5,8,2,'#b39b76');r(-7,-1,14,5,'#b87569');r(-5,-4,10,8,'#e7b39b');r(-3,-6,5,9,'#f4d1ac');r(-1,-8,2,3,'#ffe6c3');
    r(-8,1,3,2,'#f3c9aa');r(4,0,4,5,'#f9d5b3');r(3,3,4,2,'#995e5d');r(4,2,2,2,'#cd8d7e');
    for(const [a,b] of [[-4,-2],[-2,-4],[0,-5],[2,-2]])r(a,b,1,5,'#cd8e80');r(-4,-3,2,1,'#fff1d2');
  }else if(id==='pearl'){
    oval(ctx,x,y+5,8,2,'#b39b76');oval(ctx,x,y+2,8,4,'#b48494');oval(ctx,x,y+1,7,3,'#e6b6bd');
    r(-6,0,12,1,'#f5d8d1');oval(ctx,x,y-2,4,4,'#b3c2d0');oval(ctx,x-1,y-3,3,3,'#eff2df');r(-2,-5,2,2,'#ffffff');r(2,-1,1,2,'#9aa5c0');
  }else if(id==='bottle'){
    oval(ctx,x,y+7,5,2,'#b39b76');r(-2,-8,4,3,'#9b7754');r(-1,-8,2,2,'#d3b07b');r(-2,-5,4,3,'#527c77');r(-4,-2,8,8,'#477e78');r(-3,-3,6,10,'#79b3a0');r(-2,-3,2,8,'#b6d6b6');r(-1,0,4,5,'#f0d9a1');r(0,1,2,1,'#ad966c');r(3,0,1,5,'#4d8c83');r(-2,6,5,1,'#3f7b76');
  }else if(id==='crab'){
    const leg=R(S((Number(time)||0)*5));oval(ctx,x,y+4,7,2,'#b79d76');
    for(const side of [-1,1]){
      r(side<0?-8:5,1,3,1,'#b55d43');r(side<0?-7:5,3+leg,2,1,'#b55d43');r(side<0?-6:4,5-leg,2,1,'#b55d43');
      r(side<0?-8:6,-3,2,4,'#d97750');r(side<0?-9:6,-4,3,2,'#f3a56a');r(side<0?-8:7,-5,1,1,'#c76749');
    }
    oval(ctx,x,y+1,5,3,'#c76347');oval(ctx,x-1,y,4,2,'#ee9662');r(-3,-3,1,3,'#be654a');r(2,-3,1,3,'#be654a');r(-3,-3,1,1,'#41494a');r(2,-3,1,1,'#41494a');r(-2,-1,2,1,'#ffd397');
  }else if(id==='coral'){
    oval(ctx,x,y+7,7,2,'#b39b76');
    for(const [a,b,w,h] of [[-1,-6,3,13],[-6,-3,2,7],[-5,2,7,2],[4,-5,2,8],[1,1,5,2],[-4,-7,2,5],[-7,-5,3,2],[5,-7,3,2]])r(a,b,w,h,'#bd7474');
    for(const [a,b,w,h] of [[-1,-6,1,11],[-6,-3,1,6],[-5,2,5,1],[4,-5,1,7],[-4,-7,1,4],[5,-7,2,1]])r(a,b,w,h,'#efa69a');r(-2,6,5,2,'#dc9c8b');
  }else if(id==='glint'){
    oval(ctx,x,y+3,8,4,'#c29c68');oval(ctx,x-1,y+2,7,3,'#e3bc7d');oval(ctx,x-2,y+1,5,2,'#f7d99a');r(-5,2,2,1,'#fff0bf');r(3,3,2,1,'#ab865a');
    const pulse=1+R((S((Number(time)||0)*4)+1)*.7);r(3,-5-pulse,1,pulse*2+1,'#fff7c0');r(3-pulse,-5,pulse*2+1,1,'#fff7c0');r(-6,-3,3,1,'#fff0b0');r(-5,-4,1,3,'#fff0b0');
  }
}
