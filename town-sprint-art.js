import {drawCoast} from './town-sprint-coast.js?v=coast30';
import {drawRunner} from './town-sprint-pup.js?v=coast30';
import {precipitation} from './town-weather.js?v=release10';
import {projection,chargeNeeded} from './town-sprint.js?v=run28';

// Indigo outlines, sunlit roofs and a cream stripe tie the three little
// vehicles together. Their paint and roof loads are stable throughout a run.
const paints=[
  ['#ac4331','#e4643f','#ff9d67'],['#226468','#279c96','#76d3b1'],
  ['#aa642b','#f4ac39','#ffdc78'],['#4a5097','#7881c7','#abb4ea']
];
const round=Math.round;
function box(g,x,y,w,h,color){
  g.fillStyle=color;g.fillRect(round(x),round(y),Math.max(1,round(w)),Math.max(1,round(h)));
}
function car(g,p,c,t){
  const bus=c.type===1,truck=c.type===2;
  const w=bus?27:truck?24:21,h=bus?55:truck?44:32;
  const ink='#393246',milk='#fff2ca',[shade,base,light]=paints[c.paint];
  const b=(x,y,a,d,color)=>{
    const l=round(p.x+x*p.scale),top=round(p.y+y*p.scale);
    g.fillStyle=color;g.fillRect(l,top,Math.max(1,round(p.x+(x+a)*p.scale)-l),Math.max(1,round(p.y+(y+d)*p.scale)-top));
  };
  b(-w-3,-5,w*2+8,6,'#717476');b(-w,0,w*2+4,3,'#83877f');
  for(const x of [-w+2,w-10]){
    b(x,-12,8,12,ink);b(x+2,-6,4,4,'#514756');
    b(x+1,-4+(Math.floor(t*13)%2),5,1,'#716477');
  }
  b(-w,-h+6,2*w,h-11,ink);b(3-w,-h+2,2*w-6,5,ink);b(6-w,-h,2*w-12,3,ink);
  b(2-w,-h+7,2*w-4,h-14,shade);b(5-w,2-h,2*w-10,6,milk);
  b(3-w,5-h,w*2-6,h-16,base);b(5-w,3-h,w*2-10,3,light);
  if(!truck){
    const y=7-h,d=bus?19:10;
    b(4-w,y,w*2-8,d+3,ink);b(6-w,y+1,w*2-12,d,'#315777');
    b(6-w,y+2,w*2-12,d*.52,'#86c6ce');
    for(let i=0;i<4;i++)b(10-w+i*2,y+5-i,5,1,'#d7f0dc');
    if(bus){
      b(-1,y,2,d+2,ink);b(5-w,y+d+4,w*2-10,10,milk);
      // A tiny parcel van's wave emblem.
      for(let i=0;i<7;i++)b(-10+i*3,y+d+8+Math.sin(i*1.1)*1.6,3,2,shade);
      b(2-w,y+d+14,w*2-4,2,light);
    }else{
      b(3-w,-14,w*2-6,3,light);
      b(-4,-14,8,2,shade);
    }
    for(const side of [-1,1]){
      const x=side<0?-w-3:w-1;
      b(x,y+3,4,6,ink);b(x+1,y+4,2,3,light);
    }
  }else{
    b(-21,-37,42,12,ink);b(-19,-36,38,10,'#77c0c5');
    // Wooden produce crates, with oranges and leaves peeking out.
    for(let i=0;i<8;i++){
      const x=-19+i*5,y=-28+(i*7%5);
      b(x,y-5,4,6,'#45634c');b(x+2,y-4,5,3,'#9cc055');
      b(x-1,y,6,7,'#994231');b(x,y,5,5,'#ffb432');b(x,y,2,2,'#ffeb8e');
    }
    b(-23,-21,46,12,ink);b(-21,-20,42,9,'#b97441');
    for(let j=0;j<2;j++)b(-21,-20+j*4,42,2,'#f1bc72');
    for(const x of [-19,0,17])b(x,-22,3,11,'#815134');
  }
  b(-w,-8,w*2,4,ink);b(2-w,-8,w*2-4,2,'#f2dfbe');
  for(const x of [3-w,w-10]){
    b(x,-14,7,6,ink);b(x+1,-13,5,3,'#ed4e31');b(x+1,-13,3,1,'#ffd289');
  }
  b(-6,-11,12,6,ink);b(-5,-10,10,4,milk);b(-3,-9,6,1,'#79544f');
}
export function biscuit(g,x,y,s=1){
  const b=(l,t,w,h,c)=>box(g,x+l*s,y+t*s,w*s,h*s,c);
  for(const [color,pad] of [['#944822',2],['#ffb829',1],['#ffec8c',0]]){
    b(-6,-2-pad,12,5+2*pad,color);
    for(const sx of [-8,4])for(const sy of [-5,1])b(sx-pad,sy-pad,5+2*pad,5+2*pad,color);
  }
  b(-7,-5,3,2,'#fffde4');b(-4,-2,8,1,'#fffde4');b(4,4,5,1,'#ffca44');
}
function glint(g,x,y,c){box(g,x-2,y,5,1,c);box(g,x,y-2,1,5,c);}
export function drawSprint(g,game,pet,scarf,reduced,{climate,night=0}={}){
  const s=game.state,t=s.clock,d=s.distance;
  const bend=reduced?0:Math.sin(d*.012+.32)*22+Math.sin(d*.027)*6;
  const shift=reduced?0:-s.lane*10;
  drawCoast(g,{distance:d,time:t,bend,shift,reduced,climate,night});
  const player=projection(s.lane,0,bend,shift);
  function puppy(){
    const x=player.x,y=player.y;
    if(s.mode==='run'&&!reduced){
      for(let i=0;i<10;i++){
        const a=(s.phase*.5+d*.05+i*.13)%1;
        const sign=i%2?1:-1;
        box(g,x+sign*(6+a*18)-s.turn*18*a,y+1+a*21,4-a*3,2+a*3,i%3?'#d8ceb1':'#fff1c8');
      }
    }
    if(s.charge===chargeNeeded||s.glow>0){
      for(let i=0;i<8;i++){
        const a=i*Math.PI/4+(reduced?0:t*2);
        glint(g,x+Math.cos(a)*23,y-21+Math.sin(a)*26,i%2?'#fffbd9':'#ffce38');
      }
    }
    const lift=s.glow>0&&!reduced?Math.sin(s.glow/.58*Math.PI)*13:0;
    drawRunner(g,round(x),round(y-lift),{pet,scarf,phase:s.phase,turn:s.turn,speed:s.speed/31,mode:s.mode,reduced});
    if(s.mode==='bump'){
      for(const side of [-1,1])glint(g,x+side*22,y-45,'#ffef9a');
    }
  }
  let drawn=false;
  for(let i=s.rows.length-1;i>=0;i--){
    const r=s.rows[i],z=r.at-game.flow;
    if(z>137||r.dodged)continue;
    if(!drawn&&z<0){puppy();drawn=true;}
    if(!r.cars.length){
      if(r.passed)continue;
      const p=projection(r.bonus,z,bend,shift);
      const bob=reduced?0:Math.sin(t*5+r.at)*2;
      box(g,p.x-8*p.scale,p.y-2*p.scale,16*p.scale,3*p.scale,'#848675');
      biscuit(g,p.x,p.y-(11+bob)*p.scale,p.scale*1.14);
      if(z<23&&(reduced||Math.sin(t*8)>.22))glint(g,p.x+9*p.scale,p.y-20*p.scale,'#fffabe');
    }else for(const c of r.cars)car(g,projection(c.lane,z,bend,shift),c,reduced?0:t);
  }
  if(!drawn)puppy();
  if(climate?.weather&&climate.weather!=='晴')precipitation(g,240,320,reduced?0:t,climate.weather);
  // Peripheral streaks stay off the centreline even on tight corners.
  if(!reduced&&s.mode==='run'&&s.speed>15){
    for(let i=0;i<12;i++){
      const a=(d*.067+i*.17)%1,side=i%2?1:-1;
      const x=120+side*(64+a*62+i%3*8),y=125+a*171;
      for(let j=0;j<2+s.speed*.21;j++)box(g,x+j*side,y+j*3,1,3,'#fff9de99');
    }
  }
}
