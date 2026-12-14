// The original guest keys continue working. Account slots cannot see one another's bowls.
import {key} from './town-state.js?v=mobile1';
import {STORAGE_KEY} from './care.js?v=match-1';
import {encodeSave,applySave} from './town-backup.js?v=mobile1';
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
export function localProfile(onChange){
  try{
    const id=localStorage.getItem(activeKey)||'';
    return profile(localStorage,id,onChange);
  }catch{return null;}
}
export function restore(slot,text){
  const before=slot.getItem(key)?encodeSave(slot):null;
  // Preserve the last working copy before touching either of the live keys.
  if(before!==null)slot.setItem('rollback',before);
  applySave(slot,text);
}
export function syncState(slot){
  const text=encodeSave(slot);
  const rev=Number(slot.getItem('revision'))||0;
  return {text,rev,dirty:slot.getItem('synced')!==text};
}
export function synced(slot,rev,text){
  slot.setItem('synced',text);
  slot.setItem('revision',String(rev));
}
