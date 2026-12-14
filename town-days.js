import {memoryKey} from './town-bond.js?v=snout14';
import {pet,breeds,petName,doorTag,birthdayToday} from './town-life.js?v=snout14';
import {friends} from './town-world.js?v=release10';

export const gifts=['ball','bow','shell'],giftNames=['草地球','蓝缎带','月光贝'];
export const outings=['morning','sea','firefly','rain','snow','party'];
export const labels=['晨光追球','海边寻宝','萤火夜游','雨天踩水','雪地寻宝','小镇派对'];
export const start=[92,135];
const valid=(x,max)=>Number.isInteger(x)&&x>=0&&x<=max;
const num=(x,max=999999)=>valid(x,max)?x:0;
const friendId=v=>doorTag(v)||friends.find(f=>v===f.id)?.id||null;
const list=(xs,n)=>Array.isArray(xs)?xs.slice(0,n):[];
export const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
export const inMeadow=p=>Array.isArray(p)&&p.length===2&&valid(p[0],161)&&p[0]>=23&&valid(p[1],137)&&p[1]>=53;
const validPath=p=>Array.isArray(p)&&p.length===3&&p.every((v,i)=>inMeadow(v)&&distance(v,i?p[i-1]:start)>=25);
export const preset=i=>[
  [[39,106],[81,62],[146,93]],[[147,117],[106,64],[37,81]],[[53,63],[38,125],[143,68]],
  [[130,76],[43,81],[125,122]],[[34,97],[137,112],[115,57]],[[132,130],[148,62],[61,86]]
][i%6].map(v=>v.slice());
export function todayWalk(s,weather,date=new Date()){
  if(birthdayToday(s,date))return 5;
  if(weather.rain)return 3;
  if(weather.weather==='飘雪')return 4;
  const h=date.getHours();
  return h<6||h>=18?2:h<12?0:1;
}
// Each link contains just three game-space stops and a public dog. Return
// invitations reference an outgoing drawing, never an address or a GPS point.
function drawing(x){
  if(!doorTag(x?.id)||!validPath(x.path)||!valid(x.gift,2)||x.reply!=null&&!doorTag(x.reply))return null;
  return {id:x.id,path:x.path.map(p=>p.slice()),gift:x.gift,reply:x.reply||null};
}
function guest(x){
  const nose=drawing(x?.nose);
  if(!nose||!doorTag(x.tag)||!breeds.includes(x.dog?.breed)||!petName(x.dog.name))return null;
  return {type:'guest',dog:pet(x.dog),tag:x.tag,nose};
}
export function noseLink(s,route){
  const x=guest({dog:{...s.life.pet,scarf:s.scarf},tag:s.door,nose:route});
  if(!x)return '';
  return '#nose='+btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(x))))
    .replaceAll('+','-').replaceAll('/','_').replaceAll('=','');
}
export function parseNose(hash){
  const hit=typeof hash==='string'&&hash.match(/^#nose=([A-Za-z0-9_-]{1,880})$/);
  if(!hit)return null;
  try{
    const bytes=Uint8Array.from(atob(hit[1].replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
    return guest(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes)));
  }catch{return null;}
}
function slot(x){
  const y=x?.year;
  const year={chapter:num(y?.chapter,11),step:num(y?.step,2),choices:num(y?.choices,4095),
    route:num(y?.route,1),who:friendId(y?.who)};
  const pals=[];
  for(const p of list(x?.pals,15)){
    const who=friendId(p?.who);
    if(who&&!pals.some(f=>f.who===who))pals.push({who,finds:num(p.finds),walks:num(p.walks),gifts:num(p.gifts,7),day:num(p.day)});
  }
  return {owner:x.owner,year,pals,runs:num(x.runs),last:guest(x.last),out:list(x.out,6).map(drawing).filter(Boolean),
    seen:list(x.seen,32).filter(doorTag),log:list(x.log,6).filter(v=>friendId(v?.who)&&valid(v.item,9))
      .map(v=>({who:v.who,item:v.item,day:num(v.day)}))};
}
export function readDays(raw){
  const slots=[];
  for(const x of list(raw,6)){
    if(typeof x?.owner==='string'&&/^[a-f0-9]{8}$/.test(x.owner)&&!slots.some(k=>k.owner===x.owner))slots.push(slot(x));
  }
  return slots;
}
export function myDays(s){
  const owner=memoryKey(s.life);
  return s.days?.find(x=>x.owner===owner)||slot({owner});
}
export function partners(s,d=myDays(s)){
  const all=s.post.filter(p=>p.tag).map(p=>({who:p.tag,dog:p.dog,rounds:p.team.rounds,entry:p}));
  all.push(...friends.map(f=>({who:f.id,dog:{name:f.name,breed:f.id,scarf:f.id},rounds:0})));
  for(const f of all){
    f.memory=d.pals.find(p=>p.who===f.who);
    f.score=(f.memory?.finds||0)*2+(f.memory?.walks||0)+f.rounds;
  }
  return all.sort((a,b)=>b.score-a.score);
}
export function forgetScent(s,who){
  if(!doorTag(who))return;
  for(const d of s.days){
    if(d.last?.tag===who)d.last=null;
    if(d.year.who===who)d.year.who=null;
    d.log=d.log.filter(v=>v.who!==who);
    d.pals=d.pals.filter(p=>p.who!==who);
  }
}
function remember(d,s,who,item){
  const m=d.pals.find(p=>p.who===who)||{who,finds:0,walks:0,gifts:0};
  if(item<3){m.finds=Math.min(m.finds+1,999999);m.gifts|=1<<item;}
  else m.walks=Math.min(m.walks+1,999999);
  m.day=s.day;
  d.pals=[m,...d.pals.filter(p=>p!==m)].slice(0,15);
  d.log.unshift({who,item,day:s.day});d.log.length=Math.min(6,d.log.length);
  d.runs=(d.runs+1)%1000000;
}
export function daysAction(s,a,postAction,decor){
  if(a.away)return;
  const d=myDays(s);
  if(a.owner!==d.owner||a.turn!==d.runs)return;
  const y=d.year,partner=partners(s,d).find(f=>f.who===a.who);
  if(a.type==='hideScent'){
    const path=drawing(a.route);
    if(!path||!doorTag(s.door)||d.out.some(p=>p.id===path.id)||path.reply&&path.reply!==d.last?.nose.id)return;
    d.out=[path,...d.out].slice(0,6);
  }else if(a.type==='findScent'){
    if(a.hits!==3)return;
    if(a.entry){
      const x=guest(a.entry);
      if(!x||!doorTag(s.door)||x.tag===s.door||x.nose.reply&&!d.out.some(o=>o.id===x.nose.reply))return;
      if(d.seen.includes(x.nose.id))return 'again';
      if(!postAction(s,{type:'filePost',entry:x},decor))return;
      d.last=x;d.seen=[x.nose.id,...d.seen].slice(0,32);
      remember(d,s,x.tag,x.nose.gift);
    }else{
      if(!partner||partner.entry||!valid(a.gift,2))return;
      remember(d,s,a.who,a.gift);
    }
  }else if(a.type==='walkWin'){
    if(!partner||!valid(a.kind,5)||a.hits!==3)return;
    remember(d,s,a.who,a.kind+3);
  }else if(a.type==='yearTurn'){
    if(!partner||y.chapter!==a.chapter||y.step!==a.step)return;
    if((y.step||y.chapter)&&y.who&&partners(s,d).some(f=>f.who===y.who)&&a.who!==y.who)return;
    if(y.step===0){
      if(!valid(a.choice,1))return;
      if(!y.chapter)y.route=num(s.grow.route,1);
      y.choices=(y.choices&~(1<<y.chapter))|(a.choice<<y.chapter);y.step=1;
    }else if(y.step===1){
      if(a.hits!==3)return;
      remember(d,s,a.who,9);y.step=2;
    }else if(y.chapter<11){y.chapter++;y.step=0;}
    else return;
    y.who=a.who;
  }else return;
  s.days=[d,...s.days.filter(x=>x.owner!==d.owner)].slice(0,6);
  return true;
}
