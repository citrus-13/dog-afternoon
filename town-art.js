import {W,H,trees,stream,radius,bridges,fences,houses,beds,random,spots,slots,lamps} from './town-world.js?v=release10';
import {drawHouse} from './town-houses.js?v=release10';
import {drawItem,drawDecor,drawCrop} from './town-items.js?v=release10';
import {drawDog} from './town-dogs.js?v=release10';
import {stage,activeSpots,wish} from './town-state.js?v=paws37';
import {landscape,precipitation} from './town-weather.js?v=release10';

import {beaconRoute,guides} from './town-story.js?v=paws37';
import {keeper} from './town-homecoming-art.js?v=tide33';
import {keeperSpot,quietEnding,starCount,homePath} from './town-bay.js?v=tide33';
import {drawBeacon} from './town-story-art.js?v=hearth12';
const {floor,round,sin,cos,abs}=Math;
function surface(w,h){
  const c=document.createElement('canvas');c.width=w;c.height=h;
  const g=c.getContext('2d');g.imageSmoothingEnabled=false;return g;
}
function rect(g,x,y,w,h,col){g.fillStyle=col;g.fillRect(round(x),round(y),w,h);}
function oval(g,x,y,a,b,col){
  g.fillStyle=col;
  for(let i=-b;i<=b;i++){
    const dx=round(a*Math.sqrt(1-i*i/((b+.35)**2)));
    g.fillRect(round(x)-dx,round(y)+i,dx*2+1,1);
  }
}
function shadow(g,x,y,a,b){oval(g,x,y,a,b,'#1d41394d');}
function flecks(g,x,y,c){
  rect(g,x-2,y-1,2,1,c);rect(g,x-1,y,3,1,c);rect(g,x+1,y-2,1,2,c);
}
function flower(g,x,y,c){
  rect(g,x,y-2,1,3,'#488154');flecks(g,x,y,'#639541');
  rect(g,x-2,y-3,5,1,c);rect(g,x-1,y-4,3,3,c);rect(g,x,y-3,1,1,'#e89635');
}
function terrain(){
  const g=surface(W,H),r=random(6244),n=m=>floor(r()*m);
  rect(g,0,0,W,H,'#92c85c');
  for(let i=0;i<6200;i++){
    const x=n(W),y=n(H);
    oval(g,x,y,3+n(14),1+n(5),['#99cd60','#a4d367','#92c85c','#8ac15b','#82bc59'][n(5)]);
  }
  for(let i=0;i<14600;i++){
    const x=n(W),y=n(H);
    if(i%4)rect(g,x,y,1+n(3),1,['#79b251','#b3dc66','#a9d862'][n(3)]);
    else flecks(g,x,y,['#6eaa50','#c2e277','#8dbd4a'][n(3)]);
  }
  for(let i=0;i<230;i++){
    const x=n(W),y=n(H);
    for(let j=0;j<4;j++)flower(g,x+n(19),y+n(10),['#fff4c2','#ffd765','#ff9874','#fff4d9','#e9c2ed'][n(5)]);
  }
  // Sand paths have an irregular grassy lip and a lighter worn middle.
  const paths=[
    [[26,309],[105,298],[193,298],[260,287],[318,278],[369,280],[403,322],[446,329],[503,307],[545,286],[622,284],[687,301],[792,296]],
    [[335,202],[336,260],[335,294],[346,342],[348,393],[377,429],[382,492],[400,581]],
    [[548,219],[546,283],[517,339],[555,379],[623,415],[677,398],[694,354],[681,298],[682,247],[663,184],[651,80]],
    [[70,81],[83,166],[61,214],[80,293],[98,351],[110,398],[141,464],[195,470],[261,464],[313,462],[376,444],[495,435],[587,405]],
    [[242,291],[264,247],[265,176],[284,117],[353,101],[451,103],[525,135],[568,113],[636,129]],
    [[254,485],[256,430],[216,392],[237,315]]
  ];
  for(const [w,c] of [[18,'#7faf53'],[16,'#deb76d'],[14,'#f1ca83'],[11,'#f5d38f']]){
    for(const line of paths)for(let i=1;i<line.length;i++){
      const [x,y]=line[i-1],[dx,dy]=[line[i][0]-x,line[i][1]-y],len=Math.hypot(dx,dy);
      for(let j=0;j<len;j+=3){
        const a=x+dx*j/len,b=y+dy*j/len;
        oval(g,a,b,w+n(3),w-4+n(3),c);
        if(w===14){
          const u=a+n(39)-19,v=b+n(29)-14;
          oval(g,u,v,n(3)+1,1,'#ebc882');
        }
      }
    }
  }
  const pixels=g.getImageData(0,0,W,H).data;
  for(let i=0;i<32000;i++){
    const x=n(W),y=n(H),j=4*(y*W+x);
    if(pixels[j]>220&&pixels[j+1]<220&&pixels[j+2]<150){
      if(n(9))rect(g,x,y,1+n(4),1,['#ebc380','#fbe4aa','#dca961'][n(3)]);
      else {oval(g,x,y,2,1,'#d7a065');rect(g,x-1,y-1,3,1,'#fff0bd');}
    }
  }
  for(const [w,c] of [[5,'#72a053'],[3,'#9b6749'],[1,'#bb7951'],[0,'#529ba1'],[-3,'#9ce0c0'],[-5,'#60c8be'],[-9,'#41b7ba'],[-15,'#31a8b2']]){
    for(let y=0;y<H;y++){
      const width=radius(y)+w,x=stream(y);
      rect(g,x-width-n(2),y,width*2+n(3),1,c);
    }
  }
  for(let i=0;i<630;i++){
    const y=n(H),x=stream(y)+n(radius(y)*2)-radius(y);
    rect(g,x,y,n(8)+1,1,['#9bf6de','#238d9d','#66d5ca'][n(3)]);
    if(i%13===0){
      const u=stream(y)+(radius(y)-5)*(n(2)?1:-1);
      oval(g,u,y,5,3,'#227e79');oval(g,u,y-1,5,2,'#83ba48');
      if(i%26===0)flower(g,u,y,'#ffd3cb');
    }
    if(i%4===0){
      const u=stream(y)+(radius(y)+5+n(6))*(n(2)?1:-1);
      for(let k=0;k<4;k++){
        const h=n(7)+3;rect(g,u+k*2,y-h,1,h,'#4d9452');
        if(h>7)rect(g,u+k*2-1,y-h-2,2,4,'#a46737');
      }
    }
  }
  for(const y of bridges){
    const x=stream(y);
    rect(g,x-48,y-15,96,39,'#23657566');
    for(let i=-6;i<6;i++){
      const u=x+i*8,b=y+n(2)-17;
      rect(g,u,b,8,36,'#733f2e');rect(g,u+1,b+1,7,32,'#bf7b48');
      rect(g,u+1,b+1,6,30,'#de9d5a');rect(g,u+1,b+1,1,30,'#f3c87e');
      rect(g,u+4,b+n(12)+5,1,9,'#c58148');
    }
    for(const v of [y-15,y+18]){
      rect(g,x-48,v-7,96,5,'#794230');rect(g,x-48,v-7,96,2,'#ffcb7d');
      for(let i=-2;i<=2;i++){
        rect(g,x+i*23-3,v-11,7,15,'#784032');rect(g,x+i*23-2,v-10,4,12,'#ba6b42');
        rect(g,x+i*23-2,v-10,5,3,'#ffe099');
      }
    }
  }
  for(const {x,y} of trees)shadow(g,x+6,y-2,22,7);
  for(const {x,y,id} of houses){
    shadow(g,x+4,y-6,id==='home'?56:48,13);
    for(let i=0;i<4;i++){
      oval(g,x+2*(i%2),y+5+i*7,10-i,3,'#b58d64');
      oval(g,x+2*(i%2),y+4+i*7,10-i,2,'#ffe0a6');
    }
  }
  for(const {x,y,n:len} of fences){
    rect(g,x,y-3,len*16+6,5,'#38643b55');
    for(const off of [-11,-6]){
      rect(g,x,y+off,len*16,5,'#814b32');rect(g,x,y+off,len*16,3,'#cb8749');rect(g,x,y+off,len*16,1,'#ffe08b');
    }
    for(let i=0;i<=len;i++){
      const u=x+16*i;
      rect(g,u-3,y-15,7,16,'#774630');rect(g,u-2,y-16,5,15,'#d28e4b');rect(g,u-1,y-17,3,1,'#825336');
      rect(g,u-2,y-15,2,13,'#ffd584');rect(g,u-2,y-15,5,2,'#ffe091');rect(g,u,y-10,2,2,'#914836');
      flecks(g,u-2,y+2,'#599145');
    }
  }
  for(const {x,y} of beds){
    for(const [w,h,c] of [[14,11,'#618b46'],[13,10,'#925d3c'],[12,9,'#cd8650'],[11,8,'#ad6840']])oval(g,x,y-3,w,h,c);
    for(let j=0;j<27;j++)rect(g,x+n(18)-9,y+n(12)-9,n(2)+1,1,n(2)?'#834a34':'#de9155');
    rect(g,x-6,y-12,11,1,'#f6b566');
  }
  return g.canvas;
}

