import { numberIn, profileData } from './home-assistant/diet-estimate.js';
export { estimate } from './home-assistant/diet-estimate.js';

const PREFIX = 'pet-the-dog.journal.v1.';

function petId(id) {
  if (typeof id !== 'string' || !/^[a-z0-9][a-z0-9_-]{0,79}$/i.test(id)) {
    throw new TypeError('狗狗标识无效');
  }
  return id;
}

function eventId(id) {
  if (typeof id !== 'string' || !/^[a-z0-9][a-z0-9_-]{0,119}$/i.test(id)) {
    throw new TypeError('记录标识无效');
  }
  return id;
}

function validTime(at) {
  if (!Number.isSafeInteger(at) || at < 0 || at > 8_640_000_000_000_000) {
    throw new RangeError('记录时间无效');
  }
  return at;
}

function amountData(kind, amount) {
  if (!['served', 'eaten', 'water'].includes(kind)) throw new TypeError('记录类型无效');
  numberIn(amount, Number.MIN_VALUE, kind === 'water' ? 20_000 : 10_000, '记录量');
  return amount;
}

function day(at) {
  const date = new Date(at);
  // Browser local date: UTC slicing is wrong near midnight and DST transitions.
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

function parse(raw) {
  try { return JSON.parse(raw); }
  catch { throw new Error('本机记录无法读取，请保留原数据并检查浏览器储存'); }
}

export class PetJournal {
  constructor({ storage, clock = () => Date.now() } = {}) {
    if (typeof clock !== 'function') throw new TypeError('时钟无效');
    this._clock = clock;
    this._storage = null;
    try { this._storage = storage === undefined ? globalThis.localStorage : storage; }
    catch { /* Report access failure on the requested operation, not app startup. */ }
    this._sequence = 0;
  }

  _store() {
    const s = this._storage;
    if (!s || !['getItem', 'setItem', 'removeItem', 'key'].every(name => typeof s[name] === 'function')) {
      throw new Error('本机储存不可用，记录尚未保存');
    }
    return s;
  }

  _get(key) {
    try { return this._store().getItem(key); }
    catch { throw new Error('无法读取本机储存，请检查浏览器权限'); }
  }

  _put(key, value) {
    const raw = JSON.stringify(value);
    try {
      const s = this._store();
      s.setItem(key, raw);
      if (s.getItem(key) !== raw) throw new Error('write not persisted');
    } catch { throw new Error('保存失败，记录未确认保存；请检查储存空间或浏览器权限'); }
  }

  getProfile(id) {
    const raw = this._get(`${PREFIX}profile.${petId(id)}`);
    return raw === null ? null : profileData(parse(raw));
  }

  setProfile(id, profile) {
    const key = `${PREFIX}profile.${petId(id)}`;
    const data = profileData(profile);
    this._put(key, data);
    return { ...data };
  }

  add(id, kind, amount) {
    const prefix = `${PREFIX}event.${petId(id)}.`;
    amountData(kind, amount);
    const at = validTime(this._clock());
    // Each event is an independent key: adding from another tab cannot overwrite
    // a stale shared event-array. Profiles are intentionally last-write-wins.
    const random = globalThis.crypto?.randomUUID?.() ??
      `${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
    const idPart = `${at.toString(36)}-${random}-${(++this._sequence).toString(36)}`;
    const entry = { id: eventId(idPart), at, kind, amount };
    if (kind === 'eaten') {
      const profile = this.getProfile(id);
      // Snapshot this meal's as-fed food values. Later profile changes must never
      // rewrite history; absent/old snapshots remain unknown rather than zero.
      if (profile) {
        entry.moisturePct = profile.moisturePct;
        entry.kcalPer100g = profile.kcalPer100g;
      }
    }
    if (this._get(prefix + entry.id) !== null) throw new Error('记录标识冲突，请重试');
    this._put(prefix + entry.id, entry);
    return { ...entry };
  }

  entries(id) {
    const prefix = `${PREFIX}event.${petId(id)}.`;
    let keys;
    try {
      const s = this._store();
      keys = Array.from({ length: s.length }, (_, i) => s.key(i))
        .filter(key => typeof key === 'string' && key.startsWith(prefix));
    } catch { throw new Error('无法读取本机记录，请检查浏览器权限'); }
    const result = [];
    for (const key of new Set(keys)) {
      const raw = this._get(key);
      if (raw === null) continue; // Another tab may remove an event during reading.
      const e = parse(raw);
      if (!e || typeof e !== 'object' || Array.isArray(e) || key !== prefix + eventId(e.id)) {
        throw new Error('本机记录格式无效，请保留原数据');
      }
      const entry = { id: e.id, at: validTime(e.at), kind: e.kind, amount: amountData(e.kind, e.amount) };
      if (e.kind === 'eaten') {
        if (e.moisturePct !== undefined) entry.moisturePct = numberIn(e.moisturePct, 0, 95, '已记录食物含水量（%）');
        if (e.kcalPer100g !== undefined) entry.kcalPer100g = numberIn(e.kcalPer100g, 10, 700, '已记录食物热量（kcal/100g）');
      }
      result.push(entry);
    }
    return result.sort((a, b) => b.at - a.at || b.id.localeCompare(a.id));
  }

  today(id) {
    const currentDay = day(validTime(this._clock()));
    return this.entries(id).reduce((total, entry) => {
      if (day(entry.at) === currentDay) total[entry.kind] += entry.amount;
      return total;
    }, { served: 0, eaten: 0, water: 0 });
  }

  remove(id, entryId) {
    const key = `${PREFIX}event.${petId(id)}.${eventId(entryId)}`;
    if (this._get(key) === null) return false;
    try {
      const s = this._store();
      s.removeItem(key);
      if (s.getItem(key) !== null) throw new Error('remove not persisted');
    } catch { throw new Error('删除失败，记录可能仍然保留；请检查浏览器权限'); }
    return true;
  }
}
