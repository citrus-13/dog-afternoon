import {test} from 'node:test';
import assert from 'node:assert/strict';
import {skiffGame} from '../town-skiff.js';

const advance=(game,seconds)=>{for(let i=0;i<Math.ceil(seconds*60);i++)game.update(1/60);};
const tap=(game,p)=>{game.input('down',p.x,p.y);game.input('up',p.x,p.y);};
function until(game,predicate,seconds=8){
  for(let i=0;i<Math.ceil(seconds*60);i++){
    if(predicate())return i/60;
    game.update(1/60);
  }
  assert.ok(predicate(),`timed out: ${game.hint}`);
  return seconds;
}
function pixels(game){
  const result=[],g={fillStyle:'',fillRect(x,y,w,h){
    assert.ok([x,y,w,h].every(Number.isFinite),'finite drawing coordinates');
    assert.ok(w>0&&h>0,'positive rectangles');
    assert.ok(x>=0&&y>=0&&x+w<=240&&y+h<=152,`inside canvas: ${[x,y,w,h]}`);
    result.push([this.fillStyle,x,y,w,h]);
  }};
  game.draw(g);return result;
}
const render=game=>JSON.stringify(pixels(game));
function nativePaw(game){
  // Read the visible pixel-art bubble, independently of the accessibility controls.
  const p=pixels(game).find(p=>p[0]==='#46677a');
  assert.ok(p,'the on-canvas paw/stop target is visible');
  return {x:p[1]+8,y:p[2]+7};
}
function openWaterway(game){
  const drawing=pixels(game),timber=drawing.find(p=>p[0]==='#ad9878');
  const y=timber[2]+4,arrow=drawing.find(p=>p[0]==='#a5c1bd'&&p[3]===5);
  // Observe the log and its visible drift arrow; never infer a route from count/seed.
  return arrow?(arrow[2]>y?0:1):y>106?0:1;
}
function row(game,x,y){
  tap(game,{x,y});
  assert.equal(game.controls[2].label,'停船');
  until(game,()=>game.controls[2].label!=='停船');
}
function catchAtRest(game){
  const before=game.count;
  until(game,()=>game.hint.startsWith('星圈亮了'),3);
  tap(game,nativePaw(game));
  until(game,()=>game.count!==before,1);
  assert.equal(game.count,before+1);
}
function play(game,stopAt=3){
  let frames=0;
  for(;frames<3600&&game.count<stopAt;frames++){
    if(frames%6===0){
      const controls=game.controls; // Hosts must reread the moving hit coordinates.
      assert.equal(controls.length,3);
      assert.ok(controls.every(c=>c.label&&Number.isFinite(c.x)&&Number.isFinite(c.y)&&c.x>=0&&c.x<=240&&c.y>=0&&c.y<=152));
      if(game.hint.startsWith('星圈亮了')||game.hint.includes('点爪印停船'))tap(game,controls[2]);
      else if(controls[2].label!=='停船'&&!/等星圈|没捞住|探出|碰到|撞到|离星星/.test(game.hint)){
        tap(game,controls[openWaterway(game)]);
      }
    }
    game.update(1/60);
  }
  assert.equal(game.count,stopAt,`round did not finish: ${game.hint}`);
  return frames/60;
}

test('all levels need steering, stopping and a timed catch; current seeds remain winnable',()=>{
  for(const level of [0,1,2])for(const seed of [0,1,355,-17,2147483647]){
    const events=[],game=skiffGame({level,seed,signal:k=>events.push(k)});
    assert.equal(game.count,0);assert.equal(game.done,false);assert.equal(game.misses,0);
    const oldControl={...game.controls[2]},elapsed=play(game);
    assert.ok(elapsed>9&&elapsed<25,`level ${level}, seed ${seed}: ${elapsed}s`);
    assert.equal(game.done,true);assert.equal(game.misses,0);
    assert.notDeepEqual(game.controls[2],oldControl,'the paw hit point follows the boat');
    assert.equal(events.filter(k=>k==='found').length,3);
    assert.ok(events.includes('paw'));assert.ok(events.includes('sniff'));
    pixels(game);
    for(let i=0;i<20;i++)tap(game,game.controls[i%3]);
    advance(game,20);
    assert.equal(game.count,3);assert.equal(game.misses,0);
    assert.equal(events.filter(k=>k==='found').length,3);
  }
});

