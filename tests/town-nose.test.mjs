import {test} from 'node:test';
import assert from 'node:assert/strict';
import {act,key,fresh,readTown} from '../town-state.js';
import {readDays,myDays,partners,todayWalk,noseLink,parseNose,preset} from '../town-days.js';
import {encodeSave,decodeSave} from '../town-backup.js';
import {mountNose,drawMemory,perfume} from '../town-nose.js';
import {randomTag} from '../town-growing.js';

const now=+new Date(2026,1,16,12);
function home(name='哈娜'){
  const s=fresh(now);
  s.life.pet.name=name;
  act(s,{type:'openDoor',tag:randomTag()},now);
  return s;
}
function motion(s,type,args){
  return act(s,{owner:myDays(s).owner,turn:myDays(s).runs,type,...args},now);
}
function backup(s){
  const copy=encodeSave({getItem:id=>id===key?JSON.stringify(s):null},now);
  return decodeSave(copy,now).town;
}
const take=(s,entry)=>motion(s,'findScent',{entry,hits:3});
function leave(s,gift,reply=null){
  const route={path:preset(gift),gift,id:randomTag(),reply};
  assert.ok(motion(s,'hideScent',{route}));
  return parseNose(noseLink(s,route));
}
test('Two homes exchange drawings and remember visits after reload, without changing meals or wallet',()=>{
  const a=home(),b=home('小卷'),c=home('小卷');
  const letter=leave(a,2);
  assert.deepEqual(letter.nose.path,preset(2));
  assert.equal(myDays(a).pals.length,0);
  assert.equal(take(a,letter),undefined);
  assert.equal(motion(b,'findScent',{entry:letter,hits:2}),undefined);
  assert.equal(motion(b,'findScent',{entry:letter,hits:3,away:true}),undefined);
  assert.deepEqual(b.post,[]);
  assert.equal(take(b,letter),true);
  const x=backup(b),y=backup(a);
  assert.deepEqual(x.days,b.days);
  assert.equal(partners(x)[0].memory.gifts,4);
  const reply=leave(x,1,letter.nose.id);
  assert.equal(take(c,reply),undefined);
  assert.equal(take(y,reply),true);
  assert.equal(take(y,reply),'again');
  assert.equal(myDays(y).pals[0].finds,1);
  assert.equal(myDays(y).last.dog.name,'小卷');
  assert.equal(y.post[0].tag,b.door);
  assert.equal(y.post[0].team.rounds,0);
  assert.deepEqual(y.life,backup(a).life);
  assert.deepEqual(y.bag,a.bag);assert.equal(y.bones,a.bones);
  assert.equal(take(y,leave(x,0)),true);
  assert.equal(take(y,reply),'again');
  assert.equal(myDays(y).pals[0].finds,2);
  assert.equal(myDays(y).pals[0].gifts,3);
  assert.equal(myDays(y).log.length,2);
  assert.deepEqual(myDays(backup(y)),myDays(y));
  assert.ok(act(y,{type:'forgetPost',entry:y.post[0]},now));
  assert.equal(myDays(y).pals.length,0);
  assert.equal(myDays(y).log.length,0);
  assert.equal(myDays(y).last,null);
});
test('Links do not transfer the room, original photo, birthday, settings, log or devices',()=>{
  const s=home('卷卷'),x=leave(s,1);
  s.life.birthday='03-12';s.life.pet.secret='photos';s.secrets={private:'device'};
  s.life.pet.colors=['#aabbcc','#ff4411','#123456'];
  const hash=noseLink(s,{...x.nose,coords:'private'}),safe=parseNose(hash);
  assert.deepEqual(safe.dog.colors,s.life.pet.colors);
  assert.deepEqual(Object.keys(safe),['type','dog','tag','nose']);
  const raw=Buffer.from(hash.slice(6),'base64url').toString('utf8');
  assert.doesNotMatch(raw,/photos|device|private|birthday|03-12|room|log/);
  const encode=data=>'#nose='+Buffer.from(JSON.stringify(data)).toString('base64url');
  for(const bad of [{path:[[24,68]]},{path:[[24,68],[26,68],[120,111]]},{path:[[40,72],[120,134],[166,95]]},{path:[['100',80],[56,105],[110,56]]},{id:1},{gift:3},{reply:'hi'}]){
    assert.equal(parseNose(encode({...safe,nose:{...safe.nose,...bad}})),null);
  }
  for(const bad of [null,'','random',hash+'!',hash.repeat(4),encode({...safe,dog:{name:'',breed:'hana'}})])assert.equal(parseNose(bad),null);
  assert.equal(parseNose(encode({...safe,dog:{...safe.dog,name:'<b>X</b>'}})).dog.name,'bXb');
  assert.deepEqual(perfume(s.door),perfume(safe.tag));
});
test('New dogs start fresh, outfits preserve identity, stale actions are ignored and lists stay bounded',()=>{
  const s=home(),owner=myDays(s).owner;
  assert.equal(motion(s,'walkWin',{who:'corgi',hits:3,kind:4}),true);
  assert.equal(motion(s,'walkWin',{who:'corgi',hits:3,kind:4,turn:0}),undefined);
  s.scarf='corgi';assert.equal(myDays(s).runs,1);
  s.life.pet.name='麦芽';
  assert.equal(myDays(s).runs,0);
  assert.equal(motion(s,'walkWin',{who:'corgi',hits:3,kind:4,owner}),undefined);
  for(let i=0;i<34;i++){
    const dog=home('狗'+i);
    assert.ok(take(s,leave(dog,i%3)));
    leave(s,i%3);
  }
  const d=myDays(backup(s));
  assert.equal(d.pals.length,15);assert.equal(d.log.length,6);
  assert.equal(d.seen.length,32);assert.equal(d.out.length,6);
  assert.equal(partners(s)[0].dog.name,'狗33');
  s.life.pet.name='哈娜';assert.equal(myDays(s).runs,1);
  assert.deepEqual(readDays([{owner,year:{choices:4096,chapter:13,step:-1},last:'xx',pals:[null]}])[0].year,
    {chapter:0,step:0,choices:0,route:0,who:null});
  const old=home();delete old.days;
  assert.deepEqual(readTown(old,now).days,[]);
});
test('Twelve chapters require a local choice and play, survive saves and retain the same friend',()=>{
  let s=home();s.grow.route=1;
  for(let chapter=0;chapter<12;chapter++){
    const turn=(step,args={})=>motion(s,'yearTurn',{who:'puff',chapter,step,...args});
    assert.equal(turn(1,{hits:3}),undefined);
    assert.equal(turn(0,{choice:chapter%2}),true);
    assert.equal(turn(0,{choice:1}),undefined);
    s=backup(s);
    assert.equal(turn(1,{who:'bear',hits:3}),undefined);
    assert.equal(turn(1,{hits:2}),undefined);
    assert.equal(turn(1,{hits:3}),true);
    assert.equal(turn(2),chapter===11?undefined:true);
  }
  const d=myDays(backup(s));
  assert.deepEqual(d.year,{who:'puff',chapter:11,step:2,route:1,choices:2730});
  assert.equal(d.pals[0].walks,12);
});
test('Local time, weather and birthday offer different games without a calendar gate',()=>{
  const s=home(),choose=(hour,climate={})=>todayWalk(s,climate,new Date(2026,0,20,hour));
  assert.deepEqual([choose(8),choose(15),choose(21),choose(8,{rain:true}),choose(8,{weather:'飘雪'})],[0,1,2,3,4]);
  s.life.birthday='01-20';assert.equal(choose(8,{rain:true}),5);
  for(let kind=0;kind<6;kind++)assert.ok(motion(s,'walkWin',{who:'bear',hits:3,kind}));
  assert.equal(myDays(s).log.length,6);
});
const pet={name:'哈娜',breed:'hana'},friend={name:'福宝',breed:'puff'};
function stage(){
  const g={fillStyle:'',fillRect(x,y,w,h){assert.ok([x,y,w,h].every(Number.isFinite));}};
  const nodes={'canvas':{getContext:()=>g,getBoundingClientRect:()=>({width:184,height:154,left:0,top:0})}};
  const root={querySelector:n=>nodes[n]??={}};
  return {root,field:nodes.canvas,nodes,g};
}
test('Finger near a paw receives feedback, all three releases required, cancellation and reduced motion work',t=>{
  for(const k of ['requestAnimationFrame','cancelAnimationFrame']){
    const old=globalThis[k];t.after(()=>{if(old)globalThis[k]=old;else delete globalThis[k];});
  }
  let frame,now=0;
  globalThis.requestAnimationFrame=cb=>{frame=cb;return 1;};
  globalThis.cancelAnimationFrame=()=>{frame=null;};
  const tick=()=>{for(let k=0;k<25;k++)frame(now+=50);};
  const {root,field,nodes,g}=stage(),path=preset(2),log=[],wins=[];
  const opts={pet,friend,tag:'puff',path,season:0,gift:2,reduce:true,signal:e=>log.push(e),finish:e=>wins.push(e)};
  const stop=mountNose(root,opts);
  const event=([clientX,clientY])=>({clientX,clientY,pointerId:3,button:0});
  tick();assert.equal(wins.length,0);
  field.onpointerdown(event(path[0]));field.onpointercancel();tick();
  assert.equal(nodes['.noseGo'].textContent,'跟着它走');
  for(const p of path){
    field.onpointerdown(event([0,0]));field.onpointermove(event(p));
    assert.match(nodes['.growHint'].textContent,/松手/);
    field.onpointerup(event(p));tick();
  }
  assert.ok(log.includes('found'));
  assert.equal(nodes['.noseGo'].textContent,'收下礼物');
  nodes['.noseGo'].onclick();assert.equal(wins[0].hits,3);
  stop();assert.equal(frame,null);
  for(const progress of [0,.5,1])drawMemory(g,{...opts,progress});
  const hide=stage(),end=mountNose(hide.root,{...opts,path:undefined});
  for(const p of path){hide.field.onpointerdown(event(p));hide.field.onpointerup(event(p));}
  hide.nodes['.noseGo'].onclick();assert.deepEqual(wins[1].path,path);end();
});
