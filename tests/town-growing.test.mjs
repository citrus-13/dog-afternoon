import {test} from 'node:test';
import assert from 'node:assert/strict';
import {act,key,fresh,readTown} from '../town-state.js';
import {encodeSave,decodeSave} from '../town-backup.js';
import {readGrowth,randomTag,bond,gardenStage,checkTeam,teamLink,parseTeam,todayMask,daily} from '../town-growing.js';
import {chapterText,epilogue} from '../town-grow-book.js';
import {paintPost} from '../town-post.js';
import {mountDew} from '../town-dew.js';

const now=+new Date(2026,11,14,12),tomorrow=now+86400000;
function player(name){
  const s=fresh(now);
  s.life.pet.name=name;
  act(s,{type:'openDoor',tag:randomTag()},now);
  return s;
}
function win(s,a={},time=now){return act(s,{type:'growthWin',hits:3,misses:0,turn:s.grow.runs,...a},time);}
function restore(s,time=now){
  const copy=encodeSave({getItem:id=>id===key?JSON.stringify(s):null},now);
  return decodeSave(copy,time).town;
}
const file=(s,entry)=>act(s,{type:'teamAccept',entry},now);
function send(s,theme=0,entry){
  assert.ok(win(s,{kind:'team',entry,theme,pattern:2,id:randomTag()}));
  return parseTeam(teamLink(s,s.grow.jobs[0]));
}
function second(s,entry){
  const p=s.post.find(p=>p.tag===entry.tag);
  const a={kind:'reply',entry:p,job:entry.job,theme:entry.job.theme,pattern:entry.job.pattern};
  assert.ok(win(s,a));assert.equal(win(s,a),undefined);
  return parseTeam(teamLink(s,p.team.last,true));
}

