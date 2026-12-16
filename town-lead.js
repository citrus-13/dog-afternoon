import {distance,free} from './town-world.js?v=release10';
import {leg,sites,echoReady,echoTicket} from './town-scent-path.js?v=wind41';
import {hills,windTicket} from './town-wind.js?v=wind41';
import {echoPage} from './town-echo.js?v=wind41';
import {page} from './town-story.js?v=wind41';
import {duty} from './town-bay.js?v=tide33';

// A walk leads to the current errand, even when the optional collection is
// locked. It never simulates that errand or chooses a route on the player's behalf.
const landmarks={
  room:[342,246,'家门口','ribbon'],sniff:[336,348,'路口','shell'],
  story:[318,264,'信箱','letter'],keeper:[342,258,'小满身边','letter'],
  pier:[210,294,'桥头','boat'],coast:[234,450,'下游','boat'],
  hide:[102,306,'花丛','bell'],park:[540,348,'草场','ribbon'],
  glow:[360,414,'萤火草地','lamp'],fiveRun:[342,246,'家门口','bell'],
  toyRun:[342,246,'家门口','ribbon'],napRun:[342,246,'家门口','shell'],
  post:[318,264,'信箱','letter'],bayMap:[210,294,'桥头','boat'],rail:[558,282,'车站','lamp']
};
export function leadTask(s,goal){
  const q=page(s),p=s.story;
  const task=goal.action==='keeper'?duty(s):null;
  let action=goal.action;
  if(task)action=task.action==='pier'?'pier:keeper':task.action;
  else if(action==='story'&&p.chapter>0&&!q.ready&&!q.after)action=p.chapter===6?'pier:first':q.action;
  else if(action==='post'&&!q.done)action=q.action;
  let [x,y,name,kind]=landmarks[action.split(':')[0]]||landmarks.story;
  if(action==='hide:0')[x,y,name]=[282,324,'福宝的花丛'];
  if(action==='hide:2')[x,y,name]=[600,378,'车站旁的草丛'];
  if(action==='sniff'&&p.chapter===2)[x,y,name]=[468,324,'菜园边'];
  return {x,y,name,kind,action,guest:!!task,text:goal.text};
}
const cue=(stage,text,action='leadStep')=>({stage,text,action,target:''});
const id=(s,goal)=>{
  const p=s.story,b=p.bay,e=p.echo;
  return [echoTicket(s).owner,p.chapter,p.route,p.ready,b.path,b.plan,b.turn,b.reply,e.path,e.step,p.wind.path,p.wind.step,goal.action,goal.text].join('/');
};
export function leadWalk({hero,get,main,walk,change,signal,encounter,arrive,quiet}){
  let v=null,timer=0,idle=0,prior='';
  function cancel(){v=null;timer=idle=0;}
  function fresh(){return v&&v.id===id(get(),main());}
  function phase(next){
    v.phase=next;timer=0;
    if(next==='wait'){hero.dir='down';signal('bark');}
  }
  function checkpoint(){
    const ok=fresh()&&(v.wind?change('windWalk',windTicket(get())):change('echoWalk',echoTicket(get())));
    if(!ok){cancel();return false;}
    v.id=prior=id(get(),main());return true;
  }
  function setup(book){
    cancel();
    const s=get(),goal=main(),wind=book==='wind',echo=book===true;
    const mark=wind?s.story.wind:s.story.echo;
    if(echo&&(!echoReady(s.story)||mark.step>=3)||wind&&(mark.path.length>=4||mark.step>=3))return false;
    const index=mark.path.length,clue=echo?echoPage(s,mark.path):null;
    const site=wind?hills[index]:echo?sites[index]:leadTask(s,goal);
    prior=id(s,goal);
    v={hero,id:prior,phase:'invite',kind:clue?.kind||site.kind,invite:clue?.invite||site.invite,echo,wind,site,
      marks:[],points:[],index,partner:wind&&index===3?(mark.path[2]==='1'?'guide':'buddy'):null};
    hero.scent=null;
    return true;
  }
  // An invitation only moves a few steps. Reading a finished task or a letter
  // has priority. Once a player follows the kite, lead the rest of that trip.
  function offer(dt){
    if(v)return;
    idle+=dt;if(idle<2.6)return;
    idle=0;
    const s=get(),p=s.story,b=p.bay,q=main(),w=p.wind,e=p.echo;
    if(prior===id(s,q)||p.ready||b.reply||b.draft||e.step>=3||w.step>=3)return;
    const wind=w.path.length<4&&!e.step&&(w.step||w.path.length||e.path.length&&!echoReady(p));
    if(!setup(wind?'wind':echoReady(p)))return;
    if(!quiet())v.points=leg(hero,v.site,true);
  }
  function go(){
    const wait=v.wind?!get().story.wind.step:v.echo?!get().story.echo.step:!v.paused;
    v.points=leg(hero,v.site,wait);
    v.pause=wait&&v.points.length>0;
    v.last={x:hero.x,y:hero.y};
    phase('run');signal('sniff');
  }
  function start(book){
    if(!setup(book))return false;
    go();return true;
  }
  function step(){
    if(!fresh()){cancel();return;}
    if(v.phase==='invite'||v.phase==='wait')go();
  }
  function mark(){
    if(distance(hero,v.last)<12)return;
    v.marks.push(v.last);v.last={x:hero.x,y:hero.y};
    if(v.marks.length>5)v.marks.shift();
  }
  function atEnd(){
    if(v.pause){
      if((v.echo||v.wind)&&!checkpoint())return;
      v.paused=true;
      if(v.partner==='guide')v.points=leg(hero,v.site,false);
      phase('wait');return;
    }
    const {site,echo,wind,index}=v;
    if(!echo&&!wind){cancel();arrive(site);return;}
    const field=wind?'wind':'echo';
    while(get().story[field].step<2)if(!checkpoint())return;
    const receipt=wind?windTicket(get()):echoTicket(get());
    cancel();
    encounter(index+(wind?6:0),receipt);
  }
  function update(dt){
    if(!fresh()){cancel();return;}
    timer+=dt;
    switch(v.phase){
      case 'invite':
        if(timer>18){cancel();return;}
        if(timer<.65){hero.pose='sniff';hero.dir=v.site.x<hero.x?'left':'right';}
        else if(v.points.length&&timer<1.12){walk(hero,v.points,dt*51);hero.pose='walk';}
        else {hero.dir='down';hero.pose=timer%3<.5?'bow':timer%3<1?'paw':'idle';}
        break;
      case 'run':
        walk(hero,v.points,dt*(quiet()||v.partner==='buddy'?112:v.wind?147:129));mark();hero.pose='walk';
        if(!v.points.length)atEnd();
        break;
      case 'wait':
        hero.dir='down';hero.pose=timer%3<.64?'paw':timer%3<1.16?'bow':'idle';break;
    }
  }
  function tip(){
    if(!v)return null;
    const name=v.site.name,tag=v.wind?'风信邮局 '+(v.index+1)+'/4':v.echo?'回声小径 '+(v.index+1)+'/6':'小狗带路';
    if(v.phase==='invite')return cue(v.invite||v.site.text,'点小狗，跟它去'+name);
    if(v.phase==='wait')return cue(tag+' · '+name,v.partner?'点任一只，陪豆包出发':'它在等你，点小狗跟上');
    if(v.partner)return cue(tag,v.partner==='guide'?'豆包在前面带路':'陪豆包慢慢走','');
    return cue(tag,'跟着脚印去'+name,'');
  }
  return {cancel,start,step,offer,update,tip,view:()=>v,resetIdle(){idle=0;}};
}

