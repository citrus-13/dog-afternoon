import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DogCare, STORAGE_KEY} from '../care.js';
import {YardMeals, YARD_DOG_ID as hana, withRoomLock} from '../yard-meal.js';
import {readLife, lifeView} from '../hana-life.js';

class Storage {
  data=new Map();
  get length() { return this.data.size; }
  key(i) { return [...this.data.keys()][i]; }
  getItem(key) { return this.data.get(key) ?? null; }
  setItem(key,value) { this.data.set(key,String(value)); }
}
const now=new Date(2026,11,13,23,59,45).getTime();
function setup(storage=new Storage()) {
  let time=now;
  const clock=()=>time;
  const open=()=>new DogCare({storage,clock});
  const care=open();
  return {care,open,storage,meals:new YardMeals({storage,clock}),
    advance:ms=>time+=ms, state:()=>care.companion(hana),
    act:(kind,details)=>care.interact(hana,kind,details)};
}

test('only completed activities earn trust and the third stamp gives a single daily bonus',()=>{
  const {act,state,meals,open}=setup();
  assert.deepEqual(state().stamps,[false,false,false]);
  assert.equal(state().affection,0);
  for (const kind of ['tap','serve','offered','missed','__proto__']) assert.equal(act(kind),null);
  assert.equal(act('stroke',{zone:'nose'}),null);
  assert.equal(act('paw',{rounds:0}),null);
  assert.equal(act('stroke',{zone:'ear'}).points,1);
  assert.equal(act('stroke',{zone:'chin'}),null);
  assert.equal(act('roll').points,2);
  assert.equal(state().tier,1);
  act('paw',{rounds:1});
  const bowl=meals.serve(20);
  assert.equal(meals.lastMeal(),null);
  assert.equal(state().fullness,46);
  assert.equal(state().affection,5);
  assert.deepEqual(state().stamps,[true,true,false]);
  meals.eat(bowl.servingId);
  assert.deepEqual(meals.lastMeal(),{order:2,grams:20,at:now});
  assert.deepEqual(act('meal',meals.lastMeal()),{points:5,completed:true});
  assert.equal(state().affection,10);
  assert.equal(state().fullness,70);
  assert.equal(state().best,1);
  assert.equal(state().days,1);
  const refreshed=open();
  assert.equal(refreshed.interact(hana,'meal',meals.lastMeal()),null);
  assert.deepEqual(refreshed.companion(hana),state());
  assert.deepEqual(act('nap'),{points:2,completed:false});
  assert.equal(state().tier,2);
  assert.equal(state().days,1);
});

test('local midnight refreshes the goals but preserves preferences, best and completed days',()=>{
  const {state,act,advance,open}=setup();
  act('stroke',{zone:'chin'});
  assert.equal(state().favorite,null);
  advance(2200);
  act('stroke',{zone:'chin'});
  act('rope');
  act('paw',{rounds:1});
  act('nap');
  const yesterday=state();
  assert.equal(yesterday.favorite,'chin');
  assert.equal(yesterday.days,1);
  advance(14000);
  const today=open().companion(hana);
  assert.notEqual(yesterday.day,today.day);
  assert.deepEqual(today.stamps,[false,false,false]);
  for (const prop of ['favorite','days','affection','best']) assert.equal(yesterday[prop],today[prop]);
  assert.equal(act('nap'),null);
  advance(7000);
  act('grip'); act('roll'); act('nap');
  assert.equal(state().days,2);
});

test('each activity has a daily limit, rest replenishes energy, time away never costs affection',()=>{
  const {state,act,advance,open}=setup();
  for (let i=0;i<4;i++) {
    assert.equal(act('rope').points,i<3 ? 2 : 0);
    advance(3000);
  }
  assert.equal(state().energy,50);
  advance(3600000);
  assert.equal(open().companion(hana).energy,60);
  assert.equal(state().fullness,41);
  act('nap');
  assert.equal(state().energy,90);
  advance(86400000);
  const later=open().companion(hana);
  assert.equal(later.affection,8);
  assert.equal(later.energy,100);
  assert.equal(later.fullness,0);
  assert.equal(later.age,2);
});

