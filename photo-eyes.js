// Work on a small copy of the saved cutout. The owner's nose mark anchors
// the search, including for photos saved before eye tracking was available.
export function locatePhotoEyes({width,height,data},nose,box){
  const nx=nose[0]*width,ny=nose[1]*height;
  const size=Math.min(box[2]*width,box[3]*height);
  if(size<24)return [];
  const x0=Math.max(1,Math.floor(nx-size*.51)),x1=Math.min(width-2,Math.ceil(nx+size*.51));
  const y0=Math.max(1,Math.floor(ny-size*.62)),y1=Math.min(height-2,Math.ceil(ny-size*.025));
  const w=x1-x0+1,h=y1-y0+1;
  if(w<10||h<5)return [];
  const luma=(x,y)=>{
    const i=(y*width+x)*4;
    return data[i+3]>195?(data[i]*.30+data[i+1]*.59+data[i+2]*.11):NaN;
  };
  const mask=new Uint8Array(w*h);
  const radius=Math.max(3,Math.round(size*.044));
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
    const center=luma(x,y);
    if(!(center<108))continue;
    let ring=0,count=0;
    for(const [dx,dy] of ringOffsets){
      const px=x+Math.round(dx*radius),py=y+Math.round(dy*radius);
      if(px<0||px>=width||py<0||py>=height)continue;
      const sample=luma(px,py);
      if(Number.isFinite(sample)){ring+=sample;count++;}
    }
    if(count>=6&&center+19<ring/count*.90)mask[(y-y0)*w+x-x0]=1;
  }
  const spots=[],queue=new Int32Array(mask.length);
  for(let start=0;start<mask.length;start++){
    if(mask[start]!==1)continue;
    let n=1,left=w,right=0,top=h,bottom=0,light=0,darkest=255;
    queue[0]=start;mask[start]=2;
    for(let j=0;j<n;j++){
      const index=queue[j],x=index%w,y=(index-x)/w;
      const value=luma(x+x0,y+y0);
      light+=value;darkest=Math.min(darkest,value);
      left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
      for(let yy=Math.max(0,y-1);yy<=Math.min(h-1,y+1);yy++)
        for(let xx=Math.max(0,x-1);xx<=Math.min(w-1,x+1);xx++){
          const next=yy*w+xx;
          if(mask[next]===1){mask[next]=2;queue[n++]=next;}
        }
    }
    if(n<4||left===0||top===0||right===w-1||bottom===h-1||
      right-left>size*.31||bottom-top>size*.26)continue;
    // Dark eyebrows can join the eye at one corner. Use the compact dark core
    // for the eyelid dimensions so it cannot fold the lighter hair beside it.
    const cutoff=darkest+Math.max(17,(light/n-darkest)*.95);
    let sx=0,sy=0,sxx=0,syy=0,count=0,total=0;
    for(let j=0;j<n;j++){
      const col=queue[j]%w,row=(queue[j]-col)/w,val=luma(col+x0,row+y0);
      if(val>cutoff)continue;
      const dx=col-left,dy=row-top;
      sx+=dx;sy+=dy;sxx+=dx*dx;syy+=dy*dy;total+=val;count++;
    }
    if(count<4)continue;
    const cx=sx/count,cy=sy/count;
    const sw=Math.min(right-left+1,1+3.8*Math.sqrt(Math.max(0,sxx/count-cx*cx)));
    const sh=Math.min(bottom-top+1,1+3.8*Math.sqrt(Math.max(0,syy/count-cy*cy)));
    if(sw>size*.19||sh>size*.16||sw<sh*.54||sw>sh*3.5||count<sw*sh*.28)continue;
    const x=x0+left+cx,y=y0+top+cy,mean=total/count;
    let surround=0,valid=0,brighter=0;
    for(const [dx,dy] of ringOffsets){
      const px=Math.round(x+dx*(sw*.77+1)),py=Math.round(y+dy*(sh*.87+1));
      if(px<0||px>=width||py<0||py>=height)continue;
      const v=luma(px,py);
      if(Number.isFinite(v)){surround+=v;valid++;if(v>mean+19)brighter++;}
    }
    const contrast=surround/valid-mean;
    if(valid>=7&&brighter>=5&&contrast>27)spots.push({x,y,w:sw,h:sh,n:count,contrast});
  }
  let best=null,runnerUp=0;
  for(const a of spots)for(const b of spots){
    if(a.x>=nx||b.x<=nx)continue;
    const gap=b.x-a.x,tilt=(b.y-a.y)/gap,rise=(ny-(a.y+b.y)/2)/gap;
    const offset=Math.abs((a.x+b.x)/2-nx)/gap;
    const ratio=Math.min(a.n,b.n)/Math.max(a.n,b.n);
    const diameter=(Math.sqrt(a.n)+Math.sqrt(b.n))/(2*gap);
    if(gap<size*.13||gap>size*.82||Math.abs(tilt)>.50||rise<.22||rise>1.4||
      offset>.31||ratio<.22||diameter<.075||diameter>.34)continue;
    const score=Math.min(130,Math.sqrt(a.contrast*b.contrast))*Math.sqrt(ratio)/
      (1+.95*offset+.58*Math.abs(tilt)+.55*Math.abs(rise-.63)+1.6*Math.abs(diameter-.19));
    if(!best||score>best.score){runnerUp=best?.score??0;best={a,b,tilt,score};}
    else runnerUp=Math.max(runnerUp,score);
  }
  if(!best||best.score<29||runnerUp>best.score*.93)return [];
  const angle=Math.atan(best.tilt);
  // Lid radii are measured in image-width units in both renderers.
  return [best.a,best.b].map(spot=>[spot.x/width,spot.y/height,spot.w*.55/width,spot.h*.58/width,angle]);
}

const ringOffsets=[[1,0],[.71,.71],[0,1],[-.71,.71],[-1,0],[-.71,-.71],[0,-1],[.71,-.71]];
