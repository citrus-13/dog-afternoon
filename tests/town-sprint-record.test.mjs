import {test} from 'node:test';
import assert from 'node:assert/strict';
import {act,fresh,key,readTown} from '../town-state.js';
import {memoryKey} from '../town-bond.js';
import {sprintRecord,readSprint} from '../town-sprint-record.js';
import {heartMemories} from '../town-heart.js';
import {encodeSave,decodeSave} from '../town-backup.js';

const now=+new Date(2026,11,15,12);
function newRace(){
  const s=fresh(now);
  act(s,{type:'railStart'},now);
  return s;
}
function score(s,metres,level=1,overrides={},t=now){
  return act(s,{type:'sprint',owner:memoryKey(s.life),metres,day:s.day,level,...overrides},t);
}
test('distance milestones never duplicate the daily prize or advance other train events',()=>{
  const s=newRace(),before=s.bones,old=structuredClone(s.rail);
  assert.equal(score(s,71),true);
  assert.equal(score(s,199),true);assert.equal(s.bones,before);
  assert.equal(score(s,200),'treat');
  assert.equal(score(s,200),undefined);
  assert.equal(score(s,352),true);
  assert.equal(score(s,281,2),true);
  assert.equal(s.bones,before+5);
  assert.deepEqual(heartMemories(s).map(m=>[m.kind,m.count]),[['sprint',1]]);
  const {sprint,...rest}=s.rail;
  assert.deepEqual(rest,old);
  assert.deepEqual(sprintRecord(s,1),{best:352,today:352,paid:true});
  assert.equal(sprintRecord(s,0).best,0);
});
test('records round trip through cloud payload, keep rename and reset only daily results tomorrow',()=>{
  const s=newRace();score(s,333);
  const text=encodeSave({getItem:k=>k===key?JSON.stringify(s):null},now);
  const r=readTown(decodeSave(text,now).town,now);
  assert.ok(act(r,{type:'editPet',owner:memoryKey(r.life),pet:{name:'小栗',breed:'puff'}},now));
  assert.equal(sprintRecord(r,1).best,333);
  const next=readTown(r,now+86400000);
  assert.deepEqual(sprintRecord(next,1),{best:333,today:0,paid:false});
  assert.equal(score(next,211,1,{},now+86400000),'treat');
  assert.deepEqual(sprintRecord(next,1),{best:333,today:211,paid:true});
  const old=memoryKey(next.life);assert.ok(act(next,{type:'avatar',pet:{name:'Rana',breed:'bear'}},now+86400000));
  assert.equal(score(next,999,1,{owner:old},now+86400000),undefined);
  assert.deepEqual(sprintRecord(next,1),{best:0,today:0,paid:true});
});
test('away, expired dates, invalid inputs, old saves and malformed records are harmless',()=>{
  const s=newRace();
  for(const a of [{level:4},{level:.5},{owner:''},{away:true},{day:s.day-1},{day:s.day+1},{metres:0},{metres:-2},{metres:2.4},{metres:NaN},{metres:Infinity}]){
    assert.equal(score(s,354,2,a),undefined);assert.equal(s.rail.sprint,undefined);
  }
  assert.deepEqual(readSprint({dogs:[null,{id:'x'}],paid:true}),{paid:0,dogs:[]});
  assert.deepEqual(sprintRecord(readTown(s,now),2),{best:0,today:0,paid:false});
  const d={id:'12345678',best:[4,-4,Infinity],today:[5,55,1]};
  assert.deepEqual(readSprint({dogs:[d,d]}).dogs,[{id:d.id,best:[4,0,0],today:[4,0,0],day:0}]);
});
