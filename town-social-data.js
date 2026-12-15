import {pet} from './town-life.js?v=snout14';

export const SOCIAL_VERSION=1;
export const STORY_LIMIT=80;
export const giftNames={flower:'小花笺',shell:'贝壳片',star:'星星贴'};
export const replyNames={paw:'碰个爪',leaf:'小叶子',heart:'暖心回信'};
const owns=(o,k)=>Object.hasOwn(o,k);
const fail=code=>{throw Object.assign(new Error(code),{code});};
export const codeOf=text=>typeof text==='string'?text.replace(/[\s-]/g,''):'';
export const validCode=text=>/^\d{12}$/.test(text);
export const prettyCode=code=>validCode(code)?code.match(/.{4}/g).join(' · '):'';
export const publicDog=dog=>pet(dog);
export function newTownCode(crypto=globalThis.crypto){
  if(!crypto?.getRandomValues)fail('social-random');
  return [...crypto.getRandomValues(new Uint8Array(12))].map(n=>n%10).join('');
}
export function pairKey(a,b){
  if(!validCode(a)||!validCode(b)||a===b)fail('social-code');
  return [a,b].sort().join('_');
}
const emptyGift=at=>({n:0,item:'none',opened:true,reply:'',seen:true,sentAt:at});
const emptyVisit=at=>({n:0,state:'none',at});
const clock=v=>typeof v?.toMillis==='function'?v.toMillis():0;
export function giftReady(g,now=Date.now()){
  return !g.n||(g.opened&&g.seen&&now-clock(g.sentAt)>=86400000);
}
export function eventText(event,you=false){
  const who=you?'你':'对方';
  const text={request:who+'递来一张好友申请',accept:who+'接住了这段友谊',decline:who+'暂时婉拒了申请',cancel:who+'收回了申请',remove:who+'关闭了这段来信',
    'task-step':who+'接住了一轮球，等待搭档','task-done':'两只小狗都接住啦 · 友谊 +2','task-new':who+'摆好了下一轮接球',
    gift:who+'寄出'+(giftNames[event.detail]||'小礼物'),open:who+'拆开了礼物 · 友谊 +1',return:who+'送回'+(replyNames[event.detail]||'回信')+' · 友谊 +1','return-read':who+'读到了回信',
    invite:who+'邀请小狗来做客',approve:who+'答应了来访邀请','visit-decline':who+'婉拒了这次来访','visit-cancel':who+'收回了来访邀请',arrive:'小狗到朋友家玩啦 · 友谊 +1'};
  return text[event.kind]||'一起留下了小脚印';
}
export function newLink(uid,a,b,at){
  const sorted=[a,b].sort((x,y)=>x.code.localeCompare(y.code));
  if(sorted[0].uid===sorted[1].uid||!sorted.some(p=>p.uid===uid))fail('social-self');
  return {v:1,members:sorted.map(p=>p.uid),codes:sorted.map(p=>p.code),from:uid,status:'pending',closedBy:'',bond:0,
    task:{round:1,a:false,b:false},giftA:emptyGift(at),giftB:emptyGift(at),visitA:emptyVisit(at),visitB:emptyVisit(at),
    seq:1,last:{v:1,seq:1,kind:'request',by:uid,at,detail:''},createdAt:at,updatedAt:at};
}
// Every operation changes only the authenticated player's permitted field.
// The Firestore rules independently enforce the same state transitions.
export function nextLink(old,uid,action,value,at,now=Date.now()){
  if(old?.v!==1||!old.members.includes(uid))fail('social-member');
  const first=old.members[0]===uid,own=first?'A':'B',other=first?'B':'A';
  const ownGift='gift'+own,received='gift'+other,ownVisit='visit'+own,incoming='visit'+other;
  let d={...old},kind=action,detail='';
  const require=ok=>{if(!ok)fail('social-state');};
  if(action==='request'){
    require(['declined','removed'].includes(old.status)&&old.closedBy===uid);
    d.status='pending';d.from=uid;d.closedBy='';
  }else if(['accept','decline','cancel'].includes(action)){
    require(old.status==='pending'&&(action==='cancel'?old.from===uid:old.from!==uid));
    d.status=action==='accept'?'accepted':'declined';d.closedBy=action==='accept'?'':uid;
  }else{
    require(old.status==='accepted');
    if(action==='remove'){
      d.status='removed';d.closedBy=uid;
      d.visitA={...old.visitA,state:'none'};d.visitB={...old.visitB,state:'none'};
    }else if(action==='task-step'){
      const side=first?'a':'b';require(!old.task[side]);
      d.task={...old.task,[side]:true};
      if(d.task.a&&d.task.b){d.bond=Math.min(9999,old.bond+2);kind='task-done';}
    }else if(action==='task-new'){
      require(old.task.a&&old.task.b);d.task={round:old.task.round+1,a:false,b:false};
    }else if(action==='gift'){
      require(owns(giftNames,value)&&giftReady(old[ownGift],now));
      d[ownGift]={n:old[ownGift].n+1,item:value,opened:false,reply:'',seen:true,sentAt:at};detail=value;
    }else if(action==='open'){
      require(old[received].n>0&&!old[received].opened);
      d[received]={...old[received],opened:true};d.bond=Math.min(9999,old.bond+1);
    }else if(action==='return'){
      require(old[received].n>0&&old[received].opened&&!old[received].reply&&owns(replyNames,value));
      d[received]={...old[received],reply:value,seen:false};detail=value;d.bond=Math.min(9999,old.bond+1);
    }else if(action==='return-read'){
      require(!!old[ownGift].reply&&!old[ownGift].seen);d[ownGift]={...old[ownGift],seen:true};
    }else if(action==='invite'){
      require(!['pending','approved'].includes(old[ownVisit].state));
      if(old[ownVisit].n&&now-clock(old[ownVisit].at)<300000)fail('social-visit-wait');
      d[ownVisit]={n:old[ownVisit].n+1,state:'pending',at};
    }else if(['approve','visit-decline'].includes(action)){
      require(old[incoming].state==='pending');
      d[incoming]={...old[incoming],state:action==='approve'?'approved':'declined'};
    }else if(action==='visit-cancel'){
      require(['pending','approved'].includes(old[ownVisit].state));d[ownVisit]={...old[ownVisit],state:'declined'};
    }else if(action==='arrive'){
      require(old[ownVisit].state==='approved');d[ownVisit]={...old[ownVisit],state:'arrived'};d.bond=Math.min(9999,old.bond+1);
    }else fail('social-action');
  }
  d.seq=old.seq+1;d.updatedAt=at;d.last={v:1,seq:d.seq,kind,by:uid,at,detail};return d;
}

