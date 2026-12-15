import assert from 'node:assert/strict';
const project='demo-tail-town',auth='http://127.0.0.1:19099',db='http://127.0.0.1:18088';
assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:18088');
assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST,'127.0.0.1:19099');
const email='hand-off@example.invalid';
const get=async url=>{
  const r=await fetch(url,{headers:{authorization:'Bearer owner'},redirect:'error'});
  assert.equal(r.status,200);return r.json();
};
if(process.argv[2]==='verify'){
  const messages=await get(auth+'/emulator/v1/projects/'+project+'/oobCodes');
  const item=messages.oobCodes.find(x=>x.email===email&&x.requestType==='VERIFY_EMAIL');
  assert.ok(item?.oobCode,'Missing emulator verification message');
  const reply=await fetch(auth+'/identitytoolkit.googleapis.com/v1/accounts:update?key=local-emulator',{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({oobCode:item.oobCode}),redirect:'error'});
  assert.equal(reply.status,200);assert.equal((await reply.json()).email,email);
  console.log('Verified synthetic address via local Auth emulator');
}else{
  const root=db+'/v1/projects/'+project+'/databases/(default)/documents/players';
  const rows=(await get(root)).documents;
  assert.equal(rows?.length,1);
  const doc=rows[0],uid=doc.name.split('/').pop();
  const raw=JSON.parse(doc.fields.payload.stringValue);
  const dog=raw.town.life.pet;
  assert.equal(dog.name,'晴豆');assert.equal(dog.breed,'corgi');
  assert.deepEqual(dog.colors,['#BF7733','#FCFCF7','#252219']);
  assert.equal(raw.town.life.birthday,'07-19');assert.equal(raw.town.bones,47);
  const letters=(await get(root+'/'+uid+'/letters')).documents;
  assert.equal(letters?.length,1);
  const entry=JSON.parse(letters[0].fields.entry.stringValue);
  assert.equal(entry.text,'晴豆把小海星放在了我的鞋尖上。');
  assert.equal(entry.dog.name,dog.name);
  console.log('PASS independent server read: one player, matching custom dog, birthday, 47 bones and private diary.');
}
