import {test} from 'node:test';
import assert from 'node:assert/strict';
import {discGame} from '../town-disc.js';

const advance=(game,seconds,step=.01)=>{for(let left=seconds;left>1e-8;left-=step)game.update(Math.min(left,step));};
const tap=(game,p)=>{assert.ok(p,'a visible control or canvas coordinate is required');game.input('down',p.x,p.y);game.input('up',p.x,p.y);};
function until(game,condition,limit=5){
  for(let t=0;t<limit;t+=.01){if(condition())return t;game.update(.01);}
  assert.ok(condition(),`timed out: ${game.hint}`);return limit;
}
function render(game){
  const output=[];
  const g=new Proxy({fillRect(...v){
    assert.ok(v.every(Number.isFinite),'all painted pixels are finite');
    assert.ok(v.every(Number.isInteger),'the scene stays on the pixel grid');
    assert.ok(v[2]>=0&&v[3]>=0,'pixel widths and heights are nonnegative');
    assert.ok(v[0]>-32&&v[0]<272&&v[1]>-32&&v[1]<184,'finite input cannot send the scene offscreen');
    output.push([this.fillStyle,...v]);
  }},{get:(o,k)=>k in o?o[k]:()=>{}});
  game.draw(g);return output;
}
const pixels=game=>JSON.stringify(render(game));
function goldLane(game){
  // Read the visible gold ring, without a debug state or a solution getter.
  const row=render(game).find(p=>p[0]==='#ffe099');
  assert.ok(row,'each attempt shows a preferred landing area');
  const x=row[1]+(row[3]-1)/2;
  return x<135?'左':x>180?'右':'中';
}
function aimControl(game){
  const controls=game.controls;
  assert.equal(controls.length,3);
  for(const c of controls){assert.ok(c.label);assert.ok(c.x>=0&&c.x<=240&&c.y>=0&&c.y<=152);}
  return controls.find(c=>c.label===`抛向${goldLane(game)}圈`);
}
const waitReady=game=>until(game,()=>game.done||game.controls.length===3);
function catchOne(game,{canvas=false}={}){
  const before=game.count;
  tap(game,aimControl(game));
  assert.equal(game.count,before,'throwing alone cannot score');
  until(game,()=>game.hint.startsWith('靠近了'));
  advance(game,.12);
  tap(game,canvas?{x:210,y:62}:game.controls[0]);
  assert.match(game.hint,/起跳啦/);
  assert.equal(game.count,before,'a commanded jump must still meet the disc');
  until(game,()=>game.count===before+1);
  assert.match(game.hint,/落地/,'a catch has a landing phase before the next throw');
  assert.equal(game.done,false,'even the final catch lands before completion');
  waitReady(game);
}

test('all levels need a chosen lane and a separately timed jump for each of three catches',()=>{
  for(const level of [0,1,2])for(const reduced of [false,true]){
    const events=[],game=discGame({level,reduced,seed:314,signal:k=>events.push(k)});
    assert.equal(game.count,0);assert.equal(game.misses,0);assert.equal(game.done,false);
    advance(game,30);assert.equal(game.count,0);assert.equal(game.misses,0);
    const lanes=[];
    for(let i=0;i<3;i++){
      lanes.push(goldLane(game));catchOne(game,{canvas:i===1});
      assert.equal(game.count,i+1);assert.equal(game.misses,0);pixels(game);
    }
    assert.equal(new Set(lanes).size,3,'the dog chooses a different runway every round');
    assert.equal(game.done,true);assert.match(game.hint,/三次/);assert.deepEqual(game.controls,[]);
    tap(game,{x:120,y:73});advance(game,30);assert.equal(game.count,3);assert.equal(game.misses,0);
    assert.deepEqual(events,['sniff','paw','sniff','paw','sniff','found']);
  }
});

test('native 240 by 152 drag coordinates and a later canvas tap can finish every difficulty',()=>{
  // Seed 314 presents right, left, then middle. These are native pixel aim
  // fixtures, including an upwind correction; this test never reads controls.
  const fixtures=[
    {points:[[200,106],[116,125],[159,116]],jumps:[1.75,1.65,1.6]},
    {points:[[197,106],[120,125],[161,116]],jumps:[1.55,1.45,1.4]},
    {points:[[195,106],[125,125],[162,116]],jumps:[1.35,1.27,1.2]},
  ];
  for(const level of [0,1,2])for(const reduced of [false,true]){
    const game=discGame({level,seed:314,reduced});
    for(let i=0;i<3;i++){
      const [x,y]=fixtures[level].points[i];
      game.input('down',90,131);assert.match(game.hint,/白圈是落点/);
      game.input('move',x,y);assert.match(game.hint,/落点进圈了/);pixels(game);
      advance(game,.8);assert.equal(game.count,i);assert.equal(game.misses,0);
      game.input('up',x,y);advance(game,fixtures[level].jumps[i]);
      assert.match(game.hint,/靠近了/);tap(game,{x:210,y:62});
      until(game,()=>game.count===i+1);advance(game,1.5);
      assert.equal(game.count,i+1);assert.equal(game.misses,0);
    }
    assert.equal(game.done,true);
  }
});

