import {readTown,key as townKey} from './town-state.js?v=whistle26';
import {STORAGE_KEY as careKey} from './care.js?v=match-1';

const MAX_BYTES=60000, dogIds=['sheepdog','town_pet'];
const activities=['stroke','sniff','grip','paw','rope','roll','nap','challenge'];
const zones=['pet','ear','chin','cheek','back','chest'];
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const number=(v,fallback,min=0,max=Number.MAX_SAFE_INTEGER)=>
  typeof v==='number'&&Number.isFinite(v)?Math.max(min,Math.min(max,v)):fallback;
const count=(v,max=1e9)=>Math.floor(number(v,0,0,max));
const stamp=(v,fallback)=>number(v,fallback);
function fail(code){const error=new Error(code);error.code=code;throw error;}
function clock(now){
  if(!Number.isFinite(now)||now<0||!Number.isFinite(+new Date(now)))fail('INVALID_TIME');
  const start=new Date(now);start.setHours(0,0,0,0);
  const end=new Date(now);end.setHours(23,59,59,999);
  return {start:+start,end:+end};
}
function parse(text){
  if(typeof text!=='string')fail('INVALID_SAVE');
  if(new TextEncoder().encode(text).length>MAX_BYTES)fail('SAVE_TOO_LARGE');
  try{return JSON.parse(text);}catch{fail('INVALID_SAVE');}
}
function town(raw,now){
  if(!object(raw)||!Array.isArray(raw.plots))fail('INVALID_SAVE');
  let state;
  try{state=readTown(raw,now);}catch{fail('INVALID_SAVE');}
  const l=state.life;
  // Explicit lists keep future local/device fields out of portable saves.
  return {pos:state.pos,days:state.days,grow:state.grow,story:state.story,...(state.rail?{rail:state.rail}:{}),heart:state.heart,neighbors:state.neighbors,
    interior:state.interior,post:state.post,door:state.door,life:{pet:l.pet,memoryId:l.memoryId,habits:l.habits,cards:l.cards,wishes:l.wishes,wishDay:l.wishDay,
    crown:l.crown,birthday:l.birthday,shells:l.shells,excavated:l.excavated,best:l.best,
    ribbons:l.ribbons,parties:l.parties,partyDay:l.partyDay,raceDay:l.raceDay,visitDay:l.visitDay,
    seekDay:l.seekDay,seekWins:l.seekWins},
    visits:state.visits,bones:state.bones,scarf:state.scarf,bag:state.bag,
    collection:state.collection,plots:state.plots,bonds:state.bonds,owned:state.owned,
    yard:state.yard,buddy:state.buddy,dug:state.dug,lanes:state.lanes,day:state.day,
    done:state.done,given:state.given,met:state.met,games:state.games};
}
function life(raw,dayStart){
  if(!object(raw))return undefined;
  const day=typeof raw.day==='string'&&/^\d{4}-\d{1,2}-\d{1,2}$/.test(raw.day)?raw.day:'';
  const counts={},recent={},touches={};
  for(const id of activities){
    counts[id]=count(raw.counts?.[id]);
    if(typeof raw.recent?.[id]==='number'&&Number.isFinite(raw.recent[id]))recent[id]=stamp(raw.recent[id],0);
  }
  for(const id of zones)touches[id]=count(raw.touches?.[id]);
  return {day,revision:count(raw.revision),energy:number(raw.energy,78,0,100),
    updatedAt:stamp(raw.updatedAt,dayStart),days:count(raw.days),best:count(raw.best,3),
    rally:count(raw.rally),challengeBest:count(raw.challengeBest,1050),
    challengeChain:count(raw.challengeChain,6),touchWin:raw.touchWin===true,
    ballWin:raw.ballWin===true,counts,recent,touches};
}
function care(raw,dayStart){
  if(!object(raw)||raw.version!==2||!object(raw.dogs))fail('INVALID_SAVE');
  const dogs={};
  for(const id of dogIds){
    const r=raw.dogs[id];
    if(r===undefined)continue;
    if(!object(r)||!Number.isFinite(r.affection)||!Number.isFinite(r.fullness))fail('INVALID_SAVE');
    dogs[id]={affection:number(r.affection,0,0,100),fullness:number(r.fullness,46,0,100),
      updatedAt:stamp(r.updatedAt,dayStart),lastPlayAt:r.lastPlayAt===null?null:stamp(r.lastPlayAt,null),
      adoptedAt:stamp(r.adoptedAt,dayStart),growthUpdatedAt:stamp(r.growthUpdatedAt,dayStart),
      bodySize:number(r.bodySize,5,5,6.2),bodyCondition:number(r.bodyCondition,0,-.7,.7)};
    const diary=life(r.life,dayStart);
    if(diary)dogs[id].life=diary;
  }
  return {version:2,dogs};
}
function localCare(text){
  if(text===null||text===undefined||text==='')return {version:2,dogs:{}};
  let raw;
  try{raw=JSON.parse(text);}catch{fail('INVALID_LOCAL_CARE');}
  if(!object(raw)||![undefined,0,1,2].includes(raw.version))fail('INVALID_LOCAL_CARE');
  const dogs=raw.dogs??raw;
  if(!object(dogs))fail('INVALID_LOCAL_CARE');
  return {version:2,dogs};
}

