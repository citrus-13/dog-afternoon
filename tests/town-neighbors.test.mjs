import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readNeighbors,neighborAction,observeNeighbors,neighborPanel,neighborLabel,paintNeighbor} from '../town-neighbors.js';
import {fresh,act,activeSpots} from '../town-state.js';
const now=+new Date(2026,11,14,10);
function state(){const s=fresh(now);s.neighbors=readNeighbors();return s;}
function choose(s,id,route){return neighborAction(s,{type:'neighborChoose'+route,id},now);}
function doAct(s,a){const result=act(s,a,now);observeNeighbors(s,a,now,result);assert.ok(result);return result;}
function complete(s,id,route){
  assert.ok(choose(s,id,route));
  if(id==='puff'){
    doAct(s,{type:'dig',i:activeSpots(s)[0],turn:s.dug});
    doAct(s,{type:'learn',gesture:route?'nap':'paw'});
  }else if(id==='corgi'&&!route){
    doAct(s,{type:'shore',i:0,turn:s.life.excavated});doAct(s,{type:'race',hits:1});
  }else if(id==='corgi'){
    doAct(s,{type:'plant',id:'daisy',i:1});doAct(s,{type:'found',id,hits:3,wins:s.life.seekWins});
  }else if(!route){
    doAct(s,{type:'found',id,hits:3,wins:s.life.seekWins});doAct(s,{type:'learn',gesture:'ball'});
  }else{
    doAct(s,{type:'shore',i:0,turn:s.life.excavated});doAct(s,{type:'learn',gesture:'nap'});
  }
  assert.equal(s.neighbors[id].step,2);
  assert.equal(s.neighbors[id].done,false);
  assert.ok(neighborAction(s,{type:'neighborFinish',id},now));
  assert.equal(s.neighbors[id].done,true);
}
for(const id of ['puff','corgi','bear'])for(const route of [0,1])test(id+' route '+route+' finishes today through real game actions and persists',()=>{
  const s=state();complete(s,id,route);
  assert.deepEqual(readNeighbors(JSON.parse(JSON.stringify(s.neighbors))),s.neighbors);
  const bond=s.bonds[id];
  assert.equal(neighborAction(s,{type:'neighborFinish',id},now),undefined);
  assert.equal(choose(s,id,1-route),undefined);
  assert.equal(s.bonds[id],bond);
  assert.match(neighborLabel(s,id),/聊聊/);
  assert.match(neighborPanel(s,id)[1],/已解锁/);
});
test('invalid, remote, wrong-neighbor and premature events cannot complete a story',()=>{
  const s=state();choose(s,'bear',0);
  observeNeighbors(s,{type:'found',id:'bear'},now,undefined);
  observeNeighbors(s,{type:'found',id:'bear',away:true},now,true);
  observeNeighbors(s,{type:'found',id:'puff'},now,true);
  observeNeighbors(s,{type:'learn',gesture:'ball'},now,true);
  assert.equal(s.neighbors.bear.step,0);
  assert.equal(neighborAction(s,{type:'neighborFinish',id:'bear'},now),undefined);
  assert.equal(neighborAction(s,{type:'neighborChoose0',id:'puff',away:true},now),undefined);
  assert.equal(neighborAction(s,{type:'neighborChoose0',id:'__proto__'},now),undefined);
  assert.equal(s.neighbors.puff.route,null);
});
test('old and malformed saves cannot unlock furniture or retain unrelated private fields',()=>{
  const s=readNeighbors({puff:{done:true},corgi:{route:2,step:2,done:true},bear:{route:0,step:2,done:true,chats:999,photo:'secret'}});
  assert.equal(s.puff.done,false);assert.equal(s.corgi.done,false);assert.equal(s.bear.done,true);
  assert.equal(s.bear.chats,0);assert.equal(s.bear.photo,undefined);
  assert.deepEqual(readNeighbors(),readNeighbors(null));
});
test('callbacks remember choices and dog name, escape text, and never farm friendship',()=>{
  const s=state();complete(s,'bear',1);s.life.pet.name='<狗&狗>';
  const first=neighborPanel(s,'bear')[1],bond=s.bonds.bear;
  assert.match(first,/&lt;狗&amp;狗&gt;/);assert.match(first,/安心的结尾/);
  assert.ok(neighborAction(s,{type:'neighborChat',id:'bear'},now));
  assert.notEqual(neighborPanel(s,'bear')[1],first);assert.equal(s.bonds.bear,bond);
  for(const id of ['puff','corgi','bear'])for(const action of neighborPanel(s,id)[1].matchAll(/data-action="([^"]+)"/g))assert.equal(action[1].split(':').length,2);
});
test('pixel scenes draw at integer coordinates without browser globals',()=>{
  const s=state(),rects=[];
  const g={fillStyle:'',fillRect:(...args)=>rects.push(args)};
  const canvas={getContext:()=>g};
  for(const id of ['puff','corgi','bear'])paintNeighbor({querySelector:()=>canvas},s,id);
  assert.ok(rects.length>100);
  assert.ok(rects.every(rect=>rect.every(Number.isInteger)));
});
