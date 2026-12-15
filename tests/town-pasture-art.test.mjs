import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {drawPasture,drawLamb} from '../town-pasture-art.js';
import {drawDog} from '../town-dogs.js?v=release10';

// Measure the finished, dependency-free raster, including overlap and clear
// behaviour. No browser objects or external image snapshots are needed.
function canvas(w=240,h=216){
  const pixels=new Uint32Array(w*h),ops=[],stack=[];
  const g={fillStyle:'#123456',imageSmoothingEnabled:true,globalAlpha:.37,globalCompositeOperation:'multiply',clearCount:0,
    save(){stack.push([this.fillStyle,this.imageSmoothingEnabled,this.globalAlpha,this.globalCompositeOperation]);},
    restore(){assert.ok(stack.length);[this.fillStyle,this.imageSmoothingEnabled,this.globalAlpha,this.globalCompositeOperation]=stack.pop();},
    beginPath(){},rect(x,y,u,v){assert.deepEqual([x,y,u,v],[0,0,w,h]);},clip(){},
    clearRect(x,y,u,v){assert.deepEqual([x,y,u,v],[0,0,w,h]);pixels.fill(0);this.clearCount++;},
    fillRect(x,y,u,v){
      assert.ok([x,y,u,v].every(Number.isInteger),'all artwork uses integer pixels');
      assert.ok(u>0&&v>0);assert.match(this.fillStyle,/^#[0-9a-f]{6}$/i);
      ops.push([x,y,u,v,this.fillStyle]);const color=parseInt(this.fillStyle.slice(1),16)+0xff000000;
      for(let j=Math.max(0,y);j<Math.min(h,y+v);j++)for(let i=Math.max(0,x);i<Math.min(w,x+u);i++)pixels[j*w+i]=color;
    },
  };
  return {g,pixels,ops,stack,hash:()=>createHash('sha256').update(Buffer.from(pixels.buffer)).digest('hex')};
}
function frame(data={}){
  const target=canvas();drawPasture(target.g,data);
  assert.equal(target.stack.length,0);assert.equal(target.g.fillStyle,'#123456');assert.equal(target.g.imageSmoothingEnabled,true);
  assert.equal(target.g.globalAlpha,.37);assert.equal(target.g.globalCompositeOperation,'multiply');assert.equal(target.g.clearCount,1);
  return target;
}
const scene={
  t:1.75,level:1,gate:{y:117,half:30},pet:{breed:'hana'},scarf:'hana',
  dog:{x:58,y:176,dir:'right',moving:true,bark:0,slow:false},
  bales:[{x:82,y:93,r:12},{x:144,y:157,r:13}],
  sheep:[{id:0,x:126,y:75,dir:'left'},{id:1,x:166,y:118,dir:'right',moving:true,scared:true},{id:2,x:219,y:142,dir:'down',home:true}],
  path:[{x:58,y:176},{x:90,y:165},{x:114,y:125}],
};
function changed(a,b){const out=[];for(let i=0;i<a.length;i++)if(a[i]!==b[i])out.push([i%240,Math.floor(i/240)]);return out;}

test('complete pasture is opaque, deterministic, detailed and restores the caller state',()=>{
  for(const gate of [{y:76,half:22},{y:76,half:42},{y:159,half:22},{y:159,half:42},{y:167,half:24}]){
    const data={...scene,gate},f=frame(data);
    assert.ok(f.pixels.every(Boolean));assert.ok(new Set(f.pixels).size>90,'light, depth and individual materials remain visible');
    assert.ok(f.ops.length<8500,`bounded per-frame paint cost: ${f.ops.length}`);
    assert.equal(f.hash(),frame(data).hash());
  }
});

test('the entire movable gate aperture remains visibly open and its two terminal posts remain visible',()=>{
  const fence=new Set(['#f6efd6','#fff9e3','#bcc6a5','#84967c'].map(c=>parseInt(c.slice(1),16)+0xff000000));
  const gates=[...([76,117,159].flatMap(y=>[22,30,42].map(half=>({y,half})))),{y:167,half:24}];
  for(const {y,half} of gates){
    const f=frame({gate:{y,half},reduced:true});
    for(let py=y-half;py<y+half;py++){
      assert.ok(!fence.has(f.pixels[py*240+196]),`unblocked opening at ${y} ± ${half}, row ${py}`);
    }
    assert.ok(fence.has(f.pixels[(y-half-4)*240+194]),'upper cream gate post');
    assert.ok(fence.has(f.pixels[(y+half+4)*240+194]),'lower cream gate post');
  }
});

test('sheep have distinct identities, four readable facings, moving gaits and alert or settled expressions',()=>{
  const base={reduced:false,t:0,sheep:[{id:0,x:110,y:125,dir:'down'}]};
  const plain=frame(base).hash();
  const variants=[];
  for(const id of [0,1,2])for(const dir of ['down','up','left','right']){
    const sheep={id,x:110,y:125,dir},still=frame({...base,sheep:[sheep]});variants.push(still.hash());
    assert.notEqual(still.hash(),frame({...base,sheep:[{...sheep,scared:true}]}).hash(),'alert pose is visible in every facing');
    assert.ok([.12,.24].some(t=>frame({...base,t,sheep:[sheep]}).hash()!==frame({...base,t,sheep:[{...sheep,moving:true}]}).hash()),'gait changes the lamb at the same scenery clock');
  }
  assert.equal(new Set(variants).size,12);
  assert.notEqual(plain,frame({...base,sheep:[{...base.sheep[0],home:true}]}).hash(),'settled sheep have relaxed faces');
  const empty=frame({t:0}).pixels;
  for(const dir of ['down','up','left','right']){
    const pixels=frame({t:0,sheep:[{id:0,x:110,y:125,dir}]}).pixels;
    const bounds=changed(empty,pixels);
    assert.ok(bounds.every(([x,y])=>x>=99&&x<=120&&y>=107&&y<125),'fluffy lamb stays small and feet stay anchored');
  }
});

test('the 0.68 dog uses one exact uniform mapping and keeps the custom coat, crown and scarf',()=>{
  for(const breed of ['hana','puff','corgi','bear'])for(const dir of ['left','right','up','down']){
    const pet={breed,colors:['#a57652','#54362d','#ead7ab'],crown:true,blaze:true},dog={x:111,y:170,dir,moving:true};
    const f=frame({t:.14,dog,pet,scarf:'bear'}),expected=canvas();
    const ink={fillStyle:'#123456',fillRect(x,y,w,h){
      const left=Math.round(x*.68),top=Math.round(y*.68),right=Math.round((x+w)*.68),bottom=Math.round((y+h)*.68);
      if(right>left&&bottom>top){expected.g.fillStyle=this.fillStyle;expected.g.fillRect(111+left,170+top,right-left,bottom-top);}
    }};
    drawDog(ink,'hana',0,0,{pet,scarf:'bear',dir,pose:'walk',time:.14});
    for(let i=0;i<expected.pixels.length;i++)if(expected.pixels[i])assert.equal(f.pixels[i],expected.pixels[i],'source dog proportions and details are retained');
    assert.ok(f.pixels.includes(0xff54362d),'chosen ear colour');assert.ok(f.pixels.includes(0xffffca41),'crown');
    assert.notEqual(f.hash(),frame({t:.14,dog,pet,scarf:'puff'}).hash(),'chosen scarf');
  }
});

test('reduced motion freezes every clock while game-state changes still render',()=>{
  const data={...scene,reduced:true,dog:{...scene.dog,bark:.3}};
  assert.equal(frame({...data,t:0}).hash(),frame({...data,t:153.4}).hash());
  assert.notEqual(frame({...scene,t:0}).hash(),frame({...scene,t:1.75}).hash(),'ordinary scenery and gaits animate');
  assert.notEqual(frame(data).hash(),frame({...data,dog:{...data.dog,x:74}}).hash(),'reduced motion still follows actual positions');
  assert.notEqual(frame(data).hash(),frame({...data,gate:{y:90,half:25}}).hash(),'reduced motion still follows the gate');
  assert.notEqual(frame({...scene,dog:{...scene.dog,slow:true}}).hash(),frame(scene).hash(),'slow walking uses a slower gait');
});

test('bark expands from a small ring to a wide ripple using remaining seconds',()=>{
  const dog={x:110,y:135,dir:'down'},empty=frame({dog}).pixels;
  const radii=[];
  for(const bark of [.5,.3,.01]){
    const differences=changed(empty,frame({dog:{...dog,bark}}).pixels);
    assert.ok(differences.length>8);
    radii.push(Math.max(...differences.map(([x,y])=>Math.hypot(x-110,y-128))));
  }
  assert.ok(radii[0]<=11);assert.ok(radii[1]>29&&radii[1]<=31);assert.ok(radii[2]>58&&radii[2]<=61);
  assert.equal(frame({dog:{...dog,bark:0}}).hash(),frame({dog:{...dog,bark:-1}}).hash());
});

test('path, hay bales, level flowers and foot-based occlusion are visible without mutating input',()=>{
  const data=structuredClone(scene),copy=structuredClone(data),f=frame(data);
  for(const change of [{path:[]},{bales:[]},{level:2},{sheep:[]}])assert.notEqual(f.hash(),frame({...scene,...change}).hash());
  assert.deepEqual(data,copy);
  const flock=[{id:0,x:120,y:121,dir:'down'},{id:1,x:120,y:133,dir:'down'}];
  assert.equal(frame({sheep:flock}).hash(),frame({sheep:[...flock].reverse()}).hash(),'depth follows feet instead of input order');
  const top=frame({sheep:[flock[0]],bales:[{x:120,y:133,r:12}]}).pixels;
  const lower=frame({bales:[{x:120,y:133,r:12}]}).pixels;
  for(let y=121;y<131;y++)for(let x=117;x<124;x++)assert.equal(top[y*240+x],lower[y*240+x],'near hay correctly occludes distant wool');
});

test('entry lamb fits a 24 × 24 foot-anchored icon and never clears its surroundings',()=>{
  for(const [x,y] of [[70,50],[70.3,50.4],[NaN,Infinity]]){
    const f=canvas();f.g.clearRect=()=>assert.fail('icon clears its background');drawLamb(f.g,x,y);
    const ax=Number.isFinite(x)?Math.round(x):0,ay=Number.isFinite(y)?Math.round(y):0;
    assert.equal(f.g.fillStyle,'#123456');assert.equal(f.stack.length,0);assert.ok(f.ops.length>40);
    for(const [px,py,w,h] of f.ops){assert.ok(px>=ax-12&&px+w<=ax+12);assert.ok(py>=ay-24&&py+h<=ay);}
  }
});

test('nonfinite clocks and incomplete render data fall back without invalid geometry',()=>{
  for(const t of [NaN,Infinity,-5])assert.equal(frame({t}).hash(),frame().hash());
  assert.equal(frame({gate:{y:NaN,half:Infinity},level:NaN,bales:null,sheep:null,path:null,dog:{x:NaN,y:0}}).hash(),frame().hash());
  assert.equal(frame({gate:{y:0,half:100}}).hash(),frame({gate:{y:76,half:42}}).hash());
  assert.equal(frame({bales:[null,{x:NaN,y:1}],sheep:[{},undefined],path:[{x:1,y:Infinity}]}).hash(),frame().hash());
});
