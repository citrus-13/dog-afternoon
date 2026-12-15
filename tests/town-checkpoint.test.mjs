import {test} from 'node:test';
import assert from 'node:assert/strict';
import {nativeCheckpoint} from '../town-vault.js';
import {fresh,readTown,key,act} from '../town-state.js';
import {profile} from '../town-session.js';
import {applySave,encodeSave} from '../town-backup.js';
import {trainingFor} from '../town-heart.js';
function setup(){
  let owner='',data;
  const base=new Map(),storage={getItem:k=>base.get(k)??null,setItem:(k,v)=>base.set(k,v),removeItem:k=>base.delete(k)};
  const slot=profile(storage),idb={read:async()=>structuredClone(data),write:async v=>{data=structuredClone(v);}};
  const journal=()=>nativeCheckpoint(slot,idb,()=>owner==='');
  const state=fresh(Date.now());act(state,{type:'railStart'},Date.now());
  const raw=JSON.stringify(state);slot.setItem(key,raw);
  const win={type:'railWin',level:0,turn:0,stop:0,route:0,game:'pasture',flank:-1,count:3};
  assert.ok(act(state,win,Date.now()));const end=JSON.stringify(state);
  return {journal,idb,slot,raw,end,switchUser(){owner='bob';}};
}
test('recover a confirmed training win when a terminated native process exposes an older town',async()=>{
  const {slot,journal,raw,end}=setup();
  const writer=journal();
  const between=JSON.stringify({...JSON.parse(raw),bones:22});
  writer.stage(raw,between);await writer.stage(between,end);
  assert.equal(await journal().recover(),true);
  assert.deepEqual(trainingFor(readTown(JSON.parse(slot.getItem(key)),Date.now()),'pasture'),{skill:1,runs:1,flank:-1});
  assert.equal(await journal().recover(),false);
  slot.setItem(key,between);
  assert.equal(await journal().recover(),true);
  assert.equal(slot.getItem(key),end);
});
test('a different account, a newer local edit or missing town never receives this checkpoint',async()=>{
  const {slot,idb,journal,raw,end,switchUser}=setup();
  await journal().stage(raw,end);
  const changed=JSON.stringify({...JSON.parse(raw),bones:4});
  slot.setItem(key,changed);assert.equal(await journal().recover(),false);assert.equal(slot.getItem(key),changed);
  slot.removeItem(key);assert.equal(await journal().recover(),false);
  slot.setItem(key,raw);
  const other=nativeCheckpoint({...slot,id:'other'},idb,()=>true);
  assert.equal(await other.recover(),false);
  switchUser();assert.equal(await journal().recover(),false);assert.equal(slot.getItem(key),raw);
});
test('explicit restore is a new branch even with byte-identical input; marker does not enter backups',async()=>{
  const {slot,journal,end}=setup();
  const text=encodeSave(slot);applySave(slot,text);
  await journal().stage(slot.getItem(key),end);
  globalThis.__TAIL_TOWN_NATIVE__=true;
  try{
    applySave(slot,text);
    assert.ok(JSON.parse(slot.getItem(key))._restore);
    assert.equal(await journal().recover(),false);
    assert.equal(encodeSave(slot),text);
  }finally{delete globalThis.__TAIL_TOWN_NATIVE__;}
});
test('stopping an account drains its writes and will not queue later saves',async()=>{
  const {idb,journal,raw,end}=setup();
  const w=journal();await w.stage(raw,end);await w.stop();
  await w.stage(end,raw);assert.equal((await idb.read()).raw,end);
});
test('a failed or malformed recovery never drops the existing town',async()=>{
  const {slot,idb,journal,raw,end}=setup();
  await journal().stage(raw,end);
  await idb.write({...await idb.read(),raw:'{}'});
  assert.equal(await journal().recover(),false);
  idb.read=()=>Promise.reject(Error('offline'));
  assert.equal(await journal().recover(),false);
  assert.equal(slot.getItem(key),raw);
});
