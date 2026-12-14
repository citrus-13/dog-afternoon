// Coordinates are feet positions, in world pixels.
export const W=816, H=624, spawn={x:360,y:294};
export const friends=[
  {id:'puff',name:'福宝',x:298,y:326,likes:'carrot'},
  {id:'corgi',name:'麦麦',x:100,y:275,likes:'daisy'},
  {id:'bear',name:'阿松',x:627,y:393,likes:'pumpkin'},
];
export const beds=Array.from({length:6},(_,i)=>({x:408+i%3*30,y:271+Math.floor(i/3)*30}));
export const slots=[[278,252],[396,220],[271,303],[395,348],[452,348],[301,382]].map(([x,y])=>({x,y}));
export const houses=[{id:'home',x:336,y:228},{id:'shop',x:546,y:244}];
export const lamps=[{x:251,y:293},{x:494,y:316},{x:369,y:386},{x:119,y:322},{x:590,y:420}];
export const spots=[[335,350],[239,278],[440,406],[575,303],[306,114],[96,345],[111,483],[700,316],[509,140],[621,458],[262,480],[659,157],[107,162],[398,516],[711,497]].map(([x,y])=>({x,y}));
export const bridges=[298,470];
export function stream(y){ return Math.round(169+19*Math.sin(y*.022)+7*Math.sin(y*.052)); }
export function radius(y){ return Math.round(25+5*Math.sin(y*.03)+3*Math.cos(y*.061)); }
export function fence(x,y,n){return {x,y,n};}
export const fences=[fence(239,234,3),fence(388,234,6),fence(495,247,1),fence(579,247,3),
  fence(238,358,5),fence(383,362,7),fence(43,385,5),fence(484,467,4),fence(635,257,4),fence(380,139,6)];
export function random(seed=84) {
  return ()=>{ seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296; };
}
export const trees=[];
const rng=random(807);
function tree(x,y,kind=Math.floor(rng()*6)) {trees.push({x,y,kind});}
for(let j=0;j<20;j++){
  for(let i=0;i<27;i++){
    const x=i*32+Math.round(rng()*14)-6,y=j*34+Math.round(rng()*15);
    if(Math.abs(x-stream(y))<radius(y)+16) continue;
    if(x<35||x>776||y<78||y>573||
      (x>692&&y<180&&rng()<.68)||(x<125&&y>397&&y<450&&rng()<.65)||
      (x>531&&x<705&&y>491&&rng()<.60)||(x>446&&x<487&&y>142&&y<223&&rng()<.55)) tree(x,y);
  }
}
for(const t of [[245,216,1],[259,183,3],[290,150],[356,140,4],[396,154,3],[418,160,1],[228,374,4],
 [272,421],[311,433,5],[249,442,1],[485,394,3],[519,403],[689,383,5],[753,396,4],[708,433],[460,528],
 [339,527],[410,580],[83,233,4],[61,247],[100,130,1],[647,237,1],[686,221,4],[597,191],[600,141,3],
 [546,107],[557,113,4],[96,538],[68,529,3],[245,129],[637,327,1],[657,335],[609,347,5]]) tree(...t);

const step=6, cols=W/step, rows=H/step, size=cols*rows;
const mask=new Uint8Array(size);
export const xy=i=>({x:i%cols*step,y:Math.floor(i/cols)*step});
export const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
function block(x,y,w,h){
  for(let j=Math.max(0,Math.ceil(y/step));j<=Math.min(rows-1,Math.floor((y+h)/step));j++)
    for(let i=Math.max(0,Math.ceil(x/step));i<=Math.min(cols-1,Math.floor((x+w)/step));i++)mask[j*cols+i]=1;
}
for(let i=0;i<size;i++){
  const {x,y}=xy(i);
  if(x<38||x>W-38||y<87||y>H-53||
    (Math.abs(x-stream(y))<radius(y)+7&&!bridges.some(b=>Math.abs(y-b)<=13)))mask[i]=1;
}
for(const {x,y} of trees)block(x-10,y-9,20,14);
for(const {x,y,n} of fences)block(x-3,y-3,n*16+6,7);
for(const {id,x,y} of houses)block(x-(id==='home'?51:44),y-48,id==='home'?102:88,50);
for(const {x,y} of slots)block(x-10,y-8,20,10);
for(const {x,y} of lamps)block(x-4,y-5,8,7);
for(const {x,y} of beds)block(x-11,y-10,22,12);
export function cell({x,y}){return clamp(Math.round(y/step),0,rows-1)*cols+clamp(Math.round(x/step),0,cols-1);}
export function free(p){return !mask[cell(p)];}
function nearest(p){
  const n=cell(p);
  if(!mask[n])return n;
  let min=Infinity,found=0;
  for(let j=0;j<size;j++)if(!mask[j]){
    const d=distance(p,xy(j));
    if(d<min){found=j;min=d;}
  }
  return found;
}
export function landing(p){return xy(nearest(p));}
// Flood the walkable grid. If the tap is in a pond or behind trees, stop at
// the closest reachable point. Diagonal steps cannot cut across corners.
export function route(from,to){
  const start=nearest(from),end=nearest(to),prev=new Int32Array(size).fill(-1),q=new Int32Array(size);
  let head=0,tail=1,best=start,min=Infinity;
  q[0]=start;prev[start]=start;
  while(head<tail){
    const i=q[head++];
    if(i===end){best=i;break;}
    const d=distance(xy(i),to);
    if(d<min){min=d;best=i;}
    for(const delta of [-cols,cols,-1,1,-cols-1,-cols+1,cols-1,cols+1]){
      const j=i+delta;
      if(mask[j]||prev[j]!==-1)continue;
      if(Math.abs(delta)>cols/2&&Math.abs(delta)!==cols){
        const row=Math.sign(delta)*cols;
        if(mask[i+row]||mask[j-row])continue;
      }
      prev[j]=i;q[tail++]=j;
    }
  }
  const points=[];
  let last=0;
  for(let i=best;i!==start;i=prev[i]){
    if(i-prev[i]!==last)points.push(xy(i));
    last=i-prev[i];
  }
  // Keep the vertex at the end of each run, including short final turns.
  return points.reverse();
}
