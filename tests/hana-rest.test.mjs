import test from 'node:test';
import assert from 'node:assert/strict';
import { createHanaRest } from '../hana-rest.js';

const dt = 1/60;
const pad = { moved:true, strength:.55, speed:.12, restPoint:{x:.08} };
function seconds(rest, duration) {
  let pose;
  for (let i=0; i<Math.ceil(duration/dt); i++) pose=rest.advance(dt);
  return pose;
}
function stroke(rest, frames, step, input=pad) {
  for (let i=0;i<frames;i++) {
    rest.sample('back',input,{x:0,y:0,z:step},dt);
    rest.advance(dt);
  }
}
function soothe(rest) {
  for (let i=0;i<3;i++) {
    stroke(rest,46,i%2 ? -.0025 : .0025);
    rest.release();
    if (i<2) seconds(rest,.08);
  }
}

test('slow strokes carry across brief releases; eyes open before the head rises', () => {
  const rest=createHanaRest();
  soothe(rest);
  assert.equal(rest.asleep,false);
  seconds(rest,.4);
  assert.equal(rest.asleep,true);
  const down=seconds(rest,2.4);
  assert.ok(down.depth>.95 && down.lids>.97);
  rest.sample('back',{...pad,moved:false},{x:0,y:0,z:0},dt);
  assert.equal(rest.asleep,true);
  rest.wake();
  const opening=seconds(rest,.15);
  assert.ok(opening.lids<.33 && opening.depth>.53);
  assert.ok(seconds(rest,2).depth<.01);
});

test('holding, brief taps, tiny jitter and fast swipes never lull Hana', () => {
  const cases=[
    (r,i)=>stroke(r,1,0,{...pad,moved:false}),
    r=>{stroke(r,1,.0025);r.release();},
    (r,i)=>stroke(r,1,i%2 ? -.0025 : .0025),
    (r,i)=>stroke(r,1,i%5 ? .014 : -.014,{...pad,speed:.9}),
  ];
  for (const gesture of cases) {
    const rest=createHanaRest();
    for(let i=0;i<240;i++) gesture(rest,i);
    rest.release(); seconds(rest,1);
    assert.equal(rest.asleep,false);
    assert.equal(rest.drowsy,false);
  }
});

test('interrupting a stroke cancels a pending nap; a sensitive touch wakes her', () => {
  const rest=createHanaRest();
  soothe(rest); rest.cancel(); seconds(rest,1);
  assert.equal(rest.asleep,false);
  soothe(rest); seconds(rest,1);
  assert.equal(rest.asleep,true);
  rest.sample('nose',pad,{x:0,y:0,z:0},dt);
  assert.equal(rest.asleep,false);
});

test('a resting palm preserves calm already earned from movement', () => {
  const rest=createHanaRest();
  stroke(rest,80,.003);
  stroke(rest,70,-.003);
  assert.equal(rest.drowsy,true);
  stroke(rest,300,0,{...pad,moved:false});
  assert.equal(rest.drowsy,true);
  assert.equal(rest.asleep,false);
  rest.release(); seconds(rest,1);
  assert.equal(rest.asleep,true);
});
