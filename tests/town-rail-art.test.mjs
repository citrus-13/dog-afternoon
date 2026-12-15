import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {drawRail,drawEngine} from '../town-rail-art.js';

function canvas(w=240,h=112){
  const pixels=new Uint32Array(w*h),stack=[],calls=[];
  const g={fillStyle:'#123456',imageSmoothingEnabled:true,globalAlpha:.3,globalCompositeOperation:'multiply',
    save(){stack.push([this.fillStyle,this.imageSmoothingEnabled,this.globalAlpha,this.globalCompositeOperation]);},
    restore(){[this.fillStyle,this.imageSmoothingEnabled,this.globalAlpha,this.globalCompositeOperation]=stack.pop();},
    beginPath(){},rect(x,y,u,v){assert.deepEqual([x,y,u,v],[0,0,w,h]);},clip(){},clearRect(){pixels.fill(0);},
    fillRect(x,y,u,v){assert.ok([x,y,u,v].every(Number.isInteger));assert.ok(u>0&&v>0);assert.match(this.fillStyle,/^#[0-9a-f]{6}$/i);calls.push([x,y,u,v]);const c=parseInt(this.fillStyle.slice(1),16)+0xff000000;for(let j=Math.max(0,y);j<Math.min(h,y+v);j++)for(let i=Math.max(0,x);i<Math.min(w,x+u);i++)pixels[j*w+i]=c;},
  };
  return {g,pixels,calls,stack};
}
function frame(options){
  const f=canvas();drawRail(f.g,options);assert.equal(f.stack.length,0);assert.equal(f.g.fillStyle,'#123456');assert.equal(f.g.imageSmoothingEnabled,true);assert.equal(f.g.globalAlpha,.3);assert.equal(f.g.globalCompositeOperation,'multiply');
  return {...f,hash:createHash('sha256').update(Buffer.from(f.pixels.buffer)).digest('hex')};
}
test('nine opaque station themes and two routes render deterministically on the integer pixel grid',()=>{
  const hashes=[];
  for(let stop=0;stop<9;stop++)for(const route of [0,1]){
    const f=frame({stop,route,t:1.75});assert.ok(f.pixels.every(Boolean));assert.ok(new Set(f.pixels).size>45);assert.ok(f.calls.length<7000);assert.equal(f.hash,frame({stop,route,t:1.75}).hash);hashes.push(f.hash);
  }
  assert.equal(new Set(hashes).size,18);
});
test('motion, boarding, neighbor and reunion each affect every stop; reduced motion freezes all clocks',()=>{
  for(let stop=0;stop<9;stop++){
    const base=frame({stop});for(const change of [{t:1.75},{travel:true},{friend:{breed:'puff'}},{complete:true}])assert.notEqual(base.hash,frame({stop,...change}).hash);
    for(const travel of [false,true])for(const complete of [false,true])assert.equal(frame({stop,travel,complete,reduced:true,t:0,friend:{breed:'corgi'}}).hash,frame({stop,travel,complete,reduced:true,t:13,friend:{breed:'corgi'}}).hash);
    assert.notEqual(frame({stop,travel:true,t:0}).hash,frame({stop,travel:true,t:2}).hash);
  }
});
test('full sized player coat, crown and selected scarf remain visible while stopped and travelling',()=>{
  for(const breed of ['hana','puff','corgi','bear']){
    const pet={breed,colors:['#a57652','#54362d','#ead7ab'],crown:true,blaze:true},copy=structuredClone(pet);
    for(let stop=0;stop<9;stop++)for(const travel of [false,true]){
      const f=frame({pet,stop,travel,scarf:'bear',t:.14});assert.ok(f.pixels.includes(0xff54362d),'custom ear');assert.ok(f.pixels.includes(0xffffca41),'crown');assert.notEqual(f.hash,frame({pet,stop,travel,scarf:'puff',t:.14}).hash);
    }
    assert.deepEqual(pet,copy);
  }
});
test('neighbor custom coat is visible at stations and its data stays unchanged',()=>{
  const friend={breed:'bear',colors:['#8f68a0','#724c84','#edd9c9'],blaze:true,crown:true},copy=structuredClone(friend);
  for(const complete of [false,true])assert.ok(frame({friend,complete}).pixels.includes(0xff724c84));assert.deepEqual(friend,copy);
});
test('invalid selectors and clocks normalize; completion always stops the train',()=>{
  for(const stop of [NaN,Infinity,-2])assert.equal(frame({stop,t:NaN}).hash,frame().hash);
  assert.equal(frame({stop:200}).hash,frame({stop:8}).hash);assert.equal(frame({stop:2.9,t:-1,route:9}).hash,frame({stop:2}).hash);
  assert.equal(frame({t:Infinity}).hash,frame().hash);assert.equal(frame({complete:true,travel:true}).hash,frame({complete:true}).hash);
});
test('map engine fits its 28 by 22 envelope without clearing or changing caller style',()=>{
  for(const t of [0,.5,1.7,NaN,Infinity]){
    const f=canvas();f.g.clearRect=()=>assert.fail('icon clears background');drawEngine(f.g,70,50,t);assert.equal(f.g.fillStyle,'#123456');assert.ok(f.calls.length>20);
    for(const [x,y,w,h] of f.calls){assert.ok(x>=56&&x+w<=84);assert.ok(y>=39&&y+h<=61);}
  }
});
