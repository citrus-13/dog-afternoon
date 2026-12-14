import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {drawStory,drawBeacon} from '../town-story-art.js';

// Small, dependency-free raster target. Besides checking geometry, it catches
// accidental transparency and measures the finished frame rather than snapshots
// of the implementation's drawing-call order.
function canvas(width=184,height=86){
  const pixels=new Uint32Array(width*height),ops=[],stack=[];
  const ctx={
    fillStyle:'#123456',imageSmoothingEnabled:true,globalAlpha:.37,globalCompositeOperation:'multiply',
    clearCount:0,depth:0,
    save(){stack.push({fillStyle:this.fillStyle,imageSmoothingEnabled:this.imageSmoothingEnabled,globalAlpha:this.globalAlpha,globalCompositeOperation:this.globalCompositeOperation});this.depth++;},
    restore(){assert.ok(stack.length,'balanced state stack');Object.assign(this,stack.pop());this.depth--;},
    beginPath(){},rect(x,y,w,h){assert.deepEqual([x,y,w,h],[0,0,width,height]);},clip(){},
    clearRect(x,y,w,h){assert.deepEqual([x,y,w,h],[0,0,width,height]);pixels.fill(0);this.clearCount++;},
    fillRect(x,y,w,h){
      assert.ok([x,y,w,h].every(Number.isInteger),'all artwork stays on the integer pixel grid');
      assert.ok(w>0&&h>0,'every paint rectangle has a positive area');
      assert.match(this.fillStyle,/^#[0-9a-f]{6}$/i,'all colours are explicit opaque RGB');
      const color=parseInt(this.fillStyle.slice(1),16)+0xff000000;
      ops.push([x,y,w,h,this.fillStyle]);
      for(let j=Math.max(0,y);j<Math.min(height,y+h);j++)for(let i=Math.max(0,x);i<Math.min(width,x+w);i++)pixels[j*width+i]=color;
    },
  };
  return {ctx,pixels,ops,hash:()=>createHash('sha256').update(Buffer.from(pixels.buffer)).digest('hex')};
}
function story(options){const target=canvas();drawStory(target.ctx,options);return target;}

test('all seven story chapters fully repaint a crisp 184 × 86 frame and restore caller state',()=>{
  for(let chapter=0;chapter<7;chapter++)for(const route of [0,1])for(const lit of [false,true]){
    const {ctx,pixels,ops}=story({chapter,route,lit,time:1.75});
    assert.equal(ctx.clearCount,1);assert.equal(ctx.depth,0);
    assert.equal(ctx.fillStyle,'#123456');assert.equal(ctx.imageSmoothingEnabled,true);
    assert.equal(ctx.globalAlpha,.37);assert.equal(ctx.globalCompositeOperation,'multiply');
    assert.ok(pixels.every(Boolean),'no transparent gaps left by the preceding story');
    assert.ok(new Set(pixels).size>=40,'depth and palette remain present at the finished pixel level');
    assert.ok(ops.length<5000,`chapter ${chapter} remains bounded for the 12 fps loop (${ops.length} rectangles)`);
  }
});

test('chapters, route glass, completion and clock each produce visible narrative changes',()=>{
  const hashes=[];
  for(let chapter=0;chapter<7;chapter++){
    const options={chapter,time:0},first=story(options).hash();hashes.push(first);
    assert.equal(first,story(options).hash(),'fixed inputs reproduce the same picture');
    assert.notEqual(first,story({...options,route:1}).hash(),`chapter ${chapter} shows the sea-glass route`);
    assert.notEqual(first,story({...options,lit:true}).hash(),`chapter ${chapter} shows completion`);
    assert.notEqual(first,story({...options,time:1.75}).hash(),`chapter ${chapter} has subtle animation`);
  }
  assert.equal(new Set(hashes).size,7,'all seven compositions are distinct');
});

test('every story keeps the player custom coat, crown and selected scarf, without modifying the pet',()=>{
  for(const breed of ['hana','puff','corgi','bear']){
    const pet={breed,name:'豆豆',colors:['#a57652','#54362d','#ead7ab'],blaze:true,crown:true};
    const before=structuredClone(pet);
    for(let chapter=0;chapter<7;chapter++){
      const result=story({chapter,pet,scarf:'bear',time:.14});
      assert.ok(result.ops.some(o=>o[4]==='#54362d'),'player ear colour is painted');
      assert.ok(result.ops.some(o=>o[4]==='#ffca41'),'player crown is painted');
      assert.ok(result.pixels.includes(0xff54362d),'player custom coat remains visible in final frame');
      assert.ok(result.pixels.includes(0xffffca41),'player crown remains visible in final frame');
      const standard=story({chapter,pet:{...pet,colors:undefined},scarf:'bear',time:.14});
      assert.ok(result.pixels.reduce((n,p,i)=>n+(p!==standard.pixels[i]),0)>100,'custom coat changes the visible dog');
      assert.notEqual(result.hash(),story({chapter,pet,scarf:'puff',time:.14}).hash(),'scarf choice stays visible');
    }
    assert.deepEqual(pet,before);
  }
});

test('the beacon stays within 30 × 40 pixels at its foot anchor and never clears its surroundings',()=>{
  for(const lit of [false,true])for(const route of [0,1])for(const time of [0,.5,2]){
    const {ctx,ops}=canvas();drawBeacon(ctx,40.3,60.3,{lit,route,time});
    assert.equal(ctx.fillStyle,'#123456');assert.equal(ctx.clearCount,0);assert.equal(ctx.depth,0);
    for(const [x,y,w,h] of ops){assert.ok(x>=25&&x+w<=55);assert.ok(y>=20&&y+h<=60);}
    assert.ok(ops.some(o=>o[1]===20),'roof reaches the documented top');
    assert.ok(ops.some(o=>o[1]+o[3]===60),'base reaches the foot anchor');
    assert.ok(ops.length<140,'beacon is small enough for a world overlay');
  }
  const raster=options=>{const target=canvas();drawBeacon(target.ctx,90,60,options);return target.hash();};
  assert.notEqual(raster({lit:false}),raster({lit:true}));
  assert.notEqual(raster({lit:true,route:0}),raster({lit:true,route:1}));
});

test('missing or nonfinite scene selectors and clocks fall back to stable safe artwork',()=>{
  assert.equal(story().hash(),story({chapter:0,time:0,route:0}).hash());
  for(const chapter of [NaN,Infinity,-12])assert.equal(story({chapter,time:NaN}).hash(),story({chapter:0,time:0}).hash());
  assert.equal(story({chapter:12}).hash(),story({chapter:6}).hash());
  assert.equal(story({chapter:2.9}).hash(),story({chapter:2}).hash());
  assert.equal(story({route:99,time:Infinity}).hash(),story({route:0,time:0}).hash());
  assert.equal(story({chapter:3,time:-1}).hash(),story({chapter:3,time:0}).hash());
  const {ctx,ops}=canvas();drawBeacon(ctx,NaN,Infinity,{time:NaN});
  assert.ok(ops.every(o=>o.slice(0,4).every(Number.isFinite)));
});

test('daily postcards are complete distinct scenes and leave the main story default unchanged',()=>{
  const hashes=[];
  for(let chapter=0;chapter<7;chapter++){
    const frame=story({chapter,postcard:true,time:1.75,lit:true});hashes.push(frame.hash());
    assert.ok(frame.pixels.every(Boolean));assert.ok(frame.ops.length<5000);
    assert.equal(frame.ctx.depth,0);assert.equal(frame.ctx.fillStyle,'#123456');
    assert.equal(story({chapter}).hash(),story({chapter,postcard:false}).hash());
    if(chapter!==4)assert.notEqual(frame.hash(),story({chapter,time:1.75,lit:true}).hash());
    const pet={breed:'hana',colors:['#a57652','#54362d','#ead7ab']};
    const custom=story({chapter,postcard:true,pet,scarf:'bear',time:1.75});
    assert.ok(custom.pixels.includes(0xff54362d),'daily postcard retains player custom ears');
    assert.notEqual(custom.hash(),story({chapter,postcard:true,pet,scarf:'puff',time:1.75}).hash());
  }
  assert.equal(new Set(hashes).size,7);
  assert.ok(story({chapter:0,postcard:true}).pixels.includes(0xffd67550),'crab shell remains visible');
  assert.ok(story({chapter:1,postcard:true}).pixels.includes(0xff4e4b54),'bear companion remains visible');
  assert.ok(story({chapter:2,postcard:true}).pixels.includes(0xff346d9b),'blue ball remains visible');
  assert.ok(story({chapter:6,postcard:true}).pixels.includes(0xffcf9b83),'home rug remains visible');
});
