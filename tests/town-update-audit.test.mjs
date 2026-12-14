import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {createHash,webcrypto} from 'node:crypto';

const workerSource=await readFile(new URL('../town-sw.js',import.meta.url),'utf8');
const installSource=(await readFile(new URL('../town-install.js',import.meta.url),'utf8')).replaceAll('export function ','function ');
const root='https://example.test/town/';
const digest=value=>createHash('sha256').update(value).digest('hex');
function worker({clients=[],bad=false,partial=false}={}){
  const handlers={},stores=new Map(),network=[],messages=[];
  const bodies={'town.html':'new html','town.js?v=new':'new js'};
  const files=Object.fromEntries(Object.entries(bodies).map(([file,body])=>[file,digest(body)]));
  let skipped=0,claimed=0;
  const caches={
    async keys(){return [...stores.keys()];},
    async delete(key){return stores.delete(key);},
    async open(key){
      if(!stores.has(key))stores.set(key,new Map());
      const entries=stores.get(key);
      return {async put(url,response){entries.set(url,response.clone());},async match(url){return entries.get(url)?.clone();},async keys(){return [...entries.keys()].map(url=>({url}));}};
    }
  };
  const context=vm.createContext({URL,Response,Uint8Array,Map,Set,crypto:webcrypto,TOWN_RELEASE:'new',TOWN_FILES:files,importScripts(){},caches,
    fetch:async(url,options)=>{
      url=typeof url==='string'?url:url.url;network.push({url,options});
      const path=url.slice(root.length);
      return new Response(bad&&path==='town.js?v=new'?'partial deploy':bodies[path]||'private response',{status:partial?206:200});
    },
    self:{registration:{scope:root},addEventListener(type,fn){handlers[type]=fn;},async skipWaiting(){skipped++;},clients:{async claim(){claimed++;},async matchAll(){return clients.map(id=>({id,postMessage:data=>messages.push({id,data})}));}}}
  });
  vm.runInContext(workerSource,context);
  async function lifecycle(type){let pending;handlers[type]({waitUntil(value){pending=value;}});return pending;}
  function request(url,{mode='cors',method='GET',range=false,cache='default'}={}){
    let pending;handlers.fetch({request:{url,method,mode,cache,headers:{has:key=>range&&key==='range'}},respondWith(value){pending=value;}});return pending;
  }
  async function status(source,shell){let pending,result;handlers.message({source:source?{id:source}:undefined,data:{type:'town-cache-check',shell},ports:[{postMessage:data=>{result=data;}}],waitUntil(value){pending=value;}});await pending;return result;}
  return {stores,network,messages,caches,lifecycle,request,status,registration:context.self.registration,get skipped(){return skipped;},get claimed(){return claimed;}};
}

test('a current window checking its cache cannot discard an installing or waiting release',async()=>{
  const sw=worker({clients:['current']});
  await sw.lifecycle('install');await sw.lifecycle('activate');
  const next='tail-town:/town/:next';
  await sw.caches.open(next);
  for(const phase of ['installing','waiting']){
    sw.registration[phase]={};
    await sw.status('current',root+'town.js?v=new');
    assert.ok(sw.stores.has(next));
    sw.registration[phase]=null;
  }
});

test('closed old tabs release caches only after all surviving tabs identify the current shell',async()=>{
  const clients=['current','legacy'];const sw=worker({clients});
  await sw.caches.open('tail-town:/town/:old');await sw.caches.open('unrelated');
  await sw.lifecycle('install');await sw.lifecycle('activate');
  await sw.status('current',root+'town.js?v=new');
  assert.equal(sw.stores.has('tail-town:/town/:old'),true);
  await sw.status('legacy',root+'town.js?v=old');
  assert.equal(sw.stores.has('tail-town:/town/:old'),true);
  clients.pop();await sw.status('current',root+'town.js?v=new');
  assert.equal(sw.stores.has('tail-town:/town/:old'),false);
  assert.equal(sw.stores.has('tail-town:/town/:new'),true);
  assert.equal(sw.stores.has('unrelated'),true);
});
test('partial HTTP responses never install or announce a ready shell',async()=>{
  const sw=worker({partial:true});await assert.rejects(sw.lifecycle('install'),/Missing local asset/);
  assert.equal(sw.skipped,0);assert.equal(sw.stores.size,0);
  assert.equal((await sw.status()).ready,false);
});
test('invalid only-if-cached requests bypass service worker handling',()=>{
  const sw=worker();
  assert.equal(sw.request(root+'town.js?v=new',{cache:'only-if-cached',mode:'cors'}),undefined);
});
test('controller changes during inspection inspect the new worker and ignore stale results',async()=>{
  const swEvents={},windowEvents={};let oldReply,checks=0,offer;
  class Channel{constructor(){this.port1={close(){}};this.port2={postMessage:data=>this.port1.onmessage?.({data})};}}
  const old={postMessage(data,ports){oldReply=()=>ports[0].postMessage({ready:true,release:'old',shell:root+'town.js?v=old'});}};
  const next={postMessage(data,ports){checks++;assert.equal(data.shell,root+'town.js?v=page');ports[0].postMessage({ready:true,release:'new',shell:root+'town.js?v=new'});}};
  const sw={controller:old,addEventListener(type,fn){swEvents[type]=fn;}};
  const window={addEventListener(type,fn){windowEvents[type]=fn;}};window.top=window;
  const context=vm.createContext({URL,MessageChannel:Channel,setTimeout,clearTimeout,window,matchMedia:()=>({matches:false}),
    navigator:{onLine:false,userAgent:'Desktop',serviceWorker:sw},location:{href:root+'town.html'},
    document:{querySelector:selector=>selector.startsWith('script[')?{src:root+'town.js?v=page'}:null}});
  vm.runInContext(installSource,context);context.initInstall({onUpdate:value=>{offer=value;}});
  sw.controller=next;swEvents.controllerchange();oldReply();
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(checks,1);assert.equal(offer.release,'new');
  swEvents.message({source:old,data:{type:'town-shell-ready',ready:true,release:'old',shell:root+'town.js?v=old'}});
  assert.equal(offer.release,'new');
  windowEvents.focus();await new Promise(resolve=>setImmediate(resolve));assert.equal(checks,2);
});
