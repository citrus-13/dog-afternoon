import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {codeOf,validCode,prettyCode,pairKey,publicDog,newLink,nextLink,giftReady,eventText,socialStore} from '../town-social-data.js';

const at={toMillis:()=>1000};
const a={code:'000000000001',uid:'alice'},b={code:'999999999999',uid:'bob'};
const fresh=()=>newLink('alice',b,a,at);
const accepted=()=>nextLink(fresh(),'bob','accept','',at);

test('public dog is a strict sanitized projection, with no private fields',()=>{
  const dog=publicDog({name:'<哈娜>',breed:'bear',colors:['#ffffff','#123456','#abcdef'],scarf:'puff',blaze:true,
    email:'secret@example.test',diary:'private',birthday:'02-14',photo:'data:image',room:'secret',device:'device'});
  assert.deepEqual(Object.keys(dog).sort(),['blaze','breed','colors','name','scarf']);
  assert.equal(dog.name,'哈娜');assert.equal(dog.breed,'bear');assert.equal(JSON.stringify(dog).includes('secret'),false);
});
test('town number input is exact and canonical, pair key is symmetric',()=>{
  assert.equal(codeOf('0000-0000 0001'),'000000000001');assert.equal(prettyCode(a.code),'0000 · 0000 · 0001');
  for(const s of ['1','00000000000a','0000000000000','abc',''])assert.equal(validCode(s),false);
  assert.equal(pairKey(a.code,b.code),pairKey(b.code,a.code));assert.throws(()=>pairKey(a.code,a.code));
});
test('only the recipient can accept and a declined request cannot be retried by sender',()=>{
  const s=fresh();assert.deepEqual(s.members,['alice','bob']);assert.throws(()=>nextLink(s,'alice','accept','',at));
  const d=nextLink(s,'bob','decline','',at);assert.throws(()=>nextLink(d,'alice','request','',at));
  assert.equal(nextLink(d,'bob','request','',at).from,'bob');
});
test('two verified participants contribute separately, exactly one completion reward',()=>{
  const old=accepted(),first=nextLink(old,'alice','task-step','',at);
  assert.deepEqual(old.task,{round:1,a:false,b:false});assert.deepEqual(first.task,{round:1,a:true,b:false});assert.equal(first.bond,0);
  assert.throws(()=>nextLink(first,'alice','task-step','',at));
  const both=nextLink(first,'bob','task-step','',at);assert.equal(both.bond,2);assert.equal(both.last.kind,'task-done');
  assert.throws(()=>nextLink(first,'alice','task-new','',at));
  assert.deepEqual(nextLink(both,'alice','task-new','',at).task,{round:2,a:false,b:false});
});
test('gift, open, return and read are separate bilateral transitions',()=>{
  let s=nextLink(accepted(),'alice','gift','flower',at,1000);
  assert.equal(s.giftA.opened,false);assert.equal(giftReady(s.giftA,90000000),false);
  assert.throws(()=>nextLink(s,'alice','open','',at));assert.throws(()=>nextLink(s,'bob','return','paw',at));
  s=nextLink(s,'bob','open','',at);assert.equal(s.bond,1);
  s=nextLink(s,'bob','return','paw',at);assert.equal(s.bond,2);assert.equal(s.giftA.seen,false);
  assert.throws(()=>nextLink(s,'bob','return','heart',at));
  s=nextLink(s,'alice','return-read','',at);assert.equal(s.giftA.seen,true);
  assert.equal(giftReady(s.giftA,1000+86400000-1),false);assert.equal(giftReady(s.giftA,1000+86400000),true);
});
test('approved guest arrival cannot be awarded twice and removal revokes outstanding visits',()=>{
  let s=nextLink(accepted(),'alice','invite','',at);
  assert.throws(()=>nextLink(s,'alice','approve','',at));assert.throws(()=>nextLink(s,'alice','arrive','',at));
  s=nextLink(s,'bob','approve','',at);s=nextLink(s,'alice','arrive','',at);
  assert.equal(s.bond,1);assert.throws(()=>nextLink(s,'alice','arrive','',at));
  s=nextLink(s,'alice','remove','',at);assert.equal(s.visitA.state,'none');
  assert.throws(()=>nextLink(s,'bob','task-step','',at));assert.throws(()=>nextLink(s,'bob','request','',at));
});
test('stories use controlled event text and cannot carry raw private strings',()=>{
  assert.match(eventText({kind:'gift',detail:'<private>'}),/小礼物/);
  assert.equal(eventText({kind:'task-done'}),'两只小狗都接住啦 · 友谊 +2');
});
test('a late read after account/dialog change is rejected by the data API',async()=>{
  let finish,current=true;
  const sdk={doc:(_db,...path)=>path.join('/'),getDoc:()=>new Promise(resolve=>finish=resolve)};
  const api=socialStore({sdk,db:{},uid:'alice'},()=>current),read=api.me();current=false;
  finish({exists:()=>true,data:()=>({v:1,code:a.code})});await assert.rejects(read,{code:'social-stale'});
});
test('a transaction rechecks session identity after its read before writing',async()=>{
  let current=true,writes=0;
  const sdk={doc:(_db,...path)=>path.join('/'),runTransaction:async(_db,fn)=>fn({get:async()=>{
    current=false;return {exists:()=>true,data:accepted};},set(){writes++;}})};
  const api=socialStore({sdk,db:{},uid:'alice'},()=>current);
  await assert.rejects(api.act('pair','task-step',1),{code:'social-stale'});assert.equal(writes,0);
});
test('a delayed game cannot contribute to a later shared task round',async()=>{
  let writes=0;const old=accepted();old.task.round=2;
  const sdk={doc:(_db,...path)=>path.join('/'),runTransaction:async(_db,fn)=>fn({get:async()=>({exists:()=>true,data:()=>old}),set(){writes++;}})};
  const api=socialStore({sdk,db:{},uid:'alice'});
  await assert.rejects(api.act('pair','task-step',1),{code:'social-state'});assert.equal(writes,0);
});
test('mobile UI has distinct inbox, permission prompts, live task progress and no private save API',()=>{
  const src=readFileSync(new URL('../town-social.js',import.meta.url),'utf8');
  for(const text of ['信箱','答应来访','共同进度','拆开礼物','关闭好友来信','每 15 秒更新'])assert.ok(src.includes(text));
  assert.equal(/players|payload|encodeSave|localStorage/.test(src),false);
  assert.match(src,/generation===g&&request===r&&live\(\)/);assert.match(src,/root\.closest\('dialog'\)\?\.open!==false/);
});
