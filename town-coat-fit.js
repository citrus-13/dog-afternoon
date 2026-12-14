// Local colour and silhouette suggestions for a square, face-centred crop.
// Eyes sit near .45, nose near .64 and ears near .18/.82. This is a small
// deterministic sampling heuristic; the player remains free to edit its result.
const light=c=>c[0]*.299+c[1]*.587+c[2]*.114;
const distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]))/Math.sqrt(3);
const hex=c=>'#'+c.map(v=>Math.max(28,Math.min(247,Math.round(v))).toString(16).padStart(2,'0')).join('');
const neutral=c=>Math.max(...c)-Math.min(...c)<66;
const white=c=>light(c)>176&&neutral(c);
const fallback=()=>({breed:'puff',colors:['#d2d2d2','#d2d2d2','#d2d2d2'],blaze:false});

// Choose a populated colour neighbourhood before taking a median. A black eye,
// white glint or coloured background cannot pull a brown coat into a grey mean.
function dominant(samples){
  if(!samples.length)return null;
  const bins=new Map();
  for(const c of samples){
    const key=c.map(v=>Math.floor(v/32)).join(',');
    const bucket=bins.get(key)||[];bucket.push(c);bins.set(key,bucket);
  }
  let winner=[];
  for(const bucket of bins.values())if(bucket.length>winner.length)winner=bucket;
  const center=winner[0],near=samples.filter(c=>distance(c,center)<39);
  return [0,1,2].map(i=>near.map(c=>c[i]).sort((a,b)=>a-b)[Math.floor(near.length/2)]);
}
export function fitCoat(pixels,size=144){
  if(!Number.isInteger(size)||size<16||size>1024||!pixels||pixels.length!==size*size*4)return fallback();
  function patch(cx,cy,r=.055){
    const samples=[];
    for(let y=Math.max(0,Math.floor((cy-r)*size));y<Math.min(size,(cy+r)*size);y++){
      for(let x=Math.max(0,Math.floor((cx-r)*size));x<Math.min(size,(cx+r)*size);x++){
        if(((x/size-cx)/r)**2+((y/size-cy)/r)**2>1)continue;
        const i=(y*size+x)*4,a=pixels[i+3],c=[pixels[i],pixels[i+1],pixels[i+2]];
        if(!Number.isFinite(a)||a<128||a>255||c.some(v=>!Number.isFinite(v)||v<0||v>255))continue;
        samples.push(c);
      }
    }
    return samples;
  }
  const patches=points=>points.flatMap(([x,y,r])=>patch(x,y,r));
  const brow=patches([[.35,.29],[.65,.29],[.32,.35],[.68,.35]]);
  const cheeks=patches([[.31,.53,.045],[.69,.53,.045]]);
  let head=dominant([...brow,...brow,...cheeks]);
  if(!head)return fallback();
  const background=dominant(patches([[.055,.065,.04],[.945,.065,.04],[.055,.89,.04],[.945,.89,.04]]));
  const offBackground=c=>!!c&&(!background||distance(c,background)>28);
  const ears=[dominant(patch(.18,.45,.065)),dominant(patch(.82,.45,.065))];
  const believable=ears.filter(c=>c&&(offBackground(c)||distance(c,head)<28));
  const ear=dominant(believable.flatMap(c=>Array(5).fill(c)))||head;
  // Use the outer sides of the muzzle as well. A tongue or a black
  // nose often covers the centre, especially when licking a lip.
  const sides=patches([[.35,.61,.05],[.65,.61,.05],[.395,.65,.045],[.605,.65,.045],[.39,.71,.04],[.61,.71,.04]]);
  const bright=sides.filter(c=>white(c)&&Math.max(...c)-Math.min(...c)<42);
  const muzzle=dominant(bright.length>sides.length*.25?bright:sides)||head;
  const chest=dominant(patches([[.43,.84,.05],[.57,.84,.05]]));
  const underside=chest&&offBackground(chest)&&light(chest)>light(muzzle)+22?chest:muzzle;
  const stripe=[.2,.25,.32,.4].map(y=>dominant(patch(.5,y,.027)));
  const warm=ear[0]-ear[2]>35&&head[0]-head[2]>12&&light(head)>115;
  if(warm&&light(ear)<light(head)&&distance(head,ear)>20)head=head.map((c,i)=>Math.round(.7*c+.3*ear[i]));
  const blaze=stripe.filter(c=>c&&white(c)&&light(c)>light(head)+(warm?13:27)&&distance(c,head)>(warm?18:33)).length>=2;

  // Upright ears need continuous fur at both the tip and base, with open
  // background beside the tip. A dark wall alone is not an upright ear.
  let pointed=0,longEars=0;
  for(const x of [.22,.78]){
    const tip=dominant(patch(x,.15,.035)),base=dominant(patch(x,.27,.045));
    const outside=dominant(patch(x<.5?.075:.925,.18,.035));
    const fur=c=>!!c&&Math.min(distance(c,head),distance(c,ear))<49;
    if(offBackground(tip)&&fur(tip)&&fur(base)&&offBackground(base)&&
      (!outside||distance(tip,outside)>30))pointed++;
    const lower=dominant(patch(x<.5?.18:.82,.61,.045));
    if(offBackground(lower)&&fur(lower))longEars++;
  }
  const dark=light(head)<107,contrast=distance(head,ear);
  const breed=warm&&longEars&&white(underside)?'puff':pointed===2?'corgi':
    dark&&longEars===0?'bear':
    light(head)>155&&contrast>36?'hana':'puff';
  // Cream fur in shade often samples as taupe. When a brighter white
  // patch is also visible on the forehead, use its light for the muzzle.
  const highlight=blaze&&warm&&white(underside)?dominant(stripe.filter(c=>c&&white(c)&&light(c)>light(underside)+18)):null;
  const chin=highlight?underside.map((v,i)=>.35*v+.65*highlight[i]):underside;
  return {breed,colors:[hex(head),hex(ear),hex(chin)],blaze};
}

