import {test} from 'node:test';
import assert from 'node:assert/strict';
import {drawDog} from '../town-dogs.js';
import {touchRegion,idleMood,places} from '../town-places.js';
import {fresh} from '../town-state.js';

const image=(breed,pose,time=0,dir='down',look=0)=>{
  const pixels=[];
  const ctx={fillStyle:'#abc',fillRect(...r){assert.ok(r.every(Number.isInteger));pixels.push([this.fillStyle,...r]);}};
  drawDog(ctx,breed,0,0,{pose,time,dir,look});
  assert.equal(ctx.fillStyle,'#abc');return pixels;
};
test('scaled touches reach both ears, head, back and tail, including mirrored side poses',()=>{
  const d={x:240,y:288,dir:'down'},at=(x,y)=>({x:240+x*1.35,y:288+y*1.35});
  for(const [x,y,part] of [[0,-27,'head'],[-12,-23,'ear'],[12,-23,'ear'],[0,-12,'back'],[12,-13,'tail']])assert.equal(touchRegion(at(x,y),d),part);
  assert.equal(touchRegion(at(35,-20),d),null);
  for(const dir of ['left','right']){
    const sign=dir==='left'?-1:1;
    assert.equal(touchRegion(at(-15*sign,-18),{...d,dir}),'tail');
    assert.equal(touchRegion(at(10*sign,-25),{...d,dir}),'head');
    assert.equal(touchRegion(at(-2*sign,-25),{...d,dir}),'ear');
  }
});
test('four touch poses stay distinct with integer pixels and unchanged paws',()=>{
  for(const breed of ['hana','puff','corgi','bear'])for(const dir of ['down','left','right']){
    const poses=['pet-head','pet-ear','pet-back','pet-tail'].map(p=>image(breed,p,0,dir));
    assert.equal(new Set(poses.map(JSON.stringify)).size,4);
    const paws=poses.map(p=>p.filter(([,x,y])=>y>=-4));
    paws.slice(1).forEach(p=>assert.deepEqual(p,paws[0]));
    assert.notDeepEqual(image(breed,'pet-tail',0,dir),image(breed,'pet-tail',.14,dir));
    assert.notDeepEqual(image(breed,'pet-ear',0,dir),image(breed,'pet-ear',.15,dir));
  }
});
test('pointer gaze is bounded to one pixel and leaves body geometry intact',()=>{
  assert.deepEqual(image('hana','pet-tail',0,'down',900),image('hana','pet-tail',0,'down',1));
  assert.notDeepEqual(image('hana','pet-tail',0,'down',-1),image('hana','pet-tail',0,'down',1));
});
test('quiet idle choices differ by breed and cycle without randomness',()=>{
  assert.equal(idleMood('bear'),'curl');assert.equal(idleMood('puff'),'ball');assert.equal(idleMood('hana'),'approach');
  assert.equal(idleMood('hana',3),idleMood('hana',0));assert.equal(idleMood('unknown'),'approach');
});
test('held strokes award once; idle never earns care and waits during guests, parties and pauses',()=>{
  const saved=new Map(['document','innerWidth','innerHeight'].map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]));
  const transforms=[];
  const context=new Proxy({fillStyle:'#000',translate:(...a)=>transforms.push(a)},{get:(o,k)=>k in o?o[k]:()=>{}});
  const scene={dataset:{},getContext:()=>context,setPointerCapture(){}};
  const nodes={'#place':scene,'#inside':{},'#placeNav':{querySelectorAll:()=>[]},'#placeLabel':{}};
  let gifts=0;const changes=[];
  try{
    globalThis.document={querySelector:s=>nodes[s],createElement:()=>({getContext:()=>context}),body:{classList:{toggle(){}}},addEventListener(){}};
    globalThis.innerWidth=480;globalThis.innerHeight=520;
    const s=fresh();s.life.birthday='';
    const room=places({get:()=>s,change:type=>changes.push(type),toast(){},popup(){},homeGift:()=>gifts++,close(){},visiting:()=>false});
    const frame=(dt=1,paused=false)=>room.frame(dt,0,{weather:'clear'},paused);
    const event=(x,y,id=1)=>({button:0,pointerId:id,pointerType:'mouse',clientX:240+(x-240)*480/scene.width,clientY:260+(y-260)*520/scene.height});
    room.enter('home');scene.onpointerdown(event(240,252));
    for(let i=0;i<20;i++){frame(.2);scene.onpointermove(event(i%2?247:232,252));}
    assert.equal(gifts,1);assert.deepEqual(changes,[]);scene.onpointerup(event(240,252));
    assert.deepEqual(changes,['learn']);
    for(let i=0;i<40;i++)frame();
    assert.equal(gifts,1);assert.deepEqual(changes,['learn']);
    room.enter('home',{id:'puff',name:'团团'});for(let i=0;i<30;i++)frame();
    assert.deepEqual(transforms.at(-1),[240,288]);
    room.enter('home');room.perform('party');for(let i=0;i<30;i++)frame();
    assert.deepEqual(transforms.at(-1),[240,291]);
    room.enter('home');for(let i=0;i<30;i++)frame(1,true);
    assert.deepEqual(transforms.at(-1),[240,288]);
    assert.equal(gifts,1);
  }finally{for(const [k,v] of saved){if(v)Object.defineProperty(globalThis,k,v);else delete globalThis[k];}}
});
