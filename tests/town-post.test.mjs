import test from 'node:test';
import assert from 'node:assert/strict';
import {act,activeSpots,decor,fresh,key,readTown} from '../town-state.js';
import {relay,readPost,friendKey} from '../town-post.js';
import {invitation,parseInvitation} from '../town-life.js';
import {shareInterior,parseInterior,furnishAction} from '../town-furnish.js';
import {encodeSave,decodeSave} from '../town-backup.js';
const now=+new Date(2026,11,14,16),next=now+86400000;
function address(name='饼干'){
  const host=fresh(now);
  host.life.pet={name,breed:'corgi'};
  host.life.birthday='10-13';host.yard[1]='lamp';
  const draft=furnishAction(host,{type:'furnish',id:'open'}).draft;
  draft.equipped.wall='wall-rose';draft.equipped.rug='rug-sea';
  act(host,{type:'furnish',id:'save',draft},now);
  act(host,{type:'learn',gesture:'head'},now);
  return invitation(host,false,{room:shareInterior(host.interior)});
}
test('visitors see the furnished snapshot without inheriting purchases, photos, birthday or preferences',()=>{
  const link=address(),raw=JSON.parse(Buffer.from(link.split('=')[1],'base64url'));
  assert.deepEqual(Object.keys(raw),['dog','yard','room']);
  assert.doesNotMatch(JSON.stringify(raw),/10-13|habits|earL|guest|device|photo|account|bones|owned|heart|post/);
  const a=fresh(now),before=structuredClone(a),entry=parseInvitation(link,decor);
  assert.equal(parseInterior(entry.room).equipped.wall,'wall-rose');
  assert.equal(entry.yard[1],'lamp');
  assert.ok(act(a,{type:'filePost',entry},now));
  assert.equal(a.post[0].room,entry.room);
  assert.equal(act(a,{type:'furnish',id:'save',away:true,draft:parseInterior(entry.room)},now),undefined);
  assert.deepEqual({...a,post:[]},before);
  const old=parseInvitation(invitation(a),decor);assert.equal(old.room,null);
  assert.equal(parseInterior(old.room),null);
});
test('receive, revisit, collect a relay stamp and remove with no external rewards',()=>{
  const s=fresh(now),entry=parseInvitation(address(),decor),bones=s.bones;
  const file=entry=>act(s,{type:'filePost',entry},now);
  file({...entry,relay:true});assert.equal(s.post[0].relay,false);
  assert.equal(act(s,{type:'relayWin',entry,hits:3},now),undefined);
  assert.equal(act(s,{type:'relayWin',entry,hits:4,away:true},now),true);
  assert.equal(act(s,{type:'relayWin',entry,hits:4},now),undefined);
  file({...entry,type:'guest',stamp:'shell',yard:[]});
  assert.equal(s.post.length,1);assert.equal(s.post[0].stamp,'shell');assert.equal(s.post[0].relay,true);
  assert.equal(s.post[0].yard[1],'lamp');assert.equal(s.bones,bones);
  act(s,{type:'visitor',pet:entry.dog},now);act(s,{type:'forgetPost',entry},now);
  assert.equal(s.life.guest,null);assert.deepEqual(s.post,[]);
});
test('return mail carries only opt-in appearance and a known stamp',()=>{
  const s=fresh(now);s.yard[0]='lamp';
  const data=invitation(s,true,{stamp:'ball',room:shareInterior(s.interior),email:'private'});
  const o=JSON.parse(Buffer.from(data.split('=')[1],'base64url'));
  assert.deepEqual(Object.keys(o),['dog','room','stamp']);
  const parsed=parseInvitation(data,decor);assert.equal(parsed.stamp,'ball');
  assert.equal(parseInvitation(invitation(s,true,{stamp:'<bad>'}),decor).stamp,null);
  assert.equal(friendKey({...s.life.pet,scarf:'bear'}),friendKey(s.life.pet));
});
test('album is bounded, validates cards and strips untrusted fields on restore',()=>{
  const s=fresh(now);
  for(let i=0;i<16;i++)act(s,{type:'filePost',entry:parseInvitation(address('狗'+i),decor)},now);
  assert.equal(s.post.length,12);assert.equal(s.post[0].dog.name,'狗15');
  const raw={dog:{name:'<哈娜>',breed:'bear'},email:'private',room:'bad',stamp:'__proto__',yard:['constructor']};
  const book=readPost([raw,raw,null,{dog:{breed:'snake',name:'x'}}],decor);
  assert.equal(book.length,1);assert.equal(book[0].dog.name,'哈娜');assert.equal(book[0].stamp,null);
  assert.equal(book[0].room,null);assert.ok(book[0].yard.every(x=>x===null));
  assert.doesNotMatch(JSON.stringify(book),/private/);
});
test('four alternating catches with a retry finish once, no early catch or reset on a miss',()=>{
  const game=relay();
  assert.equal(game.tap(),'throw');assert.equal(game.tap(),undefined);
  for(let i=0;i<4;i++){
    assert.equal(game.read().side,i%2);
    if(i===2){assert.equal(game.step(5).phase,'miss');assert.equal(game.read().hits,2);game.tap();}
    assert.equal(game.step(1.09).canCatch,true);
    assert.equal(game.tap(),i===3?'done':'bounce');assert.equal(game.tap(),undefined);
    game.step(.6);
  }
  assert.equal(game.read().hits,4);assert.equal(game.step(8).phase,'done');
});
test('an old save grows into a furnished home with stories, memories and accepted friends; backup restores next day',()=>{
  const old=fresh(now);
  for(const k of ['post','interior','heart','neighbors'])delete old[k];
  const s=readTown(old,now);
  for(const a of [{type:'neighborChoose1',id:'puff'},{type:'dig',turn:0,i:activeSpots(s)[0]},
    {type:'learn',gesture:'nap'},{type:'neighborFinish',id:'puff'},{type:'filePost',entry:parseInvitation(address(),decor)}])
    assert.ok(act(s,a,now));
  assert.equal(s.neighbors.puff.done,true);
  const draft=furnishAction(s,{type:'furnish',id:'open'}).draft;draft.equipped.bed='bed-cloud';
  assert.ok(act(s,{type:'furnish',id:'save',draft},now));
  const packet=encodeSave({getItem:k=>k===key?JSON.stringify(s):null},now);
  const other=decodeSave(packet,next).town;
  for(const k of ['post','neighbors','heart','interior'])assert.deepEqual(other[k],s[k]);
  assert.equal(other.day,s.day+1);assert.equal(other.interior.equipped.bed,'bed-cloud');
});
test('the first random town tag keeps two visually identical dogs distinct, with stable revisits',()=>{
  const s=fresh(now),host=fresh(now);
  const a='eeeeeeeeeeeeeeee',b='00bbbbbbbbbbbbbb';
  assert.ok(act(host,{type:'openDoor',tag:a},now));
  assert.equal(act(host,{type:'openDoor',tag:b},now),undefined);
  assert.equal(readTown(host,now).door,a);
  for(const tag of [a,b,a]){
    const entry=parseInvitation(invitation(host,false,{tag}),decor);
    assert.ok(act(s,{type:'filePost',entry},now));
  }
  assert.deepEqual(readTown(s,now).post.map(p=>p.tag),[a,b]);
  assert.equal(parseInvitation(invitation(host,false,{tag:'not a door'}),decor).tag,null);
});