// A small, local framing aid. Look for two similarly sized dark features
// above a larger, central nose. Reject weak geometry and low contrast. Never
// retain image data or landmarks; the result just sets the crop controls.
export function faceCrop(pixels,w,h){
  if(![w,h].every(n=>Number.isInteger(n)&&n>=24&&n<=384)||pixels?.length!==4*w*h)return null;
  const n=w*h,gray=new Uint8Array(n),visited=new Uint8Array(n),stack=new Int32Array(n);
  for(let i=0;i<n;i++)gray[i]=pixels[4*i+3]<120?255:(pixels[4*i]*3+pixels[4*i+1]*6+pixels[4*i+2])/10;
  const short=Math.min(w,h);
  function points(cut){
    visited.fill(0);
    const spots=[];
    for(let i=0;i<n;i++){
      if(visited[i]||gray[i]>cut)continue;
      let minX=w,maxX=0,minY=h,maxY=0,x=0,y=0,total=0,k=1;
      stack[0]=i;visited[i]=1;
      for(let j=0;j<k;j++){
        const p=stack[j],u=p%w,v=Math.floor(p/w);
        minX=Math.min(minX,u);maxX=Math.max(maxX,u);minY=Math.min(minY,v);maxY=Math.max(maxY,v);
        x+=u;y+=v;total+=gray[p];
        for(const z of [p-w,p+w,u?p-1:-1,u<w-1?p+1:-1])
          if(z>=0&&z<n&&!visited[z]&&gray[z]<=cut){visited[z]=1;stack[k++]=z;}
      }
      const a=maxX-minX+1,b=maxY-minY+1;
      if(k<4||a<2||b<2||a>short*.25||b>short*.25||k<a*b*.33||a/b>2.6||a/b<.5)continue;
      x/=k;y/=k;
      let ring=0;
      for(let j=0;j<16;j++){
        const u=Math.round(x+Math.cos(j*Math.PI/8)*a*1.1),v=Math.round(y+Math.sin(j*Math.PI/8)*b*1.1);
        ring+=u<0||u>=w||v<0||v>=h?0:gray[v*w+u];
      }
      const contrast=ring/16-total/k;
      if(contrast>23)spots.push({x,y,r:Math.sqrt(k),contrast});
    }
    return spots.sort((a,b)=>b.contrast-a.contrast).slice(0,40);
  }
  let best=0,crop=null;
  for(const cut of [45,68,92]){
    const blobs=points(cut);
    for(const l of blobs)for(const r of blobs){
      const d=r.x-l.x,tilt=(r.y-l.y)/d;
      if(d<short*.04||d>short*.53||Math.abs(tilt)>.32)continue;
      const x=(l.x+r.x)/2,y=(l.y+r.y)/2;
      if(Math.min(x,w-x)<d*.72||Math.min(y,h-y)<d*.55)continue;
      const eye=(l.r+r.r)/2;
      if(eye<d*.058||eye>d*.32||Math.abs(l.r-r.r)>eye*.94)continue;
      for(const nose of blobs){
        const down=(nose.y-y)/d,shift=(nose.x-x)/d+tilt*down;
        if(down<.32||down>1.08||Math.abs(shift)>.29||nose.r<eye*.78||nose.r>d*.74||nose.r<d*.13)continue;
        const contrast=(l.contrast+r.contrast+nose.contrast*1.5)/3.5;
        const score=contrast+Math.min(32,d*.65)-100*Math.abs(shift)-45*Math.abs(down-.65)-
          Math.abs(nose.r/eye-2)*9-27*Math.abs(tilt)-Math.abs(l.r-r.r)/eye*20;
        if(score>best&&score>70){
          best=score;
          crop={x:x/w,y:(y+d*.2)/h,zoom:Math.min(8,Math.max(1,short/(d*3.29)))};
        }
      }
    }
  }
  return crop;
}
