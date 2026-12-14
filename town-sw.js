/* Offline shell. Never cache account, device, nutrition or invitation requests. */
importScripts('./town-cache.js');
const root=self.registration.scope;
const prefix='tail-town:'+new URL(root).pathname+':';
const name=prefix+TOWN_RELEASE;
const files=new Map(Object.entries(TOWN_FILES).map(([file,hash])=>[new URL(file,root).href,hash]));
const game=new URL('town.html',root).href;
async function checked(url){
  const res=await fetch(url,{cache:'reload',credentials:'omit',redirect:'error'});
  if(!res.ok)throw Error('Missing local asset');
  const hash=await crypto.subtle.digest('SHA-256',await res.clone().arrayBuffer());
  const hex=Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
  if(hex!==files.get(url))throw Error('Release not ready');
  return res;
}
async function install(){
  // Check every resource before writing. A partial rollout must not evict a working game.
  const entries=await Promise.all([...files.keys()].map(async url=>[url,await checked(url)]));
  const cache=await caches.open(name);
  await Promise.all(entries.map(([url,response])=>cache.put(url,response)));
  await self.skipWaiting();
}
self.addEventListener('install',event=>event.waitUntil(install()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const key of await caches.keys())if(key!==name&&key.startsWith(prefix))await caches.delete(key);
  await self.clients.claim();
})()));
self.addEventListener('message',event=>{
  if(event.data?.type!=='town-cache-check'||!event.ports[0])return;
  event.waitUntil((async()=>{
    try{
      const cache=await caches.open(name),urls=new Set((await cache.keys()).map(r=>r.url));
      for(const url of files.keys())if(!urls.has(url))await cache.put(url,await checked(url));
      event.ports[0].postMessage({ready:true,release:TOWN_RELEASE});
    }catch{event.ports[0].postMessage({ready:false});}
  })());
});
self.addEventListener('fetch',event=>{
  const req=event.request;
  if(req.method!=='GET'||!req.url.startsWith(root)||req.headers.has('range'))return;
  const u=new URL(req.url);
  u.hash='';
  const route=u.origin+u.pathname;
  let key=u.href;
  if(req.mode==='navigate'){
    if(route!==game&&route!==root&&route!==root+'index.html')return;
    if([...u.searchParams.keys()].some(q=>!['app','install','place','beta'].includes(q)))return;
    key=game;
  }
  if(!files.has(key))return;
  event.respondWith((async()=>{
    const cache=await caches.open(name);
    const cached=await cache.match(key);
    if(cached)return cached;
    try{
      const response=await checked(key);
      await cache.put(key,response.clone());return response;
    }catch{return fetch(req);}
  })());
});
