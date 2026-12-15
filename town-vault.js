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
export function dailyVault(slot,letters){
  const prefix=owner(slot?.id);
  const folderKey=prefix+'folder';
  let timer,stopped=false,pending,scheduled=false,dirty=false,destination,folderFailed=false,folderPending;
  const snapshot=()=>({at:Date.now(),text:encodeSave(slot),letters:letters.exportText()});
  async function settings(){
    if(destination===undefined)destination=await transaction((store,done)=>{
      const r=store.get(folderKey);r.onsuccess=()=>done(r.result||null);
    },'readonly');
    return destination;
  }
  async function mirror(data,force=false){
    const dest=await settings();
    if(stopped||!dest||(localStorage.getItem(activeKey)||'')!==slot.id)return;
    const day=localDay(new Date(data.at));
    if(!force&&dest.day===day&&data.at-dest.at<60000)return;
    await writeArchive(dest,data,day);
    if(stopped||dest!==destination)return;
    const next={...dest,day,at:data.at};
    await transaction(store=>store.put(next,folderKey));
    destination=next;folderFailed=false;
  }
  async function folder(password){
    const dir=await globalThis.showDirectoryPicker({mode:'readwrite',id:'tail-town-backup'});
    const seal=await makeSeal(password);
    if(stopped)return;
    await folderPending;
    const old=destination;
    destination={dir,seal,tag:crypto.randomUUID().slice(0,12)};
    try{await mirror(snapshot(),true);}catch(e){destination=old;throw e;}
  }
  async function detach(){
    destination=null;await folderPending;
    await transaction(store=>store.delete(folderKey));folderFailed=false;
  }
  async function folderStatus(){
    const dest=await settings();if(!dest)return '';
    return folderFailed?'文件夹备份暂停，请重新选择文件夹':'文件夹最近写入 '+new Date(dest.at).toLocaleString('zh-CN');
  }
  async function save(){
    clearTimeout(timer);timer=null;
    if(stopped||!slot||!globalThis.indexedDB||!dirty)return;
    if(pending){scheduled=true;return pending;}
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
      if(!stopped&&!folderPending){
        folderPending=mirror(data).catch(()=>{folderFailed=true;}).finally(()=>{folderPending=null;});
      }
    }catch(e){dirty=true;throw e;}finally{
      pending=null;if(scheduled&&!stopped){scheduled=false;queue();}
    }
  }
  function queue(){
    if(!slot||stopped||!globalThis.indexedDB)return;
    dirty=true;
    if(!timer)timer=setTimeout(()=>save().catch(()=>{}),4500);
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
  return {queue,save,versions,snapshot,folder,folderStatus,detach,async stop(){stopped=true;clearTimeout(timer);timer=null;await pending?.catch(()=>{});await folderPending;},resume(){stopped=false;}};
}
