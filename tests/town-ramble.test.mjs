import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {RAMBLE_KINDS,rambleRound,drawRamble,mountRamble} from '../town-ramble.js';

function advance(round,to){
  const events=[];
  for(let i=0;i<100&&round.state().mode!==to;i++)events.push(...round.step(.1));
  assert.equal(round.state().mode,to);return events;
}
test('every walk requires exactly three deliberate taps, with safe waiting and no failure state',()=>{
  for(const kind of RAMBLE_KINDS)for(let pattern=0;pattern<6;pattern++){
    const r=rambleRound(kind,pattern),events=[];
    for(let beat=0;beat<3;beat++){
      assert.equal(r.state().mode,'ready');assert.equal(r.state().hits,beat);assert.equal(r.state().stage,beat);
      for(let i=0;i<40;i++)events.push(...r.step(.1));
      assert.equal(r.state().hits,beat,'the dogs wait for the person, even after a long pause');
      assert.equal(r.tap().type,'play');assert.equal(r.tap().type,'wait','double taps cannot consume another play');
      events.push(...advance(r,'react'));assert.equal(r.state().hits,beat+1);
      events.push(...advance(r,beat===2?'done':'ready'));
    }
    assert.equal(events.filter(e=>e.type==='shared').length,3);assert.deepEqual(events.filter(e=>e.type==='done'),[{type:'done',hits:3}]);
    assert.equal(r.tap().type,'wait');assert.deepEqual(r.step(10),[]);assert.equal(r.state().camera,288);
  }
});
test('dogs cooperate using distinct movements and the world scrolls between places',()=>{
  const movement=[];
  for(const kind of RAMBLE_KINDS){
    const r=rambleRound(kind);r.tap();const frames=[];
    for(let i=0;i<17;i++){r.step(.1);const s=r.state();frames.push([s.pet.x,s.pet.y,s.pet.pose,s.friend.x,s.friend.y,s.friend.pose]);}
    movement.push(JSON.stringify(frames));advance(r,'travel');const before=r.state();r.step(.1);r.step(.1);const after=r.state();
    assert.ok(after.camera>before.camera);assert.ok(after.pet.x>before.pet.x);assert.ok(after.friend.x>before.friend.x);
    advance(r,'ready');assert.equal(r.state().camera,144);assert.equal(r.state().pet.x,191);assert.equal(r.state().friend.x,255);
  }
  assert.equal(new Set(movement).size,5,'digging is shared by snow and sand; all other activities move differently');
  const r=rambleRound('rain');r.tap();for(let i=0;i<8;i++)r.step(.1);const s=r.state();assert.notEqual(s.pet.y-93,s.friend.y-89,'splash reactions are staggered');
});
test('bad inputs do not skip actions and returned state is isolated',()=>{
  const r=rambleRound('snow'),before=r.state();
  for(const dt of [-1,0,NaN,Infinity,'1',null])assert.deepEqual(r.step(dt),[]);
  assert.deepEqual(r.state(),before);const copy=r.state();copy.pet.x=999;copy.friend.pose='sleep';copy.kind='unknown';assert.deepEqual(r.state(),before);
  for(const kind of [null,'unknown',1])assert.equal(rambleRound(kind).state().kind,'morning');
  for(const pattern of [NaN,-1,6,'1'])assert.equal(rambleRound('snow',pattern).state().pattern,0);
  r.tap();r.step(99);assert.equal(r.state().mode,'play');assert.equal(r.state().hits,0);
});

