import {pet,forecast} from './town-life.js?v=snout14';

const prefix='tail-town.letter.v1.';
const cursorKey='tail-town.letters-synced.v1';
export function localDay(d=new Date()){
  return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
}
function clean(e){
  const day=e?.day;
  if(typeof day!=='string'||!/^\d{4}-\d\d-\d\d$/.test(day)
    ||localDay(new Date(day+'T12:00:00'))!==day)throw Error('日记日期无效');
  if(typeof e.text!=='string')throw Error('日记内容无效');
  const text=e.text.replace(/[\u0000-\u001f\u007f]+/g,' ').trim();
  if(!text||[...text].length>120)throw Error('写下 1 到 120 个字');
  if(!e.dog?.name||![e.createdAt,e.updatedAt].every(t=>Number.isSafeInteger(t)&&t>0&&t<8640000000000000))throw Error('日记格式不对');
  const weather=['晴','小雨','花雨','阵雨','落叶','飘雪'].includes(e.weather)?e.weather:'晴';
  return {day,text,dog:pet(e.dog),weather,createdAt:e.createdAt,updatedAt:e.updatedAt};
}
export function readEntries(s){
  const raw=JSON.parse(s);
  if(raw?.format!=='tail-town-letters'||raw.version!==1||!Array.isArray(raw.entries)||raw.entries.length>40000)
    throw Error('请选择尾巴镇日记备份');
  const entries=raw.entries.map(clean);
  if(new Set(entries.map(e=>e.day)).size!==entries.length)throw Error('备份里有重复日期');
  return entries;
}
const encode=entries=>JSON.stringify({format:'tail-town-letters',version:1,entries});
function rows(slot){
  const days=[];
  for(let i=0;i<slot?.length;i++){
    const k=slot.key(i);
    if(k?.startsWith(prefix))days.push(k.slice(prefix.length));
  }
  return days.sort().reverse();
}
function load(slot,day){
  const item=slot?.getItem(prefix+day);
  if(!item)return null;
  const r=JSON.parse(item),entry=clean(r.entry);
  if(entry.day!==day||!Number.isSafeInteger(r.rev)||r.rev<0)throw Error('日记需要从备份恢复');
  return {entry,rev:r.rev,dirty:!!r.dirty,remote:r.remote?clean(r.remote):null};
}
function store(slot,row){
  const key=prefix+row.entry.day,raw=JSON.stringify(row);
  try{
    slot.setItem(key,raw);
    if(slot.getItem(key)!==raw)throw Error();
  }catch{throw Error('没有写入，请检查本机储存空间');}
}
function unpackDoc(doc){
  const data=doc.data(),entry=clean(JSON.parse(data.entry));
  if(!Number.isSafeInteger(data.revision)||data.revision<1||entry.day!==doc.id)throw Error('云端日记格式不对');
  return {entry,rev:data.revision,dirty:false};
}
export function journal({slot,get,session=()=>null,changed=()=>{},clock=()=>new Date()}){
  let pending=null,stopped=false,again=false,refresh=false;
  const all=()=>rows(slot).map(d=>load(slot,d)).filter(Boolean);
  const list=()=>all().map(row=>row.entry);
  const conflicts=()=>all().filter(r=>r.remote).map(r=>({day:r.entry.day,local:r.entry,remote:r.remote}));
  function push(){
    changed();
    if(session())sync(false).catch(()=>{});
  }
  function write(text,day=localDay(clock())){
    const now=clock();
    if(stopped||day!==localDay(now))throw Error('日期变了，请重新打开日记');
    const before=load(slot,day),state=get();
    const entry=clean({text,day,dog:{...state.life.pet,scarf:state.scarf},weather:forecast(now).weather,
      createdAt:before?.entry.createdAt||+now,updatedAt:+now});
    store(slot,{...before,entry,rev:before?.rev||0,dirty:true});push();return entry;
  }
  function merge(raw,commit){
    const entries=readEntries(raw),added=[];
    if(stopped)throw Error('请重新打开日记');
    try{
      for(const entry of entries){
        if(!load(slot,entry.day)){added.push(entry.day);store(slot,{entry,dirty:true,rev:0});}
      }
      commit?.();
    }catch(err){
      let failed=false;
      for(const day of added){
        try{
          const key=prefix+day;
          if(slot.getItem(key)!==null)slot.removeItem(key);
          if(slot.getItem(key)!==null)failed=true;
        }catch{failed=true;}
      }
      if(failed)throw Object.assign(Error('STORAGE_ROLLBACK_FAILED'),{code:'STORAGE_ROLLBACK_FAILED'});
      throw err;
    }
    if(added.length)push();
    return '补回 '+added.length+' 天，已有的 '+(entries.length-added.length)+' 天保持原样';
  }
  async function restore(file){
    if(file.size>32*1024*1024)throw Error('文件太大了');
    return merge(await file.text());
  }
  function resolve(day,choice){
    const row=load(slot,day);
    if(stopped||!row?.remote||!['local','remote'].includes(choice))throw Error('请重新查看日记');
    store(slot,{entry:choice==='local'?row.entry:row.remote,rev:row.rev,dirty:choice==='local'});push();
  }
  function accept(remote){
    const row=load(slot,remote.entry.day);
    if(row&&remote.rev<=row.rev)return;
    if(row?.dirty&&JSON.stringify(row.entry)!==JSON.stringify(remote.entry)){
      store(slot,{...row,rev:remote.rev,remote:remote.entry});
    }else store(slot,remote);
    if(!row||JSON.stringify(row.entry)!==JSON.stringify(remote.entry))changed(true);
  }
  async function reconcile({uid,sdk,db},pull){
    const check=()=>{if(stopped||session()?.uid!==uid)throw Error('账号已切换');};
    const col=sdk.collection(db,'players',uid,'letters');
    if(pull){
      // Millisecond overlap avoids dropping multiple commits in one millisecond.
      let cursor=Number(slot.getItem(cursorKey))||0;
      const snapshot=await sdk.getDocs(cursor?sdk.query(col,sdk.where('at','>=',new Date(cursor))):col);
      check();
      for(const doc of snapshot.docs){
        accept(unpackDoc(doc));cursor=Math.max(cursor,Math.floor(doc.data().at.toMillis()));
      }
      if(cursor)slot.setItem(cursorKey,String(cursor));
    }
    for(const day of rows(slot)){
      const row=load(slot,day);
      if(!row?.dirty||row.remote)continue;
      check();
      const entry=JSON.stringify(row.entry),ref=sdk.doc(col,day);
      const result=await sdk.runTransaction(db,async tx=>{
        const current=await tx.get(ref);check();
        const old=current.exists()?unpackDoc(current):null;
        if(old&&old.rev!==row.rev)return old;
        if(!old&&row.rev)throw Error('云端日记已移除');
        tx.set(ref,{entry,revision:row.rev+1,at:sdk.serverTimestamp()});
        return {entry:row.entry,rev:row.rev+1,dirty:false};
      });
      check();
      const latest=load(slot,day);
      if(!latest||latest.rev!==row.rev)continue;
      if(JSON.stringify(latest.entry)!==entry&&JSON.stringify(result.entry)===entry){
        store(slot,{...latest,rev:result.rev});again=true;
      }else accept(result);
    }
  }
  async function sync(pull=true){
    if(!slot)return '请先允许本机储存';
    if(!session())return '仅存本机，绑定账号后可同步';
    if(globalThis.navigator?.onLine===false)return '离线保存，联网后再同步';
    refresh=refresh||pull;
    if(pending){again=true;return pending;}
    pending=(async()=>{
      try{
        do{
          again=false;
          const fetch=refresh;refresh=false;
          await reconcile(session(),fetch);
        }while(again&&session());
        return conflicts().length?'有两份不同的留言，请选择':'日记已同步';
      }catch{return '日记同步未完成，请稍后重试';}
    })();
    try{return await pending;}finally{pending=null;}
  }
  return {write,list,merge,sync,conflicts,resolve,restore,exportText:()=>encode(list()),
    async stop(){stopped=true;await pending;},resume(){stopped=false;}};
}
export async function eraseLetters({uid,sdk,db}){
  const col=sdk.collection(db,'players',uid,'letters');
  for(;;){
    const docs=(await sdk.getDocs(sdk.query(col,sdk.limit(200)))).docs;
    if(!docs.length)return;
    const batch=sdk.writeBatch(db);
    for(const doc of docs)batch.delete(doc.ref);
    await batch.commit();
  }
}
