import test from 'node:test';
import {strict as assert} from 'node:assert';
import {readFileSync} from 'node:fs';
import {journal,localDay} from '../town-journal.js';
import {retention,archiveQueue,dailyVault} from '../town-vault.js';
import {seal,unseal,makeSeal,writeArchive} from '../town-archive.js';
import {profile,purgeSlot,activeKey} from '../town-session.js';
import {fresh,key} from '../town-state.js';
import {encodeSave,decodeSave} from '../town-backup.js';
import {recover} from '../recovery/reader.js';

function setup(){
  const m=new Map(),storage={get length(){return m.size;},key:i=>Array.from(m.keys())[i],setItem:(k,v)=>m.set(k,v),getItem:k=>m.get(k)??null,removeItem:k=>m.delete(k)};
  const slot=profile(storage,'alice'),state=fresh(Date.now());
  const get=()=>state;
  slot.setItem(key,JSON.stringify(state));
  const now=new Date(2026,1,1,23,59);
  const own=journal({get,slot,clock:()=>new Date(now)});
  return {m,storage,slot,get,now,own};
}
test('standalone reader recovers progress, full diary and annual illustrated memoir without live storage',async()=>{
  const {slot,get,now,own}=setup();
  get().life.pet={name:'晴豆',breed:'corgi',colors:['#bf7733','#fcfcf7','#252219'],blaze:true};
  get().bones=47;slot.setItem(key,JSON.stringify(get()));
  own.write('小脚印');
  now.setFullYear(2027);own.write('小海星 <script>keep as text</script>');
  const source={at:+now,text:encodeSave(slot),letters:own.exportText()};
  const password='offline-fixture',file=new Blob([await seal(source,await makeSeal(password))]);
  const data=await recover(file,password);
  assert.equal(data.name,'晴豆');assert.equal(data.count,2);assert.equal(data.latest,'小海星 <script>keep as text</script>');
  assert.equal(decodeSave(data.progress()).town.bones,47);assert.equal(data.diary(),source.letters);
  assert.deepEqual(data.years,['2027','2026']);
  const book=data.memoir('2027');assert.match(book,/<svg /);assert.match(book,/小海星 &lt;script&gt;/);
  assert.doesNotMatch(book,/小脚印|<script>/);assert.match(data.memoir(''),/小脚印/);
  await assert.rejects(recover(file,'wrong-password'));
  await assert.rejects(recover({size:32*1024*1024+1},password),/size/);
});

test('local midnight separates entries, editing on a day keeps its first timestamp and captures the actual dog',()=>{
  const {own,get,now,slot}=setup(),game=encodeSave(slot);
  const first=own.write('小脚印');
  assert.equal(first.day,'2026-02-01');
  get().life.pet={name:'小栗',colors:['#012345','#aaaaaa','#ffffff'],breed:'puff',photo:'skip'};
  now.setSeconds(44);
  const update=own.write('🐾'.repeat(120));
  assert.equal(update.createdAt,first.createdAt);assert.ok(update.updatedAt>first.updatedAt);
  assert.equal(own.list().length,1);assert.equal(update.dog.name,'小栗');assert.ok(!own.exportText().includes('photo'));
  assert.throws(()=>own.write('🐾'.repeat(121)));assert.throws(()=>own.write('   '));
  now.setMinutes(61);assert.throws(()=>own.write('late',first.day));own.write('今天你也很好');
  assert.deepEqual(own.list().map(e=>e.day),['2026-02-02','2026-02-01']);
  assert.equal(game,encodeSave(slot));
});
test('journal backup keeps many years outside cloud game size limits, is scoped and merges without replacing a day',()=>{
  const {now,own,storage,get,slot}=setup();
  const entry=own.write('早上好'),entries=[entry];
  for(let n=0;n<800;n++){now.setDate(now.getDate()+1);entries.push({...entry,day:localDay(now),text:'下雪啦'});}
  own.merge(JSON.stringify({...JSON.parse(own.exportText()),entries}));
  assert.equal(own.list().length,801);assert.ok(own.exportText().length>60000);assert.ok(encodeSave(slot).length<60000);
  const guest=journal({slot:profile(storage),get}),bob=journal({slot:profile(storage,'alice2'),get});
  assert.equal(guest.list().length+bob.list().length,0);
  guest.write('游客');bob.write('别的玩家');
  const raw=JSON.parse(own.exportText());raw.entries[0].text='不要覆盖';
  own.merge(JSON.stringify(raw));assert.equal(own.list()[0].text,'下雪啦');
  raw.entries[0].day='2026-02-30';assert.throws(()=>bob.merge(JSON.stringify(raw)));
  assert.equal(bob.list().length,1);assert.throws(()=>purgeSlot(storage,''));
  purgeSlot(storage,'alice');assert.equal(own.list().length,0);
  assert.equal(guest.list()[0].text,'游客');assert.equal(bob.list()[0].text,'别的玩家');
});
test('archive encryption, authenticated recovery, daily file write-back verification and denied access',async()=>{
  const {own,slot}=setup();own.write('一场小雨让小狗有点困');
  const data={at:Date.now(),text:encodeSave(slot),letters:own.exportText()},pw='a test phrase for the archive';
  const meta=await makeSeal(pw);assert.equal(meta.key.extractable,false);
  const encrypted=await seal(data,meta);
  assert.ok(!encrypted.includes('小狗'));assert.notEqual(encrypted,await seal(data,meta));
  assert.deepEqual(await unseal(encrypted,pw),data);
  await assert.rejects(unseal(encrypted,pw+'x'));
  const box=JSON.parse(encrypted);box.ciphertext=(box.ciphertext[0]==='Q'?'Z':'Q')+box.ciphertext.slice(1);
  await assert.rejects(unseal(JSON.stringify(box),pw));
  let content,granted=false,path;
  const dir={queryPermission:()=>granted?'granted':'denied',getFileHandle:name=>{path=name;return {
    createWritable:()=>({write:text=>{content=text;},close(){}}),getFile:()=>({text:()=>content})
  };}};
  const write=()=>writeArchive({dir,tag:'local',seal:meta},data,'2026-09-10');
  await assert.rejects(write(),/permission/);assert.equal(content,undefined);granted=true;
  await write();assert.equal(path,'尾巴镇-local-2026-09-10.json');assert.deepEqual(await unseal(content,pw),data);
});
test('daily snapshot rotation never deletes another account and deployed social fragment matches the reviewed source',()=>{
  assert.deepEqual(retention(['guest/01','guest/02',...Array.from({length:15},(_,i)=>'me/'+(10+i))],'me/'),['me/10']);
  const file=name=>readFileSync(new URL('../backend/'+name,import.meta.url),'utf8');
  assert.ok(file('firestore.rules').includes(file('social.rules').trimEnd()));
});

