import {memoryKey} from './town-bond.js?v=snout14';

export const goalMetres=200;
const valid=n=>Number.isSafeInteger(n)&&n>=0&&n<=9999999;
const value=n=>valid(n)?n:0;
const table=a=>[0,1,2].map(i=>value(a?.[i]));
export function readSprint(raw){
  const dogs=[];
  if(Array.isArray(raw?.dogs))for(const d of raw.dogs.slice(0,8)){
    if(typeof d?.id!=='string'||!/^[a-f0-9]{8}$/.test(d.id)||dogs.some(x=>x.id===d.id))continue;
    const best=table(d.best),today=table(d.today).map((v,i)=>Math.min(v,best[i]));
    dogs.push({id:d.id,best,today,day:value(d.day)});
  }
  return {paid:value(raw?.paid),dogs};
}
export function sprintRecord(s,level){
  const book=readSprint(s.rail?.sprint),dog=book.dogs.find(d=>d.id===memoryKey(s.life));
  return {best:dog?.best[level]||0,today:dog?.day===s.day?dog.today[level]:0,paid:book.paid>=s.day};
}
// Idempotent high-water marks. A checkpoint, pause, finish and a second tab
// may all report the same run. Only one daily town treat can be granted.
export function recordSprint(s,a){
  const id=memoryKey(s.life),k=a.level,n=a.metres;
  if(!s.rail||a.away||a.owner!==id||a.day!==s.day||![0,1,2].includes(k)||!valid(n)||!n)return;
  const book=readSprint(s.rail.sprint);
  const dog=book.dogs.find(d=>d.id===id)||{id,best:table(),today:table(),day:s.day};
  if(dog.day>s.day)return;
  if(dog.day<s.day){dog.day=s.day;dog.today=table();}
  if(n<=dog.today[k])return;
  dog.today[k]=n;dog.best[k]=Math.max(n,dog.best[k]);
  book.dogs=[dog,...book.dogs.filter(d=>d.id!==id)].slice(0,8);
  s.rail.sprint=book;
  if(n>=goalMetres&&book.paid<s.day){
    book.paid=s.day;s.bones+=5;return 'treat';
  }
  return true;
}
