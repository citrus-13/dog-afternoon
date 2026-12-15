import {distance,free} from './town-world.js?v=release10';
import {leg,sites,brush,echoReady,echoTicket,scentSide} from './town-scent-path.js?v=paws39';
import {echoPage} from './town-echo.js?v=paws39';
import {page} from './town-story.js?v=paws39';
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
  return [echoTicket(s).owner,p.chapter,p.route,p.ready,b.path,b.plan,b.turn,b.reply,e.path,e.step,goal.action,goal.text].join('/');
};
export function leadWalk({hero,get,main,walk,change,signal,found,arrive,notify,quiet}){
  let v=null,timer=0,idle=0,prior='',touch=null,wrong=0;
  function cancel(){v=null;timer=idle=0;touch=null;wrong=0;}
  function fresh(){return v&&v.id===id(get(),main());}
  function phase(next){
    v.phase=next;timer=0;touch=null;
    if(next==='wait'||next==='search'){hero.dir='down';signal('bark');}
  }
  function commit(type,extra={}){
    const receipt=echoTicket(get());
    if(!fresh()||!change(type,{...receipt,...extra})){cancel();return false;}
    v.id=prior=id(get(),main());return true;
  }
  function setup(echo){
    cancel();
    const s=get(),goal=main(),e=s.story.echo,focus=scentSide(e.path);
    if(echo&&(!echoReady(s.story)||e.step>=3))return false;
    const clue=echo?echoPage(s,e.path):null,site=echo?sites[e.path.length]:leadTask(s,goal);
    prior=id(s,goal);
    v={hero,id:prior,phase:'invite',kind:clue?.kind||site.kind,invite:clue?.invite,echo,site,
      focus,spots:site.spots||[],marks:[],progress:0,points:[],index:e.path.length};
    hero.scent=null;
    return true;
  }
  // An unsolicited invitation is a bounded sniff and a look back. A tap
  // consents to the longer walk. Never move a player who is dragging.
  function offer(dt){
    if(v)return;
    idle+=dt;if(idle<2.6)return;
    idle=0;
    const s=get(),p=s.story,b=p.bay,q=main();
    if(prior===id(s,q)||p.ready||b.reply||q.action.startsWith('pier:')&&b.draft)return;
    const pending=echoReady(p);
    if(pending&&p.echo.step>=3)return;
    if(!setup(pending))return;
    if(!quiet())v.points=leg(hero,v.site,true);
  }
  function go(){
    const wait=v.echo?get().story.echo.step===0:!v.paused;
    v.points=leg(hero,v.site,wait);
    v.pause=wait&&v.points.length>0;
    v.last={x:hero.x,y:hero.y};
    phase('run');signal('sniff');
  }
  function start(echo){
    if(!setup(echo))return false;
    go();return true;
  }
  function step(){
    if(!fresh()){cancel();return;}
    if(v.phase==='invite'||v.phase==='wait')go();
    else if(v.phase==='search')tap(v.focus);
  }
  function mark(){
    if(distance(hero,v.last)<12)return;
    v.marks.push(v.last);v.last={x:hero.x,y:hero.y};
    if(v.marks.length>5)v.marks.shift();
  }
  function atEnd(){
    if(v.pause){
      if(v.echo&&!commit('echoWalk'))return;
      v.paused=true;phase('wait');return;
    }
    if(!v.echo){const task=v.site;cancel();arrive(task);return;}
    while(get().story.echo.step<2)if(!commit('echoWalk'))return;
    v.marks=[];phase('search');
  }
  function testSide(i){
    if(!fresh()||v.phase!=='search'||(i!==0&&i!==1))return false;
    if(i===v.focus)return true;
    wrong=.68;signal('sniff');notify('它又闻了闻，转向'+(v.focus?'右':'左')+'边',1150);
    return false;
  }
  function add(kind,n){
    const before=v.progress;
    v.progress=brush(v.site.gesture,before,kind,n);
    if(v.progress>=1){
      if(!commit('echoFind',{side:v.focus}))return;
      signal('found');phase('found');hero.dir='down';hero.pose='happy';
    }else if(before===0||before<.5&&v.progress>=.5)signal('brush');
  }
  function tap(i){if(testSide(i))add('tap');}
  function down(i,pos,pointer){
    if(testSide(i))touch={pointer,pos,age:0,moved:0};
  }
  function move(pos){
    if(!touch)return;
    const d=distance(touch.pos,pos);
    if(d<1)return;
    touch.moved+=d;touch.pos=pos;
    add('move',d);
  }
  function up(){
    if(!touch)return;
    if(v.site.gesture==='tap'||touch.age<.22&&touch.moved<5)add('tap');
    touch=null;
  }
  function update(dt){
    if(!fresh()){cancel();return;}
    timer+=dt;wrong=Math.max(0,wrong-dt);
    switch(v.phase){
      case 'invite':
        if(timer>15){cancel();return;}
        if(timer<.65){hero.pose='sniff';hero.dir=v.site.x<hero.x?'left':'right';}
        else if(v.points.length&&timer<1.12){walk(hero,v.points,dt*51);hero.pose='walk';}
        else {hero.dir='down';hero.pose=timer%3<.5?'bow':timer%3<1?'paw':'idle';}
        break;
      case 'run':
        walk(hero,v.points,dt*(quiet()?112:129));mark();hero.pose='walk';
        if(!v.points.length)atEnd();
        break;
      case 'wait':
        hero.dir='down';hero.pose=timer%3<.64?'paw':timer%3<1.16?'bow':'idle';break;
      case 'search':
        hero.dir=wrong?(v.focus?'left':'right'):(v.focus?'right':'left');
        hero.pose=touch||v.progress&&timer%1.6<.42?'dig':timer%2<1.26?'sniff':'idle';
        if(touch){touch.age+=dt;add('hold',dt);}
        break;
      case 'found':
        hero.pose='happy';
        if(timer>1.18){cancel();found();}
        break;
    }
  }
  function tip(){
    if(!v)return null;
    const name=v.site.name,tag=v.echo?'回声小径 '+(v.index+1)+'/6':'小狗带路';
    if(v.phase==='invite')return timer<8?cue(v.invite||v.site.text,'点小狗，跟它去'+name):null;
    if(v.phase==='wait')return cue(tag+' · '+name,'它在等你，点小狗跟上');
    if(v.phase==='run')return cue(tag,'跟着脚印去'+name,'');
    if(v.phase==='found')return cue(tag,'它把宝贝叼回来了','');
    const side=v.focus?'右':'左';
    const hint=v.site.gesture==='tap'?(v.progress?'再点一下':'轻点两下'):
      v.site.gesture==='hold'?'按住草丛':v.site.gesture==='pull'?'向外拖一拖':'划开草叶';
    return cue(name+' · '+v.site.hint,(timer<4&&!v.progress?'看它闻哪边':side+'边草丛')+'，'+hint);
  }
  return {cancel,start,step,offer,update,tip,tap,down,move,up,
    view:()=>v,pointer:()=>touch?.pointer,release(){touch=null;},resetIdle(){idle=0;}};
}

// Pick the shortest reachable sidestep on open ground. The active dog
// stays under the player's finger while the neighbour moves out of the way.
export function asidePoint(p,hero,v){
  const patches=v.phase==='search'?v.spots:[];
  const options=[];
  for(const [x,y] of [[-36,0],[36,0],[0,38],[0,-60],[-33,34],[33,34],[-36,-40],[36,-40],[-75,0],[75,0]]){
    const q={x:hero.x+x,y:hero.y+y};
    if(free(q)&&patches.every(a=>distance(a,q)>29))options.push(q);
  }
  return options.sort((a,b)=>distance(a,p)-distance(b,p))[0]||p;
}
