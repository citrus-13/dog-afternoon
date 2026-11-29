// UV coordinates are measured on the game's hand photograph. Each finger
// shortens towards its own knuckle while the wrist and sleeve stay anchored.
const digits=[
  [.048,.073,.21,.20],[.124,.034,.26,.19],[.228,.047,.33,.20],
  [.377,.088,.43,.20],[.075,.264,.21,.33]
];
const cut=.42,cols=20,rows=16;
function influence(x,y,[tx,ty,kx,ky]){
  const ax=tx-kx,ay=(ty-ky)*1.5,length=ax*ax+ay*ay;
  const along=((x-kx)*ax+(y-ky)*1.5*ay)/length;
  if(along<=0)return 0;
  const across=((x-kx)*ay-(y-ky)*1.5*ax)/Math.sqrt(length);
  return Math.min(1,along)**1.4*Math.exp(-((across/.055)**2));
}
export function bendPad(index,load){
  const d=digits[index];
  return d?{x:(d[2]-d[0])*.22*load,y:(d[3]-d[1])*.22*load}:{x:0,y:0};
}
export function handSurface(hand){
  const canvas=hand.querySelector?.('canvas'),photo=hand.querySelector?.('.hand-palm');
  const ctx=canvas?.getContext('2d');if(!ctx||!photo)return null;
  const grid=[],last=new Float32Array(5).fill(-1);
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    const u=i/cols,v=cut*j/rows;
    grid.push({u,v,weights:digits.map(d=>influence(u,v,d)),x:0,y:0});
  }
  let next=0;
  return (now,pads,width)=>{
    if(!photo.naturalWidth||now<next)return;
    const w=Math.round(width*Math.min(devicePixelRatio||1,1.5)),h=Math.round(w*1.5*cut);
    const loads=digits.map((_,i)=>pads?.[i].load??0);
    if(w===canvas.width&&loads.every((v,i)=>Math.abs(v-last[i])<.012))return;
    next=now+32;last.set(loads);
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
    const shifts=loads.map((v,i)=>bendPad(i,v));
    for(const p of grid){
      let x=p.u,y=p.v;
      for(let i=0;i<5;i++){x+=shifts[i].x*p.weights[i];y+=shifts[i].y*p.weights[i];}
      p.x=w*x;p.y=h*y/cut;
    }
    ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,w,h);
    const sw=photo.naturalWidth/cols,sh=photo.naturalHeight*cut/rows;
    for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
      const n=j*(cols+1)+i,a=grid[n],b=grid[n+1],c=grid[n+cols+1],d=grid[n+cols+2];
      const ax=(b.x-a.x+d.x-c.x)/2,ay=(b.y-a.y+d.y-c.y)/2;
      const bx=(c.x-a.x+d.x-b.x)/2,by=(c.y-a.y+d.y-b.y)/2;
      ctx.setTransform(ax,ay,bx,by,(a.x+b.x+c.x+d.x)/4-(ax+bx)/2,(a.y+b.y+c.y+d.y)/4-(ay+by)/2);
      ctx.drawImage(photo,i*sw,j*sh,sw,sh,0,0,1.03,1.03);
    }
    hand.dataset.articulated='true';
  };
}
