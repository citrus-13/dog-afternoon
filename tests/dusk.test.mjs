import {test} from 'node:test';
import assert from 'node:assert/strict';
import {make} from '../town-dusk.js';
const tap=(g,x,y)=>{g.input('down',x,y);g.input('up',x,y);};
for(const side of [0,1]){
 test(`lantern follows pointer and requires final pickup ${side}`,()=>{const g=make(3,{side});const points=side?[[178,169],[131,146],[82,119],[146,92]]:[[46,169],[94,145],[149,121],[177,91]];g.input('down',...points[0]);points.slice(1).forEach(p=>g.input('move',...p));g.input('up',...points[3]);assert.equal(g.progress,.8);assert.equal(g.done,false);tap(g,...points[3]);assert.equal(g.done,true);});
 test(`shells accept visible sequence and forgive errors ${side}`,()=>{const g=make(4,{side});const songs=side?[[2,0],[1,2,0],[2,1,0,2]]:[[0,2],[2,0,1],[0,1,2,0]];tap(g,112,151);assert.equal(g.progress,0);for(const seq of songs)for(const id of seq)tap(g,[48,112,176][id],151);assert.equal(g.done,true);});
 test(`letter discovery uncover carry and deliver ${side}`,()=>{const g=make(5,{side});const p=side?[69,145]:[166,151];tap(g,...p);assert.equal(g.progress,.2);for(let i=0;i<3;i++)tap(g,...p);assert.equal(g.done,false);g.input('down',...p);g.input('move',112,91);g.input('up',112,91);assert.equal(g.done,true);});
}
for(const i of [3,4,5])test(`scene ${i} no idle win, help is gradual, drawing is headless`,()=>{const state={life:{pet:{breed:'corgi'}},scarf:'puff'};const before=JSON.stringify(state);const g=make(i,{state,quiet:true});for(let j=0;j<300;j++)g.update(.05);assert.equal(g.progress,0);g.input('help');assert.ok(g.progress>0&&g.progress<1);assert.equal(g.done,false);const ctx=new Proxy({},{get:(o,k)=>k in o?o[k]:(()=>{}),set:(o,k,v)=>(o[k]=v,true)});g.draw(ctx);assert.equal(JSON.stringify(state),before);assert.ok(g.hint().length<=16);let guard=0;while(!g.done&&guard++<20)g.input('help');assert.ok(g.done);assert.equal(g.progress,1);});
test('cancelled exploration cannot move or find without a fresh press',()=>{const g=make(3);g.input('down',10,60);g.input('cancel');g.input('move',46,169);assert.equal(g.progress,0);});

test('cancel cannot deliver a carried letter',()=>{const g=make(5);tap(g,166,151);for(let i=0;i<3;i++)tap(g,166,151);g.input('down',166,151);g.input('cancel');g.input('up',112,91);assert.equal(g.done,false);});
