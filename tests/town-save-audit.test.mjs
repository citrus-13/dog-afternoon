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
const deferred=()=>{let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve};};
const flush=()=>new Promise(r=>setImmediate(r));
function harness(){
  const base=new Storage(),slot=profile(base,'alice'),write=deferred();
  slot.setItem(key,JSON.stringify(fresh(Date.now())));base.setItem(activeKey,'alice');
  const original=encodeSave(slot);synced(slot,1,original);
  const remote=JSON.parse(original);remote.town.bones=99;
  const payload=JSON.stringify(remote),writes=[];let reloads=0;
  const page={querySelectorAll:()=>[]},message={textContent:''},badge={dataset:{}};
  const nodes={'dialog[open] #accountPage':page,'#accountMessage':message,'#account':badge};
  const window={addEventListener(){}};window.top=window;
  const api={read:async()=>({revision:1,payload:original,history:[]}),write:(...args)=>{writes.push(args);return write.promise;}};
  const context=vm.createContext({profile,activeKey,restore,synced,syncState,encodeSave,decodeSave,key,
    localStorage:base,navigator:{onLine:true},window,location:{reload(){reloads++;}},
    document:{querySelector:q=>nodes[q]??null,addEventListener(){}},
    setTimeout,clearTimeout,connect:fn=>{fn({uid:'alice',emailVerified:true},api);return Promise.resolve(api);},
    cloudEnabled:true,isSimulator:false,portrait(){}});
  let source=readFileSync(new URL('../town-accounts.js',import.meta.url),'utf8')
    .replace(/^import .*;\n/gm,'').replace('export function accounts','function accounts')
    .replace('return {queue,open(){','globalThis.testRun=run;globalThis.testVersions=v=>files=v;return {queue,open(){');
  vm.runInContext(source+'\nglobalThis.makeAccounts=accounts;',context);
  context.makeAccounts({slot,popup(){},syncPosition(){},toast(){}});
  return {base,slot,original,payload,write,writes,message,reloads:()=>reloads,async beginRestore(){
    await flush();context.testVersions([{payload,uid:'alice',revision:1,epoch:1}]);
    await context.testRun('version0');return context.testRun('confirm');
  }};
}

test('a cloud restore finishing after another tab switches accounts cannot overwrite or reactivate the old slot',async()=>{
  const h=harness(),before=h.slot.getItem(key),pending=h.beginRestore();
  await flush();assert.equal(h.writes.length,1);
  h.base.setItem(activeKey,'bob');h.write.resolve(2);await pending;
  assert.equal(h.base.getItem(activeKey),'bob');assert.equal(h.reloads(),0);
  assert.equal(h.slot.getItem(key),before);assert.equal(syncState(h.slot).rev,1);
  assert.match(h.message.textContent,/请先登录/);
});

test('the same cloud restore applies while the selected account remains current',async()=>{
  const h=harness(),pending=h.beginRestore();await flush();h.write.resolve(2);await pending;
  assert.equal(JSON.parse(h.slot.getItem(key)).bones,99);assert.equal(syncState(h.slot).rev,2);
  assert.equal(h.base.getItem(activeKey),'alice');assert.equal(h.reloads(),1);
});

test('a malformed care backup leaves both the live save and undo snapshot unchanged',()=>{
  const base=new Storage(),slot=profile(base,'alice');slot.setItem(key,JSON.stringify(fresh(Date.now())));
  slot.setItem('rollback','previous undo');const before=[...base.data],bad=JSON.parse(encodeSave(slot));
  bad.care={version:2,dogs:{town_pet:{affection:12,fullness:'bad'}}};
  assert.throws(()=>restore(slot,JSON.stringify(bad)),/INVALID_SAVE/);assert.deepEqual([...base.data],before);
});
