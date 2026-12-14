import {test} from 'node:test';
import assert from 'node:assert/strict';
import {places,roomPoint} from '../town-places.js';
import {drawDog} from '../town-dogs.js';
import {fresh} from '../town-state.js';
import {landingPoint} from '../town-fetch.js';
import {YardMeals} from '../yard-meal.js';

class Storage {
  data=new Map();
  get length(){return this.data.size;}
  key(i){return [...this.data.keys()][i]??null;}
  getItem(k){return this.data.get(k)??null;}
  setItem(k,v){this.data.set(k,v);}
}
async function roomTest(run){
  const saved=new Map(['document','innerWidth','innerHeight'].map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]));
  const state=fresh(),storage=new Storage(),log=[],feedback=[],frames=[],captures=new Set();
  let frame={};
  const ctx=new Proxy({fillStyle:'#000',translate(x,y){frame.dog=[x,y];},fillRect(x,y,w,h){
    if(this.fillStyle==='#322632'&&y<0)(frame.eyes??=[]).push([x,y,w,h]);
    if(this.fillStyle==='#a94e45'&&x>=50)frame.ball=[x,y];
  }},{get:(o,k)=>k in o?o[k]:()=>{}});
  const rect={left:17,top:11,width:844,height:390};
  const scene={dataset:{},getContext:()=>ctx,getBoundingClientRect:()=>rect,
    setPointerCapture:id=>captures.add(id),releasePointerCapture:id=>captures.delete(id)};
  const nodes={'#place':scene,'#inside':{},'#placeNav':{querySelectorAll:()=>[]},'#placeLabel':{}};
  try{
    globalThis.document={querySelector:s=>nodes[s],createElement:()=>({getContext:()=>ctx}),body:{classList:{toggle(){}}},addEventListener(){}};
    globalThis.innerWidth=844;globalThis.innerHeight=390;
    const room=places({get:()=>state,storage,change:(...a)=>log.push(a),signal:k=>feedback.push(k),toast(){},popup(){},close(){},homeGift(){},visiting:()=>false});
    const tick=(n=1,dt=.04)=>{for(let i=0;i<n;i++){frame={};room.frame(dt,0,{weather:'clear'},false);frames.push(frame);}};
    const pointer=(type,x,y,extra={})=>scene['onpointer'+type]({button:0,pointerId:1,isPrimary:true,pointerType:'touch',pressure:.5,
      clientX:rect.left+(x+Math.round(scene.width/2-240))*rect.width/scene.width,
      clientY:rect.top+(y+Math.round(scene.height/2-260))*rect.height/scene.height,...extra});
    room.enter('home');
    await run({room,tick,pointer,frames,log,feedback,captures,scene,storage});
  }finally{for(const [k,v] of saved){if(v)Object.defineProperty(globalThis,k,v);else delete globalThis[k];}}
}

test('canvas-coordinate touches match painted pixels in offset landscape and portrait views',()=>{
  for(const [width,height] of [[771,356],[250,541],[251,357]]){
    const rect={left:13,top:31,width:844,height:390},point={x:174,y:321};
    const event={clientX:rect.left+(point.x+Math.round(width/2-240))*rect.width/width,
      clientY:rect.top+(point.y+Math.round(height/2-260))*rect.height/height};
    const actual=roomPoint(event,rect,width,height);
    assert.ok(Math.abs(actual.x-point.x)<1e-8);assert.ok(Math.abs(actual.y-point.y)<1e-8);
  }
  assert.deepEqual(landingPoint({x:NaN,y:Infinity}),{x:307,y:322});
});
test('idle head and gaze follow gently while all four coats retain grounded paws',()=>{
  for(const breed of ['hana','puff','corgi','bear']){
    const draw=(look,lean)=>{const pixels=[];drawDog({fillStyle:'#000',fillRect(...r){pixels.push(r);}},breed,0,0,{pose:'idle',look,lean});return pixels;};
    const left=draw(-1,-.65),right=draw(1,.65);
    assert.notDeepEqual(left,right);
    assert.deepEqual(left.filter(r=>r[1]>=-4),right.filter(r=>r[1]>=-4));
  }
});
test('overlapping second touches cannot steal a stroke, and resize releases its capture',()=>roomTest(({pointer,tick,log,feedback,captures,room})=>{
  pointer('down',240,235);tick(3);
  pointer('down',307,322,{pointerId:2,isPrimary:false});
  pointer('move',153,257,{pointerId:2,isPrimary:false});
  pointer('up',153,257,{pointerId:2,isPrimary:false});
  assert.deepEqual([...captures],[1]);assert.deepEqual(feedback,['stroke']);
  room.size();assert.equal(captures.size,0);tick(15);assert.equal(log.length,0);
  pointer('down',240,235);tick(4);pointer('up',240,235);tick(10);
  assert.equal(log.filter(([type])=>type==='learn').length,1);
}));
test('opening the bowl cancels a pending nap without earning its completion',()=>roomTest(({room,tick,log})=>{
  room.perform('nap');tick(3);room.perform('meal');tick(160);
  assert.ok(!log.some(([type,data])=>type==='learn'&&data?.gesture==='nap'));
}));
test('a fast swipe followed by a still hold remembers the ear rather than the initial head touch',()=>roomTest(({pointer,tick,log,feedback})=>{
  pointer('down',240,235);tick(1,.018);pointer('move',217,240);tick(14);
  pointer('move',240,235);tick(5);pointer('up',240,235);
  assert.deepEqual(log.filter(([type])=>type==='learn'),[['learn',{gesture:'earL'}]]);
  assert.deepEqual(feedback,['stroke','brush']);
}));
test('losing focus discards the live gesture and does not commit a throw or a preference',()=>roomTest(({room,pointer,tick,log,captures})=>{
  pointer('down',307,322);pointer('move',184,264);room.clearContact();
  pointer('up',184,264);tick(94);assert.equal(captures.size,0);
  pointer('down',240,235);tick(3);room.clearContact();pointer('up',240,235);tick(16);
  assert.equal(captures.size,0);assert.equal(log.length,0);
}));
test('idle hover shifts the eyes without moving the feet or jumping at first contact',()=>roomTest(({pointer,tick,frames})=>{
  tick(90);const before=frames.at(-1);
  pointer('move',320,250,{pointerType:'mouse'});tick(1,.005);
  assert.deepEqual(frames.at(-1).dog,before.dog);assert.deepEqual(frames.at(-1).eyes,before.eyes);
  tick(12);const right=frames.at(-1);
  pointer('move',160,250,{pointerType:'mouse'});tick(24);
  assert.deepEqual(frames.at(-1).dog,right.dog);assert.notDeepEqual(frames.at(-1).eyes,right.eyes);
}));
test('leaving during asynchronous serving preserves the bowl and does not eat in another scene',()=>roomTest(async({room,tick,storage,log})=>{
  room.perform('portion','10');room.enter('');await Promise.resolve();await Promise.resolve();
  const bowl=new YardMeals({storage});assert.equal(bowl.state().inBowl,10);assert.equal(bowl.state().eaten,0);
  room.enter('home');tick(3);assert.equal(bowl.state().inBowl,10);assert.equal(log.length,0);
}));
