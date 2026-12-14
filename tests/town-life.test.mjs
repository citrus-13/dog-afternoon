import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fresh,readTown,act,decor} from '../town-state.js';
import {forecast,birthday,birthdayToday,sampleCoat,invitation,parseInvitation,pet,dailyWish} from '../town-life.js';
import {hurdleTimes,jumpHeight,raceMark} from '../town-places.js';
import {bindHouseholdMeals} from '../household-meals.js';

const t=new Date(2026,11,14,12).getTime(),next=t+86400000;
const testDog={name:'布丁',breed:'puff',colors:['#dc8750','#c88246','#f7f7f7'],blaze:true};
const restored=(s,now=t)=>readTown(JSON.parse(JSON.stringify(s)),now);

test('legacy village saves keep all plot and friendship progress and default to Hana',()=>{
  const s=fresh(t);s.bones=112;s.bonds.corgi=3;s.buddy='corgi';delete s.life;
  const r=restored(s);
  assert.equal(r.life.pet.name,'哈娜');assert.equal(r.bones,112);
  assert.equal(r.buddy,'corgi');assert.deepEqual(r.plots,s.plots);
});
test('photo sampling measures different coat areas, ignores outside background and yields only small color data',()=>{
  const pixels=new Uint8ClampedArray(144*144*4);
  for(let x=0;x<144;x++)for(let y=0;y<144;y++){
    pixels.set([...(x<42||x>102?[92,51,43]:y>75?[234,223,215]:[148,113,87]),255],4*(y*144+x));
  }
  const coat=sampleCoat(pixels);
  assert.deepEqual(coat.colors,['#947157','#5c332b','#eadfd7']);
  assert.ok(coat.blaze);
  const s=fresh(t);
  act(s,{type:'avatar',pet:{...coat,name:'布丁',photo:'raw pixels'},birthday:'12-14'},t);
  assert.equal(restored(s).life.pet.name,'布丁');
  assert.ok(!JSON.stringify(s).includes('raw pixels'));
  assert.equal(pet({name:'<script>',colors:['red','pink','blue']}).colors,null);
});
test('weather follows local calendar, preview does not edit clock, impossible birthdays are rejected',()=>{
  for(const [month,season] of [[0,3],[2,0],[5,1],[8,2],[11,3]]){
    const d=new Date(2026,month,14,12);assert.equal(forecast(d).season,season);
    assert.equal(forecast(d,0).season,0);assert.equal(d.getMonth(),month);
  }
  assert.ok(forecast(new Date(2026,5,4,0)).rain);
  assert.equal(birthday('02-29'),'02-29');assert.equal(birthday('02-31'),'');
  assert.equal(birthday('00-15'),'');
});
test('birthday, visits, medal rewards and wish completion pay once and do not break on a missed day',()=>{
  const s=fresh(t);act(s,{type:'avatar',pet:testDog,birthday:'12-14'},t);
  assert.ok(birthdayToday(s,new Date(t)));
  assert.equal(act(s,{type:'celebrate'},t),20);
  assert.equal(act(s,{type:'host'},t),2);
  assert.equal(act(s,{type:'race',hits:5},t),8);
  const r=restored(s),before=r.bones;
  act(r,{type:'celebrate'},t);act(r,{type:'host'},t);act(r,{type:'race',hits:6},t);
  assert.equal(r.bones,before);assert.equal(r.life.best,6);assert.equal(r.life.ribbons,1);
  assert.equal(act(r,{type:'celebrate'},next),5);
  assert.equal(act(r,{type:'race',hits:4},next),8);
  assert.equal(restored(r,next*1+6*86400000).life.ribbons,2);
});
test('album remembers the actual coat and unlocks a persistent wearable at three distinct firsts',()=>{
  const s=fresh(t);assert.equal(act(s,{type:'crown'},t),undefined);
  act(s,{type:'avatar',pet:testDog},t);
  act(s,{type:'room'},t);act(s,{type:'celebrate'},t);act(s,{type:'host'},t);
  act(s,{type:'crown'},t);act(s,{type:'avatar',pet:{}},t);
  const r=restored(s);
  assert.equal(r.life.pet.name,'哈娜');assert.equal(r.life.cards.room.pet.name,'布丁');
  assert.deepEqual(r.life.cards.room.pet.colors,testDog.colors);
  assert.equal(r.life.crown,true);
  assert.notEqual(dailyWish(r),dailyWish(restored(r,next)));
});
test('one-tap beach loop can finish the album, rejects repeated dig, and pays completion once',()=>{
  const s=fresh(t);
  for(let turn=0;turn<12;turn++){
    const a={type:'shore',turn,i:turn%5};assert.ok(act(s,a,t));assert.equal(act(s,a,t),undefined);
    assert.equal(s.life.shells.length,Math.min(turn+1,6));
  }
  assert.equal(s.bones,8+24+15);
  assert.equal(restored(s).life.excavated,12);
});
test('six hurdles respond to the jump window, and invalid scores never award a medal',()=>{
  for(const when of hurdleTimes){
    assert.ok(raceMark(when,when-.4));assert.ok(!raceMark(when,when+.01));assert.ok(!raceMark(when,when-1));
  }
  assert.equal(jumpHeight(.9),0);assert.equal(hurdleTimes.length,6);
  assert.equal(act(fresh(t),{type:'race',hits:7},t),undefined);
});
test('host and guest exchange appearances and only the host yard. Private data and unsolicited inputs are excluded',()=>{
  const s=fresh(t);s.yard[1]='duck';s.life.pet=testDog;s.life.birthday='10-18';s.device='test123';
  const link=invitation(s),reply=invitation(s,true);
  const v=parseInvitation(link,decor),guest=parseInvitation(reply,decor);
  assert.equal(v.type,'visit');assert.equal(guest.type,'guest');assert.equal(v.dog.name,testDog.name);
  assert.ok(guest.yard.every(id=>id===null));assert.equal(v.yard[1],'duck');
  const raw=Buffer.from(link.split('=')[1],'base64url').toString('utf8');
  assert.doesNotMatch(raw,/10-18|test123|photo|device|bones|birthday/);
  assert.equal(parseInvitation('#guest=oops',decor),null);
  const foreign=JSON.stringify({dog:{name:'<x>',breed:'bear'},yard:['bad','__proto__']});
  const imported=parseInvitation('#visit='+Buffer.from(foreign).toString('base64url'),decor);
  assert.equal(imported.dog.name,'x');assert.ok(imported.yard.every(id=>!id));
});
test('household bridge requires an embedded trusted parent and matching state before one intent',()=>{
  const sent=[],events={};
  const parent={postMessage:(data,origin)=>sent.push({data,origin})};
  globalThis.window={parent,addEventListener:(name,fn)=>events[name]=fn};
  globalThis.document={referrer:'https://house.example/ha',hidden:false};
  globalThis.location={search:'?home=feeder'};
  const panel={hidden:true},button={addEventListener:()=>{}},status={};
  const ctrl=bindHouseholdMeals({panel,button,status,onBowl:()=>{},requireReady:true});
  const emit=(type,extra={},origin='https://house.example',source=parent)=>events.message({origin,source,data:{type:'dog-afternoon:'+type,dogId:'sheepdog',...extra}});
  ctrl.selectDog('sheepdog');ctrl.request('sheepdog');
  emit('home-ready',{},'https://other.example');
  emit('home-ready',{},'https://house.example',{});
  assert.equal(panel.hidden,true);
  emit('home-ready');assert.ok(button.disabled);ctrl.request('sheepdog');assert.equal(sent.length,1);
  emit('availability',{available:true});ctrl.request('sheepdog');ctrl.request('sheepdog');
  assert.equal(sent.length,2);
  const req=sent.at(-1);assert.equal(req.origin,'https://house.example');
  assert.deepEqual(Object.keys(req.data).sort(),['dogId','requestId','type']);
  const requestId=req.data.requestId;
  emit('home-status',{requestId:'mismatch',status:'reported'});assert.doesNotMatch(status.textContent,/回报出粮/);
  emit('home-status',{requestId,status:'sent'});assert.match(status.textContent,/正在等/);
  emit('home-status',{requestId,status:'reported'});assert.match(status.textContent,/回报出粮/);
  emit('availability',{available:false});ctrl.request('sheepdog');assert.equal(sent.length,2);
  delete globalThis.window;delete globalThis.location;delete globalThis.document;
});