test('off-lane throws, early jumps, late jumps and absent jumps fail once with distinct explanations',()=>{
  for(const level of [0,1,2]){
    const signals=[],game=discGame({level,seed:17,signal:k=>signals.push(k)});
    const firstLane=goldLane(game);
    tap(game,aimControl(game));advance(game,.1);tap(game,{x:120,y:73});
    assert.match(game.hint,/跳早了/);
    for(let i=0;i<100;i++){advance(game,.02);tap(game,{x:120,y:73});}
    until(game,()=>game.misses===1);waitReady(game);
    assert.equal(game.count,0);assert.match(game.hint,/跳早了/);
    assert.notEqual(goldLane(game),firstLane,'a missed attempt also moves the runway');

    tap(game,aimControl(game));until(game,()=>game.hint.startsWith('靠近了'));
    until(game,()=>game.hint.startsWith('错过起跳'));
    tap(game,{x:120,y:73});assert.match(game.hint,/跳晚了/);
    until(game,()=>game.misses===2);waitReady(game);
    assert.match(game.hint,/跳晚了/);assert.equal(game.count,0);

    tap(game,aimControl(game));until(game,()=>game.misses===3);waitReady(game);
    assert.match(game.hint,/错过起跳/);assert.equal(game.count,0);

    const right=aimControl(game),wrong=game.controls.find(c=>c.label!==right.label);
    tap(game,wrong);assert.match(game.hint,/投偏了/);
    advance(game,1.3);tap(game,{x:120,y:73});
    until(game,()=>game.misses===4);waitReady(game);
    assert.match(game.hint,/投偏了/);assert.equal(game.count,0);
    assert.equal(signals.filter(k=>k==='brush').length,4);
    assert.ok(Number.isInteger(game.misses)&&game.misses>=0);
    catchOne(game);assert.equal(game.count,1);assert.equal(game.misses,4);
  }
});

test('misses preserve earned catches and automatically recover without a restart button',()=>{
  for(const level of [0,1,2]){
    const game=discGame({level,seed:42});catchOne(game);assert.equal(game.count,1);
    const right=aimControl(game);tap(game,game.controls.find(c=>c.label!==right.label));
    until(game,()=>game.misses===1);assert.equal(game.count,1);waitReady(game);
    catchOne(game);assert.equal(game.count,2);
    tap(game,aimControl(game));tap(game,{x:120,y:73});
    until(game,()=>game.misses===2);assert.equal(game.count,2);waitReady(game);
    advance(game,45);assert.equal(game.count,2);assert.equal(game.misses,2);
    catchOne(game);assert.equal(game.done,true);assert.equal(game.count,3);assert.equal(game.misses,2);
  }
});

test('the jump has a real take-off and landing window, with progressively less timing tolerance',()=>{
  const windows=[
    {level:0,early:1.47,first:1.49,last:2.03,late:2.05},
    {level:1,early:1.30,first:1.32,last:1.76,late:1.78},
    {level:2,early:1.16,first:1.17,last:1.55,late:1.56},
  ];
  let previousWidth=Infinity;
  for(const w of windows){
    assert.ok(w.last-w.first<previousWidth);previousWidth=w.last-w.first;
    for(const name of ['early','first','last','late']){
      const game=discGame({level:w.level,seed:314});tap(game,aimControl(game));
      advance(game,w[name]);tap(game,{x:210,y:62});advance(game,2.5);
      const success=name==='first'||name==='last';
      assert.equal(game.count,success?1:0,`${w.level}: ${name}`);
      assert.equal(game.misses,success?0:1,`${w.level}: ${name}`);
    }
  }
});

