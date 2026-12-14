import { test } from 'node:test';
import assert from 'node:assert/strict';
import { YardMeals, YARD_STORAGE_PREFIX, YARD_DOG_ID } from '../yard-meal.js';

class Storage {
  data = new Map();
  get length() { return this.data.size; }
  key(i) { return [...this.data.keys()][i] ?? null; }
  getItem(key) { return this.data.get(key) ?? null; }
  setItem(key, value) { this.data.set(key, String(value)); }
  clear() { this.data.clear(); }
}
const noon = () => new Date(2026,10,30,12);

test('demo portions require explicit serve and eat and survive a refresh', () => {
  const storage = new Storage();
  const meals = new YardMeals({ storage, clock:noon });
  assert.deepEqual(meals.state(), {dogId:YARD_DOG_ID, day:'2026-11-30',served:0,eaten:0,
    inBowl:0,persisted:true,portion:20,servingId:null});
  assert.throws(() => meals.eat(),{code:'BOWL_EMPTY'});
  for (const invalid of [0,15,31,-10,'20',NaN,Infinity]) assert.throws(() => meals.serve(invalid),{code:'INVALID_PORTION'});
  const served = meals.serve(10);
  assert.equal(served.served,10);
  assert.equal(served.eaten,0);
  assert.equal(served.inBowl,10);
  assert.throws(() => meals.serve(20),{code:'BOWL_NOT_EMPTY'});
  const refreshed = new YardMeals({storage,clock:noon});
  assert.deepEqual(refreshed.state(),served);
  assert.equal(refreshed.eat().eaten,10);
  assert.equal(refreshed.state().inBowl,0);
  assert.throws(() => refreshed.eat(),{code:'BOWL_EMPTY'});
  assert.equal(refreshed.serve(30).portion,30);
  assert.equal(new YardMeals({storage,clock:noon}).state().portion,30);
  assert.equal(refreshed.eat().eaten,40);
  assert.equal(meals.state().served,40);
});

test('local midnight resets daily totals but carries bowl; a corrected local clock selects the matching diary date', () => {
  const storage = new Storage();
  let now = new Date(2026,10,30,23,59);
  const meals = new YardMeals({storage,clock:()=>now});
  meals.serve(30);
  now = new Date(2026,11,1,0,1);
  assert.deepEqual([meals.state().day,meals.state().served,meals.state().eaten,meals.state().inBowl],['2026-12-01',0,0,30]);
  assert.equal(meals.eat().eaten,30);
  now = new Date(2026,10,30,22);
  const refresh = new YardMeals({storage,clock:()=>now});
  assert.equal(refresh.state().day,'2026-11-30');
  refresh.serve(10);
  assert.deepEqual([refresh.state().served,refresh.state().eaten],[40,0]);
});

test('opening the yard does not add meals or create stored records', () => {
  const storage = new Storage();
  const state = new YardMeals({storage,clock:noon}).state();
  assert.equal(storage.length,0);
  assert.equal(state.inBowl,0);
});

test('another tab sees updates and storage clear without stale counters', () => {
  const storage = new Storage();
  const a = new YardMeals({storage,clock:noon}), b = new YardMeals({storage,clock:noon});
  a.serve(20);
  assert.equal(b.state().inBowl,20);
  assert.throws(() => b.serve(10),{code:'BOWL_NOT_EMPTY'});
  b.eat();
  assert.equal(a.state().eaten,20);
  storage.clear();
  assert.equal(a.state().inBowl,0);
  assert.equal(a.state().served,0);
  b.serve(10);
  assert.equal(a.state().served,10);
});

test('concurrent serving keys converge and only matching bowl can be eaten', () => {
  const storage = new Storage();
  const add = e => storage.setItem(YARD_STORAGE_PREFIX+'event.'+e.id,JSON.stringify({...e,day:'2026-11-30'}));
  add({id:'a',order:1,kind:'serve',grams:10});
  add({id:'b',order:1,kind:'serve',grams:30});
  add({id:'c',order:2,kind:'eat',servingId:'b'});
  const meals = new YardMeals({storage,clock:noon});
  assert.deepEqual([meals.state().served,meals.state().eaten,meals.state().inBowl],[10,0,10]);
  assert.equal(meals.eat().eaten,10);
});

test('exclusive actions share a Web Lock and serialize separate browser clients', async () => {
  const storage = new Storage();
  let tail = Promise.resolve();
  const names=[];
  const locks = {request(name,fn) { names.push(name); const promise=tail.then(fn); tail=promise.catch(()=>{}); return promise; }};
  const a = new YardMeals({storage,clock:noon,locks}), b = new YardMeals({storage,clock:noon,locks});
  const results = await Promise.allSettled([a.serveExclusive(20),b.serveExclusive(30)]);
  assert.equal(results[0].status,'fulfilled');
  assert.equal(results[1].reason.code,'BOWL_NOT_EMPTY');
  assert.equal(names[0],names[1]);
  assert.equal((await b.eatExclusive()).eaten,20);
});

test('blocked storage provides honest session-only state and ignores real-pet data', () => {
  const blocked = {get length(){return 0;},setItem(){throw new Error('blocked');},getItem(){return null;}};
  const meals = new YardMeals({storage:blocked,clock:noon});
  assert.equal(meals.serve(20).persisted,false);
  assert.equal(meals.eat().eaten,20);
  const storage = new Storage();
  storage.setItem('pet-the-dog.journal.v1.event.real-dog.1',JSON.stringify({kind:'served',amount:1000}));
  storage.setItem(YARD_STORAGE_PREFIX+'event.bad','{broken');
  storage.setItem(YARD_STORAGE_PREFIX+'event.bad-amount',JSON.stringify({id:'bad-amount',order:1,day:'2026-11-30',kind:'serve',grams:1000}));
  assert.equal(new YardMeals({storage,clock:noon}).state().served,0);
});


test('delayed eating cannot consume a replacement portion from another tab', async () => {
  const storage = new Storage();
  const a = new YardMeals({storage,clock:noon}), b = new YardMeals({storage,clock:noon});
  const original = a.serve(20).servingId;
  b.eat();
  const replacement = b.serve(10).servingId;
  await assert.rejects(a.eatExclusive(original),{code:'BOWL_CHANGED'});
  assert.equal(a.state().servingId,replacement);
  assert.equal(a.state().inBowl,10);
  assert.equal((await a.eatExclusive(replacement)).inBowl,0);
});

test('Hana starts with her own virtual bowl and keeps the previous demo save intact', () => {
  const storage=new Storage();
  const oldKey='dog-afternoon.yard-demo.v1.event.old';
  const oldMeal=JSON.stringify({id:'old',order:1,day:'2026-11-30',kind:'serve',grams:30});
  storage.setItem(oldKey,oldMeal);
  const meals=new YardMeals({storage,clock:noon});
  assert.equal(meals.state().dogId,'sheepdog');
  assert.equal(meals.state().inBowl,0);
  meals.serve(10);
  assert.equal(new YardMeals({storage,clock:noon}).state().inBowl,10);
  assert.equal(storage.getItem(oldKey),oldMeal);
});

test('the uploaded dog and Hana have separate virtual food bowls and eating histories',()=>{
  const storage=new Storage();
  const original=new YardMeals({storage,clock:noon});
  const custom=new YardMeals({storage,clock:noon,customPet:true});
  original.serve(10);custom.serve(30);custom.eat();
  assert.equal(original.state().inBowl,10);
  assert.equal(original.state().eaten,0);
  assert.equal(custom.state().eaten,30);
  assert.equal(custom.state().dogId,'town_pet');
});
