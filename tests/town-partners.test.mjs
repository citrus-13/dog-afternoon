import {test} from 'node:test';
import assert from 'node:assert/strict';
import {pastureGame} from '../town-pasture.js';
import {memoryKey} from '../town-bond.js';
import {readHeart,trainingFor} from '../town-heart.js';
import {fresh,readTown,act,key} from '../town-state.js';
import {encodeSave,decodeSave} from '../town-backup.js';

const now=+new Date(2026,11,15,12);
function resume(s){
  const storage={getItem:k=>k===key?JSON.stringify(s):null};
  return readTown(decodeSave(encodeSave(storage,now),now).town,now);
}
function advance(g,n=180){for(let i=0;i<n;i++)g.update(.05);}
function tap(g,x,y){g.input('down',x,y);g.input('up',x,y);}
const start=(s,game,flank)=>({type:'railWin',game,level:1,count:3,flank,owner:memoryKey(s.life),
  turn:s.rail.turn,route:s.rail.route,stop:s.rail.stop});
test('skills use completed memories for this dog, survive rename, day change and portable saves',()=>{
  let t=now,s=fresh(t);act(s,{type:'railStart'},t);
  for(const id of ['disc','pasture','skiff']){
    assert.equal(trainingFor(s,id).skill,0);
    for(let i=1;i<=3;i++){
      const a=start(s,id,i===1?-1:undefined);
      assert.ok(act(s,a,t+=1000));assert.equal(act(s,a,t+700),undefined);
      s=resume(s);
      assert.deepEqual(trainingFor(s,id),{runs:i,skill:i===3?2:1,flank:id==='pasture'?-1:0});
    }
  }
  const who=memoryKey(s.life);
  assert.ok(act(s,{type:'editPet',owner:who,pet:{name:'小栗',breed:'puff'}},t));
  s=readTown(resume(s),t+86400000);
  assert.equal(trainingFor(s,'pasture').skill,2);
  const a=start(s,'pasture',1);
  assert.ok(act(s,{type:'avatar',pet:{name:'福宝',breed:'puff'}},t));
  assert.equal(act(s,a,t+=1000),undefined);
  assert.deepEqual(trainingFor(s,'pasture'),{skill:0,runs:0,flank:0});
  assert.equal(trainingFor(s,'skiff').runs,0);
});
test('legacy wins are inherited from per-dog memories only, malformed and guest entries do not train',()=>{
  const s=fresh(now);act(s,{type:'railStart'},now);
  const a=start(s,'pasture',1);
  assert.equal(act(s,{...a,count:1},now),undefined);
  assert.equal(act(s,{...a,away:true},now),undefined);
  assert.equal(trainingFor(s,'pasture').skill,0);
  s.heart=readHeart({dogs:[{id:memoryKey(s.life),memories:[
    {kind:'pasture',first:1,last:1,days:1,count:3,at:1,flank:'1'},
    {kind:'skiff',first:1,last:1,days:1,count:1,at:1,flank:1}]}]});
  assert.deepEqual(trainingFor(s,'pasture'),{skill:2,runs:3,flank:0});
  assert.deepEqual(trainingFor(s,'skiff'),{skill:1,runs:1,flank:0});
  assert.ok(act(s,a,now));
  assert.equal(trainingFor(s,'pasture').flank,1);
  assert.ok(act(s,start(s,'pasture',0),now+900));
  assert.equal(trainingFor(s,'pasture').flank,0);
});
test('a trained scout indicates one sheep but does not move until the handler whistles',()=>{
  const cues=[],g=pastureGame({seed:4,level:1,training:{skill:1},signal:k=>cues.push(k)});
  const d=g.inspect().dog;advance(g,24);
  const {sheep,scout,dog}=g.inspect();
  assert.ok(scout);assert.equal(d.x,dog.x);assert.equal(d.y,dog.y);
  const a=sheep.find(a=>a.id!==scout.id);tap(g,a.x,a.y-7);
  g.command('whistle');assert.equal(g.inspect().job.id,a.id);advance(g);
  assert.equal(g.inspect().job.phase,'ready');assert.equal(g.inspect().whistles,2);
  const at=g.inspect();advance(g);assert.equal(g.inspect().dog.x,at.dog.x);
  assert.ok(cues.includes('whistle')&&cues.includes('paw'));
  tap(g,20,190);assert.equal(g.inspect().job,null);assert.ok(g.inspect().path.length);
  g.command('undo');assert.deepEqual(g.inspect().job,at.job);
  g.command('undo');assert.equal(g.inspect().whistles,3);
  assert.deepEqual(g.inspect().sheep,sheep);
});
test('whistling alone cannot auto-complete a contest and manual directions remain available',()=>{
  for(const level of [1,2])for(let seed=0;seed<6;seed++){
    const g=pastureGame({level,seed,training:{skill:2}});advance(g,35);
    for(let i=0;i<5;i++){
      g.command('whistle');advance(g,200);
      g.command('across');advance(g,75);
    }
    assert.equal(g.inspect().whistles,0);assert.ok(!g.done);
    assert.deepEqual(g.teamwork.map(c=>c.cmd),['scout']);g.command('scout');
    tap(g,20,192);assert.ok(g.inspect().path.length);
  }
});
test('calling different shoulders affects trajectory, and undo also reverses learned direction',()=>{
  const ys=['up','across','down'].map(cmd=>{
    const g=pastureGame({level:1,seed:4});
    g.command('flank');g.command('whistle');advance(g);
    const id=g.inspect().job.id;
    assert.equal(g.lesson,undefined);
    g.command(cmd);advance(g,75);assert.equal(g.lesson,-1);
    const y=g.inspect().sheep[id].y;
    g.command('undo');assert.equal(g.lesson,undefined);return y;
  });
  assert.ok(ys[0]<ys[1]&&ys[1]<ys[2],String(ys));
});
test('trained dog can reposition once when sheep have moved, and halt interrupts its path',()=>{
  let corrected=false;
  for(let seed=0;seed<6;seed++){
    const g=pastureGame({seed,level:0,training:{skill:2,flank:1}});
    assert.equal(g.teamwork[1].label,'从下绕');
    const target=g.inspect().sheep[0];tap(g,target.x,target.y-7);
    g.command('whistle');advance(g,10);g.command('halt');
    assert.equal(g.inspect().job,null);assert.equal(g.inspect().path.length,0);
    g.command('undo');advance(g);
    if(g.inspect().job?.moved)corrected=true;
  }
  assert.ok(corrected);
});
