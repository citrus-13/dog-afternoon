import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {drawYear,yearPage} from '../town-year.js';

const pet={name:'小满',breed:'hana',scarf:'bear',colors:['#a57652','#54362d','#ead7ab'],blaze:true,crown:true};
const friend={name:'豆花',breed:'puff',scarf:'corgi',colors:['#7cabc1','#374169','#e9d8bd'],blaze:true};
const allowed=new Set(['morning','sea','firefly','rain','snow','party','trail','dew','duet']);
function frame(options){
  const pixels=new Uint32Array(184*86),stack=[];let calls=0;
  const g={fillStyle:'#123456',imageSmoothingEnabled:true,globalAlpha:.3,globalCompositeOperation:'multiply',
    save(){stack.push([this.fillStyle,this.imageSmoothingEnabled,this.globalAlpha,this.globalCompositeOperation]);},
    restore(){[this.fillStyle,this.imageSmoothingEnabled,this.globalAlpha,this.globalCompositeOperation]=stack.pop();},
    beginPath(){},rect(x,y,w,h){assert.deepEqual([x,y,w,h],[0,0,184,86]);},clip(){},clearRect(){pixels.fill(0);},
    fillRect(x,y,w,h){
      calls++;assert.ok([x,y,w,h].every(Number.isInteger),'all painting stays on the pixel grid');assert.ok(w>0&&h>0);assert.match(this.fillStyle,/^#[0-9a-f]{6}$/i);
      const color=parseInt(this.fillStyle.slice(1),16)+0xff000000;
      for(let j=Math.max(0,y);j<Math.min(86,y+h);j++)for(let i=Math.max(0,x);i<Math.min(184,x+w);i++)pixels[j*184+i]=color;
    },
  };
  drawYear(g,options);assert.equal(stack.length,0);assert.equal(g.fillStyle,'#123456');assert.equal(g.imageSmoothingEnabled,true);assert.equal(g.globalAlpha,.3);assert.equal(g.globalCompositeOperation,'multiply');
  return {pixels,calls,hash:createHash('sha256').update(Buffer.from(pixels.buffer)).digest('hex')};
}

test('twelve complete episodes each have two meaningful choices and a named recurring friend',()=>{
  const titles=new Set(),dates=[],kinds=new Set(),copy=structuredClone({pet,friend});
  for(let chapter=0;chapter<12;chapter++){
    const first=yearPage({chapter,pet,friend}),second=yearPage({chapter,pet,friend,choices:1<<chapter});
    titles.add(first.title);dates.push(first.date);
    for(const page of [first,second]){
      assert.equal(page.options.length,2);assert.notEqual(...page.options);
      for(const option of page.options)assert.ok(option.length>0&&option.length<=12);
      for(const key of ['intro','play','end']){
        assert.ok(page[key].length>=33&&page[key].length<=55,chapter+' '+key+' remains one compact beat');
        assert.doesNotMatch(page[key],/undefined|NaN|@|<[^>]*>/);
      }
      assert.ok(allowed.has(page.kind));kinds.add(page.kind);assert.ok(page.action.length>=4&&page.action.length<=12);
      assert.match(page.intro+page.play+page.end,/小满/);assert.match(page.intro+page.play+page.end,/豆花/);
    }
    assert.notEqual(first.play,second.play,'the player sees a response to each decision');
    assert.notEqual(first.end,second.end,'both choices have their own consequence');
    assert.deepEqual(first.options,second.options);
  }
  assert.equal(titles.size,12);for(const season of ['春','夏','秋','冬'])assert.ok(dates.some(d=>d.startsWith(season)));
  assert.equal(kinds.size,9);assert.deepEqual({pet,friend},copy);
});

test('earlier choices echo later without letting future choices rewrite the past',()=>{
  assert.notEqual(yearPage({chapter:7,choices:1<<7}).play,yearPage({chapter:7,choices:(1<<7)|(1<<3)}).play,'winter seedlings return in spring');
  assert.notEqual(yearPage({chapter:8,choices:1<<8}).play,yearPage({chapter:8,choices:(1<<8)|(1<<7)}).play,'spring garden becomes the source of a flower');
  assert.notEqual(yearPage({chapter:11}).play,yearPage({chapter:11,choices:1<<1}).play,'the given shell comes back at the birthday');
  assert.notEqual(yearPage({chapter:11}).end,yearPage({chapter:11,choices:1}).end,'the reserved seat or path is remembered');
  for(let chapter=0;chapter<11;chapter++){
    const futureBits=4095^((1<<(chapter+1))-1);
    assert.deepEqual(yearPage({chapter,pet,friend,choices:futureBits}),yearPage({chapter,pet,friend}));
  }
  for(const choices of [0,4095]){
    assert.match(yearPage({chapter:11,choices,route:0}).end,/退了三步/);
    assert.match(yearPage({chapter:11,choices,route:1}).end,/背过身坐下/);
    assert.match(yearPage({chapter:11,choices}).intro,/初见.*小生日/);
    assert.match(yearPage({chapter:11,choices}).end,/明年，也坐这里/);
  }
});

test('all branch histories yield stable independent page objects and valid activity kinds',()=>{
  for(let choices=0;choices<4096;choices++)for(let chapter=0;chapter<12;chapter++){
    const page=yearPage({chapter,choices});assert.ok(allowed.has(page.kind));assert.ok(page.end.length);
  }
  const page=yearPage();page.options[0]='changed';assert.notEqual(yearPage().options[0],'changed');
  assert.deepEqual(yearPage({chapter:99,choices:Infinity}),yearPage({chapter:11}));
  for(const chapter of [NaN,Infinity,-4])assert.deepEqual(yearPage({chapter}),yearPage());
  assert.deepEqual(yearPage({chapter:2.9,choices:-1}),yearPage({chapter:2}));
});

test('twelve opaque tableaux are distinct before and after the story event',()=>{
  const hashes=[];
  for(let chapter=0;chapter<12;chapter++)for(const ready of [false,true]){
    const f=frame({chapter,pet,friend,ready,time:1.75});hashes.push(f.hash);
    assert.ok(f.pixels.every(Boolean),'there are no transparent margins');assert.ok(new Set(f.pixels).size>45,'the scene includes a full landscape');
    assert.ok(f.calls<10000,'bounded painting cost');
  }
  assert.equal(new Set(hashes).size,24);
});

test('art is deterministic, animated and responds to choices and the first trust route',()=>{
  for(let chapter=0;chapter<12;chapter++){
    const base=frame({chapter,pet,friend,time:0});
    assert.equal(base.hash,frame({chapter,pet,friend,time:0}).hash);
    assert.notEqual(base.hash,frame({chapter,pet,friend,time:1.75}).hash,'the day has small moving details');
    assert.notEqual(base.hash,frame({chapter,pet,friend,route:1}).hash,'the original route retains its visual accent');
    const selected=[false,true].map(ready=>frame({chapter,pet,friend,ready,choices:1<<chapter}).hash);
    const original=[false,true].map(ready=>frame({chapter,pet,friend,ready}).hash);
    assert.notDeepEqual(selected,original,'each choice has an illustrated consequence');
  }
  assert.notEqual(frame({chapter:11,choices:0}).hash,frame({chapter:11,choices:1<<8}).hash,'the repaired windmill survives into the birthday');
});

test('actual pet and friend coats, breeds and scarves remain distinct without mutation',()=>{
  const copy=structuredClone({pet,friend});
  for(let chapter=0;chapter<12;chapter++){
    const base=frame({chapter,pet,friend,time:.14});
    assert.ok(base.pixels.includes(0xff54362d),'player ear colour is visible');
    assert.ok(base.pixels.includes(0xff374169),'friend ear colour is visible');
    assert.ok(base.pixels.includes(0xffffca41),'player crown is visible');
    assert.notEqual(base.hash,frame({chapter,pet:{...pet,scarf:'puff'},friend,time:.14}).hash);
    assert.notEqual(base.hash,frame({chapter,pet,friend:{...friend,scarf:'bear'},time:.14}).hash);
    for(const breed of ['hana','puff','corgi','bear'])assert.ok(frame({chapter,pet:{...pet,breed},friend:{...friend,breed},ready:true}).pixels.every(Boolean));
  }
  assert.deepEqual({pet,friend},copy);
});

test('invalid selectors and clocks normalize consistently in both story and art',()=>{
  const base=frame();assert.equal(base.hash,frame({chapter:0,time:0,choices:0,route:0}).hash);
  for(const chapter of [NaN,Infinity,-10])assert.equal(frame({chapter,time:NaN}).hash,base.hash);
  assert.equal(frame({chapter:99}).hash,frame({chapter:11}).hash);
  assert.equal(frame({chapter:2.9,time:-3}).hash,frame({chapter:2,time:0}).hash);
  assert.equal(frame({choices:Infinity,route:9,time:Infinity}).hash,base.hash);
  assert.equal(frame({choices:-1}).hash,base.hash);
  assert.equal(frame({choices:9000}).hash,frame({choices:4095}).hash);
});
