import {test} from 'node:test';
import assert from 'node:assert/strict';
import {planHerd} from '../town-herding.js';

const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function segmentGap(a,b,c){
  const dx=b.x-a.x,dy=b.y-a.y;
  const t=Math.max(0,Math.min(1,((c.x-a.x)*dx+(c.y-a.y)*dy)/(dx*dx+dy*dy||1)));
  return Math.hypot(a.x+dx*t-c.x,a.y+dy*t-c.y);
}
function start(level,seed){
  const flip=seed%2===1,dy=(Math.floor(seed/2)-1)*6,y=v=>flip?244-v:v;
  const groups=[[[89,77],[105,122],[77,151]],[[72,74],[93,118],[63,164]],[[86,70],[61,108],[121,178]]];
  const bales=level===0?[]:[{x:128,y:y(117+dy),r:12}];
  if(level===2)bales.push({x:78,y:y(152+dy),r:11});
  return {dog:{x:26,y:y(158)},sheep:groups[level].map(([x,v],id)=>({id,x,y:y(v+dy)})),
    bales,gate:{y:y([119,94,83][level]+dy),half:[41,32,24][level]}};
}
function safe(state,plan){
  assert.ok(plan);
  assert.deepEqual(plan.path.at(-1),plan.stand);
  const sheep=state.sheep.find(s=>s.id===plan.id);
  assert.ok(distance(plan.stand,sheep)>=29-1e-7&&distance(plan.stand,sheep)<=34+1e-7);
  for(const p of [...plan.path,plan.push]){
    assert.ok(p.x>=10&&p.x<=186&&p.y>=42&&p.y<=201);
    for(const b of state.bales)assert.ok(distance(p,b)>=b.r+7-1e-7);
  }
  let previous=state.dog;
  for(const p of plan.path){
    for(const b of state.bales)assert.ok(segmentGap(previous,p,b)>=b.r+7-1e-7);
    previous=p;
  }
}

test('all 18 starts, flank choices and learned skills produce legal deterministic plans',()=>{
  for(let level=0;level<3;level++)for(let seed=0;seed<6;seed++)
    for(let skill=0;skill<3;skill++)for(const flank of [-1,0,1]){
      const state=start(level,seed),before=structuredClone(state);
      const plan=planHerd(state,{flank,skill});
      safe(state,plan);
      assert.deepEqual(planHerd(state,{flank,skill}),plan);
      assert.deepEqual(state,before);
    }
});
test('an explicit id including zero wins; home sheep are ignored and empty fields return null',()=>{
  const state=start(1,0);
  for(const s of state.sheep){
    assert.equal(planHerd(state,{target:s.id}).id,s.id);
    assert.equal(planHerd(state,{target:s}).id,s.id);
  }
  state.sheep[0].home=true;
  assert.notEqual(planHerd(state,{target:0}).id,0);
  state.sheep.forEach(s=>s.home=true);
  assert.equal(planHerd(state),null);
  assert.equal(planHerd({dog:{x:20,y:90},sheep:[]}),null);
});
test('approach goes around a sheep, honors both flanks, and ends behind it',()=>{
  const state={dog:{x:165,y:120},sheep:[{id:0,x:100,y:120}],bales:[],gate:{y:120}};
  for(const flank of [-1,1]){
    const plan=planHerd(state,{flank});safe(state,plan);
    assert.ok(plan.stand.x<100);
    assert.ok(plan.push.x>100);
    assert.ok(plan.path.some(p=>flank*(p.y-120)>20));
    let previous=state.dog;
    for(const p of plan.path){
      assert.ok(segmentGap(previous,p,state.sheep[0])>=29);
      previous=p;
    }
  }
});
test('a dog already inside a flight zone leaves without moving closer to that sheep',()=>{
  const state={dog:{x:116,y:120},sheep:[{id:0,x:100,y:120}],bales:[],gate:{y:120}};
  const plan=planHerd(state);safe(state,plan);
  assert.ok(segmentGap(state.dog,plan.path[0],state.sheep[0])>=16-1e-7);
});
test('automatic selection favors a separated sheep farther from the gate',()=>{
  const state={dog:{x:20,y:150},sheep:[{id:0,x:144,y:116},{id:1,x:140,y:136},{id:2,x:62,y:70}],bales:[],gate:{y:120}};
  assert.equal(planHerd(state).id,2);
});
test('bale-blocked rear positions and fence-adjacent sheep remain legal',()=>{
  for(const state of [
    {dog:{x:25,y:175},sheep:[{id:0,x:132,y:120}],bales:[{x:100,y:120,r:12}],gate:{y:120}},
    {dog:{x:100,y:120},sheep:[{id:0,x:14,y:44}],bales:[],gate:{y:120}},
    {dog:{x:20,y:100},sheep:[{id:0,x:184,y:198}],bales:[{x:128,y:111,r:12}],gate:{y:80}}
  ])safe(state,planHerd(state));
});
