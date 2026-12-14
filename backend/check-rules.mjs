import {initializeTestEnvironment,assertFails,assertSucceeds} from '@firebase/rules-unit-testing';
import {doc,setDoc,getDoc,getDocs,collection,serverTimestamp,deleteDoc} from 'firebase/firestore';
import {readFileSync} from 'node:fs';
import {strict as assert} from 'node:assert';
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
  console.log('PASS restricted reads, writes, deletes, collection scans, size, version checks and snapshot preservation');
}finally{await env.cleanup();}
