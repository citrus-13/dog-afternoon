import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {strict as assert} from 'node:assert';
import {socialStore,eraseSocial,nextLink,publicDog,STORY_LIMIT} from '../town-social-data.js';
const require=createRequire(process.env.SOCIAL_TEST_DEPS?process.env.SOCIAL_TEST_DEPS+'/package.json':import.meta.url);
const {initializeTestEnvironment,assertFails}=require('@firebase/rules-unit-testing');
const sdk=require('firebase/firestore');
const lite=require('firebase/firestore/lite');
const {initializeApp,deleteApp}=require('firebase/app');
const port=Number(process.env.SOCIAL_TEST_PORT||18108),projectId='demo-tail-town-social';
assert.equal(Number.isInteger(port)&&port>1024&&port<65536,true);
const rules=readFileSync(new URL('./firestore.rules',import.meta.url),'utf8');
assert.ok(rules.includes(readFileSync(new URL('./social.rules',import.meta.url),'utf8').trimEnd()));
const env=await initializeTestEnvironment({projectId,firestore:{host:'127.0.0.1',port,rules}});
let checks=0;
const ok=text=>{checks++;console.log('PASS '+text);};
try{
  await env.clearFirestore();
  const alice=env.authenticatedContext('social-alice',{email_verified:true}).firestore();
  const bob=env.authenticatedContext('social-bob',{email_verified:true}).firestore();
  const eve=env.authenticatedContext('social-eve',{email_verified:true}).firestore();
  const unverified=env.authenticatedContext('social-alice',{email_verified:false}).firestore();
  const guest=env.unauthenticatedContext().firestore();
  const A=socialStore({sdk,db:alice,uid:'social-alice'}),B=socialStore({sdk,db:bob,uid:'social-bob'});
  const dog=publicDog({name:'小云',breed:'puff',colors:['#ffffff','#fedcba','#123456'],blaze:true,scarf:'puff',diary:'private'});
  const [pa,pb]=await Promise.all([A.join(dog),B.join({...dog,name:'小麦'})]);assert.notEqual(pa.code,pb.code);
  assert.equal((await A.me()).code,pa.code);assert.equal((await A.join(dog)).code,pa.code);
  assert.deepEqual(Object.keys((await A.lookup(pb.code)).dog).sort(),['blaze','breed','colors','name','scarf']);
  ok('two opt-in profiles claim unique stable numbers with public dog projection');
  for(const db of [guest,unverified]){
    await assertFails(sdk.getDoc(sdk.doc(db,'townCodes',pa.code)));
    await assertFails(sdk.getDoc(sdk.doc(db,'townProfiles','social-alice')));
    await assertFails(sdk.setDoc(sdk.doc(db,'townCodes',pa.code),{v:1,uid:'social-alice',dog}));
  }
  for(const db of [alice,bob,eve]){
    await assertFails(sdk.getDocs(sdk.collection(db,'townCodes')));
    await assertFails(sdk.getDocs(sdk.collection(db,'townProfiles')));
    await assertFails(sdk.getDocs(sdk.collection(db,'townLinks')));
  }
  await assertFails(sdk.getDoc(sdk.doc(bob,'townProfiles','social-alice')));
  await assertFails(sdk.getDocs(sdk.query(sdk.collection(eve,'townLinks'),sdk.where('members','array-contains','social-alice'))));
  await assertFails(sdk.getDoc(sdk.doc(bob,'players','social-alice')));
  await assertFails(sdk.setDoc(sdk.doc(alice,'townCodes',pa.code),{v:1,uid:'social-alice',dog:{...dog,diary:'secret'}}));
  await assertFails(sdk.setDoc(sdk.doc(alice,'townCodes',pa.code),{v:2,uid:'social-alice',dog}));
  await assertFails(sdk.setDoc(sdk.doc(bob,'townCodes',pa.code),{v:1,uid:'social-bob',dog}));
  await assertFails(sdk.deleteDoc(sdk.doc(alice,'townCodes',pa.code)));
  await assertFails(sdk.deleteDoc(sdk.doc(alice,'townProfiles','social-alice')));
  await A.updateDog({...dog,name:'小云朵'});assert.equal((await B.lookup(pa.code)).dog.name,'小云朵');
  ok('guests, unverified users, directory scans, profile reads, diary leaks, bad versions and code takeover denied');
  const target=await A.lookup(pb.code),id=await A.request(target);
  assert.equal((await B.links())[0].id,id);assert.equal((await B.link(id)).status,'pending');
  const ref=db=>sdk.doc(db,'townLinks',id);
  async function forge(db,fn,kind='task-step',detail=''){
    const old=(await sdk.getDoc(ref(db))).data(),at=sdk.serverTimestamp();
    const next={...old,seq:old.seq+1,updatedAt:at,last:{v:1,seq:old.seq+1,kind,by:db===alice?'social-alice':'social-bob',at,detail}};
    fn(next,old);const batch=sdk.writeBatch(db);batch.set(ref(db),next);batch.set(sdk.doc(db,'townLinks',id,'story','e'+next.seq),next.last);return batch.commit();
  }
  await assertFails(forge(alice,d=>{d.status='accepted';},'accept'));
  await assertFails(sdk.getDoc(ref(eve)));await assertFails(sdk.deleteDoc(ref(eve)));
  await assertFails(sdk.getDocs(sdk.collection(eve,'townLinks',id,'story')));
  await B.act(id,'accept');assert.equal((await A.link(id)).status,'accepted');
  const first=(await A.link(id)).members[0]==='social-alice';
  await assertFails(forge(alice,d=>{d.task={...d.task,[first?'b':'a']:true};}));
  await assertFails(forge(alice,d=>{d.bond=999;d.task={...d.task,a:true};}));
  await assertFails(forge(alice,d=>{d.task={...d.task,a:true,b:true};d.bond=2;},'task-done'));
  await assertFails(forge(alice,d=>{d.members=['social-alice','social-eve'];d.task={...d.task,a:true};}));
  await assertFails(forge(alice,d=>{d.v=2;d.task={...d.task,a:true};}));
  await assertFails(forge(alice,d=>{d.diary='private';d.task={...d.task,a:true};}));
  await assertFails(forge(alice,d=>{d.task={...d.task,[first?'a':'b']:true,diary:'private'};}));
  await assertFails(forge(alice,d=>{d.task={...d.task,[first?'a':'b']:true};d.last.by='social-bob';}));
  const solo=await A.link(id),soloAt=sdk.serverTimestamp(),{id:unused,...withoutId}=solo;
  const soloChange=nextLink(withoutId,'social-alice','task-step','',soloAt);
  await assertFails(sdk.setDoc(ref(alice),soloChange));
  await assertFails(sdk.setDoc(sdk.doc(alice,'townLinks',id,'story','e'+soloChange.seq),soloChange.last));
  // The key order is random; each player must only advance their own side.
  await A.act(id,'task-step',1);let state=await B.link(id);
  assert.equal(state.task[first?'a':'b'],true);assert.equal(state.task[first?'b':'a'],false);assert.equal(state.bond,0);
  await assert.rejects(A.act(id,'task-step',1),{code:'social-state'});
  await B.act(id,'task-step',1);state=await A.link(id);assert.equal(state.task.a&&state.task.b,true);assert.equal(state.bond,2);
  await A.act(id,'task-new');await assert.rejects(A.act(id,'task-step',1),{code:'social-state'});
  ok('recipient-only acceptance, participant privacy, immutable membership, own task contribution and once-only bilateral reward');
  await A.act(id,'invite');
  const ownVisit=first?'visitA':'visitB',peerVisit=first?'visitB':'visitA';
  await assertFails(forge(alice,d=>{d[ownVisit]={...d[ownVisit],state:'approved'};},'approve'));
  await assertFails(forge(alice,d=>{d[ownVisit]={...d[ownVisit],state:'arrived'};d.bond++;},'arrive'));
  await B.act(id,'approve');assert.equal((await A.link(id))[ownVisit].state,'approved');
  await A.act(id,'arrive');assert.equal((await B.link(id)).bond,3);
  await assertFails(forge(alice,d=>{d.bond++;},'arrive'));
  await B.act(id,'invite');await A.act(id,'visit-decline');assert.equal((await B.link(id))[peerVisit].state,'declined');
  ok('visit approval belongs to invited player and arrival requires permission, counts once and supports decline');
  await A.act(id,'gift','flower');const ownGift=first?'giftA':'giftB';
  await assertFails(forge(alice,d=>{d[ownGift]={...d[ownGift],opened:true};d.bond++;},'open'));
  await assertFails(forge(bob,d=>{d[ownGift]={...d[ownGift],reply:'paw',seen:false};d.bond++;},'return','paw'));
  await B.act(id,'open');await B.act(id,'return','paw');
  state=await A.link(id);assert.equal(state[ownGift].reply,'paw');assert.equal(state[ownGift].seen,false);assert.equal(state.bond,5);
  await A.act(id,'return-read');assert.equal((await B.link(id))[ownGift].seen,true);
  await assertFails(forge(alice,d=>{d[ownGift]={n:d[ownGift].n+1,item:'star',opened:false,reply:'',seen:true,sentAt:sdk.serverTimestamp()};},'gift','star'));
  const old=(await A.link(id));
  await assertFails(sdk.deleteDoc(sdk.doc(alice,'townLinks',id,'story','e1')));
  await assertFails(sdk.setDoc(sdk.doc(alice,'townLinks',id,'story','e1'),{...old.last,detail:'forged'}));
  ok('gift/open/return/read require the right side, cannot repeat, enforce 24h limit and protect story integrity');
  // Exercise transaction retries: concurrent contributions preserve both sides.
  await Promise.all([A.act(id,'task-step',2),B.act(id,'task-step',2)]);
  state=await A.link(id);assert.equal(state.task.a&&state.task.b,true);assert.equal(state.bond,7);
  for(let n=0;n<26;n++){
    await A.act(id,'task-new');const round=(await A.link(id)).task.round;
    await A.act(id,'task-step',round);await B.act(id,'task-step',round);
  }
  const story=await B.story(id);state=await A.link(id);
  assert.equal(story.length,STORY_LIMIT);assert.equal(story[0].seq,state.seq);assert.equal(story.at(-1).seq,state.seq-STORY_LIMIT+1);
  ok('concurrent bilateral progress survives retries and logs retain exactly the newest 80 events');
  await A.act(id,'remove');state=await B.link(id);assert.equal(state.status,'removed');assert.equal(state.visitA.state,'none');assert.equal(state.visitB.state,'none');
  await assertFails(forge(bob,d=>{d.from='social-bob';d.closedBy='';d.status='pending';},'request'));
  await assert.rejects(B.act(id,'invite'),{code:'social-state'});
  await A.act(id,'request');await B.act(id,'accept');
  ok('removal revokes both visit grants and blocks renewed requests by the removed party');
  // Simulate interrupted deletion: only the directory/profile atomic step ran.
  const batch=sdk.writeBatch(alice);batch.delete(sdk.doc(alice,'townCodes',pa.code));batch.delete(sdk.doc(alice,'townProfiles','social-alice'));await batch.commit();
  assert.equal(await A.me(),null);await eraseSocial({sdk,db:alice,uid:'social-alice'});
  assert.equal((await A.links()).length,0);assert.equal(await B.lookup(pa.code),null);
  await eraseSocial({sdk,db:alice,uid:'social-alice'});await eraseSocial({sdk,db:bob,uid:'social-bob'});
  await env.withSecurityRulesDisabled(async context=>{
    const db=context.firestore();assert.equal((await sdk.getDocs(sdk.collection(db,'townLinks'))).size,0);
    assert.equal((await sdk.getDocs(sdk.collection(db,'townLinks',id,'story'))).size,0);
    assert.equal((await sdk.getDocs(sdk.collection(db,'townCodes'))).size,0);
    assert.equal((await sdk.getDocs(sdk.collection(db,'townProfiles'))).size,0);
  });
  ok('deletion removes public numbers, relations and logs; resumes without a profile and is idempotent');
  // Repeat with the actual browser's Lite API and mock emulator auth tokens.
  const apps=[initializeApp({projectId},'social-lite-a'),initializeApp({projectId},'social-lite-b')];
  try{
    const contexts=apps.map((app,i)=>{
      const uid='social-lite-'+i,db=lite.getFirestore(app);
      lite.connectFirestoreEmulator(db,'127.0.0.1',port,{mockUserToken:{sub:uid,email_verified:true}});
      return {sdk:lite,db,uid};
    });
    const [LA,LB]=contexts.map(context=>socialStore(context));
    const [profileA,profileB]=await Promise.all([LA.join(dog),LB.join({...dog,name:'小麦'})]);
    const pair=await LA.request(await LA.lookup(profileB.code));await LB.act(pair,'accept');
    await Promise.all([LA.act(pair,'task-step',1),LB.act(pair,'task-step',1)]);
    assert.equal((await LA.link(pair)).bond,2);assert.equal((await LB.link(pair)).task.a,true);assert.equal((await LB.link(pair)).task.b,true);
    await LA.act(pair,'gift','star');await LB.act(pair,'open');await LB.act(pair,'return','heart');await LA.act(pair,'return-read');
    await LA.act(pair,'invite');await LB.act(pair,'approve');await LA.act(pair,'arrive');
    assert.equal((await LB.link(pair)).bond,5);assert.ok((await LA.story(pair)).length>=11);
    await eraseSocial(contexts[0]);await eraseSocial(contexts[1]);assert.equal(await LB.lookup(profileA.code),null);
  }finally{await Promise.all(apps.map(app=>deleteApp(app)));}
  ok('actual Firestore Lite API passes two-player concurrency, gifts, visits, stories and complete cleanup');
  console.log('SOCIAL RULES OK: '+checks+' scenario groups');
}finally{await env.cleanup();}
