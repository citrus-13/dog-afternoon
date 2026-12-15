import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {drawLead,drawToken} from '../town-lead-art.js';

const kinds=['boat','bell','ribbon','lamp','shell','letter'];
const phases=['invite','run','wait','search','found'];
const hero={x:160,y:170,dir:'right'};
const spots=[{x:80,y:100},{x:240,y:110}];
const base={hero,spots,kind:'ribbon',focus:0,progress:0,time:0,marks:[]};
const digest=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');

function context({dx=0,dy=0,failAt=Infinity}={}){
  const calls=[],pixels=new Map(),stack=[];
  const props=['fillStyle','imageSmoothingEnabled','globalAlpha','globalCompositeOperation','offset'];
  const g={fillStyle:'#102030',imageSmoothingEnabled:true,globalAlpha:.37,
    globalCompositeOperation:'multiply',offset:[dx,dy],
    save(){stack.push(props.map(k=>this[k]));},
    restore(){const state=stack.pop();assert.ok(state,'restore has a matching save');props.forEach((k,i)=>this[k]=state[i]);},
    fillRect(x,y,w,h){
      assert.ok([x,y,w,h].every(Number.isInteger),'all painting follows the logical pixel grid');
      assert.ok(w>0&&h>0,'every paint rectangle has a positive area');
      assert.match(this.fillStyle,/^#[0-9a-f]{6}([0-9a-f]{2})?$/i);
      assert.equal(this.imageSmoothingEnabled,false);assert.equal(this.globalCompositeOperation,'source-over');
      assert.equal(this.globalAlpha,1);
      calls.push({x,y,w,h,color:this.fillStyle});
      if(calls.length===failAt)throw new Error('test paint failure');
      for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)pixels.set(`${i+dx},${j+dy}`,this.fillStyle);
    },
  };
  const initial=props.map(k=>g[k]);
  function restored(){assert.equal(stack.length,0);assert.deepEqual(props.map(k=>g[k]),initial);}
  return {g,calls,pixels,restored};
}
function frame(view={},options){
  const c=context(options);drawLead(c.g,{...base,...view});c.restored();
  return {...c,hash:digest([...c.pixels].sort())};
}
function icon(kind,time=0,options){
  const c=context(options);drawToken(c.g,kind,40,50,time);c.restored();
  return {...c,hash:digest([...c.pixels].sort())};
}
function crop(frame,x,y,w=29,h=27){
  const entries=[...frame.pixels].flatMap(([key,color])=>{
    const [u,v]=key.split(',').map(Number);
    return u>=x-w/2&&u<=x+w/2&&v>=y-h/2&&v<=y+h/2?[[u-x,v-y,color]]:[];
  }).sort((a,b)=>a[1]-b[1]||a[0]-b[0]);
  return {hash:digest(entries),size:entries.length,colors:new Set(entries.map(p=>p[2]))};
}

test('six distinct album keepsakes fit a centred 20 by 20 cell and preserve the camera and canvas state',()=>{
  const hashes=[];
  for(const kind of kinds){
    const f=icon(kind,.8,{dx:23,dy:-17});hashes.push(f.hash);
    assert.ok(f.pixels.size>80,`${kind} has a complete silhouette`);
    assert.ok(new Set(f.pixels.values()).size>=4,`${kind} has defined outline, shade and highlights`);
    for(const key of f.pixels.keys()){
      const [x,y]=key.split(',').map(Number);
      assert.ok(x>=40-10+23&&x<40+10+23&&y>=50-10-17&&y<50+10-17,`${kind} stays inside its album cell`);
    }
    assert.ok(f.calls.length<250,'small props have bounded paint cost');
  }
  assert.equal(new Set(hashes).size,kinds.length);
});

test('each phase uses world coordinates, leaves the input intact, and restores every touched canvas setting',()=>{
  for(const phase of phases)for(const kind of kinds){
    const view=structuredClone({...base,phase,kind,time:.8,progress:.4,marks:[{x:100,y:140},{x:130,y:155}]});
    const before=structuredClone(view),f=frame(view,{dx:19,dy:-8});
    assert.deepEqual(view,before);
    assert.ok(f.calls.length>20&&f.calls.length<2000);
    assert.ok(f.pixels.has('149,147'),'the second paw stays at its translated world location');
    assert.equal(f.hash,frame(view,{dx:19,dy:-8}).hash,'the same clock and state paint the same frame');
  }
});