test('two actual save slots, a refresh in between, three distinct tasks and three matching garden photos',()=>{
  let a=player('哈娜'),b=player('豆花');
  b.life.pet.breed='puff';
  for(let theme=0;theme<3;theme++){
    const msg=send(a,theme,a.post[0]),amt=b.bones;
    assert.equal(checkTeam(a,msg),'self');
    assert.equal(file(b,msg),'join');
    assert.equal(b.bones,amt);
    b=restore(b);
    assert.deepEqual(b.post[0].team.pending,{...msg.job,to:a.door});
    const reply=second(b,msg);
    assert.equal(reply.dog.name,'豆花');assert.equal(reply.dog.breed,'puff');
    assert.equal(checkTeam(b,msg),'again');
    a=restore(a);const before=a.bones;
    assert.equal(file(a,reply),'return');
    assert.equal(a.bones,before);
    assert.equal(file(a,reply),undefined);
    assert.equal(a.grow.jobs.length,0);
    for(const town of [a,b]){
      const p=town.post[0];assert.equal(p.team.rounds,theme+1);
      assert.equal(gardenStage(p,town.day,theme),1);
      assert.equal(gardenStage(p,town.day+5,theme),2);
      assert.equal(restore(town,tomorrow).post[0].team.pairs,(1<<(theme+1))-1);
    }
  }
  assert.equal(a.bones,11);assert.equal(b.bones,11);
  assert.equal(a.post[0].team.pairs,7);assert.equal(b.post[0].team.pairs,7);
});
test('links expose no original files, care, household, birthdays, IDs or wallet data and never pay out for acceptance',()=>{
  const a=player('云朵'),b=player('豆花'),c=player('豆花');
  a.life.birthday='01-09';a.life.pet.photo='SECRET';a.realFeeder='SECRET';
  const msg=send(a,2);
  const str=teamLink(a,a.grow.jobs[0]),pub=JSON.parse(Buffer.from(str.slice(6),'base64url'));
  assert.deepEqual(Object.keys(pub),['dog','tag','id','theme','pattern','reply']);
  assert.doesNotMatch(JSON.stringify(pub),/01-09|SECRET|bones|photo|account|food|life|email/);
  const forged=obj=>'#team='+Buffer.from(JSON.stringify({...pub,...obj})).toString('base64url');
  for(const entry of ['',str+'!',forged({id:'oops'}),forged({dog:{name:'<>'}}),forged({pattern:6}),forged({reply:1}),forged({theme:9}),'#team='+'a'.repeat(781)])assert.equal(parseTeam(entry),null);
  const before=structuredClone(b);
  assert.equal(act(b,{type:'teamAccept',entry:msg,away:true},now),undefined);
  assert.deepEqual(b,before);file(b,msg);
  const reply=second(b,msg);
  assert.equal(checkTeam(c,reply),'other');assert.equal(checkTeam(a,{...reply,job:{...reply.job,theme:1}}),'closed');
  assert.equal(file(a,reply),'return');
  const specific=send(a,0,a.post[0]);file(b,specific);
  const targeted=second(b,specific);
  assert.equal(checkTeam(a,{...targeted,tag:c.door}),'other');
  assert.equal(file(a,targeted),'return');
  const team=structuredClone(a.post[0].team);
  act(a,{type:'filePost',entry:{tag:b.door,dog:b.life.pet,team:{rounds:800}}},now);
  assert.deepEqual(a.post[0].team,team);
  act(a,{type:'forgetPost',entry:a.post[0]},now);
  assert.equal(a.post.length,0);
});
test('daily first wins and a permanent decoration even when the three prints span calendar days',()=>{
  const s=player('小小');
  let turn=0;
  assert.equal(win(s,{kind:'daily',hits:2,index:2}),undefined);
  assert.equal(win(s,{kind:'daily',index:9}),undefined);
  assert.equal(win(s,{kind:'daily',away:true,index:0}),undefined);
  for(let day=0;day<18;day++){
    const t=now+day*86400000,index=day%3;
    const w=win(s,{kind:'daily',index,misses:2},t);turn++;
    assert.equal(w.coins,3);assert.equal(w.perfect,false);
    assert.equal(w.prize>=0,index===2);
    assert.equal(win(s,{kind:'daily',index,turn:turn-1},t),undefined);
    assert.equal(win(s,{kind:'daily',index},t).coins,0);turn++;
    assert.equal(todayMask(s),1<<index);assert.equal(daily(s).filter(a=>a.done).length,1);
    assert.equal(s.grow.paws,(day+1)%3);
  }
  assert.equal(s.grow.keeps,63);assert.equal(s.bones,8+18*3);
});
test('both story routes echo the first act of trust and preserve the original lighthouse save',()=>{
  let s=player('小满');
  s.story.chapter=2;s.story.high=2;
  for(const route of [0,1]){
    for(let chapter=0;chapter<6;chapter++){
      const flip=(step)=>act(s,{type:'growthPage',chapter,step,choice:route},now);
      assert.equal(flip(2),undefined);
      assert.ok(flip(0));assert.equal(flip(0),undefined);
      assert.equal(flip(1),undefined);
      assert.equal(win(s,{kind:'story',chapter:chapter+1}),undefined);
      assert.ok(win(s,{kind:'story',chapter}));s=restore(s);
      assert.equal(s.grow.route,route);
      const c=chapterText(s.grow,s.life.pet.name);
      assert.doesNotMatch(JSON.stringify(c),/@/);
      if(chapter===5)assert.match(c.end,route?/背过身/:/三步/);
      assert.equal(s.grow.high,route?6:chapter+1);assert.ok(flip(2));
    }
    assert.equal(s.grow.chapter,6);
    assert.match(epilogue(s.grow),route?/叼着花/:/拖鞋/);
    if(!route)assert.ok(act(s,{type:'growthPage',step:0,chapter:6,restart:true},now));
  }
  assert.equal(s.grow.ends,3);assert.equal(s.grow.perfect,63);
  assert.equal(s.story.chapter,2);assert.equal(s.story.high,2);
  const older=fresh(now);delete older.grow;assert.deepEqual(readTown(older,now).grow,readGrowth());
  assert.equal(readGrowth({chapter:6,step:9,ends:0,runs:NaN}).chapter,0);
});
test('team gestures, sprouting flowers, new tree and ball all change the actual frame',()=>{
  const s=player('小满'),p=player('豆花');p.team={pairs:7,planted:[1,1,1]};
  const draw=(rounds,day,time=.8)=>{
    const calls=[],g={fillRect(...a){calls.push([this.fillStyle,...a]);}};
    paintPost({getContext:()=>g},s.life.pet,p.life.pet,time,null,'paw',rounds,p,day);
    return JSON.stringify(calls);
  };
  assert.notEqual(draw(0,1),draw(0,2));assert.notEqual(draw(0,2),draw(2,2));
  assert.notEqual(draw(4,2,2.4),draw(2,2,2.4));assert.notEqual(draw(4,2),draw(8,2));
  assert.deepEqual([1,2,4,8].map(bond),['玩伴','好朋友','老搭档','形影不离']);
});
test('easy watering takes exactly three deliberate taps per pattern, no clock pressure, no passive wins',()=>{
  const saved=new Map(['requestAnimationFrame','cancelAnimationFrame','setTimeout','clearTimeout'].map(k=>[k,globalThis[k]]));
  let frame,time=1,fn=null;
  globalThis.requestAnimationFrame=f=>{frame=f;return 7;};globalThis.cancelAnimationFrame=()=>{};
  globalThis.setTimeout=f=>{fn=f;return 8;};globalThis.clearTimeout=()=>{fn=null;};
  try{
    for(let i=0;i<6;i++){
      const nodes=new Map();
      for(const id of ['canvas','.dewMessage','.dewProgress','.dewGuide','.dewShake'])nodes.set(id,{textContent:'',disabled:false,addEventListener(k,f){this[k]=f;},removeEventListener(k){delete this[k];},getContext:()=>null});
      let end;const stop=mountDew({innerHTML:'',querySelector:q=>nodes.get(q)},{pattern:i,easy:true,finish:r=>end=r});
      const tick=()=>{for(let k=0;k<110;k++)frame(time+=100);};
      tick();assert.equal(fn,null);
      for(let j=1;j<=3;j++){
        nodes.get('.dewGuide').click();tick();
        assert.equal(nodes.get('.dewProgress').textContent,j+' / 3 棵');
      }
      fn();assert.equal(end.misses,0);stop();
    }
  }finally{for(const [k,v]of saved)globalThis[k]=v;}
});
