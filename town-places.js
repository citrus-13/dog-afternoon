import {keeper} from './town-homecoming-art.js?v=tide33';
import {treasures} from './town-growing.js?v=snout14';
import {drawDen,drawToy} from './town-den.js?v=snout14';
import {heartCue,touchCue} from './town-heart.js?v=run28';
import {preference} from './town-bond.js?v=snout14';
import {ballFlight,ballAt,toyStart,returnSpot,landingPoint} from './town-fetch.js?v=release10';
import {drawPark,drawObstacle} from './town-park.js?v=release10';
import {beaconRoute} from './town-story.js?v=tide33';
import {drawCoast,drawBeachItem} from './town-coast.js?v=hearth12';
import {drawDog} from './town-dogs.js?v=release10';
import {drawItem} from './town-items.js?v=release10';
import {heart} from './town-art.js?v=tide33';
import {precipitation} from './town-weather.js?v=release10';
import {birthdayToday,shellName,shells,dailyAdventure} from './town-life.js?v=snout14';
import {friends} from './town-world.js?v=release10';
import {YardMeals} from './yard-meal.js?v=mobile1';
import {DogCare} from './care.js?v=match-1';
import {icons,icon} from './town-ui.js?v=guide35';

const clamp=(v,a,b)=>Math.max(a,Math.min(v,b));
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const mounds=[[163,267],[238,251],[312,279],[191,338],[287,347]].map(([x,y])=>({x,y}));
const lanes=[273,336],startX=177;
export const hurdleTimes=[2.6,4.35,6.1,7.6,9.1,10.55];
// Hit tests and painting share the same scale, including both ears.
const homeScale=2;
export function touchRegion(point,dog,scale=1.35){
  const x=(point.x-dog.x)/scale,y=(point.y-dog.y)/scale;
  if(x < -22 || x > 22 || y < -35 || y > 3)return null;
  const side=dog.dir==='left'||dog.dir==='right',front=dog.dir==='left'?-x:x;
  if(side){
    if(front < -10 && y < -10)return 'tail';
    if(front < 1 && y < -20)return 'ear';
    if(front >= 1 && y < -17)return 'head';
    return 'back';
  }
  if(Math.abs(x)>8 && y < -17)return 'ear';
  if(x > 8 && y < -7)return 'tail';
  return y < -19?'head':'back';
}
// The invitation points to the same scaled region the pointer can actually hit.
export function touchAnchor(kind,dog,scale=homeScale){
  const offsets={head:[0,-27],earL:[-12,-24],earR:[12,-24],back:[-5,-13],tail:[-15,-15]};
  const side=dog.dir==='left'||dog.dir==='right';
  let [x,y]=offsets[kind]||offsets.head;
  if(side&&kind==='head')[x,y]=[10,-25];
  if(side&&kind.startsWith('ear'))[x,y]=[-2,-25];
  if(!side&&kind==='tail')[x,y]=[12,-13];
  return {x:dog.x+x*scale*(dog.dir==='left'?-1:1),y:dog.y+y*scale};
}
// Use the canvas bounds rather than the window: browser chrome and landscape
// layouts can give the drawing surface a different origin or size.
export function roomPoint(event,rect,width,height){
  return {x:(event.clientX-rect.left)*width/rect.width-Math.round(width/2-240),
    y:(event.clientY-rect.top)*height/rect.height-Math.round(height/2-260)};
}
export function idleMood(breed,turn=0){
  const moods={hana:['approach','ball','curl'],puff:['ball','approach','curl'],corgi:['ball','ball','approach'],bear:['curl','approach','ball']};
  return (moods[breed]||moods.hana)[Math.max(0,Math.floor(turn))%3];
}
export function jumpHeight(age){return age>=0&&age<.86?47*Math.sin(Math.PI*age/.86):0;}
export function raceMark(when,jump){return jumpHeight(when-jump)>=24;}
function move(d,p,dt,speed=114){
  const n=dist(d,p),dx=p.x-d.x,dy=p.y-d.y;
  if(n<=speed*dt){d.x=p.x;d.y=p.y;d.pose='idle';return true;}
  d.dir=Math.abs(dx)>Math.abs(dy)?(dx<0?'left':'right'):(dy<0?'up':'down');
  d.x+=dx*dt*speed/n;d.y+=dy*dt*speed/n;d.pose='walk';return false;
}
function pup(g,d,t,z=0,large=1){
  g.save();g.translate(Math.round(d.x),Math.round(d.y));g.scale(large,large);
  g.fillStyle='#452c3040';g.fillRect(-12,-2,25,4);g.fillRect(-9,2,18,1);
  drawDog(g,d.id||d.pet?.breed,0,-Math.round(z),{time:t,pose:d.pose,dir:d.dir,pet:d.pet,look:d.look,
    carrying:d.carrying,lean:d.lean,pressure:d.pressure,scarf:d.scarf||d.pet?.scarf||d.id});
  g.restore();
}
export function places({get,change,toast,popup,homeGift,close,visiting,storage,signal=()=>{},interior=()=>get().interior}){
  const $=sel=>document.querySelector(sel);
  const scene=$('#place'),g=scene.getContext('2d',{alpha:false}),tools=$('#inside'),bar=$('#placeNav');
  const care=new DogCare({storage}),bowls={sheepdog:new YardMeals({storage}),town_pet:new YardMeals({customPet:true,storage})};
  let meals=bowls.sheepdog;
  const dogId=()=>get().life.pet.colors?'town_pet':'sheepdog';
  const player=()=>care.companion(dogId());
  const dressed=()=>({...get().life.pet,crown:get().life.crown});
  const c=document.createElement('canvas');c.width=480;c.height=520;
  const p=c.getContext('2d',{alpha:false});p.imageSmoothingEnabled=false;
  let companion=null;
  let zone='',d,guest,party,blown,food=0,aim=false,target=null,toy=null,motion=null,fx=[],t=0,round=null,pressed=null;
  let w=0,h=0,loading=false,token=0,digId=-1;
  let idleAt=0,idleTurn=0,ambient=false,lastStroke=-10,wishCueDay=-1,heartCueDay=-1,recall=null;
  let ball={...toyStart},contact=null,focus=null;
  const reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
  const quietMotion=()=>reduced?.matches===true;
  const scale=()=>party||guest?1.35:homeScale;
  const likes=()=>preference(get().life);
  const learn=gesture=>!visiting()&&change('learn',{gesture});
  const live=()=>!!zone;
  function cancelRecall(){
    recall=null;
    if(target?.cue){target=null;d.pose='idle';}
    if(motion?.cue){motion=null;contact=null;d.pose='idle';d.look=d.lean=0;d.pressure=undefined;}
  }
  function clearContact(){
    cancelRecall();
    if(pressed?.kind==='throw'){
      d.pose='idle';d.look=d.lean=0;idleAt=t+9;
    }
    const id=pressed?.id;pressed=contact=null;
    if(id!==undefined)try{scene.releasePointerCapture?.(id);}catch{}
  }
  function size(){
    clearContact();focus=null;
    const a=innerWidth/innerHeight;
    const k=Math.min(innerWidth/250,innerHeight/356);
    w=scene.width=Math.round(innerWidth/k);h=scene.height=Math.round(innerHeight/k);
    scene.dataset.wide=a>1.5?'yes':'no';g.imageSmoothingEnabled=false;
  }
  function record(kind,details={}){
    if(visiting())return;
    if(care.interact(dogId(),kind,details))homeGift();
  }
  function hearts(a=d,id='heart'){
    for(let i=0;i<3;i++)fx.push({id,start:t+i*.13,x:a.x-10+i*10,y:a.y-(zone==='home'?33*scale():39)});
  }
  function toolsFor(){
    const items=zone==='home'?
      (visiting()?[['stroke','paw','摸摸'],['relay','ball','双狗接力'],['toy','ball',aim?'落点':'玩球'],['nap','mat','小睡'],['postcard','diary','回信']]:
      [['stroke','paw','摸摸'],['meal','biscuit','饭碗'],['toy','ball',aim?'落点':'玩球'],['nap','mat','小睡'],['party','bow','生日会']]):
      zone==='coast'?[['seek','shovel','挖沙'],['shells','shell','海岸图鉴']]:
      [['race','ball',round?.run?'跳跃':round?'再赛一次':'开始比赛'],['records','bell','奖牌']];
    bar.innerHTML=items.map(([a,id,name])=>'<button data-action="'+a+'">'+icon(id)+name+'</button>').join('');
    icons(bar);
    let shortcuts=$('#homeShortcuts');
    if(!shortcuts&&tools.insertAdjacentHTML){
      tools.insertAdjacentHTML('beforeend','<div id="homeShortcuts" class="homeShortcuts" hidden><button data-action="heart" title="它记得的小事">'+icon('diary')+'<span>心事</span></button><button data-action="decorate" title="布置房间">'+icon('home')+'<span>布置</span></button></div>');
      shortcuts=$('#homeShortcuts');if(shortcuts)icons(shortcuts);
    }
    if(shortcuts)shortcuts.hidden=zone!=='home'||visiting();
  }
  function enter(name,visitor){
    close();clearContact();focus=null;token++;loading=false;zone=name;guest=visitor;
    target=motion=toy=round=pressed=contact=null;recall=null;ball={...toyStart};fx=[];party=false;blown=false;aim=false;digId=-1;
    d={x:240,y:294,pose:'idle',dir:'down',look:0,lean:0};idleAt=t+9;idleTurn=0;ambient=false;
    scene.hidden=tools.hidden=!name;
    document.body.classList.toggle('inside',!!name);
    companion=name==='home'&&visitor===keeper?{pet:keeper,x:180,y:280,dir:'right',pose:'idle',tapped:-10}:null;
    if(!name)return;
    size();meals=bowls[dogId()];food=meals.state().inBowl;
    toolsFor();
    if(zone==='home'){
      d.y=288;label();
      if(!visitor&&!visiting()&&!birthdayToday(get(),new Date()))greet();
      if(visitor){if(!visiting()&&!companion)change('host',{pal:visitor.breed?visitor:{...visitor,breed:visitor.id,scarf:visitor.id}});toast(visiting()?'一起做客啦':visitor.name+'来串门啦');}
      else if(birthdayToday(get(),new Date()))toast('今天是'+get().life.pet.name+'的生日！');
    }else if(zone==='coast'){
      $('#placeLabel').textContent='贝壳湾';toast('点闪光的沙堆，和狗狗一起寻宝');
    }else{$('#placeLabel').textContent='爪爪运动会';toast('栏杆接近时点屏幕跳跃');}
  }
  function label(){
    $('#placeLabel').textContent=party?(get().life.pet.name+'的生日会'):visiting()?'来做客啦':get().life.pet.name+'的家';
  }
  function go(p,done,speed){
    target={x:p.x,y:p.y,done,speed};motion=null;pressed=contact=null;ambient=false;d.look=0;d.pressure=undefined;d.lean=0;idleAt=t+9;
  }
  function play(pose,length,done){
    d.pose=pose;motion={until:t+length,done};target=null;ambient=false;idleAt=t+length+9;
  }
  function invite(part){
    if(part==='paw'||!part){offerPaw(1,-1,part==='paw');return;}
    if(part==='ball'){
      if(dist(ball,returnSpot)>34)fetchBall(false);
      else {d.dir='down';play('bow',2.2);ambient=true;}
      return;
    }
    d.dir=part==='back'||part==='tail'?'right':'down';
    d.lean=part==='ear'?likes().lean:0;
    const poses={ear:'offer-ear',head:'pet-head',tail:'pet-tail',back:'pet-back',nap:'sleep'};
    play(poses[part]||'paw',2.4);ambient=true;
  }
  function greet(){
    const state=get(),cue=heartCue(state),familiar=touchCue(state),{best}=likes();
    const remembersTouch=familiar?.returning&&!['ball','nap','paw'].includes(best);
    if(remembersTouch&&heartCueDay!==familiar.key){
      heartCueDay=familiar.key;welcomeTouch(familiar);return;
    }
    if(cue&&!remembersTouch&&heartCueDay!==state.day){
      heartCueDay=state.day;recall={text:cue.text,until:t+5};invite(cue.gesture);
      if(cue.gesture==='ear')d.lean=cue.lean;
      return;
    }
    if(best==='ball'){
      play('bow',.75,()=>invite('ball'));ambient=true;
    }else if(best==='head'){
      go({x:240,y:310},()=>invite('head'),55);ambient=true;
    }else if(best==='nap'){play('paw',1.2,()=>invite('nap'));ambient=true;}
    else invite(best);
  }
  function inviteTouch(cue){
    d.dir=cue.gesture==='back'||cue.gesture==='tail'?'right':'down';
    d.lean=cue.lean;d.look=cue.lean;d.pressure=.35;
    play(cue.gesture==='ear'?'offer-ear':'pet-'+cue.gesture,4.2);
    motion.cue=true;ambient=true;
    recall={text:cue.text,until:t+4.2,phase:'invite',cue};
  }
  function welcomeTouch(cue){
    if(cue.level===1||quietMotion()){inviteTouch(cue);return;}
    recall={text:'你来啦',until:t+1.6,phase:'welcome',cue};
    go({x:240+cue.lean*4,y:cue.level===3?314:304},()=>inviteTouch(cue),62);
    target.cue=true;ambient=true;
  }
  function answerTouch(cue,point){
    if(zone!=='home'||loading||party||guest||visiting()||pressed||toy||aim)return;
    contact=null;
    const side=cue.lean||(point.x<d.x?-1:1),length=cue.level===3?2.8:1.9;
    recall={text:cue.response==='settle'?'靠着你歇会儿':cue.response==='paw'?'碰一下手':'蹭蹭你的手',
      until:t+length+.6,phase:'reply',cue,point};
    const settle=()=>{
      d.dir=cue.response==='settle'?(side<0?'left':'right'):'down';
      d.look=d.lean=side;d.pressure=.45;
      play(cue.response==='settle'?'sleep':cue.response==='paw'?'paw':'pet-head',length);
      motion.cue=true;
      if(cue.response==='paw')motion.paw={side,active:false,reply:true};
      ambient=true;
    };
    if(quietMotion()){settle();return;}
    const reach=4+cue.level*3;
    const paw=cue.response==='paw';
    go({x:d.x+clamp(point.x-(paw?side*10.5*scale():0)-d.x,-reach,reach),
      y:d.y+(paw?clamp(point.y+10.5*scale()-d.y,-12,6):cue.response==='nuzzle'?clamp(point.y+34-d.y,-8,4):4)},settle,45);
    target.cue=true;ambient=true;
  }
  function paintRecall(){
    if(!recall||t>=recall.until||loading||party||guest||visiting()||toy||aim)return;
    if(recall.phase==='invite'&&!pressed){
      const point=touchAnchor(recall.cue.kind,d,scale()),x=Math.round(point.x),y=Math.round(point.y);
      p.fillStyle='#ffecac';
      for(const side of [-1,1]){
        p.fillRect(x+side*11-1,y-6,3,2);p.fillRect(x+side*11,y-5,2,3);
        p.fillRect(x+side*11-1,y+5,3,2);
      }
    }else if(recall.phase==='reply'){
      // A small still hand marks the user's last contact, while the intact dog
      // sprite moves or settles beside it. It is not a new interactive target.
      const x=Math.round(recall.point.x),y=Math.round(recall.point.y);
      p.fillStyle='#a66f4c';p.fillRect(x-4,y-5,8,11);p.fillRect(x-7,y-1,4,5);
      p.fillStyle='#f3c79c';p.fillRect(x-3,y-4,6,9);p.fillRect(x-6,y,3,3);
      p.fillStyle='#fff0ce';p.fillRect(x-2,y-4,1,4);p.fillRect(x+1,y-4,1,4);
    }
    const x=Math.round(d.x),y=Math.round(d.y-39*scale()-21);
    p.fillStyle='#fff0c8';p.fillRect(x-48,y-11,96,23);p.fillRect(x-3,y+12,6,3);
    p.fillStyle='#79523d';p.font='12px sans-serif';p.textAlign='center';p.fillText(recall.text,x,y+5);p.textAlign='start';
  }
  function offerPaw(round=1,side=-1,active=true){
    d.dir='down';d.lean=side;d.look=side;d.pressure=undefined;
    play('paw',active?7:3.2);
    motion.paw={round,side,active};ambient=true;
  }
  function pad(side){
    const k=scale();
    return {x:d.x+side*10.5*k,y:d.y-10.5*k};
  }
  function highFive(pt,feedback=false){
    if(motion?.swap)return true;
    if(d.pose!=='paw'||d.dir!=='down')return false;
    const {round=1,side=1,active=false}=motion?.paw||{};
    const goal=pad(side),reach=7.6*scale();
    if(dist(pt,goal)>reach){
      if(active&&dist(pt,pad(-side))<=reach){d.look=-side;return true;}
      return false;
    }
    cancelRecall();
    signal('paw',feedback);
    fx.push({id:'heart',start:t,...goal});
    if(round===3){
      learn('paw');record('paw',{rounds:3});hearts();d.lean=d.look=0;
      play('happy',1.45);ambient=true;
    }else{
      d.lean=d.look=0;play('idle',.23,()=>offerPaw(round+1,-side));motion.swap=true;ambient=true;
    }
    return true;
  }
  function paintPaw(){
    if(d.pose!=='paw'||d.dir!=='down')return;
    const {side=1,round,active}=motion?.paw||{},pt=pad(side);
    const x=Math.round(pt.x),y=Math.round(pt.y),r=quietMotion()&&motion?.cue?12:Math.round(12+1.6*Math.sin(t*7));
    p.fillStyle='#ffef9a';
    for(let i=-1;i<=1;i++){
      const left=x+side*(r-3*Math.abs(i)),top=y+i*9;
      p.fillRect(left,top,4,2);p.fillRect(left+1,top-1,2,4);
    }
    if(active)for(let i=1;i<=3;i++){
      const left=Math.round(d.x)+(i-2)*11,top=Math.round(d.y-39*scale());
      p.fillStyle='#704932';p.fillRect(left-3,top-3,7,7);
      p.fillStyle=i<round?'#fa7663':i===round?'#ffdc72':'#fbeac4';p.fillRect(left-2,top-2,5,5);
    }
  }
  function stroke(part,point=null,reward=true){
    if(loading||party)return false;
    cancelRecall();
    if(toy)stopFetch();
    if(!part)part=likes().touch;
    if(part==='pet')part='head';
    if(!['head','ear','back','tail'].includes(part))part='head';
    if(d.dir==='up')d.dir='down';
    if(reward){d.pressure=point ? .08 : .72;d.lean=part==='ear'?likes().lean:0;}
    play('pet-'+part,point ? .52 : .9);
    d.look=point?clamp((point.x-d.x)/12,-1,1):0;
    if(point)d.lean=d.look;
    if(reward&&t-lastStroke>=2){
      lastStroke=t;hearts();record('stroke',{zone:part==='head'?'pet':part==='tail'?'back':part});
      if(!point)learn(part==='ear'?(d.lean<0?'earL':'earR'):part);
    }
    return true;
  }
  function idle(){
    if(zone!=='home'||loading||party||guest||visiting()||pressed||target||motion||toy||aim||t<idleAt)return;
    const state=get(),wish=dailyAdventure(state);
    if(!wish.done&&wishCueDay!==state.day){
      wishCueDay=state.day;d.dir='down';play('paw',1.5);ambient=true;
      fx.push({id:'wish',start:t,x:d.x,y:d.y-36*scale()});return;
    }
    const {best}=likes();
    const mood=idleMood(state.life.pet.breed,idleTurn++);
    if(best&&idleTurn%2){invite(best);return;}
    if(mood==='curl'){d.dir='right';play('sleep',3);}
    else if(mood==='ball')go({x:ball.x-25,y:ball.y},()=>{d.dir='down';play('bow',1.5);ambient=true;});
    else go({x:240,y:310},()=>{d.dir='down';play('paw',1.5);ambient=true;});
    ambient=true;idleAt=t+14;
  }
  function nap(){
    go({x:305,y:226},()=>{
      d.dir='right';play('sleep',3,()=>{record('nap');learn('nap');hearts();});
    });
  }
  function celebrate(){
    if(!party||blown)return;
    blown=true;const gain=change('celebrate');
    d.x=240;d.y=291;d.dir='down';play('happy',2.4);hearts();
    for(let i=0;i<26;i++)fx.push({id:'confetti',start:t+i*.04,x:139+(i*53)%202,y:162});
    toast('生日快乐，'+get().life.pet.name+'！'+(gain?'  饼干 +'+gain:''));
  }
  function host(a){
    if(a==='party'){
      party=true;blown=false;d.dir='down';d.x=240;d.y=291;target=motion=null;d.pose='idle';label();toast('点蛋糕，一起吹蜡烛');
    }else if(a==='blow')celebrate();
  }
  function stopFetch(){
    if(!toy)return;
    const resting=toy.phase==='carry'?{x:d.x+12,y:d.y+9}:
      toy.phase==='fly'?ballAt(toy.flight,(t-toy.start)/toy.flight.duration):ball;
    ball=landingPoint(resting);
    d.carrying=false;d.dir='down';d.pose='idle';toy=motion=target=null;
  }
  function fetchBall(thrown,pt=ball){
    aim=false;toolsFor();
    const end=landingPoint(pt),flight=ballFlight(ball,end);
    toy={phase:thrown?'fly':'take',flight,start:t,thrown};
    function chase(){
      go({x:end.x,y:end.y+4},()=>{
        d.dir='down';
        const wait=thrown?flight.duration-(t-toy.start):0;
        if(wait>0)play('bow',wait,pickup);else pickup();
      },thrown?188:124);
    }
    function pickup(){
      toy.phase='lift';toy.start=t;ball=end;d.dir='down';
      play('sniff',.24,()=>{
        d.carrying=true;toy.phase='carry';
        go(returnSpot,()=>{
          d.dir='down';play('idle',thrown ? .42 : .72,()=>{
            d.carrying=false;toy.phase='drop';toy.start=t;
            play('sniff',.32,()=>{
              ball={x:d.x+13,y:d.y+11};toy=null;
              if(thrown){learn('ball');record('roll',{rally:1});hearts();}
              play('bow',1.9);ambient=true;
            });
          });
        },145);
      });
    }
    if(thrown){d.dir='down';play('bow',.12,chase);}
    else chase();
  }
  function paintBall(){
    if(d.carrying)return;
    if(toy){
      const age=t-toy.start,k=scale();
      if(toy.phase==='fly')ball=ballAt(toy.flight,age/toy.flight.duration);
      if(toy.phase==='lift'||toy.phase==='drop'){
        const lift=toy.phase==='lift',a=clamp(age/(lift ? .24 : .32),0,1);
        const height=(get().life.pet.breed==='corgi'?5.5:8.5)*k;
        ball=lift?{x:d.x,y:d.y-4,lift:a*a*(height-4)}:
          {x:d.x+13*a,y:d.y+11*a,lift:height*(1-a*a)+4*Math.abs(Math.sin(a*Math.PI*2))};
      }
    }
    drawToy(p,ball.x,ball.y,ball.lift);
    if(pressed?.kind!=='throw'||!pressed.end)return;
    const preview=ballFlight(ball,pressed.end);
    for(let i=1;i<=9;i++){
      const {x,y,lift}=ballAt(preview,i/9);
      p.fillStyle='#885042';p.fillRect(Math.round(x)-1,Math.round(y-lift),3,3);
      p.fillStyle='#fff4c0';p.fillRect(Math.round(x)-1,Math.round(y-lift)-1,3,3);
    }
  }
  function meal(){
    const info=meals.state(),q=player();
    popup('饭碗','<div class="detail">游戏内 · 饱腹 '+q.fullness+'%　今天吃下 '+info.eaten+' g</div>'+
      (info.inBowl?'<button class="row primary" data-action="portion:0">吃碗里的 '+info.inBowl+' g</button>':
        '<div class="grid">'+[10,20,30].map(v=>'<button class="tile" data-action="portion:'+v+'">'+icon('biscuit')+'虚拟 '+v+' g</button>').join('')+'</div>')+
      '<button class="row" data-action="device">'+icon('home')+'家里的喂食器</button>');
  }
  async function portion(grams){
    if(loading||visiting()||zone!=='home')return;
    close();loading=true;
    const order=token,bowl=meals;
    try{
      const data=grams?await bowl.serveExclusive(grams):bowl.state();
      if(order!==token)return;
      if(!data.servingId){loading=false;return;}
      food=data.inBowl;
      // When the dog faces left, its lowered muzzle is 15 pixels forward
      // and about 13 pixels above its feet, before the room scale is applied.
      go({x:174+15*scale(),y:319+13*scale()},()=>{
        d.dir='left';play('sniff',1.5,async()=>{
          if(token!==order)return;
          try{
            const after=await bowl.eatExclusive(data.servingId);
            if(order!==token)return;
            food=after.inBowl;
            const last=bowl.lastMeal();
            if(last&&bowl.dogId===dogId())record('meal',last);
            if(order===token){hearts();toast('游戏内吃下 '+data.inBowl+' g');d.dir='down';play('happy',1);}
          }catch{if(order===token)toast('饭碗已变化，请再看一眼');}
          finally{if(order===token)loading=false;}
        });
      });
    }catch{if(order===token){loading=false;toast('碗里还有粮，先吃完吧');}}
  }
  function dig(i){
    const point=mounds[i],turn=get().life.excavated;
    go({x:point.x-13,y:point.y+2},()=>{
      d.dir='right';digId=i;play('dig',.8,()=>{
        digId=-1;
        const story=get().story,letter=!visiting()&&story?.chapter===0&&!story.ready;
        const id=change('shore',{i,turn});
        if(!id)return;
        const l=get().life;
        fx.push({id,x:point.x,y:point.y-13,start:t});
        if(letter&&id!=='bottle')fx.push({id:'bottle',x:point.x+14,y:point.y-23,start:t});
        toast((letter&&id!=='bottle'?'漂流瓶 · ':'')+shellName[shells.indexOf(id)]+'  ·  海岸图鉴 '+l.shells.length+'/6');
        d.dir='down';play('happy',1);
      });
    });
  }
  function shellBook(){
    const l=get().life;
    popup('贝壳湾  '+l.shells.length+' / 6','<div class="grid">'+shells.map((id,i)=>
      '<div class="tile">'+(l.shells.includes(id)?'<canvas width="24" height="24" data-shell="'+id+'"></canvas>'+shellName[i]:'？')+'</div>').join('')+
      '</div><p class="detail">挖沙 '+l.excavated+' 次 · 集齐奖励 15 块饼干</p>');
    for(const node of document.querySelectorAll('[data-shell]'))drawBeachItem(node.getContext('2d'),node.dataset.shell,12,12);
  }
  function jump(){
    if(!round?.run){
      round={run:true,start:t,jump:-5,hits:0,judged:0};toolsFor();
      toast('靠近跨栏时点一下跳跃',1500);
    }else if(t-round.start-round.jump>.82)round.jump=t-round.start;
  }
  function perform(a,id){
    if(!live())return false;
    if(a==='exit'){if(!loading)enter('');else toast('等狗狗吃完这一口');return true;}
    if(loading)return true;
    if(['stroke','nap','party','meal','portion','toy','five'].includes(a)){
      stopFetch();clearContact();
      target=motion=null;d.pose='idle';d.pressure=undefined;d.look=d.lean=0;ambient=false;
      idleAt=t+9;
      if(party&&a!=='party'){party=false;label();}
    }
    if(a!=='toy'&&aim){aim=false;toolsFor();}
    switch(a){
      case 'stroke':stroke();break;
      case 'five':close();offerPaw();break;
      case 'nap':nap();break;
      case 'party':case 'blow':host(a);break;
      case 'meal':if(visiting())toast('做客时不能操作主人的饭碗');else meal();break;
      case 'portion':portion(Number(id));break;
      case 'toy':aim=!aim;toolsFor();if(aim)toast('点地毯，或拖动小球抛出');break;
      case 'seek':dig(get().life.excavated%5);break;
      case 'shells':shellBook();break;
      case 'race':jump();break;
      case 'records':popup('运动会手册','<div class="face">'+icon('bell')+'奖牌 × '+get().life.ribbons+'　最佳 '+get().life.best+' / 6</div><p class="detail">每天首次跨过 4 栏，得奖牌和 8 块饼干</p>');break;
      case 'stats':{
        if(zone==='coast'){shellBook();break;}
        if(zone==='park'){perform('records');break;}
        if(party&&!blown){celebrate();break;}
        const dog=player(),note=visiting()?'':likes().description;
        popup(get().life.pet.name,'<div class="detail">好感 '+dog.affection+'　饱腹 '+dog.fullness+'%　精力 '+dog.energy+'%</div>'+
          (note?'<div class="detail">'+note+'</div>':'')+
          (visiting()?'<button class="row primary" data-action="postcard">'+icon('diary')+'留一张明信片</button>':
            '<div class="homeMenu"><button class="row" data-action="five">'+icon('paw')+'击掌</button>'+
            '<button class="row" data-action="heart">'+icon('diary')+'它记得的小事</button>'+
            '<button class="row" data-action="decorate">'+icon('home')+'布置房间</button>'+
            '<button class="row" data-action="callGuest">'+icon('puff')+'请朋友来</button></div>'));break;
      }
      default:return false;
    }
    return true;
  }
  function pos(e){
    const rect=scene.getBoundingClientRect?.()||{left:0,top:0,width:innerWidth,height:innerHeight};
    return roomPoint(e,rect,w,h);
  }
  function watch(e,pt){focus={...pt,until:e.pointerType==='mouse'?Infinity:t+1.6};}
  function gaze(dt){
    if(zone!=='home'||pressed||target||motion||toy||loading||party)return;
    const nearby=focus&&t<focus.until&&dist(focus,{x:d.x,y:d.y-40})<150;
    const look=nearby?clamp((focus.x-d.x)/45,-1,1):0;
    if(nearby)d.dir='down';
    const ease=1-Math.exp(-dt*7);
    d.look+=(look-d.look)*ease;d.lean+=(look*.65-d.lean)*ease;
  }
  scene.onpointerdown=e=>{
    if(!live()||loading||e.button!==0||e.isPrimary===false||pressed)return;
    const pt=pos(e);watch(e,pt);
    if(zone==='park'){jump();return;}
    if(zone==='coast'){
      const i=mounds.findIndex(m=>dist(m,pt)<23);
      if(i>=0)dig(i);else go({x:clamp(pt.x,143,336),y:clamp(pt.y,244,369)});
      return;
    }
    if(party){if(dist(pt,{x:240,y:212})<27)celebrate();return;}
    if(!toy&&dist(pt,ball)<16){
      cancelRecall();
      target=motion=contact=null;ambient=false;d.dir='down';d.pose='bow';d.lean=d.look=0;
      scene.setPointerCapture?.(e.pointerId);
      pressed={id:e.pointerId,kind:'throw',...pt};
      return;
    }
    if(aim){cancelRecall();fetchBall(true,pt);return;}
    if(highFive(pt,e.pointerType==='touch'))return;
    if(companion&&!toy&&dist(pt,{x:companion.x,y:companion.y-14})<19&&!touchRegion(pt,d,scale())){
      companion.tapped=t;signal('paw',e.pointerType==='touch');
      fx.push({id:'heart',start:t,x:companion.x,y:companion.y-31});
      if(!target&&!motion){d.dir=companion.x<d.x?'left':'right';play('bow',.85);}
      return;
    }
    const invitation=fx.find(a=>a.id==='wish'&&t-a.start<4&&dist(pt,a)<15);
    if(invitation){
      const wish=dailyAdventure(get());
      popup(get().life.pet.name+'的小愿望','<button class="row primary" data-action="'+wish.action+'">'+icon('paw')+wish.ask+'</button><p class="detail">'+wish.hint+'</p>');return;
    }
    const region=touchRegion(pt,d,scale());
    if(region){
      const cue=!guest&&!visiting()&&!toy?touchCue(get()):null;
      if(!stroke(region,pt))return;
      scene.setPointerCapture?.(e.pointerId);
      contact=pressed={id:e.pointerId,kind:'pet',...pt,part:region,since:t,at:t,
        hit:true,force:force(e),durations:{},first:gesture(region,pt),
        tactile:e.pointerType!=='mouse',lastCue:t,cue};
      signal('stroke',pressed.tactile);
      return;
    }
    if(dist(pt,{x:174,y:321})<20){perform('meal');return;}
    if(dist(pt,{x:305,y:222})<23){perform('nap');return;}
    if(toy)return;
    cancelRecall();
    go({x:clamp(pt.x,144,336),y:clamp(pt.y,251,362)});
  };
  function gesture(part,pt){return part==='ear'?(pt.x<d.x?'earL':'earR'):part;}
  function force(e){
    return e.pointerType!=='mouse'&&e.pressure>0&&(e.pointerType==='pen'||e.pressure!==.5)?clamp(e.pressure,0,1):null;
  }
  scene.onpointermove=e=>{
    if(!live()||e.isPrimary===false||pressed&&e.pointerId!==pressed.id)return;
    const pt=pos(e);watch(e,pt);
    if(!pressed)return;
    if(pressed.kind==='throw'){
      d.look=clamp((pt.x-d.x)/34,-1,1);
      pressed.end=dist(pt,pressed)>8?landingPoint(pt):null;return;
    }
    const region=touchRegion(pt,d,scale());
    pressed.hit=!!region;
    if(!region){pressed.pending=null;return;}
    // Keep the latest contact even when a quick swipe ends between frames.
    // The part is resolved by petFrame, including when the finger holds still.
    Object.assign(pressed,pt,{force:force(e),pending:region});
  };
  function release(e,cancel){
    if(pressed?.id!==e.pointerId)return;
    const input=pressed;pressed=null;
    try{scene.releasePointerCapture?.(input.id);}catch{}
    if(input.kind==='throw'){
      d.pose='idle';d.look=0;idleAt=t+9;
      if(cancel)return;
      const pt=pos(e);
      if(dist(input,pt)>8)fetchBall(true,pt);else perform('toy');
    }else{
      let reply=null;
      if(!cancel){
        const dominant=Object.keys(input.durations).sort((a,b)=>input.durations[b]-input.durations[a])[0];
        const cue=input.cue;
        const matched=cue?.returning&&cue.kind===dominant&&input.durations[dominant]>=.32&&
          input.hit&&touchRegion(pos(e),d,scale())&&touchCue(get())?.key===cue.key;
        if(learn(dominant||input.first)&&matched)reply=cue;
      }
      if(contact)contact.release=t;
      if(motion)motion.until=t+.36;
      if(reply&&motion){
        const point={x:input.x,y:input.y};
        motion.done=()=>answerTouch(reply,point);motion.cue=true;
      }
    }
  }
  scene.onpointerleave=()=>{focus=null;};
  scene.onpointerup=e=>release(e,false);
  scene.onpointercancel=scene.onlostpointercapture=e=>release(e,true);
  function petFrame(dt){
    if(!contact)return;
    const touching=contact===pressed&&contact.hit;
    const age=t-contact.since;
    const force=touching?contact.force??clamp(.24+age*2.35,.24,.96):0;
    d.pressure+=(force-d.pressure)*(1-Math.exp(-dt*(touching?16:10)));
    if(touching){
      if(contact.pending&&contact.pending!==contact.part&&t-contact.at>=.06){
        contact.part=contact.pending;contact.at=t;
        if(t-contact.lastCue>=.18){
          signal('brush',contact.tactile);contact.lastCue=t;
        }
      }
      const id=gesture(contact.part,contact);
      contact.durations[id]=(contact.durations[id]||0)+dt;
      const lean=clamp((contact.x-d.x)/19,-1,1);
      d.lean+=(lean-d.lean)*(1-Math.exp(-dt*13));d.look=d.lean;
    }else{d.lean*=Math.exp(-dt*9);d.look=d.lean;}
    if(pressed===contact){
      d.pose=touching||d.pressure>.12?'pet-'+contact.part:'idle';
      motion.until=t+.36;idleAt=t+9;
    }else if(t-contact.release>=.35)contact=null;
  }
  function paintContact(){
    if(!contact?.hit||!d.pressure)return;
    const x=Math.round(contact.x),y=Math.round(contact.y),r=8+Math.round(d.pressure*6);
    p.fillStyle=d.pressure>.55?'#fff5b4':'#fff6dcb0';
    for(const sign of [-1,1]){
      p.fillRect(x+sign*r-1,y-3,3,2);
      p.fillRect(x+sign*(r-3)-1,y-8,2,2);
    }
  }
  // 小满 reacts to the ball and mirrors a raised paw. Walking to the
  // second cushion takes time, even if the player reaches the mat first.
  function drawCompanion(dt){
    const pal=companion,rest=d.pose==='sleep'||target?.x===305&&target.y===226;
    const dest=rest?{x:261,y:226}:{x:d.x<219?298:180,y:280};
    if(quietMotion())Object.assign(pal,dest);
    if(move(pal,dest,dt,86)){
      const gaze=toy?ball.x:d.x;
      pal.dir=gaze>pal.x?'right':'left';
      if(rest&&d.pose==='sleep'){pal.pose='sleep';pal.dir='left';}
      else if(t-pal.tapped<1.5){pal.pose=t-pal.tapped<.4?'bow':'happy';pal.dir='down';}
      else if(motion?.paw){pal.pose='paw';pal.dir='down';pal.lean=-motion.paw.side;}
      else if(toy||aim)pal.pose=toy?.phase==='drop'?'happy':'bow';
      else if(d.pose==='happy'||pressed?.kind==='pet')pal.pose='happy';
      else pal.pose=t%7>5?'sniff':'idle';
      if(pal.pose!=='paw')pal.lean=0;
    }
    pup(p,pal,quietMotion()?0:t+.25,0,1.15);
  }
  function track(){
    const age=round?t-round.start:0,run=round?.run;
    const opponent=guest||friends[0];
    const px=run?startX:round?260:startX;
    let rivalX=run?startX+15:round?220:startX;
    if(run){
      for(const [i,when] of hurdleTimes.entries()){
        const x=startX+(when-age)*111;
        if(x>0&&x<480)for(const y of lanes)drawObstacle(p,'hurdle',x,y,t);
        if(when<=age&&round.judged===i){
          round.judged++;
          if(raceMark(when,round.jump)){
            round.hits++;fx.push({id:'heart',start:t,x:px,y:273-45});
          }else round.miss=t+.36;
        }
      }
      rivalX=startX+7*(round.judged*.72-round.hits);
      $('#placeLabel').textContent='跨栏  '+round.hits+' / 6';
      if(age>11.32){
        round.run=false;const earned=change('race',{hits:round.hits});
        toolsFor();toast(round.hits+' / 6'+(earned===8?'　奖牌 +1 · 饼干 +8':'　再来一场？'),3200);
      }
    }else{
      drawObstacle(p,'flag',317,273,t);drawObstacle(p,'flag',317,336,t);
      if(!round)for(const y of lanes)drawObstacle(p,'hurdle',263,y,t);
      if(round?.hits>=4)drawObstacle(p,'trophy',260,230,t);
    }
    pup(p,{x:px,y:273,dir:run?'right':'down',pose:run?round.miss>t?'sniff':'walk':round?'happy':'idle',pet:dressed(),scarf:get().scarf},t,run?jumpHeight(age-round.jump):0);
    const rivalJump=hurdleTimes.reduce((z,n,i)=>Math.max(z,jumpHeight(age-n+(i===2||i===4?.77:.43))),0);
    pup(p,{id:opponent.id,pet:opponent.breed?opponent:null,x:rivalX,y:336,dir:run?'right':'down',pose:run?'walk':'idle'},t,run?rivalJump:0);
  }
  function frame(dt,night,climate,paused){
    if(!zone)return;
    if(!paused)t+=dt;else dt=0;
    const opts={night,time:t,food,party,blown,wishes:get().life.wishes};
    if(zone==='park'){drawPark(p,{...opts,season:climate.season});track();}
    else{
      if(zone==='home'){
        drawDen(p,{...opts,showBall:false,interior:interior()});
        // Garland above the sofa. Never show the player's collection in a visitor's room.
        if(!visiting()&&get().grow?.keeps){
          const keeps=get().grow.keeps;
          p.fillStyle='#774538';
          for(let x=-53;x<=53;x++)p.fillRect(237+x,163-Math.round(x*x/300),1,2);
          treasures.forEach((item,i)=>{
            if(keeps&(1<<i)){const x=i*18-45;drawItem(p,item,237+x,170-Math.round(x*x/300));}
          });
        }
        if(companion&&!party)drawCompanion(dt);
        else if(guest||party){
          const attendees=party?(guest?[guest,...friends.filter(f=>f.id!==guest.id)].slice(0,3):friends):[guest];
          attendees.forEach((f,i)=>{
            const x=[180,295,240][i],y=[280,281,352][i];
            pup(p,{id:f.id,pet:f.breed?f:null,x,y,dir:i===2?'up':x<240?'right':'left',pose:blown?'happy':Math.sin(t+i)>.75?'sniff':'idle'},t);
          });
        }
        if(dt)petFrame(dt);
      }else{
        const story=visiting()?null:get().story;
        drawCoast(p,{...opts,lit:!!story?.endings,route:beaconRoute(story)});
        mounds.forEach((m,i)=>drawBeachItem(p,'glint',m.x,m.y,t+i));
        if(guest)pup(p,{id:guest.id,pet:guest.breed?guest:null,x:clamp(d.x-40,140,317),y:d.y+12,dir:d.dir,pose:d.pose},t);
        if(digId>=0&&motion)for(let i=0;i<5;i++){
          const a=(t*3+i*.2)%1;p.fillStyle='#be7d4a';p.fillRect(Math.round(d.x-a*19),Math.round(d.y-16*Math.sin(a*Math.PI)),3,2);
        }
      }
      if(target?.cue&&dt&&quietMotion()){
        const fn=target.done;target=null;fn?.();
      }
      if(target&&dt&&move(d,target,dt,target.speed)){
        const fn=target.done;target=null;fn?.();
      }
      if(motion&&t>motion.until){
        const fn=motion.done;motion=null;d.pose='idle';d.dir='down';d.look=d.lean=0;d.pressure=undefined;ambient=false;fn?.();
      }
      if(dt){gaze(dt);idle();}
      const behind=zone==='home'&&!toy&&ball.y<d.y-3&&pressed?.kind!=='throw';
      if(behind)paintBall();
      pup(p,{...d,pet:dressed(),scarf:get().scarf},quietMotion()&&motion?.cue?0:t,0,zone==='home'?scale():1);
      if(zone==='home'){
        if(!behind)paintBall();
        paintPaw();
        paintContact();
        paintRecall();
      }
    }
    if(zone!=='home')precipitation(p,480,520,t,climate.weather);
    fx=fx.filter(a=>t-a.start<(a.id==='wish'?4:1.8));
    for(const a of fx){
      const f=t-a.start;
      if(f<0)continue;
      if(a.id==='confetti'){
        p.fillStyle=['#ffe08a','#fa7460','#86bfd1'][Math.round(a.x)%3];
        p.fillRect(Math.round(a.x+Math.sin(f*9)*5),Math.round(a.y+f*113),3,3);
      }else if(f<(a.id==='wish'?4:1.3)){
        const y=Math.round(a.y-(a.id==='wish'?0:25*f)),x=Math.round(a.x);
        if(a.id==='wish'){
          p.fillStyle='#fff0c8';p.fillRect(x-9,y-7,18,14);p.fillRect(x-2,y+7,3,2);
          p.fillStyle='#886146';p.fillRect(x-4,y-2,2,2);p.fillRect(x+2,y-2,2,2);p.fillRect(x-2,y+2,4,1);
        }else if(a.id==='heart')heart(p,x,y);
        else if(shells.includes(a.id))drawBeachItem(p,a.id,x,y,t);
        else drawItem(p,a.id,x,y);
      }
    }
    const left=Math.round(w/2-240),top=Math.round(h/2-260);
    g.drawImage(c,left,top);
    // Extend the distant scenery in landscape and tall portrait windows.
    if(top>0){
      g.drawImage(c,0,0,480,32,left,0,480,top);
      g.drawImage(c,0,488,480,32,left,top+520,480,top+1);
    }
    if(left>0){
      g.drawImage(c,0,0,32,520,0,top,left,520);
      g.drawImage(c,448,0,32,520,left+480,top,left+1,520);
    }
  }
  function guideActivity(){
    if(zone==='park')return round?.run?'jump':round?'busy':'race';
    if(zone==='coast')return target||d.pose==='dig'?'dig':'';
    if(loading||pressed)return 'busy';
    if(party)return blown?'busy':'party';
    if(aim)return 'aim';
    if(toy)return 'fetch';
    if(motion?.paw?.active)return 'paw:'+motion.paw.round;
    if(motion?.swap)return 'busy';
    if(d.pose==='sleep'||target?.x===305&&target.y===226)return 'sleep';
    return '';
  }
  return {enter,frame,perform,live,size,clearContact,guideActivity,where:()=>zone,refreshFood:()=>{food=meals.state().inBowl;},setGuest:v=>{guest=v;companion=null;if(v)cancelRecall();}};
}
