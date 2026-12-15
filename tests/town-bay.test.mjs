import {test} from 'node:test';
import assert from 'node:assert/strict';
import {act,fresh,key,readTown} from '../town-state.js';
import {mission,duty,quietEnding,readBay} from '../town-bay.js';
import {pierSolve,pierReplay} from '../town-pier.js';
import {memoryKey} from '../town-bond.js';
import {encodeSave,decodeSave} from '../town-backup.js';

const now=+new Date(2026,11,15,10),DAY=86400000;
const perform=(s,type,extra={},t=now)=>act(s,{type,...extra},t);
const context=s=>({path:s.story.bay.path,owner:memoryKey(s.life),turn:s.story.bay.turn});
function restore(s,t=now){
  const text=encodeSave({getItem:k=>k===key?JSON.stringify(s):null},t);
  return readTown(decodeSave(text,t).town,t);
}
function proof(s,kind='first',index=0){
  const m=mission(s,kind,index);assert.ok(m,`${kind} mission exists`);
  const moves=pierSolve(m.board,{dogs:m.board.starts,star:false},true);assert.ok(moves);
  return {type:'pierMove',kind,index:m.index,id:m.id,owner:m.owner,turn:m.turn,moves};
}
function solve(s,kind='first',index=0,t=now){
  const a=proof(s,kind,index),result=act(s,a,t);assert.equal(result?.won,true);
  const bones=s.bones;assert.equal(act(s,a,t),undefined);assert.equal(s.bones,bones,'stale completion never pays twice');
  return result;
}
function turn(s,route=s.story.route){
  assert.equal(perform(s,'storyTurn',{chapter:s.story.chapter,route}),true);
}
function journey(route=0,stopAtSix=false){
  const s=fresh(now);
  solve(s);assert.equal(s.story.ready,true);turn(s,route);
  perform(s,'found',{id:route?'puff':'corgi',hits:3,wins:s.life.seekWins});assert.equal(s.story.ready,false);
  perform(s,'found',{id:route?'corgi':'puff',hits:3,wins:s.life.seekWins});assert.equal(s.story.ready,true);turn(s);
  const bridge=mission(s,'first');assert.equal(bridge.index,1);assert.equal(bridge.variant,route);
  solve(s);turn(s);
  if(route){
    assert.equal(perform(s,'railStart'),true);
    const sprint={owner:memoryKey(s.life),day:s.day,level:0};
    assert.equal(perform(s,'sprint',{...sprint,metres:79}),true);assert.equal(s.story.ready,false);
    assert.equal(perform(s,'sprint',{...sprint,metres:80}),true);assert.equal(s.story.ready,true);
  }else{assert.equal(perform(s,'race',{hits:0}),true);assert.equal(s.story.ready,true);}
  turn(s);
  assert.equal(perform(s,'lights',{turn:s.story.games,count:2}),undefined);assert.equal(s.story.ready,false);
  assert.equal(perform(s,'lights',{turn:s.story.games,count:3}),true);turn(s);
  assert.equal(perform(s,'learn',{gesture:'paw'}),true);turn(s);
  assert.equal(s.story.chapter,6);
  if(!stopAtSix)solve(s);
  return s;
}

for(const route of [0,1])test(`normal reducer completes first journey route ${route} through three pier missions`,()=>{
  let s=journey(route);assert.equal(s.story.chapter,7);assert.equal(s.story.endings,1<<route);
  assert.equal(s.story.bells,0);assert.equal(s.story.bay.stars&7,7);
  assert.ok(s.story.bay.best.slice(0,3).every(n=>n>0));assert.equal(mission(s,'first'),undefined);
  s=restore(s);assert.equal(s.story.endings,1<<route);assert.equal(s.story.bay.path,'');
  assert.equal(s.story.bay.plan,-1);assert.equal(duty(s),null);
});

