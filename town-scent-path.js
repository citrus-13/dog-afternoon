import {memoryKey} from './town-bond.js?v=snout14';
import {route,distance} from './town-world.js?v=release10';

// 0 available, 1 met halfway, 2 at the grass, 3 uncovered, 4 dog answered.
// A single small record travels with the town through backup and cloud restore.
export function openStops(p){
  if(p.bay.endings.some(Boolean)||p.bay.path.length===6)return 6;
  if(p.endings)return 5;
  if(p.high>=4||p.chapter>=4)return 4;
  if(p.high>=2||p.chapter>=2)return 3;
  return p.chapter>=1?2:1;
}
export function readEcho(p,raw){
  const limit=openStops(p);
  const path=typeof raw?.path==='string'&&/^[01]{0,6}$/.test(raw.path)&&raw.path.length<=limit?raw.path:'';
  const step=raw?.path===path&&(raw.step===4?path.length>0:path.length<limit&&[1,2,3].includes(raw.step))?raw.step:0;
  return {path,step};
}
export const sites=[
  [258,276,'溪边','拨开草叶','brush'],
  [114,300,'桥西','轻碰两次','tap'],
  [528,288,'菜园','拉出丝带','pull'],
  [390,414,'林间','捂亮提灯','hold'],
  [234,468,'下游','听听海螺','hold'],
  [342,288,'家门口','拂去落叶','brush']
].map(([x,y,name,hint,gesture])=>({x,y,name,hint,gesture,spots:[{x:x-39,y:y-3},{x:x+39,y:y-3}]}));
export function scentSide(path){
  // The dog checks a different bank according to where we went together.
  return (path.length+path.split('1').length)%2;
}
export function echoReady(p){return p.echo.step===4||p.echo.path.length<openStops(p);}
export function echoTicket(s){
  const e=s.story.echo;
  return {owner:memoryKey(s.life),path:e.path,step:e.step};
}
export function echoAction(s,a){
  const p=s.story,e=p.echo;
  if(a.away||!echoReady(p)||a.owner!==memoryKey(s.life)||a.step!==e.step||a.path!==e.path)return;
  if(a.type==='echoWalk'&&e.step<2)e.step++;
  else if(a.type==='echoFind'&&e.step===2&&a.side===scentSide(e.path))e.step=3;
  else if(a.type==='echoAnswer'&&e.step===3&&(a.choice===0||a.choice===1)){
    e.step=4;e.path+=a.choice;
  }else if(a.type==='echoKeep'&&e.step===4)e.step=0;
  else return;
  return true;
}
// Split at a real point on the walkable route. Never aim straight through
// trees, fences or water. Remaining distance can be recomputed after a detour.
export function leg(start,dest,pause){
  const points=route(start,dest);
  if(!pause)return points;
  let last=start,total=0;
  for(const p of points){total+=distance(last,p);last=p;}
  let left=Math.min(135,total*.49);last=start;
  const out=[];
  for(const p of points){
    const len=distance(last,p);
    if(len>left){
      const k=left/len;
      out.push({x:last.x+(p.x-last.x)*k,y:last.y+(p.y-last.y)*k});
      break;
    }
    out.push(p);last=p;left-=len;
  }
  return out;
}
// Tap alternatives also allow assistive input and short fingers to finish.
export function brush(gesture,progress,kind,amount=0){
  if(kind==='tap')return Math.min(1,progress+.5);
  if(gesture==='tap')return progress;
  if(kind==='hold')return Math.min(1,progress+amount/(gesture==='hold'?.72:1.04));
  if(kind==='move'&&gesture!=='hold')return Math.min(1,progress+amount/(gesture==='pull'?32:45));
  return progress;
}
