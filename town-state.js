import {windAction} from './town-wind.js?v=wind41';
import {echoAction} from './town-scent-path.js?v=wind41';
import {beds,slots,spots,friends,spawn,landing} from './town-world.js?v=release10';
import {restoreLife,livingAction,remember,doorTag} from './town-life.js?v=snout14';

import {readRail,railAction,observeRail} from './town-rail.js?v=run28';
import {readStory,storyAction,observe} from './town-story.js?v=wind41';
import {readHeart,rememberHeart} from './town-heart.js?v=run28';
import {readNeighbors,neighborAction,observeNeighbors} from './town-neighbors.js?v=hearth12';
import {readInterior,furnishAction} from './town-furnish.js?v=snout14';
import {readDays,daysAction,forgetScent} from './town-days.js?v=snout14';
import {readPost,postAction} from './town-post.js?v=snout14';
import {readGrowth,growthAction} from './town-growing.js?v=snout14';
export const key='dog-afternoon.town.v1';
export const crops={carrot:[25,3],daisy:[60,5],pumpkin:[120,8]};
export const decor={planter:6,duck:9,mat:12,lamp:15,kennel:22,windmill:32};
export const finds=['pinecone','shell','feather','ball','acorn','button','bell','bow','bone'];
export const names={carrot:'胡萝卜',pumpkin:'金南瓜',daisy:'雏菊',pinecone:'松果',shell:'贝壳',feather:'羽毛',
  ball:'网球',acorn:'橡果',button:'旧纽扣',bell:'铜铃',bow:'蝴蝶结',bone:'化石骨',
  kennel:'小木屋',lamp:'庭院灯',mat:'野餐垫',planter:'花箱',duck:'小黄鸭',windmill:'风车'};