test('rapidly repeating one control or one canvas point never completes a game',()=>{
  for(const level of [0,1,2])for(const index of [0,1,2]){
    const game=discGame({level,seed:2});
    for(let i=0;i<600;i++){
      const control=game.controls[index];if(control)tap(game,control);
      game.update(.05);
    }
    assert.equal(game.count,0);assert.equal(game.done,false);assert.ok(game.misses>0);
  }
  for(const level of [0,1,2]){
    const game=discGame({level,seed:314});
    for(let i=0;i<500;i++){tap(game,{x:195,y:106});game.update(.05);}
    assert.equal(game.count,0);assert.equal(game.done,false);assert.ok(game.misses>0);
  }
});

test('standard and expert players read the gold ring; two consecutive misses enable a direction hint',()=>{
  for(const level of [0,1,2]){
    const game=discGame({level,seed:314});
    if(level===0)assert.match(game.hint,/右侧金圈/);
    else assert.doesNotMatch(game.hint,/[左右]侧金圈|中间金圈/);
    for(let i=0;i<2;i++){
      tap(game,aimControl(game));until(game,()=>game.misses===i+1);waitReady(game);
    }
    assert.match(game.hint,/[左右]侧金圈|中间金圈/);
    catchOne(game);
    if(level>0)assert.doesNotMatch(game.hint,/[左右]侧金圈|中间金圈/,'one successful catch removes the extra direction hint');
  }
});

test('wind visibly moves a dragged landing marker, and an uncompensated hard throw can miss',()=>{
  const game=discGame({level:2,seed:100});
  assert.equal(goldLane(game),'中');
  game.input('down',158,116);assert.match(game.hint,/风向右.*白圈是落点/);
  const preview=render(game).find(p=>p[0]==='#fff6dc');
  assert.ok(preview[1]+(preview[3]-1)/2>168,'wind shifts the white landing circle to the right');
  game.input('up',158,116);advance(game,1.35);tap(game,{x:210,y:62});
  until(game,()=>game.misses===1);assert.equal(game.count,0);assert.match(game.hint,/投偏了/);
  waitReady(game);catchOne(game);assert.equal(game.count,1);assert.equal(game.misses,1);
});

test('cancelled gestures, malformed input, unsupported events and large time gaps cannot create catches',()=>{
  const game=discGame({reduced:true});
  game.input('move',150,115);game.input('up',150,115);
  game.input('down',NaN,115);game.input('up',150,115);
  game.input('down',150,115);game.input('cancel');game.input('up',150,115);
  game.input('down',150,115);game.input('up',Infinity,115);game.input('up',150,115);
  game.input('wheel',150,115);advance(game,20);
  assert.equal(game.count,0);assert.equal(game.misses,0);assert.equal(game.controls.length,3);
  const before=pixels(game);for(const dt of [0,-1,NaN,Infinity,-Infinity,undefined])game.update(dt);assert.equal(pixels(game),before);
  tap(game,aimControl(game));game.update(1000);
  assert.equal(game.count,0);assert.equal(game.misses,0);assert.match(game.hint,/先别跳/);
  game.input('up',120,73);advance(game,3.8);
  assert.equal(game.count,0);assert.equal(game.misses,1,'an up event alone cannot command a jump');
});

