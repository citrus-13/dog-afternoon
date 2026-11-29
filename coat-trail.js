// The field lives on the dog's photograph, so a brushed patch follows its body.
export const coatColumns=64,coatRows=32;
const stride=coatColumns+1,count=stride*(coatRows+1);
const clamp=(v,lo=0,hi=1)=>Math.min(hi,Math.max(lo,v));
const luma=(rgba,i)=>(rgba[i]*.30+rgba[i+1]*.59+rgba[i+2]*.11)/255;

export class CoatTrail{
  constructor({rgba,rig,head,aspect=.5,photo=false}={}){
    this.aspect=aspect;this.pile=rig?.pile??1;
    this.values=new Float32Array(count*4);
    this.sample=new Float32Array(3);
    this.grain=new Float32Array(count*2);
    this.age=new Float32Array(count);
    this.live=new Set();this.active=false;
    if(!rgba||!rig)return;
    const [hx,hy]=head,[cx,cy]=rig.touch.chest;
    const bodyX=photo?cx-hx:1,bodyY=photo?(cy-hy)*aspect:.22;
    const bodyLength=Math.hypot(bodyX,bodyY)||1;
    const protect=[rig.touch.nose,...rig.eyes.map(([u,v,rx,ry])=>[u,v,rx*1.35,ry/aspect*1.15])];
    for(let row=0;row<=coatRows;row++)for(let col=0;col<=coatColumns;col++){
      const u=col/coatColumns,v=row/coatRows,x=clamp(Math.round(u*199),3,196),y=clamp(Math.round(v*99),3,96);
      if(rgba[(y*200+x)*4+3]<130||protect.some(([a,b,w,h])=>((u-a)/w)**2+((v-b)/h)**2<1))continue;
      const nearFace=clamp(1-Math.hypot(u-hx,(v-hy)*aspect)/.23);
      let gx=bodyX/bodyLength*(1-nearFace)+(u-hx)*5*nearFace;
      let gy=bodyY/bodyLength*(1-nearFace)+nearFace;
      const n=Math.hypot(gx,gy)||1;gx/=n;gy/=n;
      // Estimate the unoriented strand axis from local photo contrast. Use the
      // anatomical direction to resolve root versus tip and in low-detail fur.
      let xx=0,xy=0,yy=0;
      for(let j=-2;j<=2;j+=2)for(let i=-2;i<=2;i+=2){
        const k=((y+j)*200+x+i)*4;
        if(Math.min(rgba[k-4+3],rgba[k+4+3],rgba[k-800+3],rgba[k+800+3])<225)continue;
        const dx=luma(rgba,k+4)-luma(rgba,k-4),dy=luma(rgba,k+800)-luma(rgba,k-800);
        xx+=dx*dx;xy+=dx*dy;yy+=dy*dy;
      }
      const angle=.5*Math.atan2(2*xy,xx-yy)+Math.PI*.5;
      let tx=Math.cos(angle),ty=Math.sin(angle);
      if(tx*gx+ty*gy<0){tx=-tx;ty=-ty;}
      const trust=.58*Math.hypot(xx-yy,2*xy)/(xx+yy+.028);
      gx+=(tx-gx)*trust;gy+=(ty-gy)*trust;
      const length=Math.hypot(gx,gy)||1,k=(row*stride+col)*2;
      this.grain[k]=gx/length;this.grain[k+1]=gy/length;
    }
  }
  trace(from,to,pressure=.5){
    if(!from||!to||!Number.isFinite(pressure)||pressure<=0)return;
    const dx=to.u-from.u,dy=(to.v-from.v)*this.aspect,len=Math.hypot(dx,dy);
    if(!(len>.00002&&len<=.18))return;
    const ax=dx/len,ay=dy/len,force=Math.sqrt(clamp(pressure));
    const radius=(.030+.023*force)*this.pile,ry=radius/this.aspect;
    const x0=Math.max(0,Math.floor((Math.min(from.u,to.u)-radius)*coatColumns));
    const x1=Math.min(coatColumns,Math.ceil((Math.max(from.u,to.u)+radius)*coatColumns));
    const y0=Math.max(0,Math.floor((Math.min(from.v,to.v)-ry)*coatRows));
    const y1=Math.min(coatRows,Math.ceil((Math.max(from.v,to.v)+ry)*coatRows));
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
      const i=y*stride+x,gx=this.grain[i*2],gy=this.grain[i*2+1];
      if(!gx&&!gy)continue;
      const px=x/coatColumns-from.u,py=(y/coatRows-from.v)*this.aspect;
      const along=clamp(px*ax+py*ay,0,len);
      const edge=1-((px-along*ax)**2+(py-along*ay)**2)/(radius*radius);
      if(edge<=0)continue;
      // Integrating travel keeps coalesced stylus samples and sparse touch
      // events comparable. Longer segments only load the part under the palm.
      const mix=-Math.expm1(-Math.min(len,radius*1.6)*49*force*edge*edge);
      const k=i*4,against=Math.max(0,-ax*gx-ay*gy);
      this.values[k]+=(ax*force-this.values[k])*mix;
      this.values[k+1]+=(ay*force-this.values[k+1])*mix;
      const liftMix=Math.min(1,mix*(against>.1?.85:1.18));
      this.values[k+2]+=(against*force-this.values[k+2])*liftMix;
      this.age[i]=0;this.live.add(i);
    }
    this.active=this.live.size>0;
  }
  update(dt){
    const v=this.values,pile=this.pile,lay=Math.exp(-dt*2.25/pile),lift=Math.exp(-dt*1.65/pile);
    for(const i of this.live){
      const k=i*4;this.age[i]+=dt;
      if(this.age[i]>2.55*pile){
        v.fill(0,k,k+4);this.live.delete(i);continue;
      }
      if(this.age[i]>.26){v[k]*=lay;v[k+1]*=lay;v[k+2]*=lift;}
    }
    for(const i of this.live){
      const k=i*4,withGrain=v[k]*this.grain[i*2]+v[k+1]*this.grain[i*2+1];
      const left=i%stride?v[k-2]:0,right=i%stride<coatColumns?v[k+6]:0;
      const up=i>=stride?v[k-stride*4+2]:0,down=i<count-stride?v[k+stride*4+2]:0;
      v[k+3]=clamp(-withGrain*.085+v[k+2]*.052+(right-left+down-up)*.115,-.16,.19);
    }
    this.active=this.live.size>0;return v;
  }
  at(u,v){
    const x=clamp(u)*coatColumns,y=clamp(v)*coatRows;
    const col=Math.min(coatColumns-1,Math.floor(x)),row=Math.min(coatRows-1,Math.floor(y));
    const fx=x-col,fy=y-row,k=(row*stride+col)*4,below=k+stride*4,vv=this.values;
    for(let j=0;j<3;j++){
      const a=vv[k+j]+(vv[k+4+j]-vv[k+j])*fx;
      const b=vv[below+j]+(vv[below+4+j]-vv[below+j])*fx;
      this.sample[j]=a+(b-a)*fy;
    }
    return this.sample;
  }
  // For Canvas 2D, tint the source before the existing posed mesh draws it.
  // The original alpha, eye animation and gaps between legs are preserved.
  tint(texture){
    if(!this.active)return texture;
    if(!this.tintLayer){
      const small=document.createElement('canvas');small.width=stride;small.height=coatRows+1;
      const ctx=small.getContext('2d');
      if(!ctx?.createImageData)return texture;
      const combined=document.createElement('canvas');combined.width=texture.width;combined.height=texture.height;
      this.tintLayer={small,ctx,ink:ctx.createImageData(small.width,small.height),combined,paint:combined.getContext('2d')};
    }
    const {small,ctx,ink,combined,paint}=this.tintLayer,bytes=ink.data;
    bytes.fill(0);
    for(const i of this.live){
      const k=i*4,shade=this.values[k+3],light=shade>0;
      bytes[k]=light?242:35;bytes[k+1]=light?232:27;bytes[k+2]=light?213:21;
      bytes[k+3]=Math.round(255*Math.abs(shade));
    }
    ctx.putImageData(ink,0,0);
    const w=combined.width,h=combined.height;
    paint.globalCompositeOperation='copy';paint.drawImage(texture,0,0,w,h);
    paint.globalCompositeOperation='source-atop';
    paint.drawImage(small,-w/(2*coatColumns),-h/(2*coatRows),w*stride/coatColumns,h*(coatRows+1)/coatRows);
    return combined;
  }
}
