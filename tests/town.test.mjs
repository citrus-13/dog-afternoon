import test from 'node:test';
import assert from 'node:assert/strict';
import {act,readTown,fresh,activeSpots,stage,wish,finds,today} from '../town-state.js';
import {route,spots,beds,friends,houses,slots,spawn,free,distance,stream,bridges} from '../town-world.js';
import {panel} from '../town-ui.js';
import {drawDog} from '../town-dogs.js';

const start=new Date(2026,11,14,10,5).getTime();
const restore=(s,t=start)=>readTown(JSON.parse(JSON.stringify(s)),t);

test('the first carrot can be gifted and a friend invited on a walk, with no duplicate gift',()=>{
  const s=fresh(start);
  assert.equal(wish(s,friends[0]),'carrot');
  assert.equal(act(s,{type:'walk',id:'puff'},start),undefined);
  assert.equal(act(s,{type:'pick',i:0},start),'carrot');
  assert.equal(act(s,{type:'pick',i:0},start),undefined);
  assert.equal(s.bag.carrot,1);
  assert.equal(act(s,{type:'gift',id:'bear',item:'carrot'},start),undefined);
  assert.equal(act(s,{type:'gift',id:'puff',item:'carrot'},start),'heart');
  assert.equal(s.bag.carrot,0);
  assert.equal(s.bonds.puff,2);
  assert.equal(act(s,{type:'walk',id:'puff'},start),'paw');
  const copy=restore(s);
  assert.equal(copy.buddy,'puff');
  assert.equal(act(copy,{type:'gift',id:'puff',item:'carrot'},start),undefined);
  assert.equal(act(copy,{type:'dig',i:0,turn:0},start),finds[s.day%9]);
  assert.equal(copy.bones-s.bones,5);
});

test('plants grow offline, watering halves remaining time once and harvested produce can be sold once',()=>{
  const s=fresh(start);
  assert.equal(act(s,{type:'plant',id:'carrot',i:1},start),'carrot');
  assert.equal(stage(s.plots[1],start),0);
  assert.equal(act(s,{type:'plant',id:'pumpkin',i:1},start),undefined);
  assert.equal(act(s,{type:'water',i:1},start+5000),'can');
  assert.equal(s.plots[1].ready,start+15000);
  assert.equal(stage(s.plots[1],start+6000),1);
  assert.equal(act(s,{type:'water',i:1},start+6000),undefined);
  assert.equal(act(s,{type:'pick',i:1},start+14999),undefined);
  const loaded=restore(s,start+20000);
  assert.equal(stage(loaded.plots[1],start+20000),2);
  assert.equal(act(loaded,{type:'pick',i:1},start+20000),'carrot');
  assert.equal(act(loaded,{type:'sell',id:'carrot'},start+20000),'biscuit');
  assert.equal(act(loaded,{type:'sell',id:'carrot'},start+20000),undefined);
  assert.equal(loaded.bones,13);
});

