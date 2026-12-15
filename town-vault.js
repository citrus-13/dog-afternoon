import {encodeSave,decodeSave} from './town-backup.js?v=save27';
import {makeSeal,writeArchive} from './town-archive.js?v=save27';
import {localDay,readEntries} from './town-journal.js?v=safe20';
import {key} from './town-state.js?v=whistle26';
import {activeKey} from './town-session.js?v=save27';

// Independent of both the live localStorage keys and the five cloud revisions.
// Keep one snapshot per local play day. Never prune another player's snapshots.
export function retention(keys,prefix){
  return keys.filter(k=>typeof k==='string'&&k.startsWith(prefix)).sort().reverse().slice(14);
}
function connect(){
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open('tail-town-vault',1);
    request.onupgradeneeded=()=>request.result.createObjectStore('daily');
    request.onerror=()=>reject(request.error);
    request.onsuccess=()=>resolve(request.result);
  });
}
async function transaction(fn,mode='readwrite',durable=false){
  const db=await connect();
  try{
    return await new Promise((resolve,reject)=>{
      const tx=durable?db.transaction('daily',mode,{durability:'strict'}):db.transaction('daily',mode),store=tx.objectStore('daily');
      let result;
      tx.oncomplete=()=>resolve(result);
      tx.onerror=tx.onabort=()=>reject(tx.error||Error('backup'));
      fn(store,v=>{result=v;});
    });
  }finally{db.close();}
}
const range=prefix=>IDBKeyRange.bound(prefix,prefix+'\uffff');
const owner=id=>(id?'user.'+id:'guest')+'/';
// One tab may stop or rotate an automatic backup while another is still open.
function withFolderLock(prefix,fn){
  const locks=globalThis.navigator?.locks;
  return locks?locks.request('tail-town-backup:'+prefix,fn):fn();
}
export async function purgeVault(id){
  if(!id||!globalThis.indexedDB)return;
  await withFolderLock(owner(id),()=>transaction(store=>store.delete(range(owner(id)))));
}
// A slow disk or a second edit in the same minute must not drop the last
// version. Keep one trailing snapshot and serialize writes to the daily file.
export function archiveQueue(write,onError){
  let timer,pending,last,latest;
  function schedule(data){
    latest=data;
    if(pending||timer)return;
    const elapsed=last?data.at-last.at:Infinity;
    if(elapsed>=0&&elapsed<60000&&localDay(new Date(last.at))===localDay(new Date(data.at))){
      timer=setTimeout(()=>{timer=null;void flush();},60000-elapsed);
    }else void flush();
  }
  async function flush(){
    clearTimeout(timer);timer=null;
    if(pending){await pending;return flush();}
    if(!latest)return;
    const data=latest;latest=null;
    pending=(async()=>{
      try{if(await write(data))last={at:data.at};}
      catch(e){onError(e);}
    })();
    try{await pending;}finally{
      pending=null;
      if(latest)schedule(latest);
    }
  }
  async function cancel(){
    clearTimeout(timer);timer=null;latest=null;
    await pending;last=null;
  }
  return {schedule,flush,cancel};
}
// WebView may acknowledge a localStorage write before the next process
// can see it. Keep one immediate, independent checkpoint per native slot.
// Only replay over a byte-for-byte predecessor from the same write chain.
const checkpointKey=id=>owner(id)+'checkpoint';
async function fingerprint(text){
  const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text));
  return Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
}
function disk(id){
  const slotKey=checkpointKey(id);
  return {
    read:()=>transaction((store,done)=>{
      const req=store.get(slotKey);req.onsuccess=()=>done(req.result);
    },'readonly'),
    write:data=>transaction(store=>store.put(data,slotKey),'readwrite',true)
  };
}
export function nativeCheckpoint(slot,io=disk(slot.id),active=()=>(localStorage.getItem(activeKey)||'')===slot.id){
  let pending=Promise.resolve(),current,chain=[],disabled=false;
  async function recover(){
    let timer;
    try{
      const before=slot.getItem(key);
      if(!active()||!before)return false;
      const snapshot=await Promise.race([io.read(),new Promise(resolve=>{timer=setTimeout(resolve,1500);})]);
      if(!snapshot||snapshot.id!==slot.id||typeof snapshot.raw!=='string'||!Array.isArray(snapshot.chain))return false;
      const town=JSON.parse(snapshot.raw);
      if(!Array.isArray(town?.plots)||!town.life?.pet||!town.heart||!Number.isSafeInteger(town.day))return false;
      if(snapshot.raw===before){current=before;return false;}
      if(!snapshot.chain.includes(await fingerprint(before)))return false;
      if(!active()||slot.getItem(key)!==before)return false;
      slot.setItem(key,snapshot.raw);
      if(slot.getItem(key)!==snapshot.raw)return false;
      current=snapshot.raw;chain=snapshot.chain.slice(-64);return true;
    }catch{return false;}finally{clearTimeout(timer);}
  }
  function stage(before,raw){
    if(disabled||!raw||before===raw)return;
    pending=pending.then(async()=>{
      if(disabled||!active())return;
      if(before!==current)chain=[];
      if(before){
        const hash=await fingerprint(before);
        if(!chain.includes(hash))chain.push(hash);
        if(chain.length>64)chain.splice(1,chain.length-64);
      }
      current=raw;
      if(!disabled&&active())await io.write({id:slot.id,raw,chain:[...chain]});
    }).catch(()=>{});
    return pending;
  }
  return {recover,stage,async stop(){disabled=true;await pending;},resume(){disabled=false;}};
}
export function dailyVault(slot,letters,checkpoint){
  const prefix=owner(slot?.id);
  const folderKey=prefix+'folder';
  let timer,stopped=false,pending,scheduled=false,dirty=false,folderFailed=false,saveFailed=false;
  const files=archiveQueue(mirror,()=>{folderFailed=true;});
  const snapshot=()=>({at:Date.now(),text:encodeSave(slot),letters:letters.exportText()});
  async function settings(){
    return transaction((store,done)=>{
      const r=store.get(folderKey);r.onsuccess=()=>done(r.result||null);
    },'readonly');
  }
  const active=()=>!stopped&&(localStorage.getItem(activeKey)||'')===slot.id;
  async function writeTo(dest,data){
    if(!dest||!active())return;
    const day=localDay(new Date(data.at));
    await writeArchive(dest,data,day);
    if(!active())return;
    await transaction(store=>store.put({...dest,day,at:data.at},folderKey));
    folderFailed=false;return true;
  }
  function mirror(data){
    if(!globalThis.showDirectoryPicker)return;
    return withFolderLock(prefix,async()=>{
      const dest=await settings();
      if(!dest||data.at<dest.at)return;
      return writeTo(dest,data);
    });
  }
  async function folder(password){
    const dir=await globalThis.showDirectoryPicker({mode:'readwrite',id:'tail-town-backup'});
    const seal=await makeSeal(password);
    if(stopped)return;
    await files.flush();
    await withFolderLock(prefix,async()=>{
      if(!active())throw Error('account');
      const dest={dir,seal,tag:crypto.randomUUID().slice(0,12)};
      if(!await writeTo(dest,snapshot()))throw Error('account');
    });
  }
  async function detach(){
    await files.cancel();
    await withFolderLock(prefix,()=>transaction(store=>store.delete(folderKey)));folderFailed=false;
  }
  async function folderStatus(){
    const dest=await settings();if(!dest)return '';
    let granted=false;
    try{granted=await dest.dir.queryPermission({mode:'readwrite'})==='granted';}catch{}
    return folderFailed||!granted?'文件夹备份暂停，请重新选择文件夹':'文件夹最近写入 '+new Date(dest.at).toLocaleString('zh-CN');
  }
  async function save(force=true){
    clearTimeout(timer);timer=null;
    if(stopped||!slot||!globalThis.indexedDB)return;
    if(pending){
      if(!force){scheduled=true;return pending;}
      await pending;
      return save(true);
    }
    if(!dirty){if(force)await files.flush();return;}
    if((localStorage.getItem(activeKey)||'')!==slot.id||!slot.getItem(key))return;
    const data=snapshot(),id=prefix+localDay(new Date(data.at));
    dirty=false;
    pending=transaction(store=>{
      if(stopped)return;
      store.put(data,id);
      const keys=store.getAllKeys(range(prefix));
      keys.onsuccess=()=>{for(const k of retention(keys.result.filter(k=>k!==folderKey&&k!==checkpointKey(slot.id)),prefix))store.delete(k);};
    });
    try{
      await pending;saveFailed=false;
    }catch(e){dirty=true;saveFailed=true;throw e;}finally{
      // An exhausted IndexedDB quota must not also block the independent file.
      if(!stopped)files.schedule(data);
      pending=null;if(scheduled&&!stopped){scheduled=false;queue();}
      if(force)await files.flush();
    }
  }
  function queue(){
    if(!slot||stopped||!globalThis.indexedDB)return;
    dirty=true;
    if(!timer)timer=setTimeout(()=>save(false).catch(()=>{}),4500);
  }
  async function versions(){
    // A failed new snapshot must not hide an older, readable rescue copy.
    try{await save();}catch{saveFailed=true;}
    const entries=await transaction((store,done)=>{
      const r=store.getAll(range(prefix));r.onsuccess=()=>done(r.result);
    },'readonly');
    return entries.reverse().filter(item=>item?.text).filter(item=>{
      try{decodeSave(item.text);readEntries(item.letters);return Number.isFinite(item.at);}
      catch{return false;}
    });
  }
  return {queue,save,versions,snapshot,folder,folderStatus,detach,saveFailed:()=>saveFailed,async stop(){stopped=true;clearTimeout(timer);await checkpoint?.stop();timer=null;await pending?.catch(()=>{});await files.cancel();},resume(){stopped=false;checkpoint?.resume();}};
}