test('the room migrates older records without resetting them or clobbering a second tab',()=>{
  for (const version of [1,2]) {
    const storage=new Storage();
    storage.setItem(STORAGE_KEY,JSON.stringify({version,dogs:{[hana]:{
      affection:29,fullness:36,updatedAt:now,adoptedAt:now-86400000
    }}}));
    const {open,act,state}=setup(storage);
    const other=open();
    assert.equal(state().tier,2);
    act('sniff');
    assert.equal(other.companion(hana).tier,3);
    other.interact(hana,'paw',{rounds:3});
    assert.equal(state().best,3);
    act('roll');
    const photoMode=open();
    assert.equal(photoMode.feed(hana,'treat'),true);
    const saved=open().companion(hana);
    assert.deepEqual(saved.stamps,[true,true,false]);
    assert.equal(saved.best,3);
    assert.equal(saved.age,2);
    assert.equal(saved.fullness,53);
    assert.equal(saved.affection,36);
  }
});

test('malformed or unsupported records cannot mint bonuses, break the diary or overwrite a future version',()=>{
  const raw={day:readLife(null,now).day,best:999,counts:{roll:-8,stroke:'3'},energy:NaN,updatedAt:now+60000};
  const view=lifeView(readLife(raw,now),0);
  assert.equal(view.energy,78);
  assert.equal(view.best,3);
  assert.deepEqual(view.stamps,[false,false,false]);
  const storage=new Storage();
  const future=JSON.stringify({version:99,dogs:{}});
  storage.setItem(STORAGE_KEY,future);
  const {care,state,act}=setup(storage);
  assert.equal(care.canSave,false);
  for (const bad of [null,{order:1,grams:15},{order:-1,grams:20}]) assert.equal(act('meal',bad),null);
  act('sniff');
  assert.equal(state().affection,1);
  assert.equal(storage.getItem(STORAGE_KEY),future);
});

test('a fast volley updates the best streak without duplicating affection or fatigue',()=>{
  const {act,state,advance,open}=setup();
  act('roll',{rally:1});
  advance(1300);
  assert.equal(act('roll',{rally:2}).points,0);
  advance(1200);
  act('roll',{rally:3});
  assert.equal(state().affection,2);
  assert.equal(state().energy,71);
  assert.equal(open().companion(hana).rally,3);
  advance(1300);
  act('roll',{rally:1});
  assert.equal(state().rally,3);
  assert.equal(state().affection,4);
});

test('denied web locks fall back once and a failed callback is not replayed',async()=>{
  const denied={request(){throw new Error('denied');}};
  const meals=new YardMeals({storage:new Storage(),locks:denied,clock:()=>now});
  const bowl=await meals.serveExclusive(20);
  assert.equal((await meals.eatExclusive(bowl.servingId)).eaten,20);
  let attempts=0;
  const granted={request:(_,callback)=>callback()};
  await assert.rejects(withRoomLock('test',()=>{ attempts++; throw Error('failed'); },granted),/failed/);
  assert.equal(attempts,1);
});

test('private mode and a temporarily unwritable store retain a session without double counting',()=>{
  for (const storage of [null,new Storage()]) {
    const {care,act,state,open,advance}=setup(storage);
    if (storage) storage.setItem=()=>{throw Error('quota');};
    act('meal',{order:2,grams:10});
    assert.equal(care.canSave,false);
    advance(1000);
    act('roll');
    if (storage) delete storage.setItem;
    act('grip');
    assert.equal(state().fullness,58);
    assert.equal(state().affection,8);
    assert.equal(state().days,1);
    if (storage) assert.deepEqual(open().companion(hana),state());
  }
});
