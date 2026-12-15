import {test} from 'node:test';
import assert from 'node:assert/strict';
import {pierBoard,pierMove,pierReplay,pierSolve,pierWon} from '../town-pier.js';
import {pierCoach,pierMarkup,pierObjective} from '../town-pier-ui.js';

test('opening guidance teaches the switch, crossing and finish with exact legal targets',()=>{
  const b=pierBoard(),names=['花花','阿松'];
  let s=pierReplay(b,[]);
  const swap=pierCoach(b,s,{active:0,names});
  assert.equal(swap.switching,true);assert.equal(swap.hint.to,s.dogs[1]);
  assert.match(swap.text,/先点框里的◆ 阿松换手/);
  const hold=pierCoach(b,s,{active:1,names});
  assert.equal(hold.to,19);assert.match(hold.text,/① 压住太阳/);
  s=pierMove(b,s,hold.cmd);
  const crossing=pierCoach(b,s,{active:0,names});
  assert.equal(crossing.to,14);assert.match(crossing.text,/② 同伴过桥/);
  s=pierReplay(b,[4,1,1,1]);
  const finish=pierCoach(b,s,{active:1,names});
  assert.match(finish.text,/③ 一起到旗/);assert.equal(finish.to,25);
  s=pierReplay(b,[4,1,1,1,6,5]);
  assert.equal(pierCoach(b,s),null);
});

test('all reachable first-level positions, variants and wrong-dog selections get recoverable advice',()=>{
  for(let variant=0;variant<8;variant++){
    const b=pierBoard(0,variant),queue=[pierReplay(b,[])],seen=new Set();
    for(const s of queue){
      const key=JSON.stringify(s);if(seen.has(key))continue;seen.add(key);
      if(pierWon(b,s))continue;
      const before=structuredClone(s);
      for(const active of [0,1]){
        const guide=pierCoach(b,s,{active});
        if(guide.cmd===null){assert.match(guide.text,/撤步/);continue;}
        const next=pierMove(b,s,guide.cmd),dog=guide.cmd>>2;
        assert.ok(next);assert.ok(pierSolve(b,next));
        assert.equal(guide.to,next.dogs[dog]);
        assert.equal(guide.hint.to,active===dog?guide.to:s.dogs[dog]);
        assert.equal(guide.switching,active!==dog);
      }
      assert.deepEqual(s,before,'asking for help never moves a dog');
      for(let cmd=0;cmd<8;cmd++){const next=pierMove(b,s,cmd);if(next)queue.push(next);}
    }
    assert.ok(seen.size>10);
  }
});

test('star detours, resume and undo derive guidance from state instead of a fixed step',()=>{
  const b=pierBoard(),path=pierSolve(b,pierReplay(b,[]),true);
  for(let n=0;n<path.length;n++){
    const moves=path.slice(0,n),s=pierReplay(b,moves),resume=pierReplay(b,[...moves]);
    assert.deepEqual(pierCoach(b,s),pierCoach(b,resume));
    if(n){
      const undo=pierReplay(b,moves.slice(0,-1));
      assert.deepEqual(pierCoach(b,undo),pierCoach(b,pierReplay(b,path.slice(0,n-1))));
    }
    const guide=pierCoach(b,s),next=pierMove(b,s,guide.cmd);
    assert.ok(pierSolve(b,next));
    if(s.star)assert.equal(next.star,true);
  }
});

test('coaching stops after first clear; every board keeps an optional single-step hint',()=>{
  for(let level=0;level<12;level++){
    const b=pierBoard(level),s=pierReplay(b,[]);
    assert.equal(pierCoach(b,s,{cleared:true}),null);
    if(level)assert.equal(pierCoach(b,s),null);
    const guide=pierCoach(b,s,{cleared:true,requested:true});
    assert.ok(pierMove(b,s,guide.cmd));
    assert.equal(guide.cmd,pierSolve(b,s)[0]);
  }
});

test('the compact status retains a visible objective and existing controls',()=>{
  const markup=pierMarkup({kind:'practice'});
  assert.ok(markup.includes(pierObjective));
  for(const key of ['0','1','undo','reset','hint'])assert.ok(markup.includes('data-pier="'+key+'"'));
  assert.match(markup,/data-pier-guide role="status" aria-live="polite"/);
});
