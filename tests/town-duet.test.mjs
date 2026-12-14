import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {duetRound,drawDuet,mountDuet} from '../town-duet.js';

function advance(r,to){const ev=[];for(let i=0;i<100&&r.state().mode!==to;i++)ev.push(...r.step(.1));assert.equal(r.state().mode,to);return ev;}
test('all six patterns have three separate, guided cooperative choices and finish once',()=>{
  const patterns=[];
  for(let pattern=0;pattern<6;pattern++){
    const r=duetRound(pattern),targets=[];
    assert.equal(r.choose(0).type,'wait');advance(r,'choose');
    for(let beat=0;beat<3;beat++){
      const s=r.state();targets.push(s.target);assert.equal(s.count,beat);assert.equal(s.friend.pose,'paw');
      for(let i=0;i<30;i++)r.step(.1);assert.equal(r.state().count,beat,'waiting never collects automatically');
      assert.equal(r.choose(s.target).type,'hit');assert.equal(r.choose(s.target).type,'wait');
      const before=r.state().pet;advance(r,'celebrate');assert.notDeepEqual(r.state().pet,before);assert.equal(r.state().count,beat+1);assert.equal(r.state().friend.pose,'happy');
      const events=advance(r,beat===2?'done':'choose');assert.equal(events.filter(e=>e.type==='done').length,beat===2?1:0);
    }
    assert.equal(new Set(targets).size,3);patterns.push(targets.join(''));assert.equal(r.choose(0).type,'wait');assert.deepEqual(r.step(1),[]);
  }
  assert.equal(new Set(patterns).size,6);
});
test('wrong taps kindly retry without losing progress; bad inputs and escaped snapshots are inert',()=>{
  const r=duetRound(3);advance(r,'choose');const target=r.state().target;
  assert.equal(r.choose((target+1)%3).type,'retry');assert.equal(r.state().misses,1);assert.equal(r.state().count,0);assert.equal(r.state().mode,'choose');
  const copy=r.state();copy.found.fill(true);copy.friend.x=999;assert.equal(r.state().count,0);assert.notEqual(r.state().friend.x,999);
  for(const n of [null,'1',NaN,Infinity,-1,3])assert.equal(r.choose(n).type,'wait');
  const before=r.state();for(const dt of [-1,0,NaN,Infinity])assert.deepEqual(r.step(dt),[]);assert.deepEqual(r.state(),before);
  r.choose(target);r.step(99);assert.equal(r.state().mode,'fetch','resume cannot skip the whole celebration');
  for(const pattern of [NaN,-1,6,'1'])assert.deepEqual(duetRound(pattern).state(),duetRound().state());
});
function raster(){const pixels=new Uint32Array(168*116);return {pixels,g:{fillStyle:'#000000',setTransform(){},fillRect(x,y,w,h){assert.ok([x,y,w,h].every(Number.isInteger),'integer logical pixels');assert.ok(w>0&&h>0);assert.match(this.fillStyle,/^#[a-f0-9]{6}$/i);const c=parseInt(this.fillStyle.slice(1),16)+0xff000000;for(let b=Math.max(0,y);b<Math.min(116,y+h);b++)for(let a=Math.max(0,x);a<Math.min(168,x+w);a++)pixels[b*168+a]=c;}}};}
const pet={name:'小豆',breed:'hana',scarf:'bear',colors:['#a57652','#54362d','#ead7ab'],crown:true,blaze:true};
const friend={name:'芝麻',breed:'corgi',scarf:'hana',colors:['#dfb361','#a27840','#fff0ba'],blaze:true};
test('three themes and reply delivery are distinct; both customized dogs survive final compositing',()=>{
  const r=duetRound(2);advance(r,'choose');const hashes=[];const originals=structuredClone([pet,friend]);
  for(let theme=0;theme<3;theme++)for(const reply of [false,true]){const {g,pixels}=raster();drawDuet(g,r.state(),{pet,friend,theme,reply});assert.ok(pixels.every(Boolean));assert.ok(pixels.includes(0xff54362d),'player custom ear');assert.ok(pixels.includes(0xffa27840),'friend custom ear');assert.ok(pixels.includes(0xffffca41),'player crown');hashes.push(createHash('sha256').update(Buffer.from(pixels.buffer)).digest('hex'));}
  assert.equal(new Set(hashes).size,6);assert.deepEqual([pet,friend],originals);
});
test('reduced motion snaps travel, preserves separate choices and gives a celebration pause',()=>{
  const r=duetRound(0,{reduce:true});assert.equal(r.state().friend.pose,'sniff');advance(r,'choose');r.choose(r.state().target);assert.equal(r.state().pet.pose,'sniff');advance(r,'celebrate');assert.equal(r.state().count,1);r.step(.1);assert.equal(r.state().mode,'celebrate');advance(r,'choose');assert.equal(r.state().count,1);
});
class El{
  listeners=new Map();attributes={};disabled=false;textContent='';tagName='DIV';classes=new Set();
  classList={toggle:(name,on)=>on?this.classes.add(name):this.classes.delete(name)};
  addEventListener(n,f){if(!this.listeners.has(n))this.listeners.set(n,new Set());this.listeners.get(n).add(f);}
  removeEventListener(n,f){this.listeners.get(n)?.delete(f);if(!this.listeners.get(n)?.size)this.listeners.delete(n);}
  setAttribute(n,v){this.attributes[n]=v;}
  fire(n,e={}){if(this.disabled)return;for(const f of [...(this.listeners.get(n)||[])])f({target:this,preventDefault(){},...e});}
}
function environment(fn){const old={requestAnimationFrame:globalThis.requestAnimationFrame,cancelAnimationFrame:globalThis.cancelAnimationFrame};let seq=0,now=0;const frames=new Map();globalThis.requestAnimationFrame=f=>{frames.set(++seq,f);return seq;};globalThis.cancelAnimationFrame=id=>frames.delete(id);
  const root=new El(),canvas=new El(),buttons=Array.from({length:3},()=>new El());canvas.tagName='CANVAS';canvas.getContext=()=>raster().g;canvas.getBoundingClientRect=()=>({left:10,top:20,width:336,height:232});
  const nodes={'canvas':canvas,'.duetTitle':new El(),'.duetPartners':new El(),'.duetMessage':new El(),'.duetProgress':new El()};root.querySelector=q=>nodes[q];root.querySelectorAll=()=>buttons;for(const b of buttons){b.action=new El();b.querySelector=()=>b.action;}
  const tick=(n=1)=>{for(let i=0;i<n;i++){now+=100;const fns=[...frames.values()];frames.clear();for(const f of fns)f(now);}};
  try{fn({root,canvas,buttons,nodes,tick,frames});}finally{Object.assign(globalThis,old);}
}
test('mounted buttons, canvas, keyboard and screen-reader cues all complete the same round exactly once',()=>environment(({root,canvas,buttons,nodes,tick,frames})=>{
  const signals=[],wins=[],badName='<img src=x onerror=alert(1)>';
  const cleanup=mountDuet(root,{pet:{...pet,name:badName},friend,reply:true,theme:2,pattern:0,reduce:true,signal:x=>signals.push(x),finish:x=>wins.push(x)});
  assert.ok(!root.innerHTML.includes(badName));assert.ok(nodes['.duetPartners'].textContent.includes(badName));assert.equal(nodes['.duetTitle'].textContent,'一起送球回窝');assert.ok(buttons.every(b=>b.disabled));tick(4);
  assert.ok(buttons[0].classes.has('is-cued'));assert.match(canvas.attributes['aria-label'],/左边/);buttons[1].fire('click');assert.match(nodes['.duetMessage'].textContent,/再试/);buttons[0].fire('click');assert.equal(signals.filter(x=>x==='paw').length,1);assert.equal(wins.length,0);tick(9);
  assert.ok(buttons[1].classes.has('is-cued'));canvas.fire('pointerup',{button:0,clientX:10+84*2,clientY:20+84*2});tick(9);
  assert.ok(buttons[2].classes.has('is-cued'));root.fire('keydown',{key:'3',repeat:false});tick(9);assert.deepEqual(wins,[{misses:1}]);assert.equal(signals.filter(x=>x==='paw').length,3);assert.equal(frames.size,0);
  root.fire('keydown',{key:'3'});buttons[2].fire('click');tick(20);assert.equal(wins.length,1);cleanup();cleanup();assert.equal(root.listeners.size,0);assert.equal(canvas.listeners.size,0);assert.ok(buttons.every(b=>b.listeners.size===0));
}));
test('cleanup during travel cancels work and late frames, removes every listener, and never finishes',()=>environment(({root,canvas,buttons,tick,frames})=>{
  let finished=0,signals=0;const cleanup=mountDuet(root,{pet,friend,reduce:true,signal:()=>signals++,finish:()=>finished++});tick(4);buttons[0].fire('click');const stale=[...frames.values()];cleanup();const before=signals;for(const f of stale)f(9000);tick(100);root.fire('keydown',{key:'2'});assert.equal(signals,before);assert.equal(finished,0);assert.equal(frames.size,0);assert.equal(root.listeners.size,0);assert.equal(canvas.listeners.size,0);assert.ok(buttons.every(b=>b.listeners.size===0));cleanup();
}));
test('canvas-only keyboard can follow each explicit clue, and function reduced-motion option works',()=>environment(({root,canvas,tick})=>{
  let wins=0;const cleanup=mountDuet(root,{reduce:()=>true,pattern:5,finish:()=>wins++});tick(4);for(let n=0;n<3;n++){root.fire('keydown',{target:canvas,key:'Enter'});tick(9);}assert.equal(wins,1);cleanup();
}));
