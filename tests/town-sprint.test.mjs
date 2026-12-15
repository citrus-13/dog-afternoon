import {test} from 'node:test';
import assert from 'node:assert/strict';
import {sprintGame, chargeNeeded, projection} from '../town-sprint.js';
import {goalMetres} from '../town-sprint-record.js';

const advance=(game,seconds)=>{for(let i=0;i<Math.ceil(seconds*60);i++)game.update(1/60);};
function until(game,predicate,seconds=15){
  for(let i=0;i<seconds*60&&!predicate();i++)game.update(1/60);
  assert.ok(predicate(),`timed out at ${game.state.distance} m (${game.state.mode})`);
}
function steerAhead(game){
  // Use only visible obstacle lanes, never the generator's preferred/free answer.
  // Hold the current passage until the car's rear has cleared the collision zone.
  const row=game.state.rows.find(r=>r.cars.length&&r.at-game.flow>=-1.08);
  if(!row)return;
  const open=[-1,0,1].filter(l=>!row.cars.some(c=>c.lane===l));
  assert.ok(open.length,'every traffic row leaves an open lane');
  game.steer(open.sort((a,b)=>Math.abs(a-game.state.lane)-Math.abs(b-game.state.lane))[0]);
}
function safeRun(game,distance,visit=()=>{}){
  game.start();
  while(game.state.distance<distance&&game.state.mode==='run'){
    visit(game);steerAhead(game);
    // Remove earned shields to prove steering itself works, without rescue.
    game.state.charge=0;game.update(1/60);
  }
  assert.equal(game.state.mode,'run',`level ${game.state.level} collision at ${game.state.distance} m`);
  assert.equal(game.state.dodges,0);
}
function fixture({lane=0,charge=0,rows=[]}={}){
  const events=[],game=sprintGame({level:1,signal:event=>events.push(event)});
  game.start();game.state.lane=lane;game.steer(lane);game.state.charge=charge;
  game.state.rows=rows;
  return {game,events};
}
const carRow=(at,lane=0)=>({at,cars:[{lane,type:0,paint:0,radius:.51}],passed:false,nearest:Infinity});

test('ready, start, pause and resume preserve distance and reject inactive steering',()=>{
  const events=[],game=sprintGame({signal:event=>events.push(event)});
  game.steer(1);game.step(1);advance(game,3);
  assert.equal(game.state.mode,'ready');assert.equal(game.target,0);assert.equal(game.state.distance,0);
  assert.notEqual(game.state.phase,0);
  game.start();game.start();assert.deepEqual(events,['whistle']);
  game.steer(-1);advance(game,.3);assert.ok(game.state.lane<-.9);assert.ok(game.state.distance>0);
  game.pause();const before=structuredClone(game.state),flow=game.flow,target=game.target;
  game.steer(1);game.step(1);advance(game,5);
  assert.deepEqual(game.state,before);assert.equal(game.flow,flow);assert.equal(game.target,target);
  game.start();game.update(1/60);assert.equal(game.state.mode,'run');assert.ok(game.flow>flow);
  assert.deepEqual(events,['whistle','whistle']);
});

test('continuous steering and discrete steps stay bounded and react in both directions',()=>{
  const game=sprintGame();game.start();
  game.steer(999);assert.equal(game.target,1.15);advance(game,.5);
  assert.ok(game.state.lane>1.1&&game.state.lane<=1.15);
  game.steer(-999);assert.equal(game.target,-1.15);advance(game,.6);
  assert.ok(game.state.lane< -1.1&&game.state.lane>=-1.15);
  game.step(1);assert.equal(game.target,0);game.step(1);assert.equal(game.target,1);
  game.step(1);assert.equal(game.target,1);game.step(-1);assert.equal(game.target,0);
});

test('64 daily routes per level remain steerable past the difficulty ramp without shields',()=>{
  for(const level of [0,1,2])for(let day=0;day<64;day++){
    const game=sprintGame({level,day});
    safeRun(game,1800,g=>{
      for(const row of g.state.rows){
        assert.ok(row.cars.length<=2,`blocked road: level ${level}, day ${day}`);
        assert.equal(new Set(row.cars.map(c=>c.lane)).size,row.cars.length);
        assert.ok(row.cars.every(c=>[-1,0,1].includes(c.lane)));
      }
    });
    assert.ok(game.state.passes>40,`insufficient traffic: level ${level}, day ${day}`);
  }
});

test('speed and traffic density grow with distance, and higher levels start faster',()=>{
  const initial=[],final=[];
  for(const level of [0,1,2]){
    const game=sprintGame({day:31,level}),seen=new Set(),early=[],late=[];
    initial.push(game.state.speed);let previous=game.state.speed;
    safeRun(game,2000,g=>{
      assert.ok(g.state.speed>=previous);previous=g.state.speed;
      for(const row of g.state.rows)if(row.cars.length&&!seen.has(row.at)){
        seen.add(row.at);
        if(row.at<200)early.push(row.cars.length);
        if(row.at>700)late.push(row.cars.length);
      }
    });
    final.push(game.state.speed);
    assert.ok(game.state.speed>initial[level]*1.8);
    assert.ok(late.reduce((a,b)=>a+b)/late.length>early.reduce((a,b)=>a+b)/early.length);
  }
  assert.ok(initial[0]<initial[1]&&initial[1]<initial[2]);
  assert.ok(final[0]<final[1]&&final[1]<final[2]);
  assert.equal(goalMetres,200);
});