function activity(s){
  const q=duty(s);assert.ok(q);
  if(q.event==='pier')return solve(s,'keeper');
  if(q.event==='found')return perform(s,'found',{id:'bear',hits:3,wins:s.life.seekWins});
  if(q.event==='race')return perform(s,'race',{hits:2});
  if(q.event==='lights')return perform(s,'lights',{turn:s.story.games,count:3});
  return perform(s,'learn',{gesture:q.event});
}
for(const path of ['000000','111111','010101','101010'])test(`six keeper chapters survive save and reply transitions for ${path}`,()=>{
  let s=journey();
  for(let n=0;n<6;n++){
    const choice=Number(path[n]),plan={type:'bayPlan',...context(s),choice};
    assert.equal(act(s,plan,now),true);assert.equal(act(s,plan,now),undefined);
    assert.equal(s.story.bay.path,path.slice(0,n));assert.equal(s.story.bay.reply,false);
    assert.equal(s.story.bay.plan,choice);
    s=restore(s);assert.equal(s.story.bay.plan,choice,'unplayed choice persists');
    if(n===1&&!choice){
      perform(s,'found',{id:'puff',hits:3,wins:s.life.seekWins});
      assert.equal(s.story.bay.path,path.slice(0,n),'wrong friend cannot deliver the letter');
    }
    if(n===2||n===4){
      const m=mission(s,'keeper');assert.equal(m.pal,3);
      assert.equal(m.index,(n===2?3:5)+choice);
      assert.equal(m.variant,Number(path[0])+2*Number(path[1])+(n===4&&path[3]==='0'?4:0));
    }
    const before=s.bones,result=activity(s),reward=n===5?10:3;
    assert.ok(result);assert.equal(s.story.bay.path,path.slice(0,n+1));
    assert.equal(s.story.bay.reply,true);assert.equal(s.story.bay.plan,-1);
    assert.equal(s.bones-before,reward+(n===2||n===4?2:0));
    s=restore(s);assert.equal(s.story.bay.reply,true,'reply remains open after import');
    assert.equal(perform(s,'bayPlan',{...context(s),choice:1-choice}),undefined);
    const next={type:'bayNext',...context(s)};assert.equal(act(s,next,now),true);assert.equal(act(s,next,now),undefined);
    assert.equal(s.story.bay.reply,false);
  }
  assert.equal(duty(s),null);assert.equal(mission(s,'keeper'),undefined);
  assert.equal(perform(s,'bayPlan',{...context(s),choice:0}),undefined);
  assert.equal(quietEnding(s.story.bay.path),path==='000000'||path==='101010');
});

test('draft trace survives actual export/import, rejects stale completion and resumes the same board',()=>{
  let s=fresh(now);const a=proof(s),prefix=a.moves.slice(0,3),before=s.bones;
  assert.deepEqual(act(s,{...a,moves:prefix},now),{won:false});
  assert.equal(s.bones,before);assert.equal(s.story.ready,false);
  assert.equal(act(s,a,now),undefined,'old dialog has the previous turn');
  s=restore(s);const m=mission(s,'first');assert.deepEqual(m.moves,prefix);assert.equal(m.id,a.id);
  assert.deepEqual(pierReplay(m.board,m.moves),pierReplay(m.board,prefix));
  const result=act(s,{...a,turn:m.turn},now);assert.equal(result.won,true);assert.equal(result.bonus,2);
  assert.equal(s.story.bay.draft,null);assert.equal(s.story.ready,true);
  assert.equal(restore(s).story.bay.draft,null);
});

test('daily rewards are once per local day; practice improves records and stars only once',()=>{
  let s=fresh(now);const a=proof(s,'practice',0),longer={...a,moves:[4,6,...a.moves]};
  const first=act(s,longer,now);assert.equal(first.won,true);assert.equal(first.bonus,2);assert.equal(first.best,longer.moves.length);
  const better=solve(s,'practice',0);assert.equal(better.record,true);assert.equal(better.best,a.moves.length);assert.equal(better.bonus,0);
  assert.equal(solve(s,'practice',0).bonus,0);assert.equal(s.story.chapter,0);assert.equal(s.story.ready,false);
  const old=proof(s,'daily'),daily=act(s,old,now);assert.equal(daily.daily,true);
  assert.equal(daily.bonus,4+(daily.firstStar?2:0));assert.equal(s.story.bay.days,1);assert.equal(s.story.bay.stamp,s.day);
  const repeat=solve(s,'daily');assert.equal(repeat.daily,false);assert.equal(repeat.bonus,0);
  s=restore(s,now+DAY);
  assert.equal(act(s,{...old,turn:s.story.bay.turn},now+DAY),undefined,'yesterday board cannot claim today reward');
  const next=solve(s,'daily',0,now+DAY);assert.equal(next.daily,true);assert.equal(s.story.bay.days,2);
});

test('invalid move proofs, wrong identity, away play and stale plans never advance or award',()=>{
  const s=fresh(now),a=proof(s);
  for(const extra of [{id:a.id+'x'},{owner:'00000000'},{turn:a.turn+1},{away:true},{kind:'keeper'},
    {moves:['1']},{moves:[8]},{moves:[NaN]},{moves:Array(2)},{moves:Array(201).fill(0)},{moves:[...a.moves,0]}]){
    const before=structuredClone(s);assert.equal(act(s,{...a,...extra},now),undefined);assert.deepEqual(s,before);
  }
  assert.deepEqual(act(s,{...a,moves:[],won:true,stars:4095,score:999},now),{won:false});
  assert.equal(s.story.ready,false);assert.equal(s.story.bay.stars,0);assert.equal(s.bones,8);
  assert.equal(perform(s,'bayPlan',{...context(s),choice:0}),undefined,'keeper story is locked before rescue');
  const unlocked=journey(),old={type:'bayPlan',...context(unlocked),choice:0};
  assert.equal(act(unlocked,old,now),true);
  assert.equal(perform(unlocked,'bayPlan',{...context(unlocked),choice:1}),true);
  assert.equal(act(unlocked,old,now),undefined);assert.equal(unlocked.story.bay.plan,1);
  perform(unlocked,'learn',{gesture:'nap'});assert.equal(unlocked.story.bay.path,'');
  perform(unlocked,'learn',{gesture:'ball'});assert.equal(unlocked.story.bay.path,'1');
});

