import {pet,petName,breeds,doorTag} from './town-life.js?v=hearth12';

const bounded=(n,max)=>Number.isInteger(n)&&n>=0&&n<=max?n:0;
const valid=(n,max)=>Number.isInteger(n)&&n>=0&&n<=max;
export const treasures=['daisy','acorn','ball','bow','bell','shell'];
export const souvenirs=['小雏菊','双子橡果','草地球','蓝缎带','小铜铃','月光贝'];
export const themes=['一起采花','捡橡果','球滚到哪儿了'];
export const returning=['种下小花','埋好橡果','送球回窝'];
export const trails=[[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]];
export const countBits=n=>[1,2,4,8,16,32].filter(b=>n&b).length;
export const bond=n=>n>=8?'形影不离':n>=4?'老搭档':n>=2?'好朋友':n?'玩伴':'初次搭档';
export const randomTag=()=>Array.from(crypto.getRandomValues(new Uint8Array(8)),n=>n.toString(16).padStart(2,'0')).join('');

// Links carry a cosmetic two-dog challenge, never the town, its wallet or a user ID.
// Local tickets match a returning card to the correct job. They are not authentication.
function ticket(x){
  if(!doorTag(x?.id)||!valid(x.theme,2)||!valid(x.pattern,5))return null;
  return {id:x.id,theme:x.theme,pattern:x.pattern,to:doorTag(x.to)};
}
export function teamLink(s,job,reply=false){
  const task=ticket(job);
  if(!task||!doorTag(s.door)||reply&&!task.to)return '';
  const dog=pet({...s.life.pet,scarf:s.scarf});
  const data={dog,tag:s.door,id:task.id,theme:task.theme,pattern:task.pattern,reply};
  // Target stays local on the sender. A reply is addressed to its original sender.
  if(reply)data.to=task.to;
  return '#team='+btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(data))))
    .replaceAll('+','-').replaceAll('/','_').replaceAll('=','');
}
export function parseTeam(hash){
  const m=typeof hash==='string'&&hash.match(/^#team=([A-Za-z0-9_-]{1,780})$/);
  if(!m)return null;
  try{
    const x=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(m[1].replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0))));
    const job=ticket(x);
    if(!job||!doorTag(x.tag)||!petName(x.dog?.name)||!breeds.includes(x.dog.breed)||
      typeof x.reply!=='boolean'||x.reply!==!!job.to)return null;
    return {type:'guest',dog:pet(x.dog),tag:x.tag,job,reply:x.reply};
  }catch{return null;}
}
export function readTeam(raw){
  const pending=ticket(raw?.pending),last=ticket(raw?.last);
  const planted=[0,1,2].map(i=>bounded(raw?.planted?.[i],9999999));
  const history=Array.isArray(raw?.history)?raw.history.slice(0,12).filter(doorTag):[];
  return {rounds:bounded(raw?.rounds,999999),pairs:bounded(raw?.pairs,7),planted,pending,last,history};
}
export function readGrowth(raw){
  const ends=bounded(raw?.ends,3),route=bounded(raw?.route,1);
  const chapter=raw?.chapter===6&&(ends&(1<<route))?6:bounded(raw?.chapter,5);
  const jobs=[],ids=new Set();
  for(const x of Array.isArray(raw?.jobs)?raw.jobs.slice(0,12):[]){
    const j=ticket(x);
    if(!j||ids.has(j.id))continue;
    jobs.push(j);ids.add(j.id);
  }
  return {chapter,step:chapter===6?0:bounded(raw?.step,2),route,ends,
    path:bounded(raw?.path,1),high:ends?6:Math.min(6,chapter+(raw?.step===2?1:0)),
    runs:bounded(raw?.runs,9999999),day:bounded(raw?.day,9999999),mask:bounded(raw?.mask,7),
    paws:raw?.paws===undefined?countBits(bounded(raw?.mask,7))%3:bounded(raw.paws,2),keeps:bounded(raw?.keeps,63),perfect:bounded(raw?.perfect,63),jobs};
}
const sameJob=(a,b)=>a&&b&&a.id===b.id&&a.pattern===b.pattern&&a.theme===b.theme;
export function checkTeam(s,entry){
  if(!ticket(entry?.job)||!doorTag(entry.tag))return 'invalid';
  if(s.door===entry.tag)return 'self';
  const p=s.post.find(p=>p.tag===entry.tag);
  if(!entry.reply){
    if(sameJob(p?.team?.last,entry.job))return 'again';
    return p?.team?.history.includes(entry.job.id)?'closed':'join';
  }
  if(entry.job.to!==s.door||!s.door)return 'other';
  const open=s.grow.jobs.find(j=>sameJob(j,entry.job));
  if(!open)return 'closed';
  return open.to&&entry.tag!==open.to?'other':'return';
}
export const todayMask=s=>s.day===s.grow.day?s.grow.mask:0;
// Three relaxed rounds, any order, with a different lead activity every morning.
export function daily(s){
  const mask=todayMask(s),offset=s.day%3;
  return [0,1,2].map(i=>({i:(i+offset)%3,done:!!(mask&(1<<((i+offset)%3)))}));
}
function plant(team,theme,day){
  team.pairs|=1<<theme;
  if(!team.planted[theme])team.planted[theme]=day;
}
export function gardenStage(p,day,i){
  return (p?.team?.pairs&(1<<i))?(day>p.team.planted[i]?2:1):0;
}
export function growthAction(s,a,postAction,decor){
  const g=s.grow;
  if(a.away||!g)return;
  if(a.type==='teamAccept'){
    const {entry}=a,kind=checkTeam(s,entry);
    if(!s.door||!['join','return'].includes(kind))return;
    if(!postAction(s,{type:'filePost',entry:{dog:entry.dog,tag:entry.tag,type:'guest'}},decor))return;
    const p=s.post[0],job=ticket(entry.job);
    if(kind==='join')p.team.pending={...job,to:p.tag};
    else{
      const open=g.jobs.find(j=>j.id===job.id);
      if(!open.to)p.team.rounds=Math.min(p.team.rounds+1,999999);
      g.jobs=g.jobs.filter(j=>j.id!==job.id);
      plant(p.team,job.theme,s.day);
      // Only a joint photo, never spendable rewards, comes from an incoming link.
    }
    return kind;
  }
  if(a.type==='growthPage'){
    if(a.chapter!==g.chapter||a.step!==g.step)return;
    if(g.chapter===6){
      if(a.restart!==true)return;
      g.chapter=0;g.step=0;g.path=0;g.route=0;return true;
    }
    if(!g.step){
      if(!valid(a.choice,1))return;
      if(g.chapter===0)g.route=a.choice;
      if(g.chapter===3)g.path=a.choice;
      g.step=1;return true;
    }
    if(g.step!==2)return;
    g.step=0;g.chapter++;
    if(g.chapter===6)g.ends|=1<<g.route;
    return true;
  }
  if(a.type!=='growthWin'||a.turn!==g.runs||a.hits!==3||!valid(a.misses,99999)||g.runs>=9999999)return;
  const story=a.kind==='story',reply=a.kind==='reply',team=a.kind==='team'||reply;
  if(!story&&!team&&a.kind!=='daily')return;
  if(story&&(a.chapter!==g.chapter||g.step!==1||g.chapter===6))return;
  const p=team&&a.entry?s.post.find(e=>e===a.entry||e.tag&&e.tag===a.entry.tag):null;
  if(team&&(a.entry&&!p||!valid(a.theme,2)||!valid(a.pattern,5)))return;
  if(reply&&(!p?.tag||!sameJob(p.team.pending,a.job)||a.theme!==a.job.theme||a.pattern!==a.job.pattern))return;
  if(a.kind==='team'&&(!doorTag(a.id)||g.jobs.some(j=>j.id===a.id)))return;
  const index=story?[-1,1,2,0,1,-1][g.chapter]:team?0:a.index;
  if(!story&&!valid(index,2))return;
  const mask=todayMask(s),first=index>=0&&!(mask&(1<<index));
  g.day=s.day;g.mask=first?mask|(1<<index):mask;g.runs++;
  let prize=-1;
  if(first)g.paws=(g.paws+1)%3;
  if(first&&!g.paws){
    const start=s.day%6;
    prize=Array.from({length:6},(_,i)=>(i+start)%6).find(i=>!(g.keeps&(1<<i)))??start;
    g.keeps|=1<<prize;
  }
  const coins=first?3:0;
  s.bones+=coins;
  if(story){
    g.step=2;g.high=Math.max(g.high,g.chapter+1);
    if(!a.misses)g.perfect|=1<<g.chapter;
  }
  if(team){
    if(p)p.team.rounds=Math.min(p.team.rounds+1,999999);
    if(reply){
      p.team.last=p.team.pending;p.team.pending=null;
      p.team.history=[a.job.id,...p.team.history].slice(0,12);
      plant(p.team,a.theme,s.day);
    }else{
      const job={id:a.id,theme:a.theme,pattern:a.pattern,to:p?.tag||null};
      g.jobs=[job,...g.jobs].slice(0,12);
    }
  }
  return {coins,prize,perfect:!a.misses};
}
