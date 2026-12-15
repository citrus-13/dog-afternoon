import {test} from 'node:test';
import assert from 'node:assert/strict';
import {discGame} from '../town-disc.js';

const advance=(game,seconds)=>{for(let i=0;i<Math.ceil(seconds/.05);i++)game.update(.05);};
const tap=(game,p)=>{game.input('down',p.x,p.y);game.input('up',p.x,p.y);};
function pixels(game){
  const output=[];
  const g=new Proxy({fillRect(...v){assert.ok(v.every(Number.isFinite));output.push([this.fillStyle,...v]);}},{get:(o,k)=>k in o?o[k]:()=>{}});
  game.draw(g);return JSON.stringify(output);
}
test('all levels finish three deliberate throws through the provided single-tap controls',()=>{
  for(const level of [0,1,2])for(const reduced of [false,true]){
    const events=[],game=discGame({level,reduced,seed:314,signal:k=>events.push(k)});
    assert.equal(game.count,0);assert.equal(game.done,false);
    advance(game,20);assert.equal(game.count,0);
    for(let i=0;i<3;i++){
      const control=game.controls[i%2];assert.ok(control.label);
      tap(game,control);advance(game,3.8);assert.equal(game.count,i);
      advance(game,.3);assert.equal(game.count,i+1);
      advance(game,2.3);
    }
    assert.equal(game.done,true);assert.match(game.hint,/三次/);
    tap(game,game.controls[0]);advance(game,30);assert.equal(game.count,3);
    assert.deepEqual(events,['sniff','paw','sniff','paw','sniff','found']);
  }
});
test('drag aiming and out-of-bounds finite taps remain playable without misses',()=>{
  const game=discGame({level:2,seed:-43});
  for(let i=0;i<3;i++){
    game.input('down',-300,-300);game.input('move',9999,9999);
    assert.match(game.hint,/松开/);game.input('up',i%2?999:-999,i%2?-999:999);
    advance(game,6.5);assert.equal(game.count,i+1);pixels(game);
  }
  assert.equal(game.done,true);
});
test('cancelled gestures, moves without down and invalid events never throw',()=>{
  const game=discGame();
  game.input('move',150,115);game.input('up',150,115);
  game.input('down',NaN,115);game.input('up',150,115);
  game.input('down',150,115);game.input('cancel');game.input('up',150,115);
  advance(game,10);assert.equal(game.count,0);
  const before=pixels(game);for(const dt of [0,-1,NaN,Infinity])game.update(dt);assert.equal(pixels(game),before);
  tap(game,game.controls[0]);game.update(1000);assert.equal(game.count,0);
  for(let i=0;i<30;i++)tap(game,game.controls[1]);advance(game,6.5);assert.equal(game.count,1);
  tap(game,game.controls[1]);advance(game,6.5);assert.equal(game.count,2);
});
test('scene preserves the player coat and renders all phases with finite pixels',()=>{
  const game=discGame({pet:{breed:'puff',colors:['#927254','#715135','#eacab1']},scarf:'hana',seed:18});
  const initial=pixels(game);assert.match(initial,/#927254/);
  tap(game,game.controls[0]);advance(game,2);assert.notEqual(pixels(game),initial);
  advance(game,2.1);pixels(game);advance(game,2.3);pixels(game);
  for(let i=0;i<2;i++){tap(game,game.controls[1]);advance(game,6.5);pixels(game);}
});
test('seeded wind is reproducible, upgrades change preview, and reduced idle stays still',()=>{
  const a=discGame({seed:43,level:2,reduced:true}),b=discGame({seed:43,level:2,reduced:true});
  assert.equal(pixels(a),pixels(b));assert.notEqual(pixels(a),pixels(discGame({seed:43,level:0,reduced:true})));
  const initial=pixels(a);advance(a,10);assert.equal(pixels(a),initial);
  const controls=a.controls;controls[0].x=NaN;assert.ok(Number.isFinite(a.controls[0].x));
  pixels(discGame({level:NaN,seed:Infinity,signal:null}));
});
