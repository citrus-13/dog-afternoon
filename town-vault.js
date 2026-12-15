import {encodeSave,decodeSave} from './town-backup.js?v=snout14';
import {makeSeal,writeArchive} from './town-archive.js?v=ink15';
import {localDay} from './town-journal.js?v=ink15';
import {key} from './town-state.js?v=snout14';
import {activeKey} from './town-session.js?v=ink15';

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
async function transaction(fn,mode='readwrite'){
  const db=await connect();
  try{
    return await new Promise((resolve,reject)=>{
      const tx=db.transaction('daily',mode),store=tx.objectStore('daily');
      let result;
      tx.oncomplete=()=>resolve(result);
      tx.onerror=tx.onabort=()=>reject(tx.error||Error('backup'));
      fn(store,v=>{result=v;});
    });
  }finally{db.close();}
}
const range=prefix=>IDBKeyRange.bound(prefix,prefix+'\uffff');
const owner=id=>(id?'user.'+id:'guest')+'/';
export async function purgeVault(id){
  if(!id||!globalThis.indexedDB)return;
  await transaction(store=>store.delete(range(owner(id))));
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
export function dailyVault(slot,letters){
  const prefix=owner(slot?.id);
  const folderKey=prefix+'folder';
  let timer,stopped=false,pending,scheduled=false,dirty=false,destination,folderFailed=false;
  const files=archiveQueue(mirror,()=>{folderFailed=true;});
  const snapshot=()=>({at:Date.now(),text:encodeSave(slot),letters:letters.exportText()});
  async function settings(){
    if(destination===undefined)destination=await transaction((store,done)=>{
      const r=store.get(folderKey);r.onsuccess=()=>done(r.result||null);
    },'readonly');
    return destination;
  }
  async function mirror(data){
    const dest=await settings();
    if(stopped||!dest||(localStorage.getItem(activeKey)||'')!==slot.id)return;
    const day=localDay(new Date(data.at));
    await writeArchive(dest,data,day);
    if(stopped||dest!==destination)return;
    const next={...dest,day,at:data.at};
    await transaction(store=>store.put(next,folderKey));
    if(stopped||dest!==destination)return;
    destination=next;folderFailed=false;return true;
  }
  async function folder(password){
    const dir=await globalThis.showDirectoryPicker({mode:'readwrite',id:'tail-town-backup'});
    const seal=await makeSeal(password);
    if(stopped)return;
    await files.flush();
    const old=await settings();
    if(stopped||(localStorage.getItem(activeKey)||'')!==slot.id)throw Error('account');
    destination={dir,seal,tag:crypto.randomUUID().slice(0,12)};
    try{if(!await mirror(snapshot()))throw Error('account');}catch(e){destination=old;throw e;}
  }
  async function detach(){
    destination=null;await files.cancel();destination=null;
    await transaction(store=>store.delete(folderKey));folderFailed=false;
  }
  async function folderStatus(){
    const dest=await settings();if(!dest)return '';
    return folderFailed?'文件夹备份暂停，请重新选择文件夹':'文件夹最近写入 '+new Date(dest.at).toLocaleString('zh-CN');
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
    dirty=false;
    const at=Date.now(),id=prefix+localDay(new Date(at));
    const data=snapshot();
    pending=transaction(store=>{
      if(stopped)return;
      store.put(data,id);
      const keys=store.getAllKeys(range(prefix));
      keys.onsuccess=()=>{for(const k of retention(keys.result.filter(k=>k!==folderKey),prefix))store.delete(k);};
    });
    try{
      await pending;
      if(!stopped)files.schedule(data);
    }catch(e){dirty=true;throw e;}finally{
      pending=null;if(scheduled&&!stopped){scheduled=false;queue();}
    }
    if(force)await files.flush();
  }
  function queue(){
    if(!slot||stopped||!globalThis.indexedDB)return;
    dirty=true;
    if(!timer)timer=setTimeout(()=>save(false).catch(()=>{}),4500);
  }
  async function versions(){
    await save();
    const entries=await transaction((store,done)=>{
      const r=store.getAll(range(prefix));r.onsuccess=()=>done(r.result);
    },'readonly');
    return entries.reverse().filter(item=>item?.text).filter(item=>{
      try{decodeSave(item.text);return Number.isFinite(item.at)&&Array.isArray(JSON.parse(item.letters)?.entries);}
      catch{return false;}
    });
  }
  return {queue,save,versions,snapshot,folder,folderStatus,detach,async stop(){stopped=true;clearTimeout(timer);timer=null;await pending?.catch(()=>{});await files.cancel();},resume(){stopped=false;}};
}
