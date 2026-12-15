import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {fresh,key} from '../town-state.js';
import {profile,activeKey,restore,synced,syncState} from '../town-session.js';
import {encodeSave,decodeSave} from '../town-backup.js';
import {journal} from '../town-journal.js';

class Storage{
  data=new Map();
  get length(){return this.data.size;}
  key(i){return [...this.data.keys()][i]??null;}
  getItem(k){return this.data.get(k)??null;}
  setItem(k,v){this.data.set(k,String(v));}
  removeItem(k){this.data.delete(k);}
}
const deferred=()=>{let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve};};
const flush=()=>new Promise(r=>setImmediate(r));
function harness({guest=false}={}){
  const base=new Storage(),slot=profile(base,guest?'':'alice'),write=deferred(),state=fresh(Date.now());
  slot.setItem(key,JSON.stringify(state));if(!guest)base.setItem(activeKey,'alice');
  const original=encodeSave(slot);if(!guest)synced(slot,1,original);
  const letters=guest?journal({slot,get:()=>state}):undefined;
  const remote=JSON.parse(original);remote.town.bones=99;
  const payload=JSON.stringify(remote),writes=[];let reloads=0;
  const page={querySelectorAll:()=>[]},message={textContent:''},badge={dataset:{}};
  const nodes={'dialog[open] #accountPage':page,'#accountMessage':message,'#account':badge};
  const window={addEventListener(){}};window.top=window;
  let cloud=guest?null:{revision:1,payload:original,history:[]};
  const api={read:async()=>cloud,write:async(...args)=>{
    writes.push(args);const revision=await write.promise;cloud={revision,payload:args[2],history:[]};return revision;
  }};
  const context=vm.createContext({profile,activeKey,restore,synced,syncState,encodeSave,decodeSave,journal,key,
    localStorage:base,navigator:{onLine:true},window,location:{reload(){reloads++;}},
    document:{querySelector:q=>nodes[q]??null,addEventListener(){}},
    setTimeout,clearTimeout,connect:fn=>{fn({uid:'alice',emailVerified:true},api);return Promise.resolve(api);},
    cloudEnabled:true,isSimulator:false,providerReady:()=>false,portrait(){}});
  let source=readFileSync(new URL('../town-accounts.js',import.meta.url),'utf8')
    .replace(/^import .*;\n/gm,'').replace('export function accounts','function accounts')
    .replace('return {queue,open(){','globalThis.testRun=run;globalThis.testVersions=v=>files=v;return {queue,open(){');
  vm.runInContext(source+'\nglobalThis.makeAccounts=accounts;',context);
  context.makeAccounts({slot,popup(){},syncPosition(){},toast(){},letters});
  return {base,slot,letters,original,payload,write,writes,message,run:(...args)=>context.testRun(...args),reloads:()=>reloads,async beginRestore(){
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

for(const action of ['file','undo'])for(const selected of ['bob','']){
  test(`local ${action} confirmation cannot replace the old slot after switching to ${selected||'guest'}`,async()=>{
    const h=harness();await flush();h.slot.setItem('rollback',h.payload);
    await h.run(action,{size:h.payload.length,text:async()=>h.payload});
    const before=[...h.base.data];
    if(selected)h.base.setItem(activeKey,selected);else h.base.removeItem(activeKey);
    await h.run('confirm');
    assert.equal(h.base.getItem(activeKey),selected||null);assert.equal(h.reloads(),0);
    assert.deepEqual([...h.base.data].filter(([k])=>k!==activeKey),before.filter(([k])=>k!==activeKey));
    assert.match(h.message.textContent,/请先登录/);
  });
}

test('a local restore still succeeds for the current guest slot',async()=>{
  const h=harness({guest:true});
  await h.run('file',{size:h.payload.length,text:async()=>h.payload});await h.run('confirm');
  assert.equal(JSON.parse(h.slot.getItem(key)).bones,99);assert.equal(h.reloads(),1);
  assert.equal(h.base.getItem(activeKey),null);assert.equal(h.slot.getItem('rollback'),h.original);
});

test('failed guest diary migration leaves binding retryable and then transfers all entries',async()=>{
  const h=harness({guest:true}),first=h.letters.write('guest diary');
  h.letters.merge(JSON.stringify({format:'tail-town-letters',version:1,entries:[
    {...first,day:'2026-12-01',text:'earlier day'}, {...first,day:'2026-12-02',text:'another day'}
  ]}));
  const source=h.letters.exportText(),dest=profile(h.base,'alice'),normal=h.base.setItem.bind(h.base);
  let migrated=0;
  h.base.setItem=(k,v)=>{
    if(k.startsWith(dest.prefix+'tail-town.letter.v1.')&&++migrated===2)throw Error('quota');
    normal(k,v);
  };
  h.write.resolve(1);
  await h.run('link');await h.run('confirm');
  assert.equal(h.writes.length,0);assert.equal(dest.getItem(key),null);
  assert.equal(journal({slot:dest}).list().length,0);assert.equal(h.base.getItem(activeKey),null);
  assert.equal(h.letters.exportText(),source);
  h.base.setItem=normal;
  await h.run('link');await h.run('confirm');
  assert.equal(h.writes.length,1);assert.equal(h.base.getItem(activeKey),'alice');
  assert.equal(journal({slot:dest}).exportText(),source);assert.equal(h.letters.exportText(),source);
  assert.equal(syncState(dest).rev,1);assert.equal(h.reloads(),1);
});

for(const fail of ['undo','letter','care','town',null]){
  test('combined archive restore '+(fail?'rolls back after a failed '+fail+' write':'commits before publishing imported days'),()=>{
    const base=new Storage(),slot=profile(base,'alice'),state=fresh(Date.now());
    slot.setItem(key,JSON.stringify(state));slot.setItem('rollback','older undo');
    const beforeTown=encodeSave(slot),other=profile(base,'bob');
    other.setItem('rollback','other undo');
    const changes=[];
    const letters=journal({slot,get:()=>state,clock:()=>new Date(2026,1,1,12),changed(){
      changes.push(JSON.parse(slot.getItem(key)).bones);
    }});
    const first=letters.write('已有的内容');changes.length=0;
    const raw=JSON.stringify({...JSON.parse(letters.exportText()),entries:[
      {...first,text:'旧的内容'},{...first,day:'2026-02-02',text:'补回这一天'},{...first,day:'2026-02-03',text:'和小狗一起回家'}
    ]});
    const incoming=JSON.parse(beforeTown);incoming.town.bones=87;
    const snapshot=new Map(base.data),original=slot.setItem;
    let once=true;
    slot.setItem=(k,v)=>{
      const step=k===key?'town':k==='rollback'?'undo':k.startsWith('tail-town.letter.v1.')?'letter':'care';
      if(once&&fail===step&&(step!=='letter'||k.endsWith('02-03'))){once=false;throw Error('quota');}
      original(k,v);
    };
    const importAll=()=>restore(slot,JSON.stringify(incoming),{letters,raw});
    if(fail){
      assert.throws(importAll,{code:'STORAGE_WRITE_FAILED'});
      assert.equal(once,false);assert.deepEqual(changes,[]);
      assert.deepEqual(base.data,snapshot);
    }
    importAll();
    assert.deepEqual(changes,[87]);assert.equal(slot.getItem('rollback'),beforeTown);
    assert.deepEqual(letters.list().map(e=>e.text),['和小狗一起回家','补回这一天','已有的内容']);
    assert.equal(other.getItem('rollback'),'other undo');
  });
}