// Pick the shortest reachable sidestep on open ground. The active dog
// stays under the player's finger while the neighbour moves out of the way.
export function asidePoint(p,hero){
  const options=[];
  for(const [x,y] of [[-36,0],[36,0],[0,38],[0,-60],[-33,34],[33,34],[-36,-40],[36,-40],[-75,0],[75,0]]){
    const q={x:hero.x+x,y:hero.y+y};
    if(free(q))options.push(q);
  }
  return options.sort((a,b)=>distance(a,p)-distance(b,p))[0]||p;
}

// Follow the navigable route on either side of the player, even on bridges.
export function postalPartner(hero,view){
  if(!view?.partner)return null;
  let p={x:hero.x,y:hero.y},left=32;
  const forward=view.partner==='guide';
  const lane=forward?view.points:[...view.marks].reverse();
  if(view.phase==='run'||view.phase==='wait'){
    for(const to of lane){
      const d=distance(p,to);if(!d)continue;
      const ratio=Math.min(1,left/d);
      p={x:p.x+(to.x-p.x)*ratio,y:p.y+(to.y-p.y)*ratio};
      left-=d;if(left<=0)break;
    }
  }
  if(distance(p,hero)<17){
    const sign=forward?1:-1;
    const near=[{x:hero.x+sign*31,y:hero.y},{x:hero.x-sign*31,y:hero.y},{x:hero.x,y:hero.y+32}].find(free);
    if(!near)return null;
    p=near;
  }
  return {...p,dir:view.phase==='run'?hero.dir:p.x<hero.x?'right':'left',pose:view.phase==='run'?'walk':forward?'paw':'bow'};
}
