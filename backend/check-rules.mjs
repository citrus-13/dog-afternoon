import {initializeTestEnvironment,assertFails,assertSucceeds} from '@firebase/rules-unit-testing';
import {doc,setDoc,getDoc,getDocs,collection,serverTimestamp,deleteDoc} from 'firebase/firestore';
import {readFileSync} from 'node:fs';
import {strict as assert} from 'node:assert';
import {createHash} from 'node:crypto';
// Use only against the isolated loopback emulator.
const env=await initializeTestEnvironment({projectId:'demo-tail-town',
  firestore:{host:'127.0.0.1',port:18088,rules:readFileSync(new URL('./firestore.rules',import.meta.url),'utf8')}});
try{
  const owner='player-'+Date.now();
  const me=env.authenticatedContext(owner,{email_verified:true}).firestore();
  const other=env.authenticatedContext('other',{email_verified:true}).firestore();
  const unverified=env.authenticatedContext(owner,{email_verified:false}).firestore();
  const guest=env.unauthenticatedContext().firestore();
  const ref=db=>doc(db,'players',owner);
  const a={revision:1,at:serverTimestamp(),payload:'saved game',history:[]};
  for(const db of [other,unverified,guest]){
    await assertFails(setDoc(ref(db),a));await assertFails(getDoc(ref(db)));
  }
  await assertFails(setDoc(ref(me),{...a,extra:true}));
  await assertFails(setDoc(ref(me),{...a,payload:'x'.repeat(60001)}));
  await assertSucceeds(setDoc(ref(me),a));
  await assertFails(getDocs(collection(me,'players')));
  const first=(await assertSucceeds(getDoc(ref(me)))).data();
  assert.equal(first.payload,a.payload);
  const b={...a,payload:'new game',revision:2,history:[{payload:first.payload,at:first.at}]};
  await assertFails(setDoc(ref(me),{...b,revision:4}));
  await assertFails(setDoc(ref(me),{...b,history:[]}));
  await assertFails(setDoc(ref(me),{...b,history:Array(6).fill(b.history[0])}));
  await assertFails(setDoc(ref(other),b));await assertFails(getDoc(ref(other)));
  await assertSucceeds(setDoc(ref(me),b));await assertFails(setDoc(ref(me),b));
  await assertFails(deleteDoc(ref(other)));
  assert.equal((await getDoc(ref(me))).data().history[0].payload,a.payload);
  const letter=db=>doc(db,'players',owner,'letters','2026-12-15');
  const entry={revision:1,at:serverTimestamp(),entry:'private'};
  await assertSucceeds(setDoc(letter(me),entry));
  for(const db of [other,unverified,guest]){
    await assertFails(getDoc(letter(db)));await assertFails(setDoc(letter(db),entry));
    await assertFails(getDocs(collection(db,'players',owner,'letters')));await assertFails(deleteDoc(letter(db)));
  }
  assert.equal((await getDoc(letter(me))).data().entry,'private');
  console.log('PASS private diary get, list, writes and deletion denied for other verified accounts, guests and unverified users');
  console.log('PASS restricted reads, writes, deletes, collection scans, size, version checks and snapshot preservation');
  // Simulate an interrupted deletion and a still-authenticated second device.
  // Removing the parent alone cannot stop a later subcollection write.
  const second=env.authenticatedContext(owner,{email_verified:true,auth_time:Math.floor(Date.now()/1000)}).firestore();
  const expired=env.authenticatedContext(owner,{email_verified:true,auth_time:Math.floor(Date.now()/1000)-420}).firestore();
  const hash=createHash('sha256').update('tail-town-close-v1:'+owner).digest('hex');
  const lock=db=>doc(db,'closedAccounts',hash);
  for(const db of [other,unverified,guest,expired])await assertFails(setDoc(lock(db),{}));
  await assertFails(setDoc(lock(second),{email:'forbidden'}));
  await assertSucceeds(setDoc(lock(second),{}));
  await assertSucceeds(setDoc(lock(second),{}));
  for(const db of [me,second,other]){
    await assertFails(getDoc(lock(db)));await assertFails(deleteDoc(lock(db)));
    await assertFails(getDocs(collection(db,'closedAccounts')));
  }
  await assertFails(setDoc(letter(me),{...entry,revision:2}));
  await assertSucceeds(deleteDoc(letter(second)));await assertSucceeds(deleteDoc(ref(second)));
  await assertFails(setDoc(letter(me),entry));
  await assertFails(setDoc(ref(me),a));
  await assertSucceeds(setDoc(doc(other,'players','other'),a));
  console.log('PASS fresh owner can seal twice, lock unreadable and immutable, stale device cannot recreate letters or progress, other account unaffected');
}finally{await env.cleanup();}
