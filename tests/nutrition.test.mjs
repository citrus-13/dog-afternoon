import { test } from 'node:test';
import assert from 'node:assert/strict';
import { estimate, PetJournal } from '../nutrition.js';
import * as sharedDiet from '../home-assistant/diet-estimate.js';

class Storage {
  data = new Map();
  get length() { return this.data.size; }
  key(i) { return [...this.data.keys()][i] ?? null; }
  getItem(k) { return this.data.get(k) ?? null; }
  setItem(k, v) { this.data.set(k, String(v)); }
  removeItem(k) { this.data.delete(k); }
}
const profile = { weightKg: 10, ageMonths: 36, activity: 'normal', neutered: true,
  kcalPer100g: 350, moisturePct: 10 };
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, `${a} != ${b}`);

test('independent clinical reference: 10kg adult and food energy conversion', () => {
  assert.equal(estimate, sharedDiet.estimate, 'public module reexports the shared implementation');
  const e = estimate(profile);
  close(e.kcal, 629.8222842131909);
  close(e.foodG, 179.94922406091168);
  assert.deepEqual([e.waterLowMl, e.waterHighMl], [440, 660]);
  assert.deepEqual(estimate({ ...profile, moisturePct: 85 }), e, 'total water is not bowl water');
  close(estimate({ ...profile, kcalPer100g: 175 }).foodG, e.foodG * 2);
});

test('meal nutrition snapshots survive profile changes and mixed meals', () => {
  const s = new Storage();
  let now = 1000;
  const j = new PetJournal({ storage: s, clock: () => now++ });
  j.setProfile('dog', profile);
  const dry = j.add('dog', 'eaten', 100);
  j.setProfile('dog', { ...profile, moisturePct: 80, kcalPer100g: 100 });
  const wet = j.add('dog', 'eaten', 200);
  j.setProfile('dog', { ...profile, moisturePct: 50, kcalPer100g: 200 });
  assert.deepEqual([dry.moisturePct, dry.kcalPer100g], [10, 350]);
  assert.deepEqual([wet.moisturePct, wet.kcalPer100g], [80, 100]);
  const entries = new PetJournal({ storage: s }).entries('dog');
  assert.equal(entries.reduce((sum, e) => sum + e.amount * e.moisturePct / 100, 0), 170);
  assert.equal(entries.reduce((sum, e) => sum + e.amount * e.kcalPer100g / 100, 0), 550);
  assert.equal(j.add('dog', 'served', 20).moisturePct, undefined);
  assert.equal(j.add('dog', 'water', 20).moisturePct, undefined);
});

test('unknown-profile and older eaten records stay unknown after profile is saved', () => {
  const s = new Storage();
  const j = new PetJournal({ storage: s, clock: () => 1000 });
  const unknown = j.add('dog', 'eaten', 50);
  assert.equal(Object.hasOwn(unknown, 'moisturePct'), false);
  s.setItem('pet-the-dog.journal.v1.event.dog.legacy', JSON.stringify({ id: 'legacy', at: 500, kind: 'eaten', amount: 30 }));
  j.setProfile('dog', profile);
  assert.equal(j.entries('dog').length, 2);
  assert.ok(j.entries('dog').every(e => !Object.hasOwn(e, 'moisturePct') && !Object.hasOwn(e, 'kcalPer100g')));
  assert.deepEqual(j.today('dog'), { served: 0, eaten: 80, water: 0 });
  const saved = j.add('dog', 'eaten', 10);
  const key = [...s.data.keys()].find(k => k.endsWith(saved.id));
  s.setItem(key, JSON.stringify({ ...saved, moisturePct: -5 }));
  assert.throws(() => j.entries('dog'), /含水量/);
});

test('growth, adult maturity choice, activity, and no automatic senior restriction', () => {
  const rer = 70 * 10 ** .75;
  close(estimate({ ...profile, ageMonths: 3 }).kcal, 3 * rer);
  close(estimate({ ...profile, ageMonths: 4, activity: 'low' }).kcal, 2 * rer);
  assert.throws(() => estimate({ ...profile, ageMonths: 18 }), /生长/);
  close(estimate({ ...profile, ageMonths: 18, growing: true }).kcal, 2 * rer);
  close(estimate({ ...profile, ageMonths: 18, growing: false }).kcal, 1.6 * rer);
  assert.deepEqual(estimate({ ...profile, ageMonths: 144 }), estimate(profile));
  close(estimate({ ...profile, activity: 'low' }).kcal, 1.4 * rer);
  close(estimate({ ...profile, activity: 'high' }).kcal, 2 * rer);
  close(estimate({ ...profile, neutered: false }).kcal, 1.8 * rer);
});