test('literal canvas water coordinates and the drawn paw can complete all three crossings',()=>{
  for(const level of [0,1,2]){
    const game=skiffGame({level,seed:77});
    row(game,56,81);row(game,202,81);catchAtRest(game);
    row(game,184,132);row(game,38,132);catchAtRest(game);
    row(game,56,81);row(game,201,81);row(game,201,124);catchAtRest(game);
    assert.equal(game.done,true);assert.equal(game.misses,0);pixels(game);
  }
});

test('straight-line shortcuts hit the reef, wrong waterways hit the log, and both recover',()=>{
  for(const level of [0,1,2])for(const obstacle of ['reef','log']){
    const events=[],game=skiffGame({level,signal:k=>events.push(k)});
    if(obstacle==='log')row(game,56,132);
    tap(game,{x:202,y:obstacle==='log'?132:96});
    until(game,()=>game.misses===1,5);
    assert.match(game.hint,obstacle==='log'?/漂木/:/礁石/);
    assert.equal(game.count,0);assert.notEqual(game.controls[2].label,'停船');
    assert.ok(events.includes('water'));pixels(game);
    advance(game,12);
    assert.equal(game.misses,1,'one impact cannot keep charging misses while anchored');
    assert.equal(game.count,0);
    play(game);
    assert.equal(game.misses,1,'a safe retry does not need a reset');
  }
});

test('a later collision preserves the star already aboard, and the same round can finish',()=>{
  const game=skiffGame({level:2,seed:108});
  play(game,1);assert.equal(game.count,1);
  tap(game,{x:38,y:119});until(game,()=>game.misses===1,5);
  assert.equal(game.count,1);advance(game,2);play(game);
  assert.equal(game.count,3);assert.equal(game.misses,1);
});

test('a changing current cannot trap a boat anchored in the arriving log path',()=>{
  const game=skiffGame({level:0,seed:1});
  row(game,56,81);row(game,202,81);catchAtRest(game);
  row(game,154,81);assert.equal(game.misses,0);
  advance(game,2); // The log now reaches this previously open anchoring spot.
  row(game,202,81);assert.equal(game.misses,1);assert.equal(game.count,1);
  advance(game,1.5);row(game,202,81);
  assert.equal(game.misses,1,'the boat can leave the log after the first bump');
  play(game);assert.equal(game.misses,1);
});

test('early and distant paw attempts fail; missed windows and idle time have no penalty',()=>{
  for(const level of [0,1,2]){
    const game=skiffGame({level});
    tap(game,nativePaw(game));assert.equal(game.misses,1);assert.match(game.hint,/还远/);
    advance(game,2);row(game,56,81);row(game,202,81);
    assert.equal(game.count,0,'arrival alone never catches a star');
    tap(game,nativePaw(game));assert.equal(game.misses,2);assert.match(game.hint,/没捞住/);
    advance(game,15);assert.equal(game.count,0);assert.equal(game.misses,2);
    catchAtRest(game);play(game);assert.equal(game.misses,2);
  }
});

test('pressing any single accessibility button repeatedly cannot complete even one catch',()=>{
  for(const level of [0,1,2])for(const index of [0,1,2]){
    const game=skiffGame({level,seed:443});
    for(let i=0;i<2400;i++){
      if(i%3===0)tap(game,game.controls[index]);
      game.update(1/60);
    }
    assert.equal(game.count,0,`level ${level}, button ${index}`);
    assert.equal(game.done,false);assert.ok(Number.isInteger(game.misses)&&game.misses>=0);
    pixels(game);
  }
});

test('route answers are reserved for practice or two consecutive impacts',()=>{
  assert.match(skiffGame({level:0}).hint,/上侧水路/);
  for(const level of [1,2]){
    const game=skiffGame({level});
    assert.doesNotMatch(game.hint,/上侧|下侧/);
    tap(game,{x:202,y:96});until(game,()=>game.misses===1);advance(game,1.5);
    assert.doesNotMatch(game.hint,/上侧|下侧/);
    tap(game,{x:202,y:96});until(game,()=>game.misses===2);advance(game,1.5);
    assert.match(game.hint,/上侧/);
    play(game,1);assert.doesNotMatch(game.hint,/上侧|下侧/,'new star resets the fallback hint');
  }
});