test('the player coat, boundary aims, all recovery phases and completion render finite native pixels',()=>{
  for(const level of [0,1,2])for(const reduced of [false,true]){
    const game=discGame({level,reduced,pet:{breed:'puff',colors:['#927254','#715135','#eacab1']},scarf:'hana',seed:18});
    assert.match(pixels(game),/#927254/);
    for(const p of [{x:-Number.MAX_VALUE,y:Number.MAX_VALUE},{x:Number.MAX_VALUE,y:-Number.MAX_VALUE}]){
      game.input('down',p.x,p.y);game.input('move',p.x,p.y);pixels(game);game.input('up',p.x,p.y);
      for(let i=0;i<45;i++){game.update(.1);pixels(game);}
      assert.equal(game.controls.length,3);assert.equal(game.count,0);
    }
    assert.equal(game.misses,2);
    for(let i=0;i<3;i++){
      tap(game,aimControl(game));until(game,()=>game.hint.startsWith('靠近了'));
      tap(game,{x:120,y:73});
      for(let j=0;j<25;j++){game.update(.1);pixels(game);}
      assert.equal(game.count,i+1);
    }
    assert.equal(game.done,true);assert.match(pixels(game),/#927254/);
  }
});

test('seeded wind and input sequences are deterministic, controls are fresh, and reduced idle stays still',()=>{
  const a=discGame({seed:43,level:2,reduced:true}),b=discGame({seed:43,level:2,reduced:true});
  assert.equal(pixels(a),pixels(b));assert.notEqual(pixels(a),pixels(discGame({seed:44,level:2,reduced:true})));
  assert.notEqual(pixels(a),pixels(discGame({seed:43,level:0,reduced:true})));
  const initial=pixels(a);advance(a,10);assert.equal(pixels(a),initial);assert.equal(a.misses,0);
  const controls=a.controls;controls[0].x=NaN;controls[0].label='changed';
  assert.ok(Number.isFinite(a.controls[0].x));assert.notEqual(a.controls[0].label,'changed');
  const p=aimControl(a);tap(a,p);tap(b,p);
  for(let i=0;i<120;i++){
    if(i===65){tap(a,{x:210,y:62});tap(b,{x:210,y:62});}
    a.update(.02);b.update(.02);assert.equal(pixels(a),pixels(b));
    assert.equal(a.count,b.count);assert.equal(a.misses,b.misses);assert.equal(a.hint,b.hint);
  }
  pixels(discGame({level:NaN,seed:Infinity,signal:null}));
  pixels(discGame({level:-99,seed:-43}));pixels(discGame({level:99,seed:1.5}));
});

test('training is optional, sanitized, copied, and skill zero preserves the original scene and signals',()=>{
  const options={level:2,seed:100,reduced:true},base=discGame(options);
  for(const training of [undefined,null,{}, {skill:0,flank:2},{skill:-9},{skill:NaN},{skill:Infinity},{skill:'2'}]){
    const game=discGame({...options,training});
    assert.equal(pixels(game),pixels(base));assert.equal(game.hint,base.hint);
    assert.deepEqual(game.controls,base.controls);
  }
  const training={skill:1,flank:0},game=discGame({...options,training});
  const before=pixels(game);training.skill=0;training.flank=99;
  advance(game,20);assert.equal(pixels(game),before,'training is a snapshot and reduced idle stays still');
  const events=[],untrained=discGame({...options,training:{skill:0},signal:k=>events.push(k)});
  catchOne(untrained);assert.deepEqual(events,['sniff','paw']);
});

test('a trained dog points to the chosen ring with a pixel paw and an accessible direction while aiming',()=>{
  for(const skill of [1,2])for(const reduced of [false,true])for(const seed of [0,1,2]){
    const game=discGame({level:2,seed,reduced,training:{skill}});
    const lane=goldLane(game),x={左:112,中:158,右:202}[lane];
    assert.ok(render(game).some(p=>p[0]==='#765c54'&&p[1]===x-3&&p[3]===6&&p[4]===3),'paw marks this round\'s landing zone');
    game.input('down',158,116);
    assert.match(game.hint,new RegExp(`小狗抬爪指向${lane==='中'?'中间':lane+'侧'}金圈`));
    pixels(game);assert.equal(game.count,0);assert.equal(game.misses,0);
  }
});

test('a trained dog gives one short advance call on each viable throw, without jumping for the player',()=>{
  for(const skill of [1,2])for(const level of [0,1,2])for(const reduced of [false,true]){
    let clock=0;
    const events=[],game=discGame({level,seed:100,reduced,training:{skill},signal:k=>events.push({k,t:clock})});
    const open=[2.25,1.95,1.7][level]-[.98,.82,.68][level]*.78;
    tap(game,aimControl(game));
    while(!events.some(e=>e.k==='bark')){clock+=.01;game.update(.01);assert.ok(clock<open);}
    const bark=events.find(e=>e.k==='bark');
    assert.ok(open-bark.t>=.16&&open-bark.t<=.18+1e-8,'call comes just before the existing jump window');
    assert.match(game.hint,/汪.*马上进绿段/);
    assert.ok(render(game).some(p=>p[0]==='#fff2bb'&&p[3]===3&&p[4]===2),'muzzle call is visible without sound');
    advance(game,.4);
    assert.ok(!render(game).some(p=>p[0]==='#fff2bb'&&p[3]===3&&p[4]===2),'the call is brief');
    until(game,()=>game.misses===1);assert.equal(game.count,0);assert.match(game.hint,/错过起跳/);
    assert.equal(events.filter(e=>e.k==='bark').length,1);waitReady(game);
    catchOne(game);assert.equal(events.filter(e=>e.k==='bark').length,2,'a fresh throw can call once again');
  }
});

test('skill two visibly side-steps at most six pixels for a horizontal near miss, keeping original timing',()=>{
  const shadowX=game=>{const p=render(game).find(p=>p[0]==='#a39261');return p[1]+(p[3]-1)/2;};
  for(const level of [0,1,2])for(const reduced of [false,true])for(const side of [-1,1]){
    const events=[],opts={level,reduced,seed:100},rx=[18,14,10][level],catchAt=[2.25,1.95,1.7][level];
    const edge=discGame({...opts,training:{skill:1}}),game=discGame({...opts,training:{skill:2},signal:k=>events.push(k)});
    const p=aimControl(game);
    tap(edge,{x:p.x+side*rx,y:p.y});tap(game,{x:p.x+side*(rx+4),y:p.y});
    assert.match(game.hint,/侧移一小步/);assert.equal(game.count,0);
    advance(edge,catchAt*.42-.01);advance(game,catchAt*.42-.01);
    assert.equal(shadowX(game),shadowX(edge),'both dogs follow the same runway before reading the miss');
    advance(edge,.14);advance(game,.14);
    const halfway=side*(shadowX(game)-shadowX(edge));
    assert.ok(halfway>=1&&halfway<=3,'the correction moves through a visible intermediate position');
    assert.ok(render(game).some(p=>p[0]==='#765c54'&&p[3]===4&&p[4]===1),'feet show a short side-step mark');
    advance(edge,.14);advance(game,.14);
    assert.equal(shadowX(game)-shadowX(edge),side*4,'only the small overshoot is corrected');
    until(game,()=>game.hint.startsWith('靠近了'));tap(game,{x:120,y:73});
    until(game,()=>game.count===1);assert.equal(game.misses,0);assert.equal(events.filter(k=>k==='bark').length,1);
    const untrained=discGame({...opts,training:{skill:1}});
    tap(untrained,{x:p.x+side*(rx+4),y:p.y});advance(untrained,catchAt-.4);tap(untrained,{x:120,y:73});
    until(untrained,()=>untrained.misses===1);assert.equal(untrained.count,0);assert.match(untrained.hint,/投偏了/);
  }
});

test('trained help never rescues bad throws, missing jumps, or early and late jumps',()=>{
  for(const level of [0,1,2]){
    const rx=[18,14,10][level],ry=[7,6,5][level],catchAt=[2.25,1.95,1.7][level],duration=[.98,.82,.68][level];
    for(const kind of ['far','vertical','wrong-lane','early','late','absent']){
      const events=[],game=discGame({level,seed:100,training:{skill:2},signal:k=>events.push(k)}),p=aimControl(game);
      const bad=['far','vertical','wrong-lane'].includes(kind);
      const aim=kind==='wrong-lane'?game.controls[0]:{x:p.x+(kind==='vertical'?0:rx+(kind==='far'?6.1:4)),y:p.y+(kind==='vertical'?ry+.1:0)};
      tap(game,aim);
      if(kind!=='absent'){
        advance(game,kind==='early'?catchAt-duration*.78-.01:kind==='late'?catchAt-duration*.22+.01:catchAt-duration*.5);
        tap(game,{x:120,y:73});
      }
      until(game,()=>game.misses===1);assert.equal(game.count,0);assert.equal(game.done,false);
      assert.match(game.hint,bad?/投偏了/:kind==='early'?/跳早了/:kind==='late'?/跳晚了/:/错过起跳/);
      assert.equal(events.filter(k=>k==='bark').length,bad?0:1,`${level}: ${kind}`);
    }
  }
});

test('the six pixel correction boundary is strict on both sides and calls survive coarse frames',()=>{
  for(const level of [0,1,2])for(const side of [-1,1])for(const overshoot of [6,6.01]){
    const events=[],game=discGame({level,seed:100,training:{skill:2},signal:k=>events.push(k)}),p=aimControl(game);
    tap(game,{x:p.x+side*([18,14,10][level]+overshoot),y:p.y});
    advance(game,[1.6,1.4,1.3][level],.1);tap(game,{x:120,y:73});advance(game,1,.1);
    assert.equal(game.count,overshoot===6?1:0);assert.equal(game.misses,overshoot===6?0:1);
    assert.equal(events.filter(k=>k==='bark').length,overshoot===6?1:0);
  }
  for(const skill of [1,2]){
    const events=[],game=discGame({training:{skill},signal:k=>events.push(k)});
    tap(game,aimControl(game));tap(game,{x:120,y:73});until(game,()=>game.misses===1);
    assert.match(game.hint,/跳早了/);assert.equal(events.filter(k=>k==='bark').length,0,'a spent jump cannot get a misleading call');
  }
});