test('folder backs up final edit even if play stops inside the one minute window',async t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  const writes=[],q=archiveQueue(async data=>{writes.push(data.n);return true;},assert.fail);
  const at=+new Date(2026,1,1,12);
  q.schedule({at,n:1});await q.flush();
  t.mock.timers.tick(10000);q.schedule({at:at+10000,n:2});
  t.mock.timers.tick(22000);q.schedule({at:at+32000,n:3});
  t.mock.timers.tick(27999);assert.deepEqual(writes,[1]);
  t.mock.timers.tick(1);assert.deepEqual(writes,[1,3]);await q.flush();
  q.schedule({at:at+61000,n:4});await q.flush();assert.deepEqual(writes,[1,3,4]);
  q.schedule({at:at+63000,n:5});await q.cancel();
  t.mock.timers.tick(90000);assert.deepEqual(writes,[1,3,4]);
});
test('folder serializes a slow disk, flushes newest pending edit and reports failure',async()=>{
  const writes=[],errors=[],at=Date.now();
  let release,active=0;
  const q=archiveQueue(async data=>{
    active++;assert.equal(active,1);
    if(data.n===1)await new Promise(r=>{release=r;});
    active--;
    if(data.n===4)throw Error('disk');
    writes.push(data.n);return true;
  },e=>errors.push(e.message));
  q.schedule({at,n:1});q.schedule({at:at+1,n:2});q.schedule({at:at+2,n:3});
  const done=q.flush();release();await done;
  assert.deepEqual(writes,[1,3]);assert.equal(active,0);
  q.schedule({at:at+3,n:4});await q.flush();assert.deepEqual(errors,['disk']);
  q.schedule({at:at+4,n:5});await q.flush();assert.deepEqual(writes,[1,3,5]);
});

test('quota while making a new daily copy still allows reading only this player’s valid older days',async t=>{
  const {slot,own,storage}=setup();
  storage.setItem(activeKey,slot.id);own.write('小脚印');
  const vault=dailyVault(slot,own),copy=vault.snapshot();
  const records=[
    ['user.alice/2026-02-01',copy],
    ['user.alice/2026-02-02',{...copy,letters:'{"entries":[]}'}],
    ['user.bob/2026-01-02',{...copy,at:1}]
  ];
  let attempts=0,reads=0;
  const db={close(){},transaction(_,mode){
    const tx={objectStore:()=>({
      put(){attempts++;throw new Error('quota');},
      getAll([lo,hi]){
        assert.equal(mode,'readonly');reads++;
        const req={result:records.filter(([id])=>id>=lo&&id<=hi).map(([,value])=>value)};
        queueMicrotask(()=>{req.onsuccess();tx.oncomplete();});
        return req;
      }
    })};
    return tx;
  }};
  const globals={localStorage:storage,IDBKeyRange:{bound:(lo,hi)=>[lo,hi]},
    indexedDB:{open(){const req={result:db};queueMicrotask(()=>req.onsuccess());return req;}}};
  for(const [name,value] of Object.entries(globals)){
    const old=Object.getOwnPropertyDescriptor(globalThis,name);
    Object.defineProperty(globalThis,name,{value,configurable:true});
    t.after(()=>{if(old)Object.defineProperty(globalThis,name,old);else delete globalThis[name];});
  }
  vault.queue();
  assert.deepEqual(await vault.versions(),[copy]);assert.equal(vault.saveFailed(),true);
  assert.equal(attempts,1);assert.equal(reads,1);
  await vault.stop();
});