test('standard and expert seeds start on different open waterways; practice stays familiar',()=>{
  for(const level of [1,2]){
    const a=skiffGame({level,seed:1}),b=skiffGame({level,seed:2});
    assert.notEqual(openWaterway(a),openWaterway(b));
    play(a);play(b);assert.equal(a.misses,0);assert.equal(b.misses,0);
  }
  assert.equal(openWaterway(skiffGame({level:0,seed:1})),openWaterway(skiffGame({level:0,seed:2})));
});

test('the log changes bank visibly and gradually after a catch, even with reduced motion',()=>{
  const game=skiffGame({level:1,reduced:true});
  const logY=()=>pixels(game).find(p=>p[0]==='#ad9878')[2];
  const before=logY();advance(game,5);assert.equal(logY(),before);
  row(game,56,81);row(game,202,81);
  until(game,()=>game.hint.startsWith('星圈亮了'));
  tap(game,nativePaw(game));let previous=logY();
  for(let i=0;i<25;i++){
    game.update(.1);const next=logY();
    assert.ok(Math.abs(next-previous)<=3,'no sudden relocation');
    previous=next;
  }
  assert.ok(logY()<before-40,'the opposite passage is visibly blocked for the return');
  assert.equal(game.count,1);assert.equal(game.misses,0);
});

test('dragging changes the route; pointer release continues, while cancel really anchors',()=>{
  const game=skiffGame({reduced:true});const initial=render(game);
  game.input('move',56,81);advance(game,5);assert.equal(render(game),initial);
  game.input('down',56,132);game.input('move',56,81);game.input('up');
  advance(game,.35);assert.equal(game.controls[2].label,'停船');
  assert.notEqual(render(game),initial);
  until(game,()=>game.controls[2].label!=='停船');
  const stopped=render(game);game.input('move',202,96);advance(game,5);assert.equal(render(game),stopped);
  tap(game,{x:202,y:96});game.input('cancel');
  const cancelled=render(game);advance(game,10);assert.equal(render(game),cancelled);
  assert.equal(game.misses,0);assert.equal(game.count,0);play(game);
});

test('idle and invalid inputs stay finite; long frame gaps are bounded and controls are fresh',()=>{
  const events=[],game=skiffGame({level:NaN,seed:NaN,signal:k=>events.push(k)});
  advance(game,20);assert.equal(game.count,0);assert.equal(game.misses,0);assert.ok(events.includes('sniff'));
  const before=render(game);
  for(const dt of [0,-1,NaN,Infinity])game.update(dt);
  assert.equal(render(game),before);
  for(const p of [{x:NaN,y:90},{x:190,y:Infinity}])tap(game,p);
  advance(game,10);assert.equal(game.count,0);assert.equal(game.misses,0);
  const old={...game.controls[2]};tap(game,{x:-999,y:999});game.update(1e6);
  const current=game.controls[2];assert.ok(Math.hypot(current.x-old.x,current.y-old.y)<8);
  game.input('cancel');pixels(game);
  const controls=game.controls;controls[0].x=NaN;controls[2].y=-100;
  assert.ok(Number.isFinite(game.controls[0].x));assert.ok(game.controls[2].y>=0);
  play(game);
});

test('drawing preserves player colors and scarves, stays inside every edge, and is deterministic',()=>{
  const pet={breed:'puff',colors:['#927254','#715135','#eacab1']};
  const game=skiffGame({pet,scarf:'corgi',reduced:true,level:2,seed:18});
  advance(game,2);const before=render(game);assert.match(before,/#927254/);
  assert.match(before,/#758851/,'the selected scarf palette reaches the dog');
  advance(game,1);assert.equal(render(game),before,'cosmetic idle motion is reduced');
  tap(game,game.controls[0]);advance(game,.4);assert.notEqual(render(game),before);
  for(const breed of ['hana','puff','corgi','bear']){
    const edge=skiffGame({pet:{breed},level:2});
    for(const p of [{x:-999,y:999},{x:27,y:81},{x:213,y:81},{x:999,y:999}]){
      tap(edge,p);
      for(let i=0;i<270;i++){edge.update(1/60);if(i%15===0)pixels(edge);}
    }
  }
  const a=skiffGame({pet,scarf:'corgi',seed:77,level:2}),b=skiffGame({pet,scarf:'corgi',seed:77,level:2});
  tap(a,a.controls[0]);tap(b,b.controls[0]);advance(a,.7);advance(b,.7);
  assert.equal(render(a),render(b));
  assert.equal(play(a),play(b));assert.equal(render(a),render(b));
  assert.equal(a.misses,b.misses);
});
