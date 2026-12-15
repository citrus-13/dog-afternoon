import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {createHash,webcrypto} from 'node:crypto';

const workerSource=await readFile(new URL('../town-sw.js',import.meta.url),'utf8');
const installSource=(await readFile(new URL('../town-install.js',import.meta.url),'utf8')).replaceAll('export function ','function ');
const root='https://example.test/town/';
const digest=value=>createHash('sha256').update(value).digest('hex');
function worker({clients=[],bad=false}={}){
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
      return new Response(bad&&path==='town.js?v=new'?'partial deploy':bodies[path]||'private response');
    },
    self:{registration:{scope:root},addEventListener(type,fn){handlers[type]=fn;},async skipWaiting(){skipped++;},clients:{async claim(){claimed++;},async matchAll(){return clients.map(id=>({id,postMessage:data=>messages.push({id,data})}));}}}
  });
  vm.runInContext(workerSource,context);
  async function lifecycle(type){let pending;handlers[type]({waitUntil(value){pending=value;}});return pending;}
  function request(url,{mode='cors',method='GET',range=false}={}){
    let pending;handlers.fetch({request:{url,method,mode,headers:{has:key=>range&&key==='range'}},respondWith(value){pending=value;}});return pending;
  }
  async function status(){let pending,result;handlers.message({data:{type:'town-cache-check'},ports:[{postMessage:data=>{result=data;}}],waitUntil(value){pending=value;}});await pending;return result;}
  return {stores,network,messages,caches,lifecycle,request,status,get skipped(){return skipped;},get claimed(){return claimed;}};
}

test('partial release cannot replace the last complete shell',async()=>{
  const sw=worker({bad:true});
  await (await sw.caches.open('tail-town:/town/:old')).put(root+'town.html',new Response('old html'));
  await assert.rejects(sw.lifecycle('install'),/Release not ready/);
  assert.equal(sw.skipped,0);
  assert.deepEqual([...sw.stores.keys()],['tail-town:/town/:old']);
});

test('activation keeps old tab modules, serves current navigation and announces updates',async()=>{
  const sw=worker({clients:['tab-a','tab-b']});
  await (await sw.caches.open('tail-town:/town/:old')).put(root+'town.js?v=old',new Response('old js'));
  await sw.lifecycle('install');await sw.lifecycle('activate');
  assert.equal(sw.skipped,1);assert.equal(sw.claimed,1);
  assert.equal(sw.stores.has('tail-town:/town/:old'),true);
  assert.equal(await (await sw.request(root+'town.js?v=old')).text(),'old js');
  assert.equal(await (await sw.request(root+'town.html?install=1',{mode:'navigate'})).text(),'new html');
  assert.equal(sw.messages.length,2);
  assert.equal(sw.messages[0].data.shell,root+'town.js?v=new');
});

test('unused older shells are removed only when no window remains',async()=>{
  const sw=worker();await sw.caches.open('tail-town:/town/:old');await sw.caches.open('unrelated');
  await sw.lifecycle('install');await sw.lifecycle('activate');
  assert.equal(sw.stores.has('tail-town:/town/:old'),false);
  assert.equal(sw.stores.has('unrelated'),true);
});

test('account, invitation and device data never enter shell caches',async()=>{
  const sw=worker();await sw.lifecycle('install');
  const baseline=[...sw.stores.values()].reduce((n,cache)=>n+cache.size,0);
  assert.equal(sw.request(root+'town.html?token=private',{mode:'navigate'}),undefined);
  assert.equal(sw.request(root+'api/device',{method:'POST'}),undefined);
  assert.equal(sw.request('https://cloud.example.test/account'),undefined);
  await sw.request(root+'api/account?token=private');
  await sw.request(root+'town.js?v=new&token=private');
  assert.equal([...sw.stores.values()].reduce((n,cache)=>n+cache.size,0),baseline);
  assert.equal(sw.stores.values().next().value.has(root+'api/account?token=private'),false);
});

test('offline inspection reports a complete shell and repairs only verified assets',async()=>{
  const sw=worker();await sw.lifecycle('install');
  sw.stores.get('tail-town:/town/:new').delete(root+'town.js?v=new');
  const status=await sw.status();
  assert.equal(status.ready,true);assert.equal(status.release,'new');
  assert.equal(sw.stores.get('tail-town:/town/:new').has(root+'town.js?v=new'),true);
  assert.equal(sw.network.at(-1).options.credentials,'omit');
  const broken=worker({bad:true});
  const failed=await broken.status();assert.equal(failed.ready,false);
  assert.equal(broken.stores.get('tail-town:/town/:new').size,0);
});

