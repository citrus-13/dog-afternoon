// The original guest keys continue working. Account slots cannot see one another's bowls.
import {key} from './town-state.js?v=whistle26';
import {STORAGE_KEY} from './care.js?v=match-1';
import {encodeSave,decodeSave,applySave} from './town-backup.js?v=whistle26';
export const activeKey='tail-town.active.v1';
export function profile(base,id='',onChange=()=>{}){
  if(id&&!/^[a-zA-Z0-9_-]{1,128}$/.test(id))throw Error('Invalid slot');
  const prefix=id?'tail-town.user.'+id+'.':'';
  return {
    id,prefix,
    get length(){return base.length;},
    key(i){const k=base.key(i);return k?.startsWith(prefix)?k.slice(prefix.length):null;},
    getItem:k=>base.getItem(prefix+k),
    setItem(k,v){
      base.setItem(prefix+k,v);
      if(k===key||k===STORAGE_KEY)onChange();
    },
    removeItem:k=>base.removeItem(prefix+k)
  };
}
export function purgeSlot(base,uid){
  if(!uid)throw Error('Missing account');
  const {prefix}=profile(base,uid);
  const keys=[];
  for(let i=0;i<base.length;i++){const k=base.key(i);if(k?.startsWith(prefix))keys.push(k);}
  for(const k of keys)base.removeItem(k);
}
export function localProfile(onChange){
  try{
    const id=localStorage.getItem(activeKey)||'';
    return profile(localStorage,id,onChange);
  }catch{return null;}
}
export function restore(slot,text,diary){
  // Invalid imports must not consume the last undo copy.
  decodeSave(text);
  const before=slot.getItem(key)?encodeSave(slot):null;
  // Preserve the last working copy before touching either of the live keys.
  const undo=slot.getItem('rollback');
  try{
    if(before!==null){
      slot.setItem('rollback',before);
      if(slot.getItem('rollback')!==before)throw Error('STORAGE_WRITE_FAILED');
    }
    const commit=()=>applySave(slot,text);
    // The diary stages only missing days. Commit the town synchronously before
    // any of those days can be queued for backup or uploaded to the account.
    if(diary)diary.letters.merge(diary.raw,commit);
    else commit();
  }catch(err){
    try{
      if(slot.getItem('rollback')!==undo){
        if(undo===null)slot.removeItem('rollback');else slot.setItem('rollback',undo);
        if(slot.getItem('rollback')!==undo)throw Error();
      }
    }catch{throw Object.assign(Error('STORAGE_ROLLBACK_FAILED'),{code:'STORAGE_ROLLBACK_FAILED'});}
    if(err?.code==='STORAGE_ROLLBACK_FAILED')throw err;
    throw Object.assign(Error('STORAGE_WRITE_FAILED'),{code:'STORAGE_WRITE_FAILED',cause:err});
  }
}
export function syncState(slot){
  const text=encodeSave(slot);
  const saved=Number(slot.getItem('revision'));
  const rev=Number.isSafeInteger(saved)&&saved>=0?saved:0;
  return {text,rev,dirty:slot.getItem('synced')!==text};
}
export function synced(slot,rev,text){
  if(!Number.isSafeInteger(rev)||rev<0||typeof text!=='string')throw Error('Invalid sync result');
  // A failed revision write must never make an unsaved snapshot look clean.
  slot.setItem('revision',String(rev));
  if(slot.getItem('revision')!==String(rev))throw Object.assign(Error('STORAGE_WRITE_FAILED'),{code:'STORAGE_WRITE_FAILED'});
  slot.setItem('synced',text);
  if(slot.getItem('synced')!==text)throw Object.assign(Error('STORAGE_WRITE_FAILED'),{code:'STORAGE_WRITE_FAILED'});
}
