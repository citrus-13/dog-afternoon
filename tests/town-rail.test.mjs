import {test} from 'node:test';
import assert from 'node:assert/strict';
import {act,activeSpots,fresh,key,readTown} from '../town-state.js';
import {decodeSave,encodeSave} from '../town-backup.js';
import {heartMemories} from '../town-heart.js';
import {readRail,stopPage,shift,ribbon,cup} from '../town-rail.js';
import {echoGame,promiseGame} from '../town-rail-games.js';

const now=+new Date(2026,11,15,12);
function resume(s,t=now){
  const storage={getItem:k=>k===key?JSON.stringify(s):null};
  return readTown(decodeSave(encodeSave(storage,t),t).town,t);
}
const token=({rail:r})=>({turn:r.turn,stop:r.stop,route:r.route});
function move(s,id){
  switch(id){
    case 'dig':return {type:id,i:activeSpots(s)[0],turn:s.dug};
    case 'found':return {type:id,wins:s.life.seekWins,hits:3,id:stopPage(s)?.friend?.breed||'bear'};
    case 'lights':return {type:id,count:3,turn:s.story.games};
    case 'shore':return {type:id,i:0,turn:s.life.excavated};
    default:return {type:'railWin',game:id,count:3,level:0,...token(s)};
  }
}
function begin(t=now){
  const s=fresh(t);assert.ok(act(s,{type:'railStart'},t));return s;
}
test('legacy saves stay untouched until boarding and both paths survive backup after every step',()=>{
  let s=resume(fresh(now));assert.equal(s.rail,undefined);
  assert.ok(act(s,{type:'railStart'},now));
  const order=[];
  for(const path of [1,0]){
    while(s.rail.stop<9){
      const q=stopPage(s);
      order.push(q.event);
      assert.equal(s.rail.ready,false);
      if(q.event==='found'){
        assert.ok(act(s,{...move(s,'found'),id:'bear'},now));
        assert.equal(s.rail.ready,false);
      }
      const a=move(s,q.event);
      assert.ok(act(s,a,now));
      assert.ok(s.rail.ready);
      assert.equal(act(s,a,now),undefined);
      s=resume(s);
      assert.equal(s.rail.ready,true);
      const turn={type:'railTurn',...token(s)};
      if(q.i===2)assert.equal(act(s,turn,now),undefined);
      assert.equal(act(s,{...turn,path},now),q.i===8?10:2);
      const saved=structuredClone(s.rail);
      s=resume(s);assert.deepEqual(saved,s.rail);
      assert.equal(act(s,{...turn,path},now),undefined);
    }
    assert.ok(s.rail.ends&(1<<path));
    const replay={type:'railAgain',...token(s)};
    if(path){assert.ok(act(s,replay,now));assert.equal(s.rail.stop,3);}
    assert.equal(act(s,replay,now),undefined);
  }
  assert.equal(s.rail.ends,3);assert.equal(stopPage(s),null);
  assert.deepEqual(order,'echo disc skiff found disc dig echo skiff promise found echo lights disc skiff promise'.split(' '));
  assert.deepEqual(s.rail.wins,[3,3,3,2,0]);
  assert.ok(s.bonds.puff>=2&&s.bonds.corgi>=2);
  assert.equal(heartMemories(s).filter(m=>['echo','skiff','disc','promise'].includes(m.kind)).length,4);
});
test('daily errands rotate, pay once and never consume yesterday’s wins',()=>{
  for(let i=0;i<24;i++){
    const t=now+i*86400000;
    let s=begin(t);
    const jobs=shift(s);assert.equal(new Set(jobs.map(x=>x.id)).size,3);
    for(const j of jobs){
      assert.ok(act(s,move(s,j.id),t));
      assert.ok(shift(s).find(x=>x.id===j.id).done);
      s=resume(s,t);
    }
    assert.equal(s.rail.jobs,7);assert.equal(s.rail.shifts,1);
    const bones=s.bones;assert.ok(act(s,move(s,jobs[0].id),t));
    assert.equal(s.bones,bones);assert.equal(s.rail.shifts,1);
    s=resume(s,t+86400000);
    assert.ok(shift(s).every(j=>!j.done));
    assert.ok(act(s,move(s,shift(s)[0].id),t+86400000));
    assert.equal(s.rail.jobs,1);
  }
});
test('guest, invalid or mismatched rounds cannot unlock tickets',()=>{
  const s=begin(),original=structuredClone(s.rail);
  for(const overrides of [{count:2},{level:3},{game:'toString'},{turn:1},{stop:1},{route:1},{away:true}]){
    assert.equal(act(s,{...move(s,'echo'),...overrides},now),undefined);
    assert.deepEqual(s.rail,original);
  }
  assert.equal(act(s,{type:'railTurn',...token(s)},now),undefined);
  assert.ok(act(s,move(s,'disc'),now));assert.equal(s.rail.ready,false);
  assert.equal(readRail({ends:1,stop:8,route:0}).route,1);
  assert.equal(readRail({ends:3,stop:-1}).stop,9);
  assert.deepEqual(readRail({wins:['2',-1,{},Infinity]}).wins,[0,0,0,0,0]);
});
const canvas={save(){},restore(){},scale(){},fillRect(...nums){assert.ok(nums.every(Number.isFinite));}};
function tap(game,c){
  game.input('down',c.x,c.y);game.input('up',c.x,c.y);
}
test('duet masks the answer after a visual cue, replays a missed phrase and can require reverse order',()=>{
  for(let level=0;level<3;level++){
    const pet=fresh(now).life.pet,events=[];
    const game=echoGame({pet,seed:13,level,reduced:!!level,signal:k=>events.push(k)});
    game.draw(canvas);tap(game,game.controls[0]);assert.equal(game.count,0);
    function listen(){
      const sequence=[];let last='';
      for(let j=0;j<52;j++){
        game.update(.1);
        const label=game.hint.split(' · ')[1],ix=game.controls.findIndex(c=>c.label===label);
        if(ix>=0&&last!==label)sequence.push(ix);
        last=label;
      }
      assert.doesNotMatch(game.hint,/太阳|叶子|月亮/);
      return sequence;
    }
    for(let n=0;n<3;n++){
      const phrase=listen();
      assert.equal(phrase.length,2+level+(level?n:Number(n===2)));
      const answer=level===2&&n?[...phrase].reverse():phrase;
      if(n===0){
        tap(game,game.controls[(answer[0]+1)%3]);
        assert.equal(game.misses,1);assert.deepEqual(listen(),phrase);
        game.command('listen');assert.deepEqual(listen(),phrase);
      }
      for(const ix of answer){
        tap(game,game.controls[ix]);game.draw(canvas);
      }
      assert.equal(game.count,n+1);
    }
    assert.ok(game.done);tap(game,game.controls[2]);assert.equal(game.count,3);
    assert.equal(events.filter(x=>x==='found').length,1);
  }
});
test('daily cup uses identical layouts, keeps better scores and pays once across restarts',()=>{
  let s=begin();
  const board=cup(s);
  assert.deepEqual(board,cup(begin()));
  assert.equal(new Set(board.events.map(e=>e.id)).size,3);
  assert.equal(board.events.at(-1).id,'pasture');
  assert.equal(ribbon(0,0),2);assert.equal(ribbon(1,0),3);assert.equal(ribbon(2,1),3);
  const win=(e,misses=0)=>({...move(s,e.id),level:1,meet:s.day,seed:e.seed,misses});
  for(const a of [{misses:NaN},{meet:s.day+1},{seed:-1},{game:'promise'}]){
    assert.equal(act(s,{...win(board.events[0]),...a},now),undefined);
  }
  for(const e of board.events){
    const a=win(e),b=s.bones;assert.ok(act(s,a,now));
    assert.equal(act(s,a,now),undefined);
    if(e.id==='pasture')assert.equal(s.bones-b,10);
    s=resume(s);
  }
  const bones=s.bones;
  assert.ok(cup(s).won);assert.equal(cup(s).total,9);
  assert.ok(act(s,win(board.events[2],4),now));
  assert.equal(cup(s).total,9);assert.equal(s.bones,bones);
  const stale=win(board.events[0]);
  s=resume(s,now+86400000);
  assert.equal(cup(s).total,0);assert.equal(s.rail.meet.cups,1);
  assert.equal(act(s,stale,now+86400000),undefined);
  assert.equal(heartMemories(s).find(m=>m.kind==='pasture').count,1);
});
test('ticket responds to the actual body part, not idle time or a repeated held contact',()=>{
  const pet=fresh(now).life.pet,signals=[],game=promiseGame({pet,signal:k=>signals.push(k)});
  for(let i=0;i<3;i++){
    game.draw(canvas);
    for(let j=0;j<10;j++)game.update(.1);
    tap(game,{x:10,y:15});game.input('move',120,45);assert.equal(game.count,i);
    const [x,y]=[[120,45],[96,61],[142,82]][i];
    if(i<2){
      tap(game,{x,y});assert.equal(game.count,i);
      game.input('down',x,y);
      for(const d of [6,-6,6,-6])game.input('move',x+d,y);
      game.input('up',x,y);
    }else{
      tap(game,{x:98,y:82});assert.equal(game.count,2);tap(game,{x,y});
    }
    game.draw(canvas);
    if(i<2)game.command('left');
    assert.equal(game.count,i+1);
  }
  assert.ok(game.done);assert.deepEqual(signals,['stroke','brush','found']);
});
