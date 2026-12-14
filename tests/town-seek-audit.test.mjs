import test from 'node:test';
import assert from 'node:assert/strict';
import {hiding} from '../town-hide.js';
import {drawDog} from '../town-dogs.js';
import {fresh,act} from '../town-state.js';

// Drive the same disabled controls a player clicks, not just seekRound.choose().
function board(t){
  const patches=Array.from({length:3},()=>({style:{},click(){if(!this.disabled)this.onclick();}}));
  const status={setAttribute(name,value){this[name]=value;}},button={},events=[],rewards=[];
  const frames=[];
  const ctx=new Proxy({translate(x,y){if(x===240&&y===333)frames.push([]);},
    fillRect(...p){if(frames.length&&p[1]<-6)frames.at(-1).push([this.fillStyle,...p]);}},
    {get:(o,k)=>k in o?o[k]:()=>{}});
  const canvas={getContext:()=>ctx};
  const items={'#scent':button,'#huntStatus':status,canvas};
  const root={querySelector:q=>items[q],querySelectorAll:()=>patches};
  const globals={document:{querySelector:()=>root,createElement:()=>({getContext:()=>new Proxy({},{get:()=>()=>{}})}),
    body:{classList:{add(){},remove(){}}}},innerWidth:390,innerHeight:844};
  for(const [k,v] of Object.entries(globals)){
    const old=Object.getOwnPropertyDescriptor(globalThis,k);
    Object.defineProperty(globalThis,k,{value:v,configurable:true});
    t.after(()=>{if(old)Object.defineProperty(globalThis,k,old);else delete globalThis[k];});
  }
  t.mock.method(Math,'random',()=>.99);
  const state=fresh(Date.now());
  const game=hiding({get:()=>state,change(type,data){
    const value=act(state,{type,...data},Date.now());rewards.push(value);return value;
  },signal:v=>events.push(v),toast(){}});
  game.enter(0);
  return {patches,status,button,events,rewards,state,game,frames,
    step:dt=>game.frame(dt,0,{season:1,weather:'clear'})};
}

test('wrong patch restores all remaining controls and a second miss leaves the answer playable',t=>{
  const {patches,step,button,status,game}=board(t);
  for(const i of [0,1]){
    patches[i].click();step(.9);assert.ok(button.disabled&&patches.every(p=>p.disabled));
    game.resize();step(1);
    assert.deepEqual(patches.map(p=>p.disabled),[true,i===1,false]);
    assert.ok(!button.disabled);
    assert.match(status['aria-label'],/右边/);
  }
  patches[2].click();step(.9);assert.match(status.textContent,/1 \/ 3/);
  step(1.6);assert.ok(patches.every(p=>!p.disabled));
});
test('the dog turns toward the indicated flower patch when sniffing',t=>{
  const {game,step,state,frames}=board(t);
  game.sniff();step(.1);
  const expected=[];
  drawDog({fillRect(...p){if(p[1]<-6)expected.push([this.fillStyle,...p]);}},'hana',0,0,
    {time:.1,dir:'right',pose:'sniff',pet:state.life.pet,scarf:state.scarf});
  assert.ok(expected.length>50);assert.deepEqual(frames.at(-1),expected);
});
test('the final find is saved before the celebration and immediate exit cannot drop or duplicate it',t=>{
  const {game,step,state,patches,rewards,status}=board(t);
  const before=state.bones;
  for(const i of [2,1]){patches[i].click();step(.9);step(1.6);}
  patches[2].click();step(.9);assert.match(status.textContent,/3 \/ 3/);
  assert.deepEqual(rewards,[5]);game.exit();step(2);
  assert.equal(state.bones,before+5);assert.equal(state.life.seekWins,1);
  game.enter(0);for(const i of [2,1,2]){patches[i].click();step(.9);step(1.6);}
  assert.deepEqual(rewards,[5,true]);assert.equal(state.bones,before+5);
});
