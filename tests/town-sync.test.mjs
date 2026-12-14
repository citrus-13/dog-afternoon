import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {fresh,key} from '../town-state.js';
import {profile,activeKey,restore,synced,syncState} from '../town-session.js';
import {encodeSave,decodeSave} from '../town-backup.js';

class Storage{
  data=new Map();
  getItem(k){return this.data.get(k)??null;}
  setItem(k,v){this.data.set(k,String(v));}
  removeItem(k){this.data.delete(k);}
}
function fixture(){
  const base=new Storage(),slot=profile(base,'alice');
  slot.setItem(key,JSON.stringify(fresh(Date.now())));
  base.setItem(activeKey,slot.id);
  return {base,slot};
}
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return {promise,resolve,reject};};
const flush=()=>new Promise(resolve=>setImmediate(resolve));
function accountHarness(api){
  const {base,slot}=fixture(),timers=[],events={},status={textContent:''},badge={dataset:{}};
  synced(slot,1,encodeSave(slot));
  let onUser;
  const win={addEventListener:(name,fn)=>events[name]=fn};win.top=win;
  const context=vm.createContext({profile,activeKey,restore,synced,syncState,encodeSave,decodeSave,key,
    localStorage:base,navigator:{onLine:true},window:win,location:{reload(){}},
    document:{querySelector:q=>q==='#syncStatus'?status:q==='#account'?badge:null,addEventListener(){}},
    setTimeout:fn=>{timers.push(fn);return timers.length;},clearTimeout(){},
    connect:fn=>{onUser=fn;fn({uid:'alice',emailVerified:true},api);return Promise.resolve(api);},
    cloudEnabled:true,isSimulator:false,portrait(){}});
  const source=readFileSync(new URL('../town-accounts.js',import.meta.url),'utf8')
    .replace(/^import .*;\n/gm,'').replace('export function accounts','function accounts');
  vm.runInContext(source+'\nglobalThis.makeAccounts=accounts;',context);
  const accounts=context.makeAccounts({slot,popup(){},syncPosition(){},toast(){}});
  return {base,slot,accounts,timers,events,status,badge,
    authenticate:uid=>onUser(uid?{uid,emailVerified:true}:null,api),
    change(){const s=JSON.parse(slot.getItem(key));s.bones++;slot.setItem(key,JSON.stringify(s));},
    async upload(){accounts.queue();timers.shift()();await flush();}};
}

test('invalid imports leave the existing undo copy and live save untouched',()=>{
  const {slot}=fixture();slot.setItem('rollback','previous undo');
  const before=slot.getItem(key);
  assert.throws(()=>restore(slot,'{}'),/INVALID_SAVE/);
  assert.equal(slot.getItem('rollback'),'previous undo');assert.equal(slot.getItem(key),before);
});

test('a silently dropped undo write prevents replacing the live save',()=>{
  const {base,slot}=fixture(),before=slot.getItem(key),normal=base.setItem.bind(base);
  slot.setItem('rollback','older undo');
  const other=fixture().slot,s=JSON.parse(other.getItem(key));s.bones=100;other.setItem(key,JSON.stringify(s));
  base.setItem=(k,v)=>{if(!k.endsWith('.rollback'))normal(k,v);};
  assert.throws(()=>restore(slot,encodeSave(other)),/STORAGE_WRITE_FAILED/);
  assert.equal(slot.getItem(key),before);assert.equal(slot.getItem('rollback'),'older undo');
});

test('failed revision persistence never marks a dirty snapshot synced',()=>{
  const {base,slot}=fixture(),text=encodeSave(slot),normal=base.setItem.bind(base);
  base.setItem=(k,v)=>{if(!k.endsWith('.revision'))normal(k,v);};
  assert.throws(()=>synced(slot,2,text),/STORAGE_WRITE_FAILED/);
  assert.equal(syncState(slot).dirty,true);assert.equal(slot.getItem('synced'),null);
});

test('invalid stored revisions cannot become cloud transaction preconditions',()=>{
  const {slot}=fixture();
  for(const value of ['Infinity','-1','1.5','NaN','9007199254740992']){
    slot.setItem('revision',value);assert.equal(syncState(slot).rev,0);
  }
});

test('portable saves retain hide and seek progress',()=>{
  const {slot}=fixture(),s=JSON.parse(slot.getItem(key));
  s.life.seekDay=s.day;s.life.seekWins=8;slot.setItem(key,JSON.stringify(s));
  const saved=decodeSave(encodeSave(slot));
  assert.equal(saved.town.life.seekDay,s.day);assert.equal(saved.town.life.seekWins,8);
});

test('a slow pre-upload read rechecks the cloud instead of inventing a conflict',async()=>{
  const initial=deferred(),write=deferred();let reads=0,uploaded;
  const h=accountHarness({read:()=>++reads===1?initial.promise:Promise.resolve({revision:2,payload:uploaded}),
    write:(_uid,_rev,text)=>{uploaded=text;return write.promise;}});
  const original=encodeSave(h.slot);h.change();await h.upload();
  write.resolve(2);await flush();initial.resolve({revision:1,payload:original});await flush();await flush();
  assert.equal(reads,2);assert.equal(syncState(h.slot).rev,2);assert.equal(syncState(h.slot).dirty,false);
  assert.equal(h.badge.dataset.state,'active');assert.match(h.status.textContent,/已同步/);
});

test('late upload success cannot update sync metadata after the account changes',async()=>{
  const read=deferred(),write=deferred();
  const h=accountHarness({read:()=>read.promise,write:()=>write.promise});
  read.resolve({revision:1,payload:encodeSave(h.slot)});await flush();h.change();await h.upload();
  h.base.setItem(activeKey,'bob');h.authenticate('bob');write.resolve(2);await flush();
  assert.equal(syncState(h.slot).rev,1);assert.equal(syncState(h.slot).dirty,true);
  assert.equal(h.base.getItem(activeKey),'bob');assert.match(h.status.textContent,/请登录原账号/);
});

test('a different cloud revision preserves local progress until an explicit choice',async()=>{
  const read=deferred();let writes=0;
  const h=accountHarness({read:()=>read.promise,write:()=>{writes++;}}),before=h.slot.getItem(key);
  read.resolve({revision:2,payload:'different cloud progress'});await flush();
  assert.equal(writes,0);assert.equal(h.slot.getItem(key),before);
  assert.equal(h.badge.dataset.state,'conflict');assert.match(h.status.textContent,/请选择存档/);
});

test('overlapping reconnect reads ignore the superseded response',async()=>{
  const first=deferred(),second=deferred();let reads=0;
  const h=accountHarness({read:()=>++reads===1?first.promise:second.promise,write:()=>assert.fail('unexpected write')});
  const latest=h.events.online();second.resolve({revision:1,payload:encodeSave(h.slot)});await latest;
  first.resolve({revision:4,payload:'stale'});await flush();
  assert.equal(h.badge.dataset.state,'active');assert.match(h.status.textContent,/已同步/);
});
