import {memoryKey} from './town-bond.js?v=snout14';
import {pierBoard,pierReplay,pierWon} from './town-pier.js?v=tide33';

// A chapter is committed only by finishing the chosen activity. The reply
// remains open across reloads until the player turns the page.
const bits=v=>v===0||v===1;
const count=(v,n=9999999)=>Number.isInteger(v)&&v>=0&&v<=n?v:0;
export function readBay(raw,unlocked=false){
  const path=unlocked&&typeof raw?.path==='string'&&/^[01]{0,6}$/.test(raw.path)?raw.path:'';
  const reply=!!path&&raw?.reply===true;
  const endings=[true,false].map((quiet,i)=>{
    const seen=raw?.endings?.[i];
    if(path.length===6&&quietEnding(path)===quiet)return path;
    return unlocked&&typeof seen==='string'&&/^[01]{6}$/.test(seen)&&quietEnding(seen)===quiet?seen:'';
  });
  const best=Array.from({length:12},(_,i)=>count(raw?.best?.[i],200));
  const mask=best.reduce((m,n,i)=>n?m|(1<<i):m,0);
  const draft=raw?.draft;
  return {path,reply,endings,plan:unlocked&&!reply&&path.length<6&&bits(raw?.plan)?raw.plan:-1,
    best,stars:count(raw?.stars,4095)&mask,stamp:count(raw?.stamp),days:count(raw?.days),turn:count(raw?.turn,1e12),
    draft:typeof draft?.id==='string'&&/^[0-9a-z:-]{1,72}$/.test(draft.id)&&typeof draft.moves==='string'&&/^[0-7]{1,199}$/.test(draft.moves)?
      {id:draft.id,moves:draft.moves}:null};
}
export function quietEnding(path){
  const quiet=path.split('0').length-1;
  return quiet*2>path.length||quiet*2===path.length&&path.endsWith('0');
}
export const pierChapters={0:0,2:1,6:2};
const activities=[
  [['nap','napRun','在门槛陪它睡'],['ball','toyRun','把球滚到门外']],
  [['found','hide:2','去车站找阿松'],['race','park','追上送信的车']],
  [['pier','pier','走背风的栈桥'],['pier','pier','穿过浮桥']],
  [['paw','fiveRun','轻轻碰爪'],['lights','glow','给它引一盏灯']],
  [['pier','pier','让小满带路'],['pier','pier','一起送信上塔']],
  [['nap','napRun','给它留一半毯子'],['paw','fiveRun','约好敲门的暗号']]
];
export function duty(s,plan=s.story.bay.plan){
  const p=s.story.bay;
  if(!s.story.endings||p.reply||!bits(plan)||p.path.length>=6)return null;
  const [event,action,label]=activities[p.path.length][plan];
  return {event,action,label};
}
function complete(s){
  const b=s.story.bay;
  b.path+=b.plan;b.plan=-1;b.reply=true;
  let reward=b.endings.some(Boolean)?0:3;
  if(b.path.length===6){
    const i=quietEnding(b.path)?0:1;
    reward=b.endings[i]?0:10;
    b.endings[i]=b.path;
  }
  s.bones+=reward;return reward;
}
export function noticeKeeper(s,a){
  const q=duty(s);
  if(!q||a.away||q.event==='pier')return;
  const event=a.type==='learn'?a.gesture:a.type;
  if(event===q.event&&(event!=='found'||a.id==='bear'))complete(s);
}
export function bayAction(s,a){
  const p=s.story.bay;
  if(!s.story.endings||a.away||a.path!==p.path||a.owner!==memoryKey(s.life)||a.turn!==p.turn)return;
  if(a.type==='bayPlan'&&duty(s,a.choice)&&bits(a.choice)){
    p.plan=a.choice;p.turn++;return true;
  }
  if(a.type==='bayAgain'&&p.path.length===6&&!p.reply){
    p.path='';p.plan=-1;p.turn++;return true;
  }
  if(a.type==='bayNext'&&p.reply){
    p.reply=false;p.turn++;return true;
  }
}
export const boardNames=['两面小旗','背风港','雾中灯塔','潮痕','浮木岛','最后一班船','小满的回信','候鸟礁','双月湾','回声岬','星沙屿','守夜人'];
export const starCount=b=>b.stars.toString(2).split('1').length-1;
export const roster=[['福宝','puff'],['麦麦','corgi'],['阿松','bear'],['小满','puff']];
export function mission(s,kind,index=0){
  const p=s.story,b=p.bay,owner=memoryKey(s.life);
  let level,variant=0,pal=2,context='';
  if(kind==='first'){
    if(p.ready||!Object.hasOwn(pierChapters,p.chapter))return;
    level=pierChapters[p.chapter];pal=p.chapter?p.route:2;variant=p.chapter?p.route:0;
    context=p.chapter+'-'+p.route;
  }else if(kind==='keeper'){
    const n=b.path.length;
    if(duty(s)?.event!=='pier')return;
    level=(n===2?3:5)+b.plan;
    // The dog's earlier memory changes who leads and which shore is open.
    variant=(b.path[0]==='1'?1:0)+(b.path[1]==='1'?2:0)+(n===4&&b.path[3]==='0'?4:0);
    context=b.path+'-'+b.plan;pal=3;
  }else if(kind==='daily'){
    level=(s.day*5+1)%12;variant=Math.floor(s.day/12)%8;
    pal=s.day%(p.endings?4:3);context=String(s.day);
  }else if(kind==='practice'&&Number.isInteger(index)&&index>=0&&index<12){
    level=index;pal=p.endings?3:level%3;
  }else return;
  const id=[kind,level,variant,context,owner].join(':');
  const board=pierBoard(level,variant);
  let moves=b.draft?.id===id?Array.from(b.draft.moves,Number):[];
  const state=pierReplay(board,moves);
  if(!state||pierWon(board,state))moves=[];
  return {kind,index:level,variant,board,id,owner,turn:b.turn,pal,moves};
}
// Replaying a bounded trace in the save reducer means an old dialog or a
// claimed score alone can never award a star, finish a chapter, or pay twice.
export function pierAction(s,a){
  if(a.away||a.turn!==s.story.bay.turn||!Array.isArray(a.moves)||a.moves.length>200)return;
  const m=mission(s,a.kind,a.index);
  if(!m||m.id!==a.id||m.owner!==a.owner)return;
  const state=pierReplay(m.board,a.moves);
  if(!state)return;
  const p=s.story,b=p.bay,n=a.moves.length;
  const won=pierWon(m.board,state);
  if(!won&&n>=200)return;
  b.turn++;
  b.draft=!won&&n?{id:m.id,moves:a.moves.join('')}:null;
  if(!won)return {won:false};
  const earlier=b.best[m.index],firstStar=state.star&&!(b.stars&(1<<m.index));
  const daily=m.kind==='daily'&&b.stamp<s.day;
  const bonus=(firstStar?2:0)+(daily?4:0);
  b.best[m.index]=earlier?Math.min(earlier,n):n;
  if(firstStar)b.stars|=1<<m.index;
  if(daily){b.stamp=s.day;b.days++;}
  s.bones+=bonus;
  const keeperBonus=m.kind==='keeper'?complete(s):0;
  if(m.kind==='first'&&p.chapter!==6){p.ready=true;p.high=Math.max(p.high,p.chapter+1);}
  return {won:true,firstStar,daily,bonus:bonus+keeperBonus,best:b.best[m.index],record:!earlier||n<earlier};
}
export const homePath=b=>b?.endings?.includes(b.path)&&b.path?b.path:b?.endings?.find(Boolean)||'';
export const keeperSpot=b=>homePath(b)?{x:315,y:252}:{x:348,y:259};