test('the same day and level reproduce traffic and the complete steering outcome',()=>{
  for(const level of [0,1,2])for(const day of [0,1,-17,2147483647]){
    const a=sprintGame({day,level}),b=sprintGame({day,level});
    assert.deepEqual(a.state,b.state);safeRun(a,800);safeRun(b,800);
    assert.deepEqual(a.state,b.state);assert.equal(a.flow,b.flow);assert.equal(a.target,b.target);
  }
  assert.notDeepEqual(sprintGame({day:1}).state.rows,sprintGame({day:2}).state.rows);
});

test('unsteered driving hits traffic, brakes once and freezes at the end',()=>{
  for(const level of [0,1,2]){
    const events=[],game=sprintGame({level,signal:k=>events.push(k)});game.start();
    until(game,()=>game.state.mode==='bump');
    assert.equal(game.state.dodges,0);assert.equal(events.filter(k=>k==='bark').length,1);
    const distance=game.state.distance;advance(game,1);assert.equal(game.state.mode,'end');
    assert.equal(game.state.distance,distance);const before=structuredClone(game.state);
    game.start();game.steer(1);game.step(-1);advance(game,20);assert.deepEqual(game.state,before);
    assert.equal(events.filter(k=>k==='bark').length,1);
  }
});

test('a full charge rescues exactly one collision and briefly protects its escape steering',()=>{
  const row=carRow(3.4),{game,events}=fixture({charge:chargeNeeded,rows:[row]});
  game.update(1/60);
  assert.equal(game.state.mode,'run');assert.equal(game.state.dodges,1);assert.equal(game.state.charge,0);
  assert.equal(row.dodged,true);assert.equal(row.passed,true);assert.ok(game.state.glow>0);
  const escape=game.target;assert.ok(Math.abs(escape)===1);
  game.steer(0);game.step(1);assert.equal(game.target,escape);
  advance(game,.3);game.steer(0);assert.equal(game.target,0);
  assert.equal(events.filter(k=>k==='drive').length,1);assert.ok(!events.includes('bark'));
  game.state.rows=[carRow(game.flow+3.4,0)];game.state.lane=0;
  game.update(1/60);assert.equal(game.state.mode,'bump');assert.equal(game.state.dodges,1);
});

test('pickups charge once, announce readiness once, and never overfill the guard',()=>{
  const {game,events}=fixture({charge:chargeNeeded-1,rows:[{at:2.7,bonus:0,cars:[]}]});
  game.update(1/60);assert.equal(game.state.bones,1);assert.equal(game.state.charge,chargeNeeded);
  assert.equal(game.state.notice,'闪避就绪');advance(game,.1);assert.equal(game.state.bones,1);
  game.state.rows=[{at:game.flow+2.7,bonus:0,cars:[]}];game.update(1/60);
  assert.equal(game.state.bones,2);assert.equal(game.state.charge,chargeNeeded);
  assert.equal(events.filter(k=>k==='found').length,1);
});

test('close passes reward clearance, while wide passes do not and collisions never count',()=>{
  for(const [lane,close] of [[.68,1],[1,0],[.4,0]]){
    const {game}=fixture({lane,rows:[carRow(3.4)]});advance(game,1);
    if(lane===.4){assert.equal(game.state.mode,'end');assert.equal(game.state.passes,0);}
    else{assert.equal(game.state.mode,'run');assert.equal(game.state.passes,1);assert.equal(game.state.charge,close);}
    assert.equal(game.state.close,close);advance(game,.5);assert.equal(game.state.close,close);
  }
});

test('invalid inputs do nothing, long gaps are bounded, and projection stays finite on the road',()=>{
  const game=sprintGame({level:NaN,day:NaN});assert.equal(game.state.level,1);game.start();
  const before=structuredClone(game.state);
  for(const dt of [0,-1,NaN,Infinity,-Infinity,undefined])game.update(dt);
  for(const lane of [NaN,Infinity,-Infinity,undefined,'1'])game.steer(lane);
  for(const direction of [0,2,NaN,Infinity,undefined,'1'])game.step(direction);
  assert.deepEqual(game.state,before);assert.equal(game.target,0);
  game.update(1e6);assert.ok(game.state.distance>0&&game.state.distance<2);
  assert.ok(game.state.clock<=.120000001);
  for(const lane of [-1.15,0,1.15])for(const z of [0,3.35,30,154])for(const bend of [-60,0,60]){
    const point=projection(lane,z,bend,8);assert.ok(Object.values(point).every(Number.isFinite));
    assert.ok(point.scale>0&&point.scale<=1);
  }
});
