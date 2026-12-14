/* Offline shell. Never cache account, device, nutrition or invitation requests. */
importScripts('./town-cache.js');
const root=self.registration.scope;
const prefix='tail-town:'+new URL(root).pathname+':';
const name=prefix+TOWN_RELEASE;
const files=new Map(Object.entries(TOWN_FILES).map(([file,hash])=>[new URL(file,root).href,hash]));
const game=new URL('town.html',root).href;
const shell=[...files.keys()].find(url=>new URL(url).pathname===new URL('town.js',root).pathname);
const status=()=>({ready:true,release:TOWN_RELEASE,shell});
const clientShells=new Map();
async function townWindows(){
  const all=await self.clients.matchAll({type:'window',includeUncontrolled:true});
  return all.filter(client=>!client.url||client.url.startsWith(root));
}
async function prune(){
  const clients=await townWindows();
  // Unknown and older tabs retain every prior shell. A current tab can trigger
  // collection after older tabs close, without waiting for another deployment.
  if(clients.some(client=>clientShells.get(client.id)!==shell))return;
  const keys=await caches.keys();
  // Another worker may be filling the next release while this one is still active.
  if(self.registration.installing||self.registration.waiting)return;
  for(const key of keys)if(key!==name&&key.startsWith(prefix))await caches.delete(key);
  const live=new Set(clients.map(client=>client.id));
  for(const id of clientShells.keys())if(!live.has(id))clientShells.delete(id);
}
async function checked(url){
  const res=await fetch(url,{cache:'reload',credentials:'omit',redirect:'error'});
  if(res.status!==200)throw Error('Missing local asset');
  const hash=await crypto.subtle.digest('SHA-256',await res.clone().arrayBuffer());
  const hex=Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
  if(hex!==files.get(url))throw Error('Release not ready');
  return res;
}
async function install(){
  // Check every resource before writing. A partial rollout must not evict a working game.
  const entries=await Promise.all([...files.keys()].map(async url=>[url,await checked(url)]));
  const existed=(await caches.keys()).includes(name);
  const cache=await caches.open(name);
  try{for(const [url,response] of entries)await cache.put(url,response);}
  catch(err){if(!existed)await caches.delete(name);throw err;}
  await self.skipWaiting();
}
self.addEventListener('install',event=>event.waitUntil(install()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  // Open tabs can still request their previous versioned modules. Retain their shell
  // caches; only remove older releases when no window can still depend on them.
  const clients=await townWindows();
  if(!clients.length)await prune();
  await self.clients.claim();
  for(const client of clients)client.postMessage({type:'town-shell-ready',...status()});
})()));
self.addEventListener('message',event=>{
  if(event.data?.type!=='town-cache-check'||!event.ports?.[0])return;
  event.waitUntil((async()=>{
    try{
      const cache=await caches.open(name),urls=new Set((await cache.keys()).map(r=>r.url));
      const missing=await Promise.all([...files.keys()].filter(url=>!urls.has(url)).map(async url=>[url,await checked(url)]));
      for(const [url,response] of missing)await cache.put(url,response);
      event.ports[0].postMessage(status());
      if(event.source?.id&&event.data.shell){
        clientShells.set(event.source.id,event.data.shell);
        // Cache cleanup is maintenance; failure must not undo readiness.
        try{await prune();}catch{/* try again on the next inspection */}
      }
    }catch{event.ports[0].postMessage({ready:false});}
  })());
});
self.addEventListener('fetch',event=>{
  const req=event.request;
  if(req.method!=='GET'||!req.url.startsWith(root)||req.headers.has('range')||(req.cache==='only-if-cached'&&req.mode!=='same-origin'))return;
  const u=new URL(req.url);
  u.hash='';
  const route=u.origin+u.pathname;
  let key=u.href;
  if(req.mode==='navigate'){
    if(route!==game&&route!==root&&route!==root+'index.html')return;
    if([...u.searchParams.keys()].some(q=>!['app','install','place','beta'].includes(q)))return;
    key=game;
  }else if(!files.has(key)&&!/^[-\w]+\.(?:js|css)\?v=[-\w.]+$/.test(key.slice(root.length))){
    return;
  }
  // Only current manifest entries and exact prior shell entries are cacheable.
  // Unknown URLs may go to the network but are never written to CacheStorage.
  event.respondWith((async()=>{
    if(files.has(key)){
      const cache=await caches.open(name);
      const cached=await cache.match(key);
      if(cached)return cached;
      const response=await checked(key);
      await cache.put(key,response.clone());return response;
    }
    if(req.mode!=='navigate'){
      for(const old of await caches.keys()){
        if(old===name||!old.startsWith(prefix))continue;
        const cached=await (await caches.open(old)).match(key);
        if(cached)return cached;
      }
    }
    return fetch(req);
  })());
});
