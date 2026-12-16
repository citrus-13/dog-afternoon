import test from 'node:test';
import assert from 'node:assert/strict';
import {make} from '../town-brook.js';
const drag=(g,x,y,xx,yy)=>{g.input('down',x,y);g.input('move',xx,yy);g.input('up',xx,yy);};
const wait=(g,s)=>{for(let i=0;i<Math.round(s/.05);i++)g.update(.05);};
const state=Object.freeze({life:Object.freeze({pet:Object.freeze({breed:'hana',name:'小狗'})}),scarf:'bear'});
test('boat requires three individual obstacles; bad drop and cancel restore obstacle',()=>{
 const g=make(0,{state});wait(g,30);assert.equal(g.progress,0);
 drag(g,92,76,92,100);assert.equal(g.progress,0);
 g.input('down',92,76);g.input('move',43,76);g.input('cancel');assert.equal(g.progress,0);
 drag(g,92,76,43,76);assert.equal(g.progress,1/3);
 drag(g,127,105,180,105);drag(g,96,136,43,136);assert.equal(g.done,true);
});
test('bell follows paw beat, rejects rapid presses without losing collected notes',()=>{
 const events=[],g=make(1,{state,signal:s=>events.push(s)});
 const tap=()=>{g.input('down',139,99);g.input('up',139,99);};
 tap();assert.equal(g.progress,.25);tap();assert.equal(g.progress,.25);
 wait(g,.9);tap();assert.equal(g.progress,.25);
 wait(g,.8);tap();assert.equal(g.progress,.5);
 wait(g,1.6);tap();wait(g,1.6);tap();assert.equal(g.done,true);assert.equal(events.at(-1),'found');
});
test('ribbon requires ordered directional drags, mirrored by route',()=>{
 for(const side of [0,1]){const g=make(2,{state,side}),m=x=>side?224-x:x;
 drag(g,m(70),86,m(40),86);assert.equal(g.progress,0);
 drag(g,m(151),83,m(151),119);assert.equal(g.progress,0);
 drag(g,m(70),86,m(106),86);drag(g,m(151),83,m(151),119);
 drag(g,m(150),135,m(114),135);drag(g,m(80),135,m(80),175);assert.equal(g.done,true);}
});
test('help advances only one step, all scenes draw without text or state mutation',()=>{
 for(let index=0;index<3;index++)for(const side of [0,1])for(const quiet of [false,true]){
  const g=make(index,{state,side,quiet}),rects=[];
  const ctx={fillStyle:'',fillRect:(...a)=>rects.push(a)};
  g.draw(ctx);assert.ok(rects.length>100);assert.deepEqual(rects[0],[0,0,224,208]);
  g.input('help');assert.ok(g.progress>0&&g.progress<1);assert.equal(g.done,false);
  assert.ok(g.hint().length<=16);wait(g,10);g.draw(ctx);assert.equal(g.done,false);
  for(let i=0;i<4;i++)g.input('help');assert.equal(g.done,true);g.draw(ctx);
 }
});
test('mirrored boat, invalid input and held bell remain deliberate',()=>{
 const g=make(0,{state,side:1});
 g.input('down',NaN,76);g.input('move',Infinity,50);g.input('up',43,76);assert.equal(g.progress,0);
 drag(g,132,76,181,76);drag(g,97,105,44,105);drag(g,128,136,181,136);assert.equal(g.done,true);
 const bell=make(1,{state});bell.input('down',139,99);wait(bell,1.65);bell.input('down',139,99);assert.equal(bell.progress,.25);
 bell.input('up',139,99);bell.input('down',139,99);assert.equal(bell.progress,.5);
 const ribbon=make(2,{state});ribbon.input('down',70,86);ribbon.input('move',106,86);ribbon.input('cancel');ribbon.input('up',106,86);assert.equal(ribbon.progress,0);
});
