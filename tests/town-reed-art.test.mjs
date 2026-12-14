import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {drawReed} from '../town-reed-art.js';
function frame(options){
  const pixels=new Uint32Array(184*86),stack=[];let calls=0;
  const g={fillStyle:'#123456',imageSmoothingEnabled:true,globalAlpha:.3,globalCompositeOperation:'multiply',
    save(){stack.push([this.fillStyle,this.imageSmoothingEnabled,this.globalAlpha,this.globalCompositeOperation]);},
    restore(){[this.fillStyle,this.imageSmoothingEnabled,this.globalAlpha,this.globalCompositeOperation]=stack.pop();},
    beginPath(){},rect(x,y,w,h){assert.deepEqual([x,y,w,h],[0,0,184,86]);},clip(){},clearRect(){pixels.fill(0);},
    fillRect(x,y,w,h){calls++;assert.ok([x,y,w,h].every(Number.isInteger));assert.ok(w>0&&h>0);assert.match(this.fillStyle,/^#[0-9a-f]{6}$/i);const c=parseInt(this.fillStyle.slice(1),16)+0xff000000;for(let j=Math.max(0,y);j<Math.min(86,y+h);j++)for(let i=Math.max(0,x);i<Math.min(184,x+w);i++)pixels[j*184+i]=c;},
  };
  drawReed(g,options);assert.equal(stack.length,0);assert.equal(g.fillStyle,'#123456');assert.equal(g.globalAlpha,.3);assert.equal(g.globalCompositeOperation,'multiply');assert.equal(g.imageSmoothingEnabled,true);
  return {pixels,calls,hash:createHash('sha256').update(Buffer.from(pixels.buffer)).digest('hex')};
}
test('six complete opaque pixel scenes preserve caller state and bounded paint cost',()=>{
  const hashes=[];for(let chapter=0;chapter<6;chapter++)for(const route of [0,1])for(const ready of [false,true]){const f=frame({chapter,route,ready,time:1.75});assert.ok(f.pixels.every(Boolean));assert.ok(new Set(f.pixels).size>40);assert.ok(f.calls<6000);hashes.push(f.hash);}assert.equal(new Set(hashes).size,24);
});
test('all chapters visibly respond to animation, route and completion with deterministic output',()=>{
  for(let chapter=0;chapter<6;chapter++){const base=frame({chapter,time:0});assert.equal(base.hash,frame({chapter,time:0}).hash);for(const change of [{time:1.75},{route:1},{ready:true}])assert.notEqual(base.hash,frame({chapter,...change}).hash);}
});
test('every chapter retains the player coat, crown and selected scarf without mutating the pet',()=>{
  for(const breed of ['hana','puff','corgi','bear']){const pet={breed,colors:['#a57652','#54362d','#ead7ab'],crown:true,blaze:true};const copy=structuredClone(pet);for(let chapter=0;chapter<6;chapter++){const f=frame({chapter,pet,scarf:'bear',time:.14});assert.ok(f.pixels.includes(0xff54362d),'custom ear colour remains visible');assert.ok(f.pixels.includes(0xffffca41),'crown remains visible');assert.notEqual(f.hash,frame({chapter,pet,scarf:'puff',time:.14}).hash);}assert.deepEqual(pet,copy);}
});
test('unsafe clocks and chapter selectors normalize predictably',()=>{
  assert.equal(frame().hash,frame({chapter:0,time:0,route:0}).hash);for(const chapter of [NaN,Infinity,-5])assert.equal(frame({chapter,time:NaN}).hash,frame().hash);assert.equal(frame({chapter:99}).hash,frame({chapter:5}).hash);assert.equal(frame({chapter:2.9,time:-3}).hash,frame({chapter:2,time:0}).hash);assert.equal(frame({route:9,time:Infinity}).hash,frame().hash);
});
