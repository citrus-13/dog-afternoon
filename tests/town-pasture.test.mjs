import {test} from 'node:test';
import assert from 'node:assert/strict';
import {pastureGame} from '../town-pasture.js';
const advance=(game,n=150)=>{for(let i=0;i<n;i++)game.update(.05);};
function point(g,x,y){
  g.input('down',x,y);g.input('up',x,y);
}
const paths=[
  [[180,86],[96,186],[19,195],[108,66],[180,86]],
  [[180,158],[52,86],[120,177]],
  [[180,86],[59,188],[19,195],[108,66],[180,86]],
  [[180,158],[52,86],[19,54],[119,170],[180,50]],
  [[184,100],[59,188],[19,195],[108,66],[180,122]],
  [[159,126],[73,69],[19,54],[119,170],[180,50]],
  [[180,50],[59,188],[19,195],[180,86],[33,184],[19,195],[79,85],[133,61]],
  [[180,194],[103,116],[19,54],[180,86],[54,180],[180,158]],
  [[140,95],[59,188],[19,195],[180,86],[33,184],[19,195],[79,85],[180,50]],
  [[170,164],[98,103],[19,54],[180,86],[54,180],[180,194]],
  [[180,122],[59,188],[19,195],[108,66],[180,122]],
  [[180,122],[52,86],[19,54],[114,195],[180,50]],
  [[170,164],[145,118],[19,195],[98,66],[180,86],[19,195],[48,76],[180,50]],
  [[184,100],[145,118],[19,54],[92,196],[180,50]],
  [[128,43],[96,186],[19,195],[180,158],[23,100],[141,45]],
  [[114,191],[180,86],[19,54],[180,122]],
  [[128,43],[180,158],[19,195],[180,122]],
  [[114,191],[180,86],[19,54],[180,122]]
];
test('all meadow variants and obstacles have a playable path through actual taps',()=>{
  for(const [i,points] of paths.entries()){
    const events=[];
    const g=pastureGame({seed:i%6,level:Math.floor(i/6),signal:event=>events.push(event)});
    for(const [x,y] of points){
      point(g,x,y);advance(g);
    }
    assert.ok(g.done,'pasture '+i);assert.equal(g.count,3);
    assert.ok(g.inspect().sheep.every(s=>s.home&&s.x>196));
    assert.equal(events.filter(e=>e==='found').length,1);
    g.command('undo');point(g,20,20);assert.equal(g.count,3);
  }
});
test('idle, one-tap straight runs and repeated commands cannot finish a whole field',()=>{
  for(let level=0;level<3;level++)for(let seed=0;seed<6;seed++){
    const g=pastureGame({level,seed});advance(g,60);assert.equal(g.count,0);
    for(let i=0;i<80;i++){g.command('bark');g.command('pace');advance(g,1);}
    assert.equal(g.count,0);
    const rush=pastureGame({level,seed});
    for(let i=0;i<100;i++){point(rush,180,120);advance(rush,2);}
    assert.ok(!rush.done);
  }
});
test('sniff gives a position, not an auto-route, and undo restores sheep and dog',()=>{
  const feel=[];
  const g=pastureGame({seed:0,signal:s=>feel.push(s),paint:()=>{}});
  const old=g.inspect(),a=old.sheep[0];
  point(g,a.x,a.y-7);assert.equal(feel[0],'sniff');
  assert.equal(g.inspect().path.length,0);
  let pixels=0;g.draw({fillRect(){pixels++;}});assert.ok(pixels>0);
  point(g,180,86);advance(g);assert.ok(g.count>0);
  g.command('undo');const back=g.inspect();assert.equal(g.count,0);
  assert.deepEqual(back.sheep,old.sheep);assert.equal(back.dog.x,old.dog.x);
});
test('swiping sets separate waypoints and a sprint can startle the flock',()=>{
  const g=pastureGame({seed:0});
  g.input('down',15,180);g.input('move',77,151);g.input('up',85,145);
  assert.ok(g.inspect().path.length>1);g.command('pace');
  advance(g,23);assert.ok(g.misses>0);assert.ok(g.inspect().sheep.some(s=>s.scared));
  g.input('cancel',0,0);assert.equal(g.inspect().path.length,0);
  const old=g.inspect();
  for(const n of [NaN,Infinity,-Infinity]){point(g,n,10);g.update(n);}
  assert.deepEqual(g.inspect(),old);
});
test('bales remain solid when routing across their centers',()=>{
  const g=pastureGame({level:2,seed:0});
  for(const b of g.inspect().bales){
    point(g,b.x,b.y);
    for(let i=0;i<120;i++){
      advance(g,1);const {dog,sheep}=g.inspect();
      for(const a of [...sheep,dog])assert.ok(Math.hypot(a.x-b.x,a.y-b.y)>b.r+6);
    }
  }
});