const pet={name:'小豆',breed:'hana',scarf:'bear',colors:['#a57652','#54362d','#ead7ab'],crown:true,blaze:true};
const friend={name:'芝麻',breed:'corgi',scarf:'hana',colors:['#dfb361','#a27840','#fff0ba'],blaze:true};
function raster(){
  const pixels=new Uint32Array(168*104);
  return {pixels,g:{fillStyle:'#000000',setTransform(){},fillRect(x,y,w,h){
    assert.ok([x,y,w,h].every(Number.isInteger),'all logical marks stay on the pixel grid');assert.ok(w>0&&h>0);assert.match(this.fillStyle,/^#[a-f0-9]{6}$/i);
    const c=parseInt(this.fillStyle.slice(1),16)+0xff000000;
    for(let b=Math.max(0,y);b<Math.min(104,y+h);b++)for(let a=Math.max(0,x);a<Math.min(168,x+w);a++)pixels[b*168+a]=c;
  }}};
}
function hash(s,opts={}){const {g,pixels}=raster();drawRamble(g,s,{pet,friend,...opts});return createHash('sha256').update(Buffer.from(pixels.buffer)).digest('hex');}
test('six palettes and six route variants render distinctly; both customized dogs survive compositing',()=>{
  const original=structuredClone([pet,friend]),hashes=[];
  for(const kind of RAMBLE_KINDS){
    const {g,pixels}=raster();drawRamble(g,rambleRound(kind).state(),{pet,friend});
    assert.ok(pixels.every(Boolean),'scene paints every pixel');assert.ok(pixels.includes(0xff54362d),'player custom ear');assert.ok(pixels.includes(0xffa27840),'friend custom ear');assert.ok(pixels.includes(0xffffca41),'player crown');
    hashes.push(hash(rambleRound(kind).state()));
  }
  assert.equal(new Set(hashes).size,6);assert.deepEqual([pet,friend],original);
  assert.equal(new Set(Array.from({length:6},(_,n)=>hash(rambleRound('sea',n).state()))).size,6);
});
test('reduced motion is static within each beat, preserves three taps, and allows a short reaction pause',()=>{
  for(const kind of RAMBLE_KINDS){
    const r=rambleRound(kind,0,{reduce:()=>true}),still=hash(r.state(),{reduce:true});r.step(.1);r.step(.1);assert.equal(hash(r.state(),{reduce:true}),still);
    r.tap();const playing=hash(r.state(),{reduce:true});r.step(.1);assert.equal(hash(r.state(),{reduce:true}),playing);
    advance(r,'react');r.step(.1);assert.equal(r.state().mode,'react');assert.equal(r.state().hits,1);advance(r,'travel');assert.equal(r.state().camera,144);advance(r,'ready');assert.equal(r.state().hits,1);
  }
});

class El{
  listeners=new Map();attributes={};disabled=false;textContent='';tagName='DIV';
  addEventListener(type,fn){if(!this.listeners.has(type))this.listeners.set(type,new Set());this.listeners.get(type).add(fn);}
  removeEventListener(type,fn){this.listeners.get(type)?.delete(fn);if(!this.listeners.get(type)?.size)this.listeners.delete(type);}
  setAttribute(name,value){this.attributes[name]=value;}
  fire(type,e={}){if(this.disabled)return;for(const fn of [...(this.listeners.get(type)||[])])fn({target:this,preventDefault(){},...e});}
}
function environment(fn){
  const old={requestAnimationFrame:globalThis.requestAnimationFrame,cancelAnimationFrame:globalThis.cancelAnimationFrame};let seq=0,now=0;const frames=new Map();
  globalThis.requestAnimationFrame=f=>{frames.set(++seq,f);return seq;};globalThis.cancelAnimationFrame=id=>frames.delete(id);
  const root=new El(),canvas=new El(),button=new El();canvas.tagName='CANVAS';button.tagName='BUTTON';canvas.getContext=()=>({fillStyle:'',fillRect(){},setTransform(){}});canvas.getBoundingClientRect=()=>({left:10,top:20,width:336,height:208});
  const nodes={'canvas':canvas,'.rambleGame':new El(),'.rambleTitle':new El(),'.ramblePartners':new El(),'.rambleMessage':new El(),'.rambleProgress':new El(),'.rambleAction':button};root.querySelector=q=>nodes[q];
  function tick(n=1){for(let i=0;i<n;i++){now+=100;const fns=[...frames.values()];frames.clear();for(const f of fns)f(now);}}
  try{fn({root,canvas,button,nodes,frames,tick});}finally{Object.assign(globalThis,old);}
}
test('button, any scene point, and keyboard complete one mounted round; only textContent receives names',()=>environment(({root,canvas,button,nodes,frames,tick})=>{
  const wins=[],signals=[],unsafe='<img src=x onerror=alert(1)>',cleanup=mountRamble(root,{pet:{...pet,name:unsafe},friend,kind:'sea',reduce:()=>true,signal:e=>signals.push(e),finish:e=>wins.push(e)});
  assert.ok(!root.innerHTML.includes(unsafe));assert.ok(nodes['.ramblePartners'].textContent.includes(unsafe));assert.equal(nodes['.rambleTitle'].textContent,'海边寻宝');assert.equal(button.textContent,'一起挖贝壳');assert.equal(button.disabled,false);
  tick(30);assert.equal(wins.length,0);assert.equal(nodes['.rambleProgress'].textContent,'0 / 3');
  button.fire('click');button.fire('click');assert.equal(button.disabled,true);tick(12);assert.equal(button.disabled,false);assert.equal(nodes['.rambleProgress'].textContent,'1 / 3');
  canvas.fire('pointerup',{button:0,clientX:12,clientY:22});tick(12);assert.equal(nodes['.rambleProgress'].textContent,'2 / 3');
  canvas.fire('keydown',{key:'Enter',repeat:false});canvas.fire('keydown',{key:'Enter',repeat:true});tick(12);
  assert.deepEqual(wins,[{hits:3}]);assert.equal(signals.filter(x=>x==='paw').length,3);assert.equal(signals.filter(x=>x==='happy').length,3);assert.equal(frames.size,0);assert.equal(canvas.attributes['aria-disabled'],'true');
  canvas.fire('keydown',{key:' '});button.fire('click');tick(20);assert.equal(wins.length,1);cleanup();cleanup();assert.equal(canvas.listeners.size,0);assert.equal(button.listeners.size,0);
}));
test('invalid pointer gestures and key repeats cannot start a play, and null canvas contexts retain button access',()=>environment(({root,canvas,button,nodes,tick})=>{
  canvas.getContext=()=>null;let wins=0;const cleanup=mountRamble(root,{kind:'snow',reduce:true,finish:()=>wins++});
  canvas.fire('pointerup',{button:2,clientX:60,clientY:60});canvas.fire('pointerup',{button:0,clientX:5,clientY:5});canvas.fire('keydown',{key:' ',repeat:true});canvas.fire('keydown',{key:'x'});assert.equal(button.disabled,false);assert.equal(nodes['.rambleProgress'].textContent,'0 / 3');
  for(let i=0;i<3;i++){canvas.fire('keydown',{key:' ',repeat:false});tick(12);}assert.equal(wins,1);cleanup();
}));
test('cleanup cancels frames and every listener; a late frame cannot emit or finish',()=>environment(({root,canvas,button,frames,tick})=>{
  let wins=0,signals=0;const cleanup=mountRamble(root,{kind:'firefly',reduce:true,finish:()=>wins++,signal:()=>signals++});button.fire('click');tick(3);
  const late=[...frames.values()];cleanup();const before=signals;for(const fn of late)fn(9000);tick(50);canvas.fire('keydown',{key:'Enter'});
  assert.equal(wins,0);assert.equal(signals,before);assert.equal(frames.size,0);assert.equal(canvas.listeners.size,0);assert.equal(button.listeners.size,0);cleanup();
}));
