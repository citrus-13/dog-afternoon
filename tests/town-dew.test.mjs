import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dewRound,drawDew,mountDew} from '../town-dew.js';
function walk(r){for(let i=0;i<70;i++)r.step(.1);}
test('only wet shakes near three distinct seedlings complete the round',()=>{
  const r=dewRound();assert.equal(r.shake().type,'dry');walk(r);
  r.guide({x:171,y:151});walk(r);assert.equal(r.shake().type,'dry');assert.equal(r.state().won,false);
  for(let i=0;i<3;i++){
    r.assist();walk(r);assert.equal(r.state().wet,true);assert.equal(r.state().brave,true);
    r.assist();walk(r);assert.equal(r.state().watered.filter(Boolean).length,i);
    assert.equal(r.shake().type,i===2?'won':'watered');assert.equal(r.state().wet,false);
    assert.equal(r.shake().type,'wait');walk(r);
  }
  assert.equal(r.state().won,true);assert.deepEqual(r.state().watered,[true,true,true]);assert.equal(r.assist(),false);assert.equal(r.guide({x:10,y:10}),false);
});
test('mistimed shakes preserve water; invalid inputs and long tab gaps stay bounded',()=>{
  const r=dewRound();assert.equal(r.guide({x:NaN,y:0}),false);r.assist();walk(r);
  r.guide({x:22,y:130});walk(r);assert.equal(r.shake().type,'far');assert.equal(r.state().wet,true);
  r.guide({x:999,y:-999});const before=r.state().dog;r.step(1000);assert.ok(Math.hypot(r.state().dog.x-before.x,r.state().dog.y-before.y)<=9.21);
  const state=r.state();state.watered[0]=true;state.dog.x=999;assert.equal(r.state().watered[0],false);assert.notEqual(r.state().dog.x,999);
});
test('six distinct layouts all complete through walking and deliberate shaking; misses are counted',()=>{
  const layouts=[];
  for(let pattern=0;pattern<6;pattern++){
    const r=dewRound(pattern);layouts.push(JSON.stringify(r.state().seeds));
    assert.equal(r.shake().type,'dry');assert.equal(r.state().misses,1);assert.equal(r.shake().type,'wait');assert.equal(r.state().misses,1);walk(r);
    r.assist();walk(r);assert.equal(r.shake().type,'far');assert.equal(r.state().misses,2);walk(r);
    for(let i=0;i<3;i++){if(!r.state().wet){r.assist();walk(r);}r.assist();walk(r);assert.equal(r.shake().type,i===2?'won':'watered');walk(r);}
    assert.equal(r.state().won,true);assert.equal(r.state().misses,2);
    for(const p of r.state().seeds){assert.ok(p.x>140&&p.x<300);assert.ok(p.y>=140&&p.y<=230);}
  }
  assert.equal(new Set(layouts).size,6);assert.deepEqual(dewRound(NaN).state().seeds,dewRound().state().seeds);
});
test('scene renders real dog appearance, wetness, sprouting and stable reduced motion',()=>{
  const render=(s,reduce=false)=>{const pixels=[];const g=new Proxy({fillRect(...a){assert.ok(a.every(Number.isFinite));pixels.push([this.fillStyle,...a]);}},{get:(o,k)=>k in o?o[k]:()=>{}});drawDew(g,s,{pet:{breed:'puff',colors:['#927254','#715135','#eacab1']},reduce});return JSON.stringify(pixels);};
  const r=dewRound(),dry=render(r.state());assert.match(dry,/#927254/);r.assist();walk(r);assert.notEqual(render(r.state()),dry);r.assist();walk(r);r.shake();const grown=render(r.state());assert.notEqual(grown,dry);
  const s=r.state();s.effects=[];s.shakeAt=-10;s.splashAt=-10;assert.equal(render(s,true),render({...s,time:s.time+2},true));
});
test('mount exposes local touch and keyboard controls and cleans up before completion',()=>{
  const source=readFileSync(new URL('../town-dew.js',import.meta.url),'utf8');assert.doesNotMatch(source,/data-action/);
  const events=new Map(),nodes=new Map();const make=()=>({textContent:'',disabled:false,addEventListener(k,f){events.set(this.id+':'+k,f);},removeEventListener(k){events.delete(this.id+':'+k);},focus(){},getContext:()=>null,getBoundingClientRect:()=>({left:0,top:0,width:320,height:252})});
  for(const id of ['canvas','.dewMessage','.dewProgress','.dewGuide','.dewShake'])nodes.set(id,{...make(),id});
  const root={innerHTML:'',querySelector:q=>nodes.get(q)};let next=0,cancelled=0,finished=0;
  const prior=[globalThis.requestAnimationFrame,globalThis.cancelAnimationFrame];globalThis.requestAnimationFrame=()=>++next;globalThis.cancelAnimationFrame=()=>cancelled++;
  try{const controller=new AbortController();const off=mountDew(root,{signal:controller.signal,finish:()=>finished++});assert.match(root.innerHTML,/tabindex="0"/);assert.ok(events.has('canvas:pointermove'));assert.ok(events.has('canvas:keydown'));controller.abort();off();assert.equal(events.size,0);assert.equal(cancelled,1);assert.equal(finished,0);}finally{[globalThis.requestAnimationFrame,globalThis.cancelAnimationFrame]=prior;}
});
test('a mounted successful round schedules finish once with miss count, and unmount cancels it',()=>{
  const saved=new Map(['requestAnimationFrame','cancelAnimationFrame','setTimeout','clearTimeout'].map(k=>[k,globalThis[k]]));
  let frame,timestamp=0,timer=null,timers=0,finished=[];
  globalThis.requestAnimationFrame=f=>{frame=f;return 1;};globalThis.cancelAnimationFrame=()=>{};
  globalThis.setTimeout=f=>{timer=f;timers++;return 2;};globalThis.clearTimeout=()=>{timer=null;};
  const nodes=new Map();for(const id of ['canvas','.dewMessage','.dewProgress','.dewGuide','.dewShake'])nodes.set(id,{textContent:'',disabled:false,addEventListener(k,f){this[k]=f;},removeEventListener(k){delete this[k];},getContext:()=>null});
  const root={innerHTML:'',querySelector:q=>nodes.get(q)};
  const tick=()=>{for(let i=0;i<70;i++){timestamp+=100;frame(timestamp);}};
  try{
    const off=mountDew(root,{pattern:5,reduce:true,finish:v=>finished.push(v)});
    nodes.get('.dewShake').click();tick();
    for(let i=0;i<3;i++){nodes.get('.dewGuide').click();tick();nodes.get('.dewGuide').click();tick();nodes.get('.dewShake').click();tick();}
    assert.equal(nodes.get('.dewProgress').textContent,'3 / 3 棵');assert.equal(timers,1);assert.deepEqual(finished,[]);nodes.get('.dewShake').click();assert.equal(timers,1);
    timer();assert.deepEqual(finished,[{misses:1}]);off();assert.equal(timer,null);
    const controller=new AbortController();const off2=mountDew(root,{signal:controller.signal,finish:()=>finished.push('bad')});controller.abort();off2();assert.deepEqual(finished,[{misses:1}]);
  }finally{for(const [k,v] of saved)globalThis[k]=v;}
});
