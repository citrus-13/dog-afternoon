import assert from 'node:assert/strict';
import {writeFileSync,readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const project='demo-tail-town',auth='http://127.0.0.1:19099',db='http://127.0.0.1:18088';
assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:18088');
assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST,'127.0.0.1:19099');
const email='hand-off@example.invalid';
const get=async url=>{
  const r=await fetch(url,{headers:{authorization:'Bearer owner'},redirect:'error'});
  assert.equal(r.status,200);return r.json();
};
const root=db+'/v1/projects/'+project+'/databases/(default)/documents';
const record=process.env.RUNNER_TEMP+'/demo-uid.txt';
if(process.argv[2]==='imported'){
  const response=await fetch(auth+'/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=local-emulator',{
    method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({email,password:'demo-only-local-42',returnSecureToken:true}),redirect:'error'});
  assert.equal(response.status,200);
  const identity=await response.json();
  assert.equal(identity.email,email);
  const imported=await get(root+'/players/'+identity.localId);
  assert.equal(JSON.parse(imported.fields.payload.stringValue).town.life.pet.name,'晴豆');
  console.log('PASS imported synthetic credentials resolve to the original dog before opening the empty device');
}
if(process.argv[2]==='removed'){
  const uid=readFileSync(record,'utf8');
  assert.match(uid,/^[a-zA-Z0-9_-]+$/);
  for(const path of ['/players','/players/'+uid+'/letters']){
    const result=await get(root+path);assert.equal(result.documents?.length||0,0);
  }
  const hash=createHash('sha256').update('tail-town-close-v1:'+uid).digest('hex');
  const lock=await get(root+'/closedAccounts/'+hash);
  assert.equal(Object.keys(lock.fields||{}).length,0);
  const authCheck=await fetch(auth+'/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=local-emulator',{
    method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({email,password:'demo-only-local-42',returnSecureToken:true}),redirect:'error'});
  assert.equal(authCheck.status,400);
  assert.match((await authCheck.json()).error.message,/^(EMAIL_NOT_FOUND|INVALID_LOGIN_CREDENTIALS)$/);
  console.log('PASS receiver removal: no profile, save or diary, old login rejected and empty write barrier retained');
}else if(process.argv[2]==='verify'){
  const messages=await get(auth+'/emulator/v1/projects/'+project+'/oobCodes');
  const item=messages.oobCodes.find(x=>x.email===email&&x.requestType==='VERIFY_EMAIL');
  assert.ok(item?.oobCode,'Missing emulator verification message');
  const reply=await fetch(auth+'/identitytoolkit.googleapis.com/v1/accounts:update?key=local-emulator',{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({oobCode:item.oobCode}),redirect:'error'});
  assert.equal(reply.status,200);assert.equal((await reply.json()).email,email);
  console.log('Verified synthetic address via local Auth emulator');
}else{
  const rows=(await get(root+'/players')).documents;
  assert.equal(rows?.length,1);
  const doc=rows[0],uid=doc.name.split('/').pop();
  const raw=JSON.parse(doc.fields.payload.stringValue);
  const dog=raw.town.life.pet;
  assert.equal(dog.name,'晴豆');assert.equal(dog.breed,'corgi');
  assert.deepEqual(dog.colors,['#BF7733','#FCFCF7','#252219']);
  assert.equal(raw.town.life.birthday,'07-19');assert.equal(raw.town.bones,47);
  const letters=(await get(root+'/players/'+uid+'/letters')).documents;
  writeFileSync(record,uid);
  assert.equal(letters?.length,1);
  const entry=JSON.parse(letters[0].fields.entry.stringValue);
  assert.equal(entry.text,'晴豆把小海星放在了我的鞋尖上。');
  assert.equal(entry.dog.name,dog.name);
  console.log('PASS independent server read: one player, matching custom dog, birthday, 47 bones and private diary.');
}