function page(){
  const swEvents={},windowEvents={},nodes=new Map();let reloads=0,shared,popupTitle;
  const node=()=>({hidden:false,dataset:{},textContent:'',isConnected:true});
  const window={addEventListener(type,fn){windowEvents[type]=fn;}};window.top=window;
  const status={ready:true,release:'new',shell:root+'town.js?v=new'};
  class Channel{
    constructor(){this.port1={close(){}};this.port2={postMessage:data=>this.port1.onmessage?.({data})};}
  }
  const sw={controller:{postMessage(data,ports){ports[0].postMessage(status);}},addEventListener(type,fn){swEvents[type]=fn;}};
  const context=vm.createContext({URL,MessageChannel:Channel,setTimeout,clearTimeout,window,matchMedia:()=>({matches:false}),
    navigator:{onLine:false,userAgent:'Desktop',serviceWorker:sw,share:async data=>{shared=data;}},
    location:{href:root+'town.html?device=private&token=secret#invite=secret',reload(){reloads++;}},
    document:{querySelector(selector){return selector.startsWith('script[')?{src:root+'town.js?v=old'}:nodes.get(selector);},createElement:()=>node()}
  });
  vm.runInContext(installSource,context);
  function panel(){context.installPanel((title,html)=>{popupTitle=title;context.apkURL=html.match(/id="androidDownload"[^>]+href="([^"]+)"/)?.[1];for(const match of html.matchAll(/id="([^"]+)"/g))nodes.set('#'+match[1],node());});}
  return {context,nodes,swEvents,windowEvents,panel,get reloads(){return reloads;},get shared(){return shared;},get popupTitle(){return popupTitle;}};
}
const settle=()=>new Promise(resolve=>setImmediate(resolve));
test('new active shell prompts without reloading; explicit update waits for saving',async()=>{
  const ui=page();let offer,saves=0;
  ui.context.initInstall({onUpdate:value=>{offer=value;},beforeReload:async()=>{saves++;}});
  await settle();
  assert.equal(offer.available,true);assert.equal(ui.reloads,0);
  ui.swEvents.message({data:{type:'town-shell-ready',ready:true,release:'new',shell:root+'town.js?v=new'}});
  assert.equal(ui.reloads,0);
  ui.panel();assert.equal(ui.nodes.get('#updateTown').hidden,false);
  await offer.reload();assert.equal(saves,1);assert.equal(ui.reloads,1);
});

test('release install panel shares only a clean game URL and preserves installation QR',async()=>{
  const ui=page();ui.panel();
  // A new native build must not expose a broken link before its signed APK is published.
  const {publishedAndroidVersion:version}=JSON.parse(await readFile(new URL('../mobile/package.json',import.meta.url),'utf8'));
  assert.match(version,/^\d+\.\d+\.\d+$/);
  assert.equal(ui.popupTitle,'尾巴镇 · '+version);
  assert.equal(ui.context.apkURL,'https://github.com/citrus-13/dog-afternoon/releases/download/v'+version+'-beta.1/TailTown-'+version+'.apk');
  await ui.nodes.get('#shareTown').onclick({target:ui.nodes.get('#shareTown')});
  assert.equal(ui.shared.url,root+'town.html');
  assert.equal(ui.shared.title,ui.popupTitle);
  assert.match(installSource,/assets\/town-join\.png/);
  assert.doesNotMatch(installSource,/内测|inviteBeta/);
});

test('signed APK is only offered to ordinary desktop and Android browsers',()=>{
  for(const [browser,native,offer] of [['Desktop',false,true],['Android Chrome',false,true],['Android MicroMessenger',false,false],['iPhone Safari',false,false],['Android',true,false]]){
    const ui=page();
    ui.context.navigator.userAgent=browser;
    ui.context.__TAIL_TOWN_NATIVE__=native;
    ui.panel();assert.equal(ui.nodes.has('#androidDownload'),offer,browser);
    if(offer)assert.doesNotMatch(ui.context.apkURL,/secret|private|invite|[?#]/);
  }
});

test('iPhone and in-app Safari instructions do not loop after Home Screen launch',async()=>{
  for(const [browser,standalone] of [['iPhone Safari',false],['iPhone MicroMessenger',false],['iPhone Safari',true]]){
    const ui=page(),nav=ui.context.navigator;nav.userAgent=browser;nav.standalone=standalone;
    let data;nav.clipboard={writeText:v=>{data=v;}};
    ui.panel();assert.equal(ui.nodes.has('#appleSteps'),!standalone);
    if(browser.includes('MicroMessenger')){
      await ui.nodes.get('#copySafari').onclick();assert.equal(data,root+'town.html?install=1');
    }else assert.equal(ui.nodes.has('#copySafari'),false);
    assert.equal(ui.nodes.get('#nativeInstall').hidden,true);
  }
});
test('failed pre-update save prevents a reload',async()=>{
  const ui=page();let offer;
  ui.context.initInstall({onUpdate:value=>{offer=value;},beforeReload:()=>{throw Error('save blocked');}});
  await settle();await offer.reload();assert.equal(ui.reloads,0);
});
