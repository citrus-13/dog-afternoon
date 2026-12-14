const palettes=[
  [[87,151,87],[175,221,104],[252,159,181],[255,227,218]],
  [],[[126,84,47],[231,168,69],[186,71,45],[255,211,89]],
  [[128,171,186],[231,243,241],[75,120,143],[242,249,250]]
];
const motion=typeof matchMedia==='function'?matchMedia('(prefers-reduced-motion: reduce)'):null;
export function seasonal(source,season,tree){
  if(season===1)return source;
  const c=document.createElement('canvas');c.width=source.width;c.height=source.height;
  const g=c.getContext('2d');g.drawImage(source,0,0);
  const pixels=g.getImageData(0,0,c.width,c.height),p=pixels.data;
  const [a,b]=palettes[season].slice(tree?2:0);
  for(let i=0;i<p.length;i+=4){
    const r=p[i],v=p[i+1],blue=p[i+2];
    if(!p[i+3]||v<r*1.03||v<blue*1.04||v<64)continue;
    const k=Math.max(0,Math.min(1,(v-82)/136));
    const intensity=tree?(season===0?(k>.51?.95:.14):.92):season===3?.96:season===2?.75:.34;
    for(let j=0;j<3;j++)p[i+j]=Math.round(p[i+j]*(1-intensity)+(a[j]+(b[j]-a[j])*k)*intensity);
  }
  g.putImageData(pixels,0,0);return c;
}
export function landscape(base,trees){
  let last=-1,art;
  return season=>{
    if(season!==last){
      last=season;art={ground:seasonal(base,season,false),grove:trees.map((a,i)=>
        seasonal(a,season===0&&i%2===0?1:season,true))};
    }
    return art;
  };
}
export function precipitation(g,w,h,t,weather){
  if(weather==='晴')return;
  const quiet=motion?.matches;if(quiet)t=0;
  const rain=weather==='小雨'||weather==='阵雨',snow=weather==='飘雪',autumn=weather==='落叶';
  if(rain){g.fillStyle='#3869a421';g.fillRect(0,0,w,h);}
  for(let i=0;i<(quiet?(rain?30:snow?20:12):rain?120:snow?76:31);i++){
    const u=(i*173.57+Math.cos(i+t*1.25)*8+t*(rain?-62:snow?6:20))%w;
    const v=(i*137.1+t*(rain?185:snow?14+i%10:21))%h;
    const x=Math.floor(u<0?w+u:u),y=Math.floor(v);
    if(rain){
      g.fillStyle='#cbecffb0';g.fillRect(x,y,1,3);g.fillRect(x-1,y+3,1,2);
    }else if(snow){
      g.fillStyle=i%3?'#ffffffdd':'#dfedfeaa';g.fillRect(x,y,1+i%2,1+i%2);
    }else{
      g.fillStyle=autumn?['#ec813e','#ffca44','#d95931'][i%3]:['#fff2e4','#ffb8cb','#ff91a9'][i%3];
      g.fillRect(x,y,3,1);g.fillRect(x+(Math.sin(i+t)>0?1:-1),y-1,2,1);
    }
  }
}
