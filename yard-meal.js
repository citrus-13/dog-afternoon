// A browser-only toy ledger. This namespace never reads real-pet or device data.
export const YARD_DOG_ID = 'sheepdog';
export const YARD_PORTIONS = Object.freeze([10, 20, 30]);
export const YARD_STORAGE_PREFIX = 'dog-afternoon.room.hana.v1.';
const localDay = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const validDay = day => typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day) && !Number.isNaN(Date.parse(day + 'T12:00:00'));
const fail = code => { const error = new Error(code); error.code = code; throw error; };
let serial = 0;
function defaultStorage() { try { return globalThis.localStorage ?? null; } catch { return null; } }
function defaultLocks() { try { return globalThis.navigator?.locks; } catch { return null; } }

// Some embedded browsers expose Web Locks but deny requests. Fall back
// only before the action starts, never retry a partially completed meal.
export async function withRoomLock(name, action, locks=defaultLocks()) {
  let started=false;
  try {
    if (locks?.request) return await locks.request(name,()=>{ started=true; return action(); });
  } catch (error) {
    if (started) throw error;
  }
  return action();
}
function id() { return globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${++serial}-${Math.random().toString(36).slice(2)}`; }

export class YardMeals {
  constructor({ storage = defaultStorage(), clock = () => new Date(), locks = defaultLocks(), customPet=false } = {}) {
    this.prefix=customPet?'dog-afternoon.town.pet.bowl.v1.':YARD_STORAGE_PREFIX;
    this.dogId=customPet?'town_pet':YARD_DOG_ID;
    this.storage = storage;
    this.clock = clock;
    this.locks = locks;
    this.volatile = new Map();
    this.persisted = Boolean(storage);
  }
  _write(key, value) {
    try {
      if (!this.storage) throw new Error('Storage unavailable');
      this.storage.setItem(key, value);
      if (this.storage.getItem(key) !== value) throw new Error('Storage write failed');
    } catch {
      this.persisted = false;
      this.volatile.set(key, value);
    }
  }
  _read() {
    const entries = new Map();
    try {
      if (!this.storage) throw new Error('Storage unavailable');
      for (let i = 0; i < this.storage.length; i++) {
        const key = this.storage.key(i);
        if (key?.startsWith(this.prefix)) entries.set(key, this.storage.getItem(key));
      }
    } catch { this.persisted = false; }
    for (const [key, value] of this.volatile) entries.set(key, value);
    const events = [];
    const day = localDay(new Date(this.clock()));
    for (const [key, value] of entries) {
      if (!key.startsWith(this.prefix + 'event.')) continue;
      try {
        const event = JSON.parse(value);
        if (!event || typeof event.id !== 'string' || key !== this.prefix + 'event.' + event.id ||
          !Number.isSafeInteger(event.order) || event.order < 1 || !validDay(event.day) ||
          !['serve', 'eat'].includes(event.kind)) continue;
        if (event.kind === 'serve' && !YARD_PORTIONS.includes(event.grams)) continue;
        events.push(event);
      } catch { /* Ignore damaged or unrelated records. */ }
    }
    events.sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
    let bowl = null, served = 0, eaten = 0, portion = 20, lastMeal = null;
    for (const event of events) {
      if (event.kind === 'serve' && !bowl) {
        portion = event.grams;
        bowl = { id: event.id, grams: event.grams };
        if (event.day === day) served += event.grams;
      } else if (event.kind === 'eat' && bowl && event.servingId === bowl.id) {
        if (event.day === day) eaten += bowl.grams;
        if (Number.isFinite(event.at)) lastMeal = {order:event.order, grams:bowl.grams, at:event.at};
        bowl = null;
      }
    }
    return { snapshot: { dogId: this.dogId, day, served, eaten, inBowl: bowl?.grams ?? 0,
      persisted: this.persisted, portion, servingId: bowl?.id ?? null }, bowl,
      lastMeal, order: events.length ? events.at(-1).order : 0 };
  }
  state() { return this._read().snapshot; }
  lastMeal() { return this._read().lastMeal; }
  _change(kind, grams, expectedServingId) {
    const before = this._read();
    if (kind === 'serve' && !YARD_PORTIONS.includes(grams)) fail('INVALID_PORTION');
    if (kind === 'serve' && before.bowl) fail('BOWL_NOT_EMPTY');
    if (kind === 'eat' && expectedServingId !== undefined && before.bowl?.id !== expectedServingId) fail('BOWL_CHANGED');
    if (kind === 'eat' && !before.bowl) fail('BOWL_EMPTY');
    const event = { id: id(), order: before.order + 1, day: before.snapshot.day, kind };
    if (grams !== undefined) event.grams = grams;
    if (kind === 'eat') {
      event.servingId = before.bowl.id;
      event.at = Number(this.clock());
    }
    this._write(this.prefix + 'event.' + event.id, JSON.stringify(event));
    return this.state();
  }
  serve(grams = this.state().portion) { return this._change('serve', grams); }
  eat(expectedServingId) { return this._change('eat', undefined, expectedServingId); }
  // Web Locks serialize actions across tabs on supported secure origins. The
  // synchronous API also re-reads shared storage and its immutable event keys
  // converge deterministically if simultaneous tabs race without Web Locks.
  _exclusive(action) {
    return withRoomLock(this.prefix+'bowl',action,this.locks);
  }
  serveExclusive(grams) { return this._exclusive(() => this.serve(grams)); }
  eatExclusive(expectedServingId) { return this._exclusive(() => this.eat(expectedServingId)); }
}
