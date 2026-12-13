import {test} from 'node:test';
import assert from 'node:assert/strict';
import {HanaChallenge,ROUND_COUNT} from '../hana-challenge.js';
import {DogCare} from '../care.js';

function play(answers,delay=0) {
  const game=new HanaChallenge(()=>0);
  for (const correct of answers) {
    game.tick(.8);
    game.tick(delay);
    if (correct) assert.equal(game.respond(game.cue.kind),true);
    else game.tick(game.limit);
    assert.equal(game.respond(game.cue.kind),false);
    game.tick(1.2);
  }
  return game;
}

test('a deal invites both paws and all four moves and never repeats neighbors',()=>{
  let seed=5;
  const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  const orders=new Set();
  for (let i=0;i<120;i++) {
    const {deck}=new HanaChallenge(rand);
    const kinds=deck.map(c=>c.kind);
    assert.equal(deck.length,ROUND_COUNT);
    assert.equal(deck[0].kind,'paw');
    assert.equal(new Set(kinds).size,4);
    assert.ok(kinds.every((k,j)=>k!==kinds[j-1]));
    assert.deepEqual(deck.filter(c=>c.kind==='paw').map(c=>c.side).sort(),[0,1]);
    orders.add(kinds.join(','));
  }
  assert.ok(orders.size>=8);
});

test('early, wrong, canceled and repeated contacts cannot advance a turn',()=>{
  const game=new HanaChallenge();
  assert.equal(game.respond('paw'),false);
  game.tick(.8);
  assert.equal(game.respond('roll'),false);
  assert.equal(game.respond('grip'),false);
  assert.equal(game.score,0);
  game.paused=true; game.tick(45);
  assert.equal(game.respond('paw'),false);
  assert.equal(game.ratio,1);
  game.paused=false;
  assert.equal(game.respond('paw'),true);
  assert.equal(game.respond('paw'),false);
  assert.equal(game.round,1);
  assert.equal(game.summary(),null);
});

test('an active attempt gets a short physical follow-through window, never an unlimited extension',()=>{
  const game=new HanaChallenge();
  game.tick(.8); game.tick(game.limit+.01,true);
  assert.equal(game.grace,1);
  assert.equal(game.respond('paw'),true);
  assert.equal(game.score,100);
  game.tick(1); game.tick(.8);
  game.tick(game.limit+.02,true);
  game.tick(1.3,true);
  assert.equal(game.phase,'miss');
  assert.equal(game.chain,0);
  assert.equal(game.bestChain,1);
  assert.equal(game.respond(game.cue.kind),false);
});

test('a streak raises the score, bad turns reset it, slower play still counts',()=>{
  const perfect=play(Array(6).fill(true));
  assert.deepEqual(perfect.summary(),{score:1050,hits:6,chain:6,touch:true,ball:true});
  assert.ok(play(Array(6).fill(true),2).score<perfect.score);
  const mixed=play([true,true,false,true,true,true]);
  assert.equal(mixed.bestChain,3);
  assert.equal(mixed.hits,5);
  const final=mixed.summary();
  mixed.tick(500);
  assert.equal(mixed.respond(mixed.cue.kind),false);
  assert.deepEqual(mixed.summary(),final);
});

test('only earned stamps count and completed challenges persist without replacing prior bests',()=>{
  let now=new Date(2026,11,13,22).getTime();
  const map=new Map();
  const storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};
  const open=()=>new DogCare({storage,clock:()=>now});
  const care=open(), id='sheepdog';
  const playOnce=answers=>care.interact(id,'challenge',play(answers).summary());
  assert.equal(playOnce([true,false]),null);
  assert.equal(playOnce(Array(6).fill(false)),null);
  assert.equal(care.interact(id,'challenge',{score:1051,hits:6,chain:6,ball:true,touch:true}),null);
  assert.equal(playOnce([true,false,false,false,false,false]).points,1);
  assert.deepEqual(care.companion(id).stamps,[true,false,false]);
  care.interact(id,'nap');
  assert.equal(playOnce(Array(6).fill(true)).completed,true);
  assert.equal(playOnce([true,true,true,true,false,false]).completed,false);
  assert.equal(playOnce(Array(6).fill(true)).points,0);
  const saved=open().companion(id);
  assert.equal(saved.days,1);
  assert.equal(saved.challengeBest,1050);
  assert.equal(saved.challengeChain,6);
  assert.deepEqual(saved.stamps,[true,true,true]);
  now+=3*3600000;
  assert.deepEqual(open().companion(id).stamps,[false,false,false]);
  assert.equal(open().companion(id).challengeBest,1050);
  playOnce([false,false,false,false,true,false]);
  assert.deepEqual(open().companion(id).stamps,[false,true,false]);
});
