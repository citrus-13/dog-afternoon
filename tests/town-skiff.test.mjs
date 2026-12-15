import {test} from 'node:test';
import assert from 'node:assert/strict';
import {skiffGame} from '../town-skiff.js';

const advance=(game,seconds)=>{for(let i=0;i<seconds*60;i++)game.update(1/60);};
const tap=(game,p)=>{game.input('down',p.x,p.y);game.input('up',p.x,p.y);};
function render(game){
  const pixels=[],g={fillStyle:'',fillRect(...p){assert.ok(p.every(Number.isFinite));pixels.push([this.fillStyle,...p]);}};
  game.draw(g);return JSON.stringify(pixels);
}
test('all currents and seeds finish three separate catches with single taps in a short round',()=>{
  for(const level of [0,1,2])for(const seed of [0,1,-17,2147483647]){
    const events=[],game=skiffGame({level,seed,signal:k=>events.push(k)});let elapsed=0;
    assert.equal(game.count,0);assert.equal(game.done,false);
    for(let n=0;n<3;n++){
      const controls=game.controls;assert.equal(controls.length,2);
      assert.ok(controls.every(c=>c.label&&Number.isFinite(c.x)&&Number.isFinite(c.y)));
      tap(game,controls[0]);
      for(let i=0;i<900&&game.count===n;i++){game.update(1/60);elapsed+=1/60;}
      assert.equal(game.count,n+1,`level ${level}, seed ${seed}, catch ${n}`);
    }
    assert.equal(game.done,true);assert.ok(elapsed>=15&&elapsed<40,`${elapsed}s`);
    assert.equal(events.filter(k=>k==='found').length,3);assert.ok(events.includes('paw'));
    tap(game,{x:52,y:125});advance(game,30);assert.equal(game.count,3);
    assert.equal(events.filter(k=>k==='found').length,3);
  }
});
test('dragging can change destination; released moves and cancellation cannot steer',()=>{
  const game=skiffGame();game.input('move',193,91);advance(game,15);assert.equal(game.count,0);
  game.input('down',30,130);game.input('move',193,91);game.input('up');advance(game,9);
  assert.equal(game.count,1);
  tap(game,game.controls[0]);game.input('cancel');advance(game,15);assert.equal(game.count,1);
  game.input('move',52,125);advance(game,15);assert.equal(game.count,1);
  tap(game,game.controls[0]);advance(game,9);assert.equal(game.count,2);
});
test('idle never collects, malformed inputs remain finite, and long frame gaps stay bounded',()=>{
  const events=[],game=skiffGame({level:NaN,seed:NaN,signal:k=>events.push(k)});
  advance(game,20);assert.equal(game.count,0);assert.ok(events.includes('sniff'));
  const before=render(game);
  for(const dt of [0,-1,NaN,Infinity])game.update(dt);
  assert.equal(render(game),before);
  for(const p of [{x:NaN,y:90},{x:190,y:Infinity}])tap(game,p);
  advance(game,10);assert.equal(game.count,0);
  tap(game,{x:999,y:-999});game.update(1e6);assert.equal(game.count,0);render(game);
  tap(game,game.controls[0]);advance(game,9);assert.equal(game.count,1);
  const controls=game.controls;controls[0].x=NaN;assert.ok(Number.isFinite(game.controls[0].x));
});
test('drawing uses the player coat and reduced motion retains a still idle river',()=>{
  const pet={breed:'puff',colors:['#927254','#715135','#eacab1']};
  const game=skiffGame({pet,reduced:true,level:2,seed:18});
  advance(game,2);const before=render(game);assert.match(before,/#927254/);
  advance(game,1);assert.equal(render(game),before);
  tap(game,game.controls[0]);advance(game,9);assert.equal(game.count,1);assert.notEqual(render(game),before);
  const a=skiffGame({seed:77,level:2}),b=skiffGame({seed:77,level:2});
  tap(a,a.controls[0]);tap(b,b.controls[0]);advance(a,4);advance(b,4);assert.equal(render(a),render(b));
});