test('invitations contain the requested keepsake, while running has only small nose-level scent curls',()=>{
  const hashes=[];
  for(const kind of kinds){
    const invite=frame({phase:'invite',kind});hashes.push(invite.hash);
    assert.equal(invite.hash,frame({phase:'wait',kind}).hash);
    assert.ok(crop(invite,hero.x,hero.y-47,32,28).size>500,'compact invitation is centred above the puppy');
  }
  assert.equal(new Set(hashes).size,6);
  for(const dir of ['left','right','up','down']){
    const f=frame({phase:'run',hero:{...hero,dir}});
    assert.ok(f.pixels.size>15&&f.pixels.size<100);
    assert.equal(crop(f,hero.x,hero.y-47,22,18).size,0,'running never carries an invitation bubble');
    assert.equal(f.hash,frame({phase:'run',hero:{...hero,dir},kind:'bell'}).hash,'running has no collectible icon');
  }
});

test('search offers two distinct tufts and exposes each clue only in the focused tuft',()=>{
  const quiet=frame({phase:'search',focus:-1});
  assert.notEqual(crop(quiet,spots[0].x,spots[0].y).hash,crop(quiet,spots[1].x,spots[1].y).hash);
  for(let focus=0;focus<2;focus++){
    const other=1-focus,hashes=[];
    for(const kind of kinds){
      const f=frame({phase:'search',kind,focus});
      const selected=crop(f,spots[focus].x,spots[focus].y);
      hashes.push(selected.hash);
      assert.notEqual(selected.hash,crop(quiet,spots[focus].x,spots[focus].y).hash,'the true prop peeks through its own grass');
      assert.equal(crop(f,spots[other].x,spots[other].y).hash,crop(quiet,spots[other].x,spots[other].y).hash,'the other tuft does not leak the clue');
    }
    assert.equal(new Set(hashes).size,6,`all six visible tips stay distinct in tuft ${focus}`);
  }
});

test('touching the correct tuft provides visible feedback, including with reduced motion',()=>{
  for(const focus of [0,1])for(const reduced of [false,true]){
    const idle=frame({phase:'search',focus,reduced}),held=frame({phase:'search',focus,reduced,progress:.8});
    assert.notEqual(idle.hash,held.hash,'held grass opens and the prop rises');
    const other=spots[1-focus];
    assert.equal(crop(idle,other.x,other.y).hash,crop(held,other.x,other.y).hash);
  }
  assert.equal(frame({phase:'search',focus:-1,progress:0}).hash,frame({phase:'search',focus:-1,progress:.9}).hash);
});

test('discovery displays a larger sparkling prop above the dog and removes both hiding places',()=>{
  const hashes=[];
  for(const kind of kinds){
    const f=frame({phase:'found',kind});hashes.push(f.hash);
    assert.ok(crop(f,hero.x,hero.y-49,31,31).size>icon(kind).pixels.size,'the discovered keepsake is larger than its album icon');
    for(const spot of spots)assert.equal(crop(f,spot.x,spot.y).size,0,'no tuft survives discovery');
    assert.ok(crop(f,hero.x,hero.y-49,44,44).size>crop(f,hero.x,hero.y-49,29,29).size,'sparkles surround the collectible');
  }
  assert.equal(new Set(hashes).size,6);
});

test('animation is visible in every phase and reduced motion freezes ambient movement completely',()=>{
  for(const phase of phases){
    assert.notEqual(frame({phase,time:0}).hash,frame({phase,time:.8}).hash,`${phase} animates`);
    for(const progress of [0,.8])assert.equal(
      frame({phase,reduced:true,time:0,progress}).hash,
      frame({phase,reduced:true,time:83.27,progress}).hash,
      `${phase} respects reduced motion during passive and held states`,
    );
  }
});

test('invalid optional values are deterministic and malformed coordinates cannot paint outside the scene',()=>{
  for(const time of [NaN,Infinity,-5]){
    assert.equal(frame({phase:'search',time}).hash,frame({phase:'search',time:0}).hash);
    assert.equal(icon('lamp',time).hash,icon('lamp',0).hash);
  }
  assert.equal(icon('unknown').hash,icon('boat').hash);
  assert.equal(frame({phase:'search',progress:NaN}).hash,frame({phase:'search',progress:0}).hash);
  assert.equal(frame({phase:'search',progress:9}).hash,frame({phase:'search',progress:1}).hash);
  assert.equal(frame({phase:'search',focus:99}).hash,frame({phase:'search',focus:-1}).hash);
  assert.equal(frame({phase:'search',marks:[null,{x:NaN,y:1}]}).hash,frame({phase:'search'}).hash);
  for(const view of [null,{}, {hero:{x:Infinity,y:0}}, {hero:{x:0,y:NaN}}]){
    const c=context();drawLead(c.g,view);c.restored();assert.equal(c.calls.length,0);
  }
  const c=context();drawToken(c.g,'bell',NaN,2);c.restored();assert.equal(c.calls.length,0);
});

test('both public painters restore the caller state even if the canvas rejects a paint',()=>{
  for(const paint of [g=>drawToken(g,'boat',10,10),g=>drawLead(g,{...base,phase:'search'})]){
    const c=context({failAt:10});assert.throws(()=>paint(c.g),/test paint failure/);c.restored();
  }
});
