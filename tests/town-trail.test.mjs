import test from 'node:test';
import assert from 'node:assert/strict';
import {trailRound,drawTrail,mountTrail} from '../town-trail.js';

function finishMotion(r){const events=[];for(let i=0;i<10;i++)events.push(...r.step(.25));return events;}
test('three distinct correct choices are necessary; wrong turn returns without losing progress',()=>{
  const r=trailRound([0,2,1]);for(let i=0;i<50;i++)r.step(.25);assert.equal(r.state().stage,0);
  r.choose(1);assert.equal(r.choose(0),false);assert.equal(r.state().mode,'returning');assert.equal(r.state().misses,1);assert.deepEqual(finishMotion(r),[{type:'retry'}]);assert.equal(r.state().stage,0);
  for(const [stage,n] of [0,2,1].entries()){
    assert.ok(r.choose(n));const events=finishMotion(r);assert.equal(r.state().stage,stage+1);assert.equal(events.length,1);
    assert.equal(events[0].type,stage===2?'done':'arrived');
    if(stage===0){r.choose(0);finishMotion(r);assert.equal(r.state().stage,1);}
  }
  assert.equal(r.state().mode,'done');assert.equal(r.state().misses,2);assert.equal(r.choose(1),false);assert.deepEqual(finishMotion(r),[]);
});
test('rejects invalid input and isolates returned state; tab resume cannot instantly complete',()=>{
  const r=trailRound();for(const n of [-1,3,NaN,null,'0'])assert.equal(r.choose(n),false);
  const before=r.state();for(const dt of [-1,NaN,Infinity,0])assert.deepEqual(r.step(dt),[]);assert.deepEqual(r.state(),before);
  r.choose(0);r.step(99);assert.equal(r.state().stage,0);const s=r.state();s.dog.x=999;assert.notEqual(r.state().dog.x,999);
});
function context(){return {globalAlpha:1,fillStyle:'',colors:new Set(),draws:0,fillRect(...a){assert.ok(a.every(Number.isFinite));this.draws++;this.colors.add(this.fillStyle);},save(){},restore(){},translate(...a){assert.ok(a.every(Number.isFinite));},scale(...a){assert.ok(a.every(Number.isFinite));}};}
test('all scenes and movement render the actual pet and escort without browser globals',()=>{
  const g=context(),r=trailRound(),pet={breed:'puff',colors:['#ab9987','#876543','#ffefcc']};
  for(const n of [0,2,1]){drawTrail(g,r.state(),{pet,escort:true});r.choose(n);for(let i=0;i<7;i++){r.step(.25);drawTrail(g,r.state(),{pet,reduce:true,escort:true});}}
  assert.ok(g.colors.has('#ab9987'));assert.ok(g.colors.has('#e9c897'));assert.ok(g.draws>1000);
});
class El{
  listeners=new Map();disabled=false;attributes={};
  addEventListener(n,f){this.listeners.set(n,f);}removeEventListener(n,f){if(this.listeners.get(n)===f)this.listeners.delete(n);}
  setAttribute(n,v){this.attributes[n]=v;}fire(n,e={}){if(!this.disabled)this.listeners.get(n)?.({preventDefault(){},...e});}
}
test('mounted controls award once, announce cues, support keyboard and stop after unmount',()=>{
  const previous={raf:globalThis.requestAnimationFrame,caf:globalThis.cancelAnimationFrame};let scheduled=0,canceled=0;
  globalThis.requestAnimationFrame=()=>++scheduled;globalThis.cancelAnimationFrame=()=>canceled++;
  try{
    const root=new El(),canvas=new El(),buttons=Array.from({length:3},()=>new El());canvas.getContext=()=>context();canvas.getBoundingClientRect=()=>({left:0,top:0,width:320,height:240});
    const nodes={'canvas':canvas,'.trailMessage':new El(),'.trailPlace':new El(),'.trailProgress':new El(),'.trailPerfect':new El()};root.querySelector=q=>nodes[q];root.querySelectorAll=()=>buttons;
    let won=0,result;const unmount=mountTrail(root,{reduce:true,escort:true,finish:value=>{won++;result=value;}});
    assert.match(canvas.attributes['aria-label'],/右边/);buttons[0].fire('click');assert.equal(won,0);assert.match(nodes['.trailMessage'].textContent,/转身/);
    root.fire('keydown',{key:'ArrowRight'});assert.match(canvas.attributes['aria-label'],/左边/);
    canvas.fire('pointerup',{button:0,clientX:49,clientY:153});root.fire('keydown',{key:'ArrowUp'});assert.equal(won,1);assert.deepEqual(result,{misses:1});assert.equal(nodes['.trailPerfect'].hidden,true);
    root.fire('keydown',{key:'ArrowUp'});buttons[2].fire('click');assert.equal(won,1);unmount();unmount();assert.equal(canceled,1);assert.equal(root.listeners.size,0);
    assert.equal(canvas.listeners.size,0);assert.ok(buttons.every(b=>b.listeners.size===0));
  }finally{globalThis.requestAnimationFrame=previous.raf;globalThis.cancelAnimationFrame=previous.caf;}
});
test('a custom route permits repeated turns, is copied, and grants the visible perfect reaction',()=>{
  const previous={raf:globalThis.requestAnimationFrame,caf:globalThis.cancelAnimationFrame};globalThis.requestAnimationFrame=()=>1;globalThis.cancelAnimationFrame=()=>{};
  try{
    const root=new El(),canvas=new El(),buttons=Array.from({length:3},()=>new El());canvas.getContext=()=>context();
    const nodes={'canvas':canvas,'.trailMessage':new El(),'.trailPlace':new El(),'.trailProgress':new El(),'.trailPerfect':new El()};root.querySelector=q=>nodes[q];root.querySelectorAll=()=>buttons;
    const route=[1,1,0],results=[],unmount=mountTrail(root,{route,reduce:true,finish:value=>results.push(value)});route[0]=2;
    assert.match(canvas.attributes['aria-label'],/前面/);assert.equal(nodes['.trailPerfect'].hidden,true);
    for(const n of [1,1,0])buttons[n].fire('click');
    assert.deepEqual(results,[{misses:0}]);assert.equal(nodes['.trailPerfect'].hidden,false);assert.match(nodes['.trailPerfect'].textContent,/一次认准/);assert.match(nodes['.trailMessage'].textContent,/三次都认对/);
    buttons[0].fire('click');assert.equal(results.length,1);unmount();
  }finally{globalThis.requestAnimationFrame=previous.raf;globalThis.cancelAnimationFrame=previous.caf;}
});