export function encodeSave(storage,now=Date.now()){
  const {start,end}=clock(now);
  const raw=parse(storage.getItem(townKey));
  // End of this local day is stable while preserving real planted timestamps.
  // Do not run live care clocks merely to inspect/export a persisted record.
  const result=JSON.stringify({version:1,town:town(raw,end),care:care(localCare(storage.getItem(careKey)),start)});
  if(new TextEncoder().encode(result).length>MAX_BYTES)fail('SAVE_TOO_LARGE');
  return result;
}

export function decodeSave(text,now=Date.now()){
  const {start}=clock(now),raw=parse(text);
  if(!object(raw)||raw.version!==1)fail('INVALID_SAVE');
  return {town:town(raw.town,now),care:care(raw.care,start)};
}

export function applySave(storage,text,now=Date.now()){
  const result=decodeSave(text,now);
  if(!storage||!['getItem','setItem','removeItem'].every(k=>typeof storage[k]==='function'))fail('STORAGE_UNAVAILABLE');
  const before=new Map([[townKey,storage.getItem(townKey)],[careKey,storage.getItem(careKey)]]);
  const existing=localCare(before.get(careKey));
  const dogs={...existing.dogs};
  for(const id of dogIds){
    if(!result.care.dogs[id])continue;
    const record=result.care.dogs[id];
    // Meal orders belong to the receiving device's immutable bowl events.
    // Importing the source cursor would reject its next locally served meal.
    record.life={...(record.life??life({},clock(now).start)),lastMeal:count(existing.dogs[id]?.life?.lastMeal)};
    dogs[id]=record;
  }
  // A deliberate native restore starts a fresh checkpoint lineage even
  // when the imported town is identical to an earlier local save.
  const townValue=globalThis.__TAIL_TOWN_NATIVE__===true?
    {...result.town,_restore:crypto.randomUUID()}:result.town;
  const writes=[[careKey,JSON.stringify({version:2,dogs})],[townKey,JSON.stringify(townValue)]];
  try{
    for(const [key,value] of writes){
      storage.setItem(key,value);
      if(storage.getItem(key)!==value)throw new Error('Storage write failed');
    }
  }catch{
    let restored=true;
    for(const [key,value] of before){
      try{
        if(value===null||value===undefined)storage.removeItem(key);else storage.setItem(key,value);
        if(storage.getItem(key)!==(value??null))restored=false;
      }catch{restored=false;}
    }
    fail(restored?'STORAGE_WRITE_FAILED':'STORAGE_ROLLBACK_FAILED');
  }
  return result;
}