test('treasure lanes only move when excavated and the album milestone pays exactly once',()=>{
  const s=fresh(start);
  for(let turn=0;turn<18;turn++){
    const current=activeSpots(s),lane=turn%3,before=s.bones;
    assert.equal(new Set(current).size,3);
    const dig={type:'dig',i:current[lane],turn};
    assert.ok(act(s,dig,start));
    assert.equal(act(s,dig,start),undefined);
    assert.deepEqual(activeSpots(s).filter((_,j)=>j!==lane),current.filter((_,j)=>j!==lane));
    assert.equal(s.bones-before,turn===8?22:turn===0?4:2);
  }
  assert.equal(restore(s).collection.length,9);
  assert.deepEqual(restore(s).lanes,s.lanes);
});
test('purchases check funds, prevent duplicates and swap or store one unique decoration',()=>{
  const s=fresh(start);
  assert.equal(act(s,{type:'buy',id:'lamp'},start),undefined);
  assert.equal(act(s,{type:'buy',id:'planter'},start),'planter');
  assert.equal(act(s,{type:'buy',id:'planter'},start),undefined);
  assert.equal(s.bones,2);
  assert.equal(act(s,{type:'place',id:'duck',i:0},start),undefined);
  act(s,{type:'place',id:'planter',i:0},start);
  s.bones=9;
  act(s,{type:'buy',id:'duck'},start);
  act(s,{type:'place',id:'duck',i:1},start);
  act(s,{type:'place',id:'duck',i:0},start);
  assert.deepEqual(restore(s).yard.slice(0,2),['duck','planter']);
  act(s,{type:'place',id:null,i:0},start);
  assert.equal(restore(s).yard[0],null);
  assert.deepEqual(restore(s).owned,['planter','duck']);
});
test('local midnight refreshes favours and room stamp once, while friendship, collars and inventory survive',()=>{
  const s=fresh(start);
  assert.equal(act(s,{type:'wear',id:'puff'},start),undefined);
  for(const type of ['greet','fetch']){
    assert.ok(act(s,{type,id:'puff'},start));
    assert.equal(act(s,{type,id:'puff'},start),undefined);
  }
  act(s,{type:'dig',turn:0,i:2},start);
  act(s,{type:'pick',i:0},start);
  act(s,{type:'gift',id:'puff',item:'carrot'},start);
  assert.equal(act(s,{type:'wear',id:'puff'},start),'bow');
  assert.equal(act(s,{type:'room'},start),12);
  assert.equal(act(s,{type:'room'},start),undefined);
  const next=new Date(2026,11,15,0,0).getTime();
  assert.equal(today(next)-today(next-1),1);
  const copy=restore(s,next);
  assert.equal(copy.scarf,'puff');
  assert.equal(copy.visits,2);
  assert.equal(copy.bonds.puff,4);
  assert.deepEqual(copy.bag,s.bag);
  assert.deepEqual(copy.done,{});
  assert.equal(act(copy,{type:'room'},next),2);
  assert.equal(act(copy,{type:'fetch',id:'puff'},next),'ball');
  assert.equal(act(restore(copy,start),{type:'room'},start),undefined);
});
test('a malformed save cannot invent items, plots or friendships or render untrusted labels',()=>{
  const bad={plots:[{id:'__proto__',ready:0},{id:'carrot',ready:'later'}],bag:{carrot:-3},pos:{x:-100,y:200},
    owned:['duck','duck','bad'],yard:['lamp','duck','duck'],buddy:'bear',bones:-1,scarf:'<img>',bonds:{corgi:500}};
  const s=readTown(bad,start);
  assert.deepEqual(s.owned,['duck']);assert.equal(s.bones,0);assert.equal(s.bag.carrot,0);assert.equal(s.buddy,null);
  assert.equal(s.bonds.corgi,10);assert.ok(free(s.pos));
  assert.deepEqual(s.yard.slice(0,3),[null,'duck',null]);
  assert.equal(s.scarf,'hana');assert.equal(s.plots.filter(Boolean).length,0);
  for(const id of ['bag','map','shop','today','yard','friends','bed','friend','hana']){
    const [,html]=panel(id,s,0,start,true);
    assert.doesNotMatch(html,/<img>|>tile<|undefined|NaN/);
  }
});
test('all dig sites, doors, planting positions, neighbours and yard slots are reachable without clipping',()=>{
  const targets=[...spots,...houses,...friends,...slots,...beds.map((p,i)=>({x:p.x,y:p.y+(i<3?-20:34)}))];
  for(const p of [spawn,...friends]){
    for(const q of targets){
      let last=p;
      for(const node of route(p,q)){
        const len=distance(last,node);
        for(let i=0;i<len;i++){
          const r=i/len,v={x:last.x+r*(node.x-last.x),y:last.y+r*(node.y-last.y)};
          assert.ok(free(v),JSON.stringify({p,q,v}));
          if(Math.abs(v.x-stream(v.y))<3)assert.ok(bridges.some(y=>Math.abs(v.y-y)<=14));
        }
        last=node;
      }
      assert.ok(distance(last,q)<12);
    }
  }
});
test('all four hand-drawn dogs animate with integer pixel geometry, including the earned scarves',()=>{
  const frames=(breed,dir,pose,scarf,time)=>{
    const ops=[];
    const c={fillStyle:'#321',fillRect(...a){assert.ok(a.every(Number.isInteger));ops.push([this.fillStyle,...a]);}};
    drawDog(c,breed,32,32,{dir,pose,time,scarf});
    assert.equal(c.fillStyle,'#321');return JSON.stringify(ops);
  };
  for(const id of ['hana','puff','corgi','bear'])for(const dir of ['down','left','up','right']){
    assert.notEqual(frames(id,dir,'walk',id,.04),frames(id,dir,'walk',id,.14));
  }
  assert.notEqual(frames('hana','down','idle','hana',0),frames('hana','down','idle','bear',0));
});
