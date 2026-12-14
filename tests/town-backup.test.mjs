import test from 'node:test';
import assert from 'node:assert/strict';
import {encodeSave,decodeSave,applySave} from '../town-backup.js';
import {fresh,key} from '../town-state.js';
import {DogCare,STORAGE_KEY} from '../care.js';
import {YardMeals} from '../yard-meal.js';

class Storage{
  data=new Map();
  get length(){return this.data.size;}
  key(i){return [...this.data.keys()][i];}
  getItem(k){return this.data.get(k)??null;}
  setItem(k,v){this.data.set(k,String(v));}
  removeItem(k){this.data.delete(k);}
}
const now=+new Date(2026,11,14,10),day=86400000;
function fixture(){
  const storage=new Storage(),s=fresh(now);
  s.bonds.puff=6;s.owned=['duck'];s.yard[0]='duck';s.scarf='puff';
  s.life.pet={name:'毛毛',breed:'corgi',colors:['#112233','#445566','#abcdef'],blaze:true,scarf:'puff'};
  s.life.birthday='02-29';s.life.guest={name:'Temporary Guest',breed:'hana'};
  s.life.cards.host={day:s.day,pet:s.life.pet,pal:{name:'Album Pal',breed:'bear'}};
  s.credentials='secret';s.life.deviceId='device';
  storage.setItem(key,JSON.stringify(s));
  const care=new DogCare({storage,clock:()=>now});
  care.interact('sheepdog','stroke',{zone:'ear'});
  care.interact('town_pet','paw',{rounds:3});
  care.interact('unrelated','sniff');care.destroy();
  const raw=JSON.parse(storage.getItem(STORAGE_KEY));
  raw.dogs.sheepdog.life.lastMeal=800;raw.dogs.sheepdog.life.counts.meal=20;
  raw.dogs.sheepdog.life.recent.meal=now;raw.dogs.sheepdog.credentials='secret';
  storage.setItem(STORAGE_KEY,JSON.stringify(raw));
  storage.setItem('dog-afternoon.yard.event.private','meal-event');
  return storage;
}
test('portable state preserves progression and appearance through strict allowlists',()=>{
  const source=fixture(),text=encodeSave(source,now),{town,care}=decodeSave(text,now);
  assert.equal(town.bonds.puff,6);assert.equal(town.scarf,'puff');assert.equal(town.yard[0],'duck');
  assert.equal(town.life.pet.name,'毛毛');assert.equal(town.life.birthday,'02-29');
  assert.deepEqual(town.life.pet.colors,['#112233','#445566','#abcdef']);
  assert.equal(town.life.cards.host.pal.name,'Album Pal');
  assert.equal(care.version,2);assert.equal(care.dogs.sheepdog.affection,1);
  assert.equal(care.dogs.town_pet.life.best,3);
  assert.doesNotMatch(text,/Temporary Guest|credentials|secret|deviceId|unrelated|lastMeal|"meal"|meal-event/);
  assert.equal(town.plots[2].ready,now+52000);
  assert.equal(encodeSave(source,now+3600000),text);
});
test('untrusted extra fields never reach restored state; invalid and oversized input is refused',()=>{
  const raw=JSON.parse(encodeSave(fixture(),now));
  raw.town.life.guest={name:'Leak'};raw.care.dogs.bad={affection:100};
  raw.care.dogs.sheepdog.device='secret';raw.savedAt='secret';
  assert.doesNotMatch(JSON.stringify(decodeSave(JSON.stringify(raw),now)),/Leak|secret|"bad"/);
  for(const input of [null,'','null','{}','[]','{',JSON.stringify({...raw,version:2}),JSON.stringify({...raw,town:{}}),JSON.stringify({...raw,care:{version:99,dogs:{}}})]){
    assert.throws(()=>decodeSave(input,now),/INVALID_SAVE/);
  }
  assert.throws(()=>decodeSave('界'.repeat(20001),now),/SAVE_TOO_LARGE/);
  assert.throws(()=>encodeSave(new Storage(),now),/INVALID_SAVE/);
});
test('restore keeps unrelated care and meal events and accepts the next virtual meal',()=>{
  const target=new Storage(),care=new DogCare({storage:target,clock:()=>now});
  care.interact('other','paw',{rounds:2});care.interact('sheepdog','meal',{order:2,grams:10});care.destroy();
  const other=JSON.parse(target.getItem(STORAGE_KEY)).dogs.other;
  const meals=new YardMeals({storage:target,clock:()=>now});
  meals.serve(10);meals.eat();
  const events=[...target.data].filter(([k])=>k!==STORAGE_KEY);
  applySave(target,encodeSave(fixture(),now),now);
  const saved=JSON.parse(target.getItem(STORAGE_KEY));
  assert.deepEqual(saved.dogs.other,other);assert.equal(saved.dogs.sheepdog.life.lastMeal,2);
  for(const [k,v] of events)assert.equal(target.getItem(k),v);
  meals.serve(10);meals.eat();
  const restored=new DogCare({storage:target,clock:()=>now+day});
  assert.ok(restored.interact('sheepdog','meal',meals.lastMeal()));restored.destroy();
  const empty=new Storage();applySave(empty,encodeSave(fixture(),now),now);
  assert.equal(JSON.parse(empty.getItem(STORAGE_KEY)).dogs.sheepdog.life.lastMeal,0);
});
test('failed or silently dropped writes restore both previous keys',()=>{
  for(const empty of [false,true])for(const silent of [false,true]){
    const target=empty?new Storage():fixture(),before=[...target.data];
    const normal=target.setItem.bind(target);let writes=0;
    target.setItem=(k,v)=>{if(++writes===2){if(silent)return;throw Error('quota');}normal(k,v);};
    assert.throws(()=>applySave(target,encodeSave(fixture(),now),now),/STORAGE_WRITE_FAILED/);
    assert.deepEqual([...target.data],before);
  }
});
test('invalid input and incompatible local care never change storage',()=>{
  const target=fixture();target.setItem(STORAGE_KEY,JSON.stringify({version:99,dogs:{}}));
  const before=[...target.data];
  assert.throws(()=>applySave(target,'{}',now),/INVALID_SAVE/);
  assert.throws(()=>applySave(target,encodeSave(fixture(),now),now),/INVALID_LOCAL_CARE/);
  assert.deepEqual([...target.data],before);
});