test('unknown, nonfinite, out-of-domain and unweaned profiles rejected', () => {
  for (const p of [null, {}, { ...profile, weightKg: 0 }, { ...profile, weightKg: Infinity },
    { ...profile, weightKg: '10' }, { ...profile, ageMonths: 1 }, { ...profile, ageMonths: 361 },
    { ...profile, kcalPer100g: 0 }, { ...profile, moisturePct: 100 },
    { ...profile, activity: 'extreme' }, { ...profile, neutered: 'true' }]) assert.throws(() => estimate(p));
});

test('profile round trip does not infer stats or mutate originals/legacy state', () => {
  const s = new Storage();
  s.setItem('pet-the-dog.care', '{"legacy":"preserve"}');
  const j = new PetJournal({ storage: s });
  assert.equal(j.getProfile('a'), null);
  const p = j.setProfile('a', profile);
  p.weightKg = 1;
  assert.deepEqual(j.getProfile('a'), profile);
  assert.equal(j.getProfile('b'), null);
  assert.equal(s.getItem('pet-the-dog.care'), '{"legacy":"preserve"}');
  assert.throws(() => j.setProfile('a', {}));
  assert.deepEqual(j.getProfile('a'), profile);
});

test('entries persist across days/tabs, remain per dog, and food served differs from eaten', () => {
  const s = new Storage();
  let now = new Date(2026, 10, 29, 23, 59).getTime();
  const a = new PetJournal({ storage: s, clock: () => now });
  const b = new PetJournal({ storage: s, clock: () => now });
  const old = a.add('dog', 'served', 80);
  now = new Date(2026, 10, 30, 0, 1).getTime();
  const newer = b.add('dog', 'eaten', 45);
  const water = a.add('dog', 'water', 120);
  b.add('other', 'served', 999);
  assert.deepEqual(a.today('dog'), { served: 0, eaten: 45, water: 120 });
  assert.equal(a.entries('dog').length, 3);
  assert.equal(a.entries('dog').at(-1).id, old.id);
  assert.equal(a.remove('other', newer.id), false);
  assert.equal(a.remove('dog', water.id), true);
  assert.deepEqual(b.today('dog'), { served: 0, eaten: 45, water: 0 });
  assert.equal(a.remove('dog', water.id), false);
  assert.equal(new PetJournal({ storage: s }).entries('dog').length, 2);
});

test('local day correctly includes a 25-hour DST transition day', () => {
  const s = new Storage();
  let now = new Date(2026, 9, 25, 0, 5).getTime();
  const j = new PetJournal({ storage: s, clock: () => now });
  j.add('dog', 'water', 50);
  now = new Date(2026, 9, 25, 23, 55).getTime();
  j.add('dog', 'water', 70);
  assert.equal(j.today('dog').water, 120);
  now = new Date(2026, 9, 26, 0, 1).getTime();
  assert.equal(j.today('dog').water, 0);
  assert.equal(j.entries('dog').length, 2);
});

test('failed and silently ignored persistence operations explicitly throw', () => {
  const s = new Storage();
  const j = new PetJournal({ storage: s, clock: () => 1000 });
  const e = j.add('dog', 'water', 10);
  s.setItem = () => { throw new Error('quota'); };
  assert.throws(() => j.add('dog', 'water', 20), /保存失败/);
  assert.throws(() => j.setProfile('dog', profile), /保存失败/);
  s.setItem = () => {};
  assert.throws(() => j.add('dog', 'water', 20), /保存失败/);
  s.removeItem = () => {};
  assert.throws(() => j.remove('dog', e.id), /删除失败/);
  s.getItem = () => { throw new Error('security'); };
  assert.throws(() => j.getProfile('dog'), /无法读取/);
  assert.throws(() => new PetJournal({ storage: null }).add('dog', 'water', 10));
});

test('invalid events and corrupt stored records do not silently affect totals', () => {
  const s = new Storage();
  const j = new PetJournal({ storage: s, clock: () => 1000 });
  for (const amount of [0, -1, NaN, Infinity, '10', 20001]) assert.throws(() => j.add('dog', 'water', amount));
  assert.throws(() => j.add('dog', 'unknown', 10));
  assert.throws(() => j.add('../dog', 'water', 10));
  assert.throws(() => new PetJournal({ storage: s, clock: () => NaN }).add('dog', 'water', 10));
  const e = j.add('dog', 'water', 10);
  const key = [...s.data.keys()].find(k => k.endsWith(e.id));
  s.setItem(key, '{');
  assert.throws(() => j.today('dog'), /无法读取/);
  assert.equal(s.getItem(key), '{', 'corrupt original preserved');
});
