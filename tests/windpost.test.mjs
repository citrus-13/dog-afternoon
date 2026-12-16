import {test} from 'node:test';
import assert from 'node:assert/strict';
import {make} from '../town-windpost.js';
const tap=(m,x,y)=>{m.input('down',x,y);m.input('up',x,y);};
const drag=(m,x,y,a,b)=>{m.input('down',x,y);m.input('move',a,b);m.input('up',a,b);};
const advance=(m,n)=>{for(let i=0;i<n;i++)m.update(.05);};
function canvas(){let count=0;return {save(){},restore(){},translate(){},scale(){},fillRect(...a){assert.ok(a.every(Number.isFinite));count++;},get count(){return count;}};}
test('all scenes render with frozen player state, cannot win by waiting, and assistance is incremental',()=>{
 const state=Object.freeze({scarf:'puff',life:Object.freeze({pet:Object.freeze({breed:'corgi',colors:['#aabbcc','#778899','#eef0dd']})})});
 for(const index of [6,7,8,9])for(const side of [0,1])for(const quiet of [false,true]){
  const m=make(index,{state,side,quiet});const g=canvas();m.draw(g);assert.ok(g.count>150);advance(m,2000);assert.equal(m.done,false);assert.equal(m.progress,0);m.input('help');assert.equal(m.done,false);assert.ok(m.progress>0);for(let n=0;n<10&&!m.done;n++){m.draw(g);assert.ok([...m.hint()].length<=16,m.hint());m.input('help');}assert.equal(m.done,true);assert.equal(m.progress,1);m.draw(g);
 }
});
test('kite requires wind release, mail retrieval, and return; cancellation and short runs do not advance',()=>{
 const signals=[],m=make(6,{quiet:true,signal:v=>signals.push(v)});tap(m,90,160);assert.equal(m.progress,0);m.input('down',90,160);advance(m,25);m.input('cancel');assert.equal(m.progress,0);m.input('down',90,160);advance(m,25);m.input('up',250,180);assert.equal(m.progress,1/3);tap(m,20,20);assert.equal(m.progress,1/3);tap(m,173,149);assert.equal(m.progress,2/3);tap(m,27,163);assert.equal(m.done,true);assert.deepEqual(signals,['bark','pick','found']);
});
test('pond requires five ordered safe pawprints; wrong pad does not reset or advance',()=>{
 for(const side of [0,1]){const m=make(7,{side,quiet:true});tap(m,47,158);assert.equal(m.progress,0);const route=side?[1,0,1,2,1]:[1,2,1,0,1];route.forEach((c,r)=>{tap(m,47+c*65,158-r*24);assert.equal(m.progress,(r+1)/5);});assert.equal(m.done,true);}
});
test('pine cones support wrong weight, removal, canceled drag, exact balance and separate puppy greeting',()=>{
 const m=make(8,{quiet:true});m.input('down',44,177);m.input('move',50,110);m.input('cancel');assert.equal(m.progress,0);drag(m,172,177,70,115);assert.equal(m.progress,.8);assert.equal(m.done,false);tap(m,77,116);assert.equal(m.progress,0);drag(m,44,177,70,115);drag(m,108,177,70,115);assert.equal(m.progress,.8);tap(m,185,110);assert.equal(m.done,true);
 const other=make(8,{quiet:true,side:1});drag(other,108,177,70,115);drag(other,172,177,70,115);assert.equal(other.done,false);assert.ok(other.hint().includes('太重'));tap(other,62,120);drag(other,44,177,70,115);assert.equal(other.progress,.8);tap(other,185,110);assert.equal(other.done,true);
});
test('letters require meaningful stamp matches, canceled drag preserves letter, then explicit bell dispatch',()=>{
 for(const side of [0,1]){const m=make(9,{side,quiet:true});const order=side?[2,0,1]:[0,1,2];drag(m,46,146,46+order.indexOf(1)*66,66);assert.equal(m.progress,0);m.input('down',46,146);m.input('cancel');assert.equal(m.progress,0);for(let i=0;i<3;i++){drag(m,46+i*66,146,46+order.indexOf(i)*66,66);assert.equal(m.progress,(i+1)/4);}assert.equal(m.done,false);tap(m,112,28);assert.equal(m.done,true);}
});

test('kite release window follows actual hold length even when a phone drops frames',()=>{
  let t=18000;
  const game=make(6,{now:()=>t});
  game.input('down',112,160);t+=3100;game.update(.05);
  game.input('up',112,160);assert.equal(game.progress,0);
  game.input('down',112,160);t+=1450;game.update(.05);
  game.input('up',112,160);assert.equal(game.progress,1/3);
});