export function socialStore({sdk,db,uid},current=()=>true){
  const live=()=>{if(!current())fail('social-stale');};
  const doc=(...path)=>sdk.doc(db,...path),profile=doc('townProfiles',uid);
  const guarded=async promise=>{const out=await promise;live();return out;};
  const data=snapshot=>snapshot.exists()?snapshot.data():null;
  async function me(){
    live();const p=data(await guarded(sdk.getDoc(profile)));
    if(p&&(p.v!==1||!validCode(p.code)))fail('social-version');return p;
  }
  async function lookup(text){
    live();const code=codeOf(text);if(!validCode(code))fail('social-code');
    const raw=data(await guarded(sdk.getDoc(doc('townCodes',code))));
    if(!raw)return null;
    if(raw.v!==1)fail('social-version');
    return {code,uid:raw.uid,dog:publicDog(raw.dog)};
  }
  async function join(dog){
    live();
    for(let n=0;n<5;n++){
      const code=newTownCode();
      try{return await guarded(sdk.runTransaction(db,async tx=>{
        live();const existing=data(await tx.get(profile));live();
        if(existing){if(existing.v!==1)fail('social-version');return existing;}
        const codeRef=doc('townCodes',code),collision=await tx.get(codeRef);live();
        if(collision.exists())fail('social-collision');
        const p={v:1,code,createdAt:sdk.serverTimestamp()};
        tx.set(profile,p);tx.set(codeRef,{v:1,uid,dog:publicDog(dog)});return p;
      }));}catch(error){if(error.code!=='social-collision')throw error;}
    }
    fail('social-collision');
  }
  async function updateDog(dog){
    const p=await me();if(!p)fail('social-optin');live();
    await guarded(sdk.setDoc(doc('townCodes',p.code),{v:1,uid,dog:publicDog(dog)}));
  }
  async function links(){
    live();const rows=await guarded(sdk.getDocs(sdk.query(sdk.collection(db,'townLinks'),sdk.where('members','array-contains',uid))));
    return rows.docs.map(s=>{const p=s.data();if(p.v!==1)fail('social-version');return {id:s.id,...p};});
  }
  async function link(id){
    live();const raw=data(await guarded(sdk.getDoc(doc('townLinks',id))));
    if(raw&&raw.v!==1)fail('social-version');return raw?{id,...raw}:null;
  }
  function record(tx,id,d){
    tx.set(doc('townLinks',id),d);tx.set(doc('townLinks',id,'story','e'+d.seq),d.last);
    if(d.seq>STORY_LIMIT)tx.delete(doc('townLinks',id,'story','e'+(d.seq-STORY_LIMIT)));
  }
  async function request(other){
    const p=await me();if(!p)fail('social-optin');if(other.uid===uid)fail('social-self');
    const id=pairKey(p.code,other.code),ref=doc('townLinks',id);
    await guarded(sdk.runTransaction(db,async tx=>{
      live();const old=data(await tx.get(ref));live();
      if(old&&old.status==='accepted')return;
      if(old&&old.status==='pending')fail('social-pending');
      const at=sdk.serverTimestamp(),d=old?nextLink(old,uid,'request','',at):newLink(uid,{uid,code:p.code},other,at);
      record(tx,id,d);
    }));return id;
  }
  async function act(id,action,value=''){
    live();
    // Rules can observe the winner's event before the SDK retries a contended
    // transaction. Retry only after an authorized read proves a newer version.
    for(let attempt=0;attempt<3;attempt++){
      let observed=-1;
      try{return await guarded(sdk.runTransaction(db,async tx=>{
        live();const old=data(await tx.get(doc('townLinks',id)));live();if(!old)fail('social-missing');
        observed=old.seq;
        if(action==='task-step'&&typeof value==='number'&&old.task.round!==value)fail('social-state');
        const d=nextLink(old,uid,action,value,sdk.serverTimestamp());record(tx,id,d);return d;
      }));}catch(error){
        if(attempt===2||!['permission-denied','aborted','failed-precondition'].includes(error.code))throw error;
        const latest=data(await guarded(sdk.getDoc(doc('townLinks',id))));
        if(!latest||latest.seq<=observed)throw error;
      }
    }
  }
  async function story(id){
    live();const rows=await guarded(sdk.getDocs(sdk.collection(db,'townLinks',id,'story')));
    return rows.docs.map(s=>{const p=s.data();if(p.v!==1)fail('social-version');return p;}).sort((a,b)=>b.seq-a.seq);
  }
  return {uid,me,join,lookup,updateDog,links,link,request,act,story};
}

// Remove discoverability first, then all shared links and their bounded logs.
// Re-running after interruption also cleans links when the profile is gone.
export async function eraseSocial({sdk,db,uid}){
  const ref=sdk.doc(db,'townProfiles',uid),snap=await sdk.getDoc(ref),p=snap.data();
  if(p){
    const batch=sdk.writeBatch(db);
    if(validCode(p.code))batch.delete(sdk.doc(db,'townCodes',p.code));
    batch.delete(ref);await batch.commit();
  }
  const links=await sdk.getDocs(sdk.query(sdk.collection(db,'townLinks'),sdk.where('members','array-contains',uid)));
  for(const link of links.docs){
    const events=await sdk.getDocs(sdk.collection(db,'townLinks',link.id,'story'));
    for(let i=0;i<events.docs.length;i+=400){
      const batch=sdk.writeBatch(db);events.docs.slice(i,i+400).forEach(event=>batch.delete(event.ref));await batch.commit();
    }
    await sdk.deleteDoc(link.ref);
  }
}