for(const lit of [0,1,2])test(`old save with ${lit} lit lamps completes all remaining lamps from a valid crossing`,()=>{
  let s=journey(0,true);
  for(let step=0;step<lit;step++)assert.equal(perform(s,'bell',{chapter:6,step}),true);
  s=restore(s);assert.equal(s.story.bells,lit);const before=s.bones;
  const result=solve(s);assert.equal(result.bonus,14);assert.equal(s.bones-before,14);
  assert.equal(s.story.chapter,7);assert.equal(s.story.bells,0);assert.equal(s.story.endings,1);
  assert.equal(perform(s,'bell',{chapter:6,step:lit}),undefined);
});

test('import sanitizes malformed keeper history and unfinished traces',()=>{
  const clean=readBay(undefined,true);
  for(const path of ['0000000','x','0\n'])assert.equal(readBay({path},true).path,'');
  for(const draft of [{id:'practice:0:0::abcd1234',moves:'1\n'},{id:'practice:0:0::abcd1234\n',moves:'1'},
    {id:'practice:0:0::abcd1234',moves:'8'},{id:'practice:0:0::abcd1234',moves:'1'.repeat(200)}])assert.equal(readBay({draft},true).draft,null);
  assert.deepEqual(readBay({path:'01',plan:1,reply:true},false).path,'');
  assert.equal(readBay({stars:4095},true).stars,0,'stars require a completed score');
  assert.equal(clean.plan,-1);assert.equal(clean.draft,null);
});

import {letterPage} from '../town-letters.js';
import {routeTo} from '../town-pier-ui.js';
import {pierBoard,pierMove,pierWon} from '../town-pier.js';
test('both endings stay in the album and repeating a route cannot farm chapter rewards',()=>{
  let s=journey();
  for(const path of ['000000','000000','111111']){
    if(s.story.bay.path){
      const again={type:'bayAgain',...context(s)};
      assert.ok(act(s,again,now));assert.equal(act(s,again,now),undefined);
      s=restore(s);assert.equal(s.story.bay.endings[0],'000000');
    }
    const before=s.bones,repeat=s.story.bay.endings.includes(path);
    for(const choice of path){
      const card=letterPage(s);
      assert.match(card.body,/bayPlan:0/);assert.match(card.body,/bayPlan:1/);
      assert.ok(perform(s,'bayPlan',{...card.receipt,choice:Number(choice)}));
      assert.ok(activity(s));
      const reply=letterPage(s);assert.match(reply.body,/bayNext/);
      assert.ok(perform(s,'bayNext',reply.receipt));s=restore(s);
    }
    if(repeat)assert.equal(s.bones,before);
    assert.match(letterPage(s).body,/keeperVisit/);
  }
  assert.deepEqual(s.story.bay.endings,['000000','111111']);
  assert.match(letterPage(s,'souvenir',0).body,/蓝毯/);
  assert.match(letterPage(s,'souvenir',1).body,/铜铃/);
  assert.doesNotMatch(letterPage(s).body,/bayAgain/);
});
test('single-dog taps can reproduce every star solution one step at a time',()=>{
  for(let n=0;n<12;n++)for(let v=0;v<8;v++){
    const b=pierBoard(n,v);
    let s={dogs:b.starts,star:false};
    for(const cmd of pierSolve(b,s,true)){
      const next=pierMove(b,s,cmd),dog=cmd>>2;
      assert.deepEqual(routeTo(b,s,dog,next.dogs[dog]),[cmd]);
      assert.equal(routeTo(b,s,dog,s.dogs[1-dog]),null);
      s=next;
    }
    assert.ok(pierWon(b,s)&&s.star);
  }
});
test('opening, last lamp and picture book stay navigable and escape dog names',()=>{
  const s=fresh(now);
  assert.match(letterPage(s).body,/pier:first/);
  s.story.chapter=6;
  assert.match(letterPage(s).body,/pier:first/);
  assert.doesNotMatch(letterPage(s).body,/data-action="bell/);
  const old=journey();old.life.pet.name='<img>';
  assert.match(letterPage(old).body,/&lt;img&gt;/);
  assert.match(letterPage(old,'archive').body,/小满回家/);
  assert.match(letterPage(old,'post').body,/明信片/);
  assert.equal((letterPage(old,'bayMap').body.match(/data-action="pier:\d+"/g)||[]).length,12);
});