const leaves=[
 ['#28583e','#36784a','#519a45','#7dba42','#a2d850','#d0ea6e'],
 ['#25544a','#34785a','#419566','#60b65d','#83d468','#b8e57a'],
 ['#275047','#267257','#498c50','#6ca442','#93c44d','#bcdc63'],
 ['#6b4a34','#ab572e','#df7a37','#f5a640','#ffc354','#ffe383'],
 ['#255749','#2a7658','#508e46','#85b434','#b5c843','#e7e565'],
 ['#384e3c','#426b38','#609538','#81b23c','#a2cc43','#e8e872']
];
function canopy(kind){
  const g=surface(74,89),r=random(304+kind*39),n=m=>floor(r()*m),pal=leaves[kind];
  const x=36,y=84;
  for(let i=0;i<34;i++){
    const w=i<6?11-i:6;
    rect(g,x-w,y-i,2*w+1,1,'#513830');rect(g,x-w+2,y-i,w+4,1,'#955539');rect(g,x-w+2,y-i,3,1,'#cb8251');
    if(i>10)for(const d of [-1,1]){
      rect(g,x+d*(i-10)-3,y-i,7,1,'#583832');rect(g,x+d*(i-10)-2,y-i,3,1,'#a15e39');
    }
  }
  const clusters=[];
  for(const [v,w,h] of [[-26,21,6],[-37,22,5],[-48,17,5],[-59,11,4],[-67,5,2]]){
    for(let j=0;j<h;j++)clusters.push([x-w+2*w*j/(h-1)+n(5)-2,y+v+n(5),9+n(4),8+n(4)]);
  }
  for(const [u,v,w,h] of clusters)oval(g,u,v,w+1,h+2,pal[0]);
  for(const [u,v,w,h] of clusters){
    const level=v<39?1:0;
    oval(g,u,v,w,h,pal[1]);oval(g,u-1,v-3,w-1,h-2,pal[2+level]);
    for(let k=0;k<14;k++){
      const dx=n(w*2-4)-w+2,dy=n(h)-h;
      const light=dx<0&&dy<-3;
      oval(g,u+dx,v+dy,n(3)+2,n(2)+1,pal[light?3+level:2+level]);
      if(light)flecks(g,u+dx,v+dy,pal[4+level]);
    }
    if((kind===4||kind===5)&&n(3)===0){
      oval(g,u,v+2,3,3,'#73342c');oval(g,u,v+1,3,2,kind===4?'#ef5941':'#ffb438');
      rect(g,u-2,v,2,1,'#ffeb96');rect(g,u,v-3,1,3,pal[0]);
    }
  }
  return g.canvas;
}

