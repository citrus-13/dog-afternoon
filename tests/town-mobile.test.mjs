import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import vm from 'node:vm';
import {webcrypto} from 'node:crypto';
import {key,fresh} from '../town-state.js';
import {profile,restore,synced,syncState} from '../town-session.js';
import {encodeSave} from '../town-backup.js';
import {YardMeals} from '../yard-meal.js';
import {writeSnapshot} from '../town-cloud.js';
const src=new URL('../',import.meta.url);
const file=name=>readFileSync(new URL(name,src));
class Local{
  data=new Map();
  get length(){return this.data.size}
  key(i){return [...this.data.keys()][i]??null}
  setItem(k,v){this.data.set(k,v)}
  removeItem(k){this.data.delete(k)}
  getItem(k){return this.data.get(k)??null}
}
test('switching accounts preserves guest progress and separates all three bowls',()=>{
  const base=new Local();
  const slots=['','a','b'].map(id=>profile(base,id));
  slots.forEach((s,i)=>{
    const data=fresh(Date.now());data.bones=2+i;s.setItem(key,JSON.stringify(data));
    new YardMeals({storage:s}).serve((i+1)*10);
  });
  slots.forEach((s,i)=>{
    assert.equal(new YardMeals({storage:s}).state().inBowl,(i+1)*10);
    assert.equal(JSON.parse(s.getItem(key)).bones,2+i);
  });
  const a=slots[1],b=slots[2];
  const before=encodeSave(b);
  synced(a,2,encodeSave(a));assert.equal(syncState(a).dirty,false);
  restore(b,encodeSave(a));
  assert.equal(b.getItem('rollback'),before);
  assert.equal(syncState(b).rev,0);
  assert.equal(JSON.parse(b.getItem(key)).bones,3);
  assert.throws(()=>profile(base,'../'));
});
test('mobile install manifest, actual icon dimensions and complete versioned shell',()=>{
  const manifest=JSON.parse(file('town.webmanifest'));
  assert.equal(manifest.display,'standalone');assert.equal(manifest.start_url,'./town.html?app=1');
  for(const image of manifest.icons){
    const png=file(image.src);assert.equal(image.sizes,png.readUInt32BE(16)+'x'+png.readUInt32BE(20));
  }
  execFileSync(process.execPath,['build-town-cache.mjs','--check'],{cwd:src});
});
const root='https://beta.example/dog-afternoon/';
function service(bad){
  const events={},store=new Map(),scope={};
  const cache={keys:async()=>[...store.keys()].map(url=>({url})),match:async u=>store.get(u)?.clone(),put:async(u,r)=>store.set(u,r)};
  const self={registration:{scope:root},addEventListener:(name,f)=>events[name]=f,clients:{claim:async()=>{}},skipWaiting:async()=>{}};
  const ctx=vm.createContext({self,URL,crypto:webcrypto,caches:{open:async()=>cache,keys:async()=>[]},
    importScripts:n=>vm.runInContext(String(file(n)),ctx),fetch:async u=>{
      const id=new URL(u).pathname.slice('/dog-afternoon/'.length);
      return new Response(id===bad?'inconsistent version':file(id));
    }});
  vm.runInContext(String(file('town-sw.js')),ctx);
  const launch=async()=>{let p;events.install({waitUntil:value=>p=value});await p;};
  const request=(suffix,mode='navigate',method='GET')=>{
    let result=null;events.fetch({request:{mode,method,url:new URL(suffix,root).href,headers:new Headers()},respondWith:p=>result=p});return result;
  };
  return {launch,store,request};
}
test('a partial release never installs a mixture of different shell versions',async()=>{
  const x=service('town-life.js');await assert.rejects(x.launch(),/Release not ready/);assert.equal(x.store.size,0);
});
test('app offline start returns correct HTML and static files, bypasses feeder, auth and unrelated apps',async()=>{
  const x=service();await x.launch();
  assert.ok(x.store.size>25);
  for(const path of ['town.html?app=1','town.html?install=1','town.html#visit=dogs','']){
    assert.equal(await (await x.request(path)).text(),String(file('town.html')));
  }
  for(const path of ['town.html?home=feeder&dog=hana','?view=pets','room.html','../some-other-game/','https://accounts.google.com/'])assert.equal(x.request(path),null);
  assert.equal(x.request('town.html','navigate','POST'),null);
  assert.equal(x.request('idToken','cors'),null);
});
test('permission errors stay errors unless a fresh read confirms a race or identical committed data',async()=>{
  const denied=Object.assign(new Error('denied'),{code:'permission-denied'});
  const attempt=data=>writeSnapshot({
    runTransaction:async()=>{throw denied;},getDoc:async()=>({data:()=>data})
  },null,null,3,'same');
  await assert.rejects(attempt({revision:4,payload:'other'}),e=>e.code==='conflict');
  await assert.rejects(attempt({revision:3,payload:'other'}),e=>e===denied);
  assert.equal(await attempt({revision:4,payload:'same'}),4);
});
