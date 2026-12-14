import {test} from 'node:test';
import assert from 'node:assert/strict';
import {act,fresh,key,readTown} from '../town-state.js';
import {invitation} from '../town-life.js';
import {preference,readHabits} from '../town-bond.js';
import {encodeSave,applySave} from '../town-backup.js';
import {ballFlight,ballAt,landingPoint} from '../town-fetch.js';
import {places} from '../town-places.js';

const now=Date.now();
function storage(){
  const m=new Map();
  return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};
}
const play=(s,...gestures)=>gestures.forEach(gesture=>act(s,{type:'learn',gesture},now));
test('preferences learn both ears, outlast absences and adapt to the last few interactions',()=>{
  const s=fresh(now),before=invitation(s),reply=invitation(s,true);
  play(s,'earL');assert.equal(preference(s.life).best,'');
  play(s,'earR','earL','head');
  assert.equal(preference(s.life).best,'ear');assert.equal(preference(s.life).lean,-1);
  assert.equal(invitation(s),before);assert.equal(invitation(s,true),reply);
  const old=readTown(s,now+90*86400000);
  assert.deepEqual(preference(old.life),preference(s.life));
  play(old,'ball','ball','ball');
  assert.equal(preference(old.life).best,'ball');assert.equal(preference(old.life).touch,'ear');
  assert.equal(s.bones,old.bones);assert.deepEqual(old.life.cards,{});
  play(old,'back','back','back','back','back');
  assert.equal(preference(old.life).best,'back');assert.equal(old.life.habits[0].recent.length,8);
});
test('portable saves retain independent dog memories, without a new photo or an outfit reset',()=>{
  const s=fresh(now),hana=s.life.pet,custom={name:'小团',breed:'puff',colors:['#927254','#715135','#eacab1']};
  play(s,'tail','tail');act(s,{type:'avatar',pet:custom},now);
  assert.equal(preference(s.life).best,'');
  play(s,'ball','ball');
  const a=storage(),b=storage();a.setItem(key,JSON.stringify(s));
  applySave(b,encodeSave(a,now),now);
  const second=readTown(JSON.parse(b.getItem(key)),now);
  assert.equal(preference(second.life).best,'ball');
  act(second,{type:'avatar',pet:{...hana,scarf:'bear'}},now);
  assert.equal(preference(second.life).best,'tail');
  assert.equal(preference(fresh(now).life).best,'');
  assert.doesNotMatch(JSON.stringify(second.life.habits),/小团|927254/);
});
test('old saves and malformed untrusted histories are normalised and capped',()=>{
  const s=fresh(now);delete s.life.habits;
  assert.deepEqual(readTown(s,now).life.habits,[]);
  const dirty={id:'badacafe',secret:'no',recent:['head','earL','photo','__proto__',{},null]};
  assert.deepEqual(readHabits([{},dirty,dirty,null]),[{id:'badacafe',recent:['head','earL']}]);
  const clean=readTown(s,now);
  for(let i=0;i<20;i++){clean.life.pet.name='dog'+i;play(clean,'head','invalid');}
  assert.equal(clean.life.habits.length,8);
  assert.ok(clean.life.habits.every(s=>s.recent.length===1));
});
test('throws stay on the rug, avoid the bowl, land on the preview and bounce lower',()=>{
  const start={x:307,y:322},end=landingPoint({x:-10,y:720}),f=ballFlight(start,end);
  assert.deepEqual(end,{x:153,y:358});assert.notEqual(landingPoint({x:174,y:321}).y,321);
  assert.deepEqual(ballAt(f,0),{...start,lift:0});assert.deepEqual(ballAt(f,1.5),{...end,lift:0});
  assert.ok(ballAt(f,.325).lift>ballAt(f,.765).lift);
  assert.ok(ballAt(f,.765).lift>ballAt(f,.94).lift);
});
function inRoom(check){
  const before=new Map(['document','innerWidth','innerHeight'].map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]));
  const s=fresh(now),log=[],frames=[];let visiting=false,frame,content='';
  const context=new Proxy({fillStyle:'#000',translate(x,y){frame.dog=[x,y];},fillRect(x,y){
    if(this.fillStyle==='#a94e45'){if(x<50)frame.mouth=true;else frame.toy=[x,y];}
    if(this.fillStyle==='#fff5b4')frame.press=true;
  }},{get:(o,k)=>k in o?o[k]:()=>{}});
  const scene={dataset:{},getContext:()=>context,setPointerCapture(){}};
  const nodes={'#place':scene,'#inside':{},'#placeNav':{querySelectorAll:()=>[]},'#placeLabel':{}};
  try{
    globalThis.document={querySelector:s=>nodes[s],createElement:()=>({getContext:()=>context}),body:{classList:{toggle(){}}},addEventListener(){}};
    globalThis.innerWidth=390;globalThis.innerHeight=844;
    const room=places({get:()=>s,storage:storage(),change:(type,details)=>{
      log.push([type,details?.gesture]);return act(s,{type,...details},now);
    },toast(){},popup:(_,html)=>content=html,homeGift(){},close(){},visiting:()=>visiting});
    const step=(n,paused=false)=>{for(let i=0;i<n;i++){
      frame={};room.frame(.04,0,{weather:'clear'},paused);frames.push(frame);
    }};
    const pointer=(action,x,y,pressure=.5,id=1)=>scene[action==='lostpointercapture'?'onlostpointercapture':'onpointer'+action]({button:0,pointerId:id,pointerType:'touch',pressure,
      clientX:195+(x-240)*390/scene.width,clientY:422+(y-260)*844/scene.height});
    room.enter('home');
    check({room,step,pointer,frames,log,s,visit:()=>{visiting=true;room.enter('home');},panel:()=>content});
  }finally{for(const [k,v] of before){if(v)Object.defineProperty(globalThis,k,v);else delete globalThis[k];}}
}
test('a held stroke follows pressure, learns the longest contact once and respects cancel, pauses and visits',()=>inRoom(({room,step,pointer,log,frames,s,visit,panel})=>{
  for(let i=0;i<2;i++){
    pointer('down',240,235,.1);step(3);assert.ok(!frames.at(-1).press);
    pointer('move',218,246,.95);step(16);assert.ok(frames.at(-1).press);
    pointer('up',218,246);pointer('lostpointercapture',218,246);step(12);assert.ok(!frames.at(-1).press);
  }
  assert.deepEqual(log,[['learn','earL'],['learn','earL']]);assert.equal(preference(s.life).lean,-1);
  room.perform('stats');assert.match(panel(),/揉耳朵/);
  pointer('down',240,235);step(10);pointer('cancel',240,235);step(12);
  visit();pointer('down',240,235);step(5);pointer('up',240,235);step(30);
  assert.equal(log.length,2);
}));
test('drag, chase, carry, drop and repeat by tap; autonomous retrieval never rewards itself',()=>inRoom(({room,step,pointer,frames,s,log})=>{
  pointer('down',307,322);pointer('move',154,265);step(8);pointer('up',154,265);
  step(4);step(20,true);assert.deepEqual(frames.at(-1),frames.at(-20));step(80);
  assert.ok(frames.some(f=>f.mouth&&f.dog[0]!==240));assert.ok(!frames.some(f=>f.mouth&&f.toy));
  assert.deepEqual(frames.at(-1).dog,[240,305]);assert.deepEqual(log,[['learn','ball']]);
  pointer('down',253,316);pointer('up',253,316);pointer('down',321,267);step(90);
  assert.equal(preference(s.life).best,'ball');
  room.enter('home');frames.length=0;step(100);
  assert.ok(frames.some(f=>f.mouth));assert.deepEqual(frames.at(-1).dog,[240,305]);
  assert.equal(log.length,2);
}));
test('an aborted drag, exit, nap and a meal interrupt without phantom rewards or a stuck toy',()=>inRoom(({room,pointer,step,log,frames})=>{
  pointer('down',307,322);pointer('move',156,277);pointer('cancel',156,277);step(12);
  for(const a of ['nap','meal','exit']){
    room.enter('home');room.perform('toy');pointer('down',160,270);step(10);room.perform(a);
    step(16);room.enter('home');step(2);
    assert.ok(frames.at(-1).toy);assert.ok(!frames.at(-1).mouth);
  }
  assert.equal(log.length,0);
  room.perform('toy');pointer('down',170,267);step(85);
  assert.deepEqual(log,[['learn','ball']]);
}));
test('high five alternates sides, ignores double hits and only learns after three pads',()=>inRoom(({room,pointer,step,log,s,panel})=>{
  room.perform('stats');assert.match(panel(),/data-action="five"/);
  const tap=side=>pointer('down',240+21*side,267);
  for(let i=0;i<2;i++){
    room.perform('five');
    tap(-1);tap(-1);step(8);tap(-1);step(3);
    assert.equal(log.length,i);
    tap(1);step(8);assert.equal(log.length,i);tap(-1);step(12);
    assert.deepEqual(log[i],['learn','paw']);
  }
  assert.equal(preference(s.life).best,'paw');assert.equal(preference(s.life).touch,'head');
  room.enter('home');step(50);tap(-1);step(8);tap(1);step(8);tap(-1);
  assert.equal(log.length,3);
}));
