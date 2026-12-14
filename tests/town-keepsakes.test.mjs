import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fresh,readTown,act,wish} from '../town-state.js';
import {dailyWish,dailyAdventure,keepsakeCollection,drawKeepsake} from '../town-life.js';
import {friends} from '../town-world.js';
import {panel} from '../town-ui.js';
import {drawDen} from '../town-den.js';
const base=new Date(2026,11,14,12).getTime();
function dayFor(type){for(let i=0;i<6;i++){const t=base+i*86400000;if(dailyWish(fresh(t))===type)return t;}}
function finish(s,type,t){
  if(type==='gift'){
    const f=friends[0],item=wish(s,f);s.bag[item]=1;
    return act(s,{type,id:f.id,item},t);
  }
  return act(s,{type,hits:0,i:0,turn:s.life.excavated},t);
}
test('all six tiny requests have existing routes and complete once, including room and gifts',()=>{
  for(const type of ['room','shore','celebrate','host','race','gift']){
    const t=dayFor(type),s=fresh(t),before=Object.keys(s.life).sort();
    const request=dailyAdventure(s);assert.ok(request.action);assert.equal(request.done,false);
    assert.ok(finish(s,type,t));assert.equal(s.life.wishes,1);assert.equal(dailyAdventure(s).done,true);
    finish(s,type,t);assert.equal(s.life.wishes,1);
    assert.deepEqual(Object.keys(s.life).sort(),before);
  }
});
test('seven souvenirs repeat in order without losing earned objects after missed days',()=>{
  const t=dayFor('room'),s=fresh(t);finish(s,'room',t);
  s.life.wishes=10;
  const restored=readTown(JSON.parse(JSON.stringify(s)),t+30*86400000);
  assert.equal(restored.life.wishes,10);assert.notEqual(restored.life.wishDay,restored.day);
  const items=keepsakeCollection(restored.life.wishes);
  assert.equal(items.filter(a=>a.count).length,7);
  assert.deepEqual(items.map(a=>a.count),[2,2,2,1,1,1,1]);
  assert.equal(keepsakeCollection(0).filter(a=>a.count).length,0);
});
test('diary exposes request progress, a ready gift route, collection and phone controls',()=>{
  const t=dayFor('gift'),s=fresh(t),f=friends[0];s.bag[wish(s,f)]=1;
  const pending=panel('today',s,0,t,true)[1];
  assert.match(pending,/data-action="visit:0"/);assert.match(pending,/0 \/ 1/);
  assert.match(pending,/phoneActions/);assert.match(pending,/data-action="account"/);assert.match(pending,/data-action="install"/);
  finish(s,'gift',t);
  const done=panel('today',s,0,t,true)[1];assert.match(done,/1 \/ 1/);assert.match(done,/keepsake-leaf/);assert.match(done,/小回忆 1 \/ 7/);
});
test('seven objects have distinct integer pixel shapes and appear in the actual room',()=>{
  const images=keepsakeCollection(7).map(a=>{
    const pixels=[],ctx={fillStyle:'#abc',fillRect(...r){assert.ok(r.every(Number.isInteger));pixels.push([this.fillStyle,...r]);}};
    drawKeepsake(ctx,a.id,8,8);assert.equal(ctx.fillStyle,'#abc');assert.ok(pixels.length);return JSON.stringify(pixels);
  });
  assert.equal(new Set(images).size,7);
  const room=n=>{const pixels=[];const ctx={save(){},restore(){},fillRect(...r){pixels.push([this.fillStyle,...r]);}};drawDen(ctx,{wishes:n});return pixels;};
  const empty=room(0),earned=room(7);assert.ok(earned.length>empty.length);
  assert.ok(earned.some(([,x,y,w])=>x===201&&y===121&&w===78));
});