export const tasks={dig:'闻一闻，挖出宝物',pick:'收获一株作物',gift:'给邻居送礼',room:'回家陪哈娜'};
export const scarves={hana:'枫叶红',puff:'晴空蓝',corgi:'苔藓绿',bear:'蜂蜜金'};
export const scarfReady=(s,id)=>id==='hana'||(own(s.bonds,id)&&s.bonds[id]>=4);
const items=[...Object.keys(crops),...finds], own=(obj,k)=>Object.hasOwn(obj,k);
const count=v=>Number.isSafeInteger(v)&&v>0?Math.min(v,99999999):0;
const table=(ids,fn)=>Object.fromEntries(ids.map(k=>[k,fn(k)]));
export function today(t){
  const d=new Date(t);
  return Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/86400000;
}
function resetDay(s,day){
  s.day=day;s.done={};s.given={};s.met={};s.games={};s.visits++;
}
export function fresh(t){
  const s={pos:{...spawn},door:null,heart:readHeart(),neighbors:readNeighbors(),interior:readInterior(),post:[],days:[],
    life:restoreLife(),grow:readGrowth(),story:readStory(),visits:0,bones:8,scarf:'hana',bag:table(items,()=>0),collection:[],plots:beds.map(()=>null),
    bonds:table(friends.map(f=>f.id),()=>0),owned:[],yard:slots.map(()=>null),buddy:null,dug:0,lanes:[0,0,0]};
  s.plots[0]={id:'carrot',ready:t,watered:true};
  s.plots[2]={id:'pumpkin',ready:t+52000,watered:false};
  s.plots[4]={id:'daisy',ready:t,watered:true};
  resetDay(s,today(t));
  return s;
}
export function readTown(raw,t){
  if(!raw||typeof raw!=='object'||!Array.isArray(raw.plots))return fresh(t);
  const s=fresh(t);
  s.life=restoreLife(raw.life);
  s.story=readStory(raw.story);
  if(raw.rail)s.rail=readRail(raw.rail);
  s.grow=readGrowth(raw.grow);
  s.door=doorTag(raw.door);
  s.heart=readHeart(raw.heart);
  s.neighbors=readNeighbors(raw.neighbors);
  s.interior=readInterior(raw.interior);
  s.post=readPost(raw.post,decor);
  s.days=readDays(raw.days);
  if(Number.isFinite(raw.pos?.x)&&Number.isFinite(raw.pos?.y))s.pos=landing(raw.pos);
  s.bones=count(raw.bones);s.dug=count(raw.dug);s.visits=count(raw.visits)||1;
  s.lanes=s.lanes.map((_,i)=>count(raw.lanes?.[i]));
  s.day=count(raw.day)||today(t);
  s.bag=table(items,k=>count(raw.bag?.[k]));
  s.collection=finds.filter(k=>raw.collection?.includes?.(k)||s.bag[k]);
  s.owned=Object.keys(decor).filter(k=>raw.owned?.includes?.(k));
  s.plots=beds.map((_,i)=>{
    const p=raw.plots[i];
    return typeof p?.id==='string'&&own(crops,p.id)&&Number.isFinite(p.ready)?
      {id:p.id,ready:Math.min(t+crops[p.id][0]*1000,p.ready),watered:!!p.watered}:null;
  });
  const used=new Set();
  s.yard=slots.map((_,i)=>{
    const id=raw.yard?.[i];
    if(!s.owned.includes(id)||used.has(id))return null;
    used.add(id);return id;
  });
  for(const {id} of friends){
    s.bonds[id]=Math.min(10,count(raw.bonds?.[id]));
    if(raw.given?.[id]===true)s.given[id]=true;
    if(raw.met?.[id]===true)s.met[id]=true;
    if(raw.games?.[id]===true)s.games[id]=true;
    if(raw.buddy===id&&s.bonds[id]>=2)s.buddy=id;
  }
  for(const k of Object.keys(tasks))if(raw.done?.[k]===true)s.done[k]=true;
  if(typeof raw.scarf==='string'&&scarfReady(s,raw.scarf))s.scarf=raw.scarf;
  if(today(t)>s.day)resetDay(s,today(t));
  return s;
}
export function stage(p,t){
  if(!p)return -1;
  if(p.ready<=t)return 2;
  return p.watered||p.ready-t<=crops[p.id][0]*730?1:0;
}
export function activeSpots(s){
  return s.lanes.map((n,i)=>(n*3+i)%spots.length);
}
export function wish(s,f){
  return s.visits===1?f.likes:Object.keys(crops)[(s.day+friends.findIndex(v=>v.id===f.id))%3];
}
export function complete(s,id){
  if(!own(tasks,id)||s.done[id])return 0;
  s.done[id]=true;
  const bonus=Object.keys(tasks).every(k=>s.done[k])?12:2;
  s.bones+=bonus;
  return bonus;
}
// Every action rechecks its preconditions against the latest save, even when
// the panel or the walking animation started on a different day.
export function act(s,a,t){
  const result=apply(s,a,t);
  if(result){
    remember(s,a.type,a);
    if(!a.away){
      observe(s,a);
      observeRail(s,a);
      observeNeighbors(s,a,t,result);
      rememberHeart(s,a,t,result);
    }
  }
  return result;
}
function apply(s,a,t){
  const {id,i}=a;
  const f=friends.find(f=>f.id===id);
  if(today(t)>s.day)resetDay(s,today(t));
  switch(a.type){
    case 'windWalk':case 'windFind':case 'windAnswer':return windAction(s,a);
    case 'echoWalk':case 'echoFind':case 'echoAnswer':case 'echoKeep':return echoAction(s,a);
    case 'sprint':case 'railStart':case 'railWin':case 'railTurn':case 'railAgain':return railAction(s,a);
    case 'hideScent':case 'findScent':case 'walkWin':case 'yearTurn':return daysAction(s,a,postAction,decor);
    case 'growthPage':case 'growthWin':case 'teamAccept':return growthAction(s,a,postAction,decor);
    case 'openDoor':
      if(!s.door&&doorTag(a.tag)){s.door=a.tag;return true;}
      return;
    case 'forgetPost':{
      const ok=postAction(s,a,decor);
      if(ok)forgetScent(s,a.entry.tag);
      return ok;
    }
    case 'filePost':case 'relayWin':return postAction(s,a,decor);
    case 'neighborChoose0':case 'neighborChoose1':case 'neighborFinish':case 'neighborChat':
      if(!a.away)return neighborAction(s,a,t);
      return;
    case 'furnish':{
      if(a.away||id!=='save')return;
      const result=furnishAction(s,a);
      if(result?.ok)return result;
      return;
    }
    case 'bayAgain':case 'bayPlan':case 'bayNext':case 'pierMove':case 'restLights':case 'lights':case 'bell':case 'storyTurn':case 'otherRoute':
      return storyAction(s,a);
    case 'wear':
      if(!scarfReady(s,id))return;
      s.scarf=id;return 'bow';
    case 'dig': {
      if(!activeSpots(s).includes(i)||a.turn!==s.dug)return;
      // Rotate a queue of discoveries. Digging always produces a new scent.
      const k=finds[(s.dug*5+s.day)%finds.length];
      s.dug++;s.lanes[i%3]++;s.bag[k]++;s.bones+=s.buddy?3:2;
      if(!s.collection.includes(k)){
        s.collection.push(k);
        if(s.collection.length===finds.length)s.bones+=20;
      }
      if(!a.away&&s.story.chapter===2&&!s.story.route&&!s.story.ready&&k!=='button'){
        s.bag.button++;
        if(!s.collection.includes('button')){
          s.collection.push('button');
          if(s.collection.length===finds.length)s.bones+=20;
        }
      }
      complete(s,'dig');return k;
    }
    case 'plant':
      if(!Number.isInteger(i)||!beds[i]||s.plots[i]||!own(crops,id))return;
      s.plots[i]={id,ready:t+crops[id][0]*1000,watered:false};return id;
    case 'water': {
      const p=s.plots[i];
      if(!p||p.watered||p.ready<=t)return;
      p.ready=t+Math.ceil((p.ready-t)/2);p.watered=true;return 'can';
    }
    case 'pick': {
      const p=s.plots[i];if(!p||p.ready>t)return;
      s.plots[i]=null;s.bag[p.id]++;complete(s,'pick');return p.id;
    }
    case 'sell':
      if(!own(crops,id)||!s.bag[id])return;
      s.bag[id]--;s.bones+=crops[id][1];return 'biscuit';
    case 'buy':
      if(!own(decor,id)||s.owned.includes(id)||s.bones<decor[id])return;
      s.owned.push(id);s.bones-=decor[id];return id;
    case 'place':
      if(!Number.isInteger(i)||!slots[i]||!(s.owned.includes(id)||id===null))return;
      if(id&&s.yard.includes(id))s.yard[s.yard.indexOf(id)]=s.yard[i];
      s.yard[i]=id;return id||'bag';
    case 'greet':
      if(!f||s.met[id])return;
      s.met[id]=true;s.bonds[id]=Math.min(10,s.bonds[id]+1);return 'heart';
    case 'fetch':
      if(!f||s.games[id])return;
      s.games[id]=true;s.bonds[id]=Math.min(10,s.bonds[id]+1);s.bones+=3;return 'ball';
    case 'gift':
      if(!f||s.given[id]||a.item!==wish(s,f)||!s.bag[a.item])return;
      s.given[id]=true;s.bag[a.item]--;s.bonds[id]=Math.min(10,s.bonds[id]+2);
      s.bones+=5;complete(s,'gift');return 'heart';
    case 'walk':
      if(!f||s.bonds[id]<2)return;
      s.buddy=s.buddy===id?null:id;return 'paw';
    case 'room':return complete(s,'room')||undefined;
    default:return livingAction(s,a,new Date(t));
  }
}