function sparkle(g,x,y,t){
  const size=1+round((1+sin(t*5+x))*1.2);
  rect(g,x-1,y-size,3,2*size+1,'#ffbc3d');
  rect(g,x-size,y,2*size+1,1,'#fff7b2');rect(g,x,y-size,1,2*size+1,'#ffffe4');
}
function glow(g,x,y,size,alpha){
  const color=g.createRadialGradient(x,y,0,x,y,size);
  color.addColorStop(0,'rgba(255,200,92,'+alpha+')');color.addColorStop(1,'rgba(255,175,43,0)');
  rect(g,x-size,y-size,size*2,size*2,color);
}
export function heart(g,x,y){
  for(const [i,w] of [2,4,5,4,3,2,1].entries()){
    rect(g,x-w,y+i,2*w,1,'#ab3e3a');rect(g,x-w+1,y+i-1,w*2-1,1,'#ff625e');
  }
  rect(g,x-1,y-1,2,2,'#ff9792');rect(g,x-3,y,2,1,'#fff0b0');
}
function bubble(g,x,y,id,t){
  y+=round(sin(t*3));
  oval(g,x,y,12,11,'#713e2e');oval(g,x,y-1,11,10,'#fff8d8');
  for(let i=0;i<4;i++)rect(g,x-i,y+12-i,2*i+1,1,'#fff8d8');
  drawItem(g,id,x,y-1);
}
function visitor(g,x,y,kind,dir,hop,alert,season){
  x=round(x);y=round(y);shadow(g,x,y,5,1);y-=hop;
  const ink='#594e3c',warm=season===3?'#bd674a':'#b28b58';
  if(kind==='frog'){
    rect(g,x-4,y-4,9,4,'#64994d');rect(g,x-3,y-6,2,2,'#9cc76a');rect(g,x+2,y-6,2,2,'#9cc76a');
    rect(g,x-2,y-5,1,1,ink);rect(g,x+2,y-5,1,1,ink);rect(g,x-5,y-1,2,2,'#466f42');rect(g,x+4,y-1,2,2,'#466f42');
    rect(g,x-2,y-2,5,1,'#c7da83');
  }else if(kind==='squirrel'){
    oval(g,x-dir*5,y-6,3,5,'#985f3e');oval(g,x-dir*6,y-8,2,3,'#c68b51');
    rect(g,x-3,y-5,6,5,'#bf8751');rect(g,x+dir*2-2,y-8,4,4,'#d99d5d');
    rect(g,x+dir*2-1,y-10,2,3,'#a36a43');rect(g,x+dir*3,y-7,1,1,ink);
    rect(g,x+dir*3,y-2,2,2,'#855838');rect(g,x-dir*2,y,3,1,ink);
  }else{
    rect(g,x-3,y-5,6,4,'#9c8870');rect(g,x+dir-2,y-8,4,4,'#786a58');
    rect(g,x+dir-2,y-4,4,3,warm);rect(g,x-dir*4,y-4,3,2,'#665b4c');
    rect(g,x+dir*2,y-7,1,1,'#2f3936');rect(g,x+dir*3,y-6,2,1,'#ddb864');
    rect(g,x-2,y-1,1,2,ink);rect(g,x+1,y-1,1,2,ink);
    if(alert&&hop)rect(g,x-dir*2-1,y-6,4,1,'#dfcf9e');
  }
}
export function darkness(date){
  const h=date.getHours()+date.getMinutes()/60;
  return Math.min(1,Math.max(0,Math.abs(h-12.5)-5.8)/1.8);
}
export function painter(canvas){
  const g=canvas.getContext('2d',{alpha:false}),view=landscape(terrain(),leaves.map((_,k)=>canopy(k)));
  const motion=typeof matchMedia==='function'?matchMedia('(prefers-reduced-motion: reduce)'):null;
  const guests=[[302,280],[482,326],[610,282],[112,364],[570,442],[298,486]]
    .map(([x,y],i)=>({x,y,homeX:x,homeY:y,phase:i*2.7}));
  const tracks=[];let lastStep=null,lastTime=0,trackWeather='',stepSide=0;
  const cottage=new Map();
  function house(h,t,night){
    const k=h.id+':'+round(night*6)+':'+(floor(t*2)%4);
    if(!cottage.has(k)){
      const ctx=surface(120,105);
      drawHouse(ctx,h.id,60,101,{time:t,night:round(night*6)/6});cottage.set(k,ctx.canvas);
    }
    g.drawImage(cottage.get(k),h.x-60,h.y-101);
    if(h.id==='home'){
      for(let j=0;j<4;j++){
        const f=(t*.33+j/4)%1;
        g.globalAlpha=.6*(1-f);
        oval(g,h.x-27+f*10+sin(f*13)*2,h.y-99-f*28,2+round(f*4),2+round(f*3),'#fff4da');
      }
      g.globalAlpha=1;
    }
  }
  let swarm=[];
  return ({cam,s,hero,npcs,t,now,night,path,fx,editing,target,ball,climate,company,guide})=>{
    const {ground,grove}=view(climate.season);
    const quiet=motion?.matches,ambient=quiet?0:t,dt=Math.min(.05,Math.max(0,t-lastTime));lastTime=t;
    const w=canvas.width,h=canvas.height,{x,y}=cam;
    const visible=(item,pad=85)=>item.x>x-pad&&item.x<x+w+pad&&item.y>y-pad&&item.y<y+h+pad;
    g.imageSmoothingEnabled=false;g.setTransform(1,0,0,1,-x,-y);
    g.drawImage(ground,x,y,w,h,x,y,w,h);
    if(night){
      g.globalCompositeOperation='multiply';
      rect(g,x,y,w,h,'rgba(87,132,205,'+(.66*night)+')');
      g.globalCompositeOperation='source-over';
      rect(g,x,y,w,h,'rgba(15,35,86,'+(.18*night)+')');
      for(const [u,v,size] of [[336,235,78],[550,252,61],[251,279,55],[494,310,55],[369,378,54],[119,311,55],[590,400,55]])
        glow(g,u,v,size,night*.67);
      glow(g,round(hero.x),round(hero.y)-11,52,night*.32);
    }
    for(let i=0;i<56;i++){
      const v=round((i*73+t*7)%H),u=stream(v)+round(sin(i*12)*16);
      if(bridges.some(b=>abs(v-b)<24))continue;
      rect(g,u,v,3+round(sin(t*3+i)*2),1,'#cbfff3');
    }
    const actors=[],front=[];
    const add=(y,fn)=>actors.push({y,fn});
    // A short, bounded trail belongs to the weather preview, never the save.
    const winter=climate.season===3,wet=/雨/.test(climate.weather),trail=winter?'snow':wet?'mud':'';
    if(trackWeather!==trail){tracks.length=0;lastStep=null;trackWeather=trail;}
    if(trail){
      const step=lastStep?Math.hypot(hero.x-lastStep.x,hero.y-lastStep.y):0;
      if(!lastStep||step>32)lastStep={x:hero.x,y:hero.y};
      else if(step>8&&hero.pose==='walk'){
        tracks.push({x:round(hero.x),y:round(hero.y),start:t,side:stepSide++%2});
        if(tracks.length>18)tracks.shift();lastStep={x:hero.x,y:hero.y};
      }
      while(tracks.length&&t-tracks[0].start>9)tracks.shift();
      for(const p of tracks){
        if(!visible(p,4))continue;
        g.globalAlpha=Math.min(.45,(9-t+p.start)*.08);
        rect(g,p.x+(p.side?3:-3),p.y,2,2,winter?'#8aaeb6':'#9b7955');
        rect(g,p.x+(p.side?3:-3),p.y-2,1,1,winter?'#8aaeb6':'#9b7955');
      }
      g.globalAlpha=1;
    }
    for(const [i,a] of guests.entries()){
      if(!visible({x:a.homeX,y:a.homeY},30)||night>.75)continue;
      const dx=a.homeX-hero.x,dy=a.homeY-hero.y,d=Math.hypot(dx,dy),alert=d<42;
      const away=quiet?0:Math.max(0,1-d/42)*15,ease=Math.min(1,dt*5);
      a.x+=((a.homeX+dx/Math.max(1,d)*away)-a.x)*ease;
      a.y+=((a.homeY+dy/Math.max(1,d)*away)-a.y)*ease;
      const u=quiet?a.homeX:a.x,v=quiet?a.homeY:a.y;
      const dir=alert?(dx>=0?1:-1):(sin(ambient*.4+a.phase)>0?1:-1);
      const beat=(ambient*(alert?3:1.1)+a.phase)%4;
      const hop=quiet?0:beat<.4?round(sin(beat/.4*Math.PI)*(alert?4:2)):0;
      const kind=i%3!==2?'bird':climate.season===1?'frog':climate.season===2?'squirrel':'bird';
      add(v,()=>visitor(g,u,v,kind,dir,hop,alert,climate.season));
    }
    for(const a of trees)if(visible(a)){
      const fade=[hero,...npcs].some(p=>p.y<a.y&&p.y>a.y-59&&abs(p.x-a.x)<35);
      add(a.y,()=>{if(fade)g.globalAlpha=.49;g.drawImage(grove[a.kind],a.x-36,a.y-84);g.globalAlpha=1;});
    }
    for(const a of houses)if(visible(a)){
      add(a.y,()=>{
        if(hero.y<a.y-46&&hero.y>a.y-97&&abs(hero.x-a.x)<57)g.globalAlpha=.55;
        house(a,t,night*.74);g.globalAlpha=1;
      });
    }
    if(s.story?.endings)add(258,()=>drawBeacon(g,373,258,{lit:true,route:beaconRoute(s.story),time:t}));
    if(s.story?.endings&&s.story.bay){
      const b=s.story.bay,{x,y}=keeperSpot(b),home=homePath(b);
      add(y,()=>{
        if(home&&quietEnding(home)){
          rect(g,x-15,y-4,30,7,'#405e77');rect(g,x-14,y-3,28,5,'#79adc1');
          for(let k=-13;k<14;k+=6)rect(g,x+k,y+1,3,2,'#d7e2cc');
        }else if(home){
          rect(g,x-15,y-21,2,20,'#724633');rect(g,x-15,y-21,8,2,'#925531');
          rect(g,x-11,y-19,4,5,'#ffb539');rect(g,x-12,y-15,6,2,'#ffe774');rect(g,x-10,y-13,2,1,'#875126');
        }
        shadow(g,x,y,10,3);
        drawDog(g,keeper.breed,x,y,{dir:'right',time:ambient,scarf:keeper.scarf,pet:{...keeper,crown:starCount(b)===12},
          pose:home&&night>.55?'sleep':ambient%6>4.8?'paw':'idle'});
        if(!home||b.reply)sparkle(g,x-6,y-32,ambient);
      });
    }
    for(const [i,p] of s.plots.entries())if(p){
      const {x:u,y:v}=beds[i],level=stage(p,now);
      if(p.watered)oval(g,u,v-3,10,6,'#7d4630');
      shadow(g,u,v,8,2);
      add(v,()=>drawCrop(g,p.id,level,u,v+1));
      if(level===2)front.push(()=>sparkle(g,u+8,v-18,t));
    }
    for(const [i,a] of slots.entries()){
      const id=s.yard[i];
      if(id){
        shadow(g,a.x,a.y,14,4);add(a.y,()=>drawDecor(g,id,a.x,a.y,t,night));
      }
      if(editing)front.push(()=>{
        const {x:u,y:v}=a;
        oval(g,u,v,14,9,'#ffef9bae');oval(g,u,v,12,7,'#eb8b38');
        rect(g,u-4,v-1,9,3,'#fffee6');rect(g,u-1,v-4,3,9,'#fffee6');
      });
    }
    for(const a of lamps){
      shadow(g,a.x,a.y,6,2);add(a.y,()=>drawDecor(g,'lamp',a.x,a.y,t,night));
    }
    for(const i of activeSpots(s)){
      const {x:u,y:v}=spots[i];
      oval(g,u,v,8,3,'#864e35');oval(g,u,v-1,7,3,'#c1844b');
      rect(g,u-4,v-2,4,2,'#ffd482');rect(g,u+2,v-4,3,2,'#8d5037');
      front.push(()=>{sparkle(g,u,v-10,t);sparkle(g,u+6,v-6,t+1);});
    }
    if(path.length){
      let last=hero;
      for(const pt of path){
        const dx=pt.x-last.x,dy=pt.y-last.y,len=Math.hypot(dx,dy);
        for(let k=6;k<=len;k+=9)oval(g,last.x+k*dx/len,last.y+k*dy/len,1,1,'#fff7d7ba');
        last=pt;
      }
      const u=last.x,v=last.y;
      for(const sign of [-1,1])rect(g,u+sign*7-1,v-1,3,3,'#fffadf');
      if(target==='dig')sparkle(g,u,v-20,t);
    }
    for(const a of [...npcs,hero]){
      const u=round(a.x),v=round(a.y);
      add(a===hero&&a.tracking?H+1:v,()=>{
        shadow(g,u+1,v,13,4);
        drawDog(g,a.id,u,v,{time:t,dir:a.dir,pose:a.pose,phase:a.phase,scarf:a===hero?s.scarf:a.id,pet:a===hero?{...s.life.pet,crown:s.life.crown}:null});
      });
      if(a===hero&&a.scent)front.push(()=>{
        const y=v-52+round(sin(ambient*3)),dog=a.scent;
        oval(g,u,y,18,12,'#603d2e');oval(g,u,y-1,17,11,'#fff6d7');
        rect(g,u-2,y+10,5,3,'#fff6d7');rect(g,u-1,y+13,3,2,'#fff6d7');
        g.save();g.translate(u-4,y+7);g.scale(.52,.52);
        drawDog(g,dog.breed,0,0,{time:ambient,pose:dog.known?'paw':'sniff',pet:dog,scarf:dog.scarf});g.restore();
        for(let i=0;i<2;i++)for(let j=0;j<9;j++)rect(g,u+6+i*4+sin(j*.8+ambient*4),y-j+3,2,1,'#589685');
      });
      if(a!==hero&&!s.given[a.id]&&s.buddy!==a.id&&!editing&&!ball&&Math.hypot(a.x-hero.x,a.y-hero.y)>(hero.tracking?82:34))
        front.push(()=>bubble(g,u,v-48,wish(s,a.friend),t));
    }
    if(company){
      add(company.y,()=>{
        shadow(g,company.x,company.y,13,4);
        drawDog(g,company.pet.breed,company.x,company.y,{...company,time:t,scarf:company.pet.scarf});
      });
    }
    actors.sort((a,b)=>a.y-b.y).forEach(o=>o.fn());
    if(night>0){
      g.globalCompositeOperation='screen';
      for(const [u,v,size] of [[303,198,21],[369,198,21],[547,222,34],[251,260,27],[494,283,27],[369,353,27],[119,289,27],[590,387,27]])
        glow(g,u,v,size,night*.48);
      for(const [i,a] of slots.entries())if(s.yard[i]==='lamp')glow(g,a.x,a.y-26,49,night*.54);
      g.globalCompositeOperation='source-over';
    }
    for(const show of front)show();
    // Lantern companions lean ahead of a running dog, or circle its treasure.
    const lights=s.story?.endings&&!s.story.resting&&!editing&&!ball?guides(s.story):null;
    if(!lights)swarm=[];
    else{
      const dx=guide?guide.x-hero.x:0,dy=guide?guide.y-hero.y:0;
      const lead=Math.min(1,38/Math.max(1,Math.hypot(dx,dy)));
      for(const [i,color] of lights.entries()){
        const phase=ambient*1.8+i*2.15,side=i%2?-1:1;
        const u=hero.x+dx*lead+(guide?9*cos(phase):side*(17+4*cos(phase)));
        const v=hero.y+dy*lead-(guide?11:30+i*5)+sin(phase)*4;
        const f=swarm[i]??={x:u,y:v};
        const k=quiet||Math.hypot(u-f.x,v-f.y)>70?1:Math.min(1,dt*(guide?11:6));
        f.x+=(u-f.x)*k;f.y+=(v-f.y)*k;
        const a=round(f.x),b=round(f.y),wing=sin(phase*6)>0?2:1;
        g.globalAlpha=.18+.06*sin(phase);oval(g,a,b,7,6,color);g.globalAlpha=1;
        rect(g,a-3,b-wing,2,wing,'#fffada');rect(g,a+2,b-wing,2,wing,'#fffada');
        rect(g,a-1,b-1,3,4,'#685452');rect(g,a-1,b,3,2,color);rect(g,a,b,1,1,'#ffffff');
      }
    }
    if(ball){
      const {x:u,y:v,z}=ball;
      if(z>0)shadow(g,round(u),round(v),5,2);
      drawItem(g,'ball',round(u),round(v-z));
    }
    for(let i=0;i<88;i++){
      const u=round((i*183+sin(ambient*.72+i)*14+W)%W),v=round((i*79+cos(ambient*.91+i)*7+H)%H);
      if(!visible({x:u,y:v},10))continue;
      const wave=sin(ambient*3+i);
      if(night>.4&&wave>-.15){glow(g,u,v,6,.4);rect(g,u,v,wave>.7?2:1,2,'#ffffa3');}
      else if(night<=.4&&climate.season!==3&&i%4===0){
        const a=wave>0?3:1;
        rect(g,u-a,v-1,a,3,'#ffec9d');rect(g,u+1,v-1,a,3,'#fff8cc');rect(g,u,v,1,2,'#7b583d');
      }
    }
    g.save();g.translate(x,y);precipitation(g,w,h,t,climate.weather);g.restore();
    for(const a of fx){
      const f=(t-a.start)/a.life;
      if(f<0||f>1)continue;
      g.globalAlpha=Math.min(1,(1-f)*3);
      const u=round(a.x+a.dx*f),v=round(a.y+a.dy*f-8*sin(f*Math.PI));
      if(a.id==='heart')heart(g,u,v);
      else if(a.id==='soil')rect(g,u,v,3,2,'#9a5831');
      else if(a.id==='water')rect(g,u,v,2,3,'#65e2ff');
      else if(a.id==='star')sparkle(g,u,v,t);
      else drawItem(g,a.id,u,v);
      g.globalAlpha=1;
    }
  };
}
