import {test} from 'node:test';
import assert from 'node:assert/strict';
import {drawDog} from '../town-dogs.js';
const breeds=['hana','puff','corgi','bear'];
const dirs=['down','right','left','up'];
function frame(breed,options={}){
  const ops=[];
  const ctx={fillStyle:'#previous',fillRect(...r){assert.ok(r.every(Number.isInteger));assert.ok(r[2]>0&&r[3]>0);ops.push([this.fillStyle,...r]);}};
  drawDog(ctx,breed,0,0,options);
  assert.equal(ctx.fillStyle,'#previous');
  return ops;
}
function bounds(ops){
  return [Math.min(...ops.map(o=>o[1])),Math.min(...ops.map(o=>o[2])),Math.max(...ops.map(o=>o[1]+o[3])),Math.max(...ops.map(o=>o[2]+o[4]))];
}
test('new gestures work in every direction and coat with crisp bounded pixels',()=>{
  for(const breed of breeds)for(const dir of dirs){
    const pet={breed,colors:['#a57652','#54362d','#ead7ab'],crown:true,blaze:true};
    const poses=['offer-ear','bow','paw'].map(pose=>frame(breed,{pose,dir,pet,lean:.7,time:.14}));
    assert.equal(new Set(poses.map(JSON.stringify)).size,3);
    for(const ops of poses){
      const [x,y,r,b]=bounds(ops);assert.ok(x>=-25&&r<=25&&y>=-40&&b<=0);
      assert.ok(ops.some(o=>o[0]==='#ffca41'),'crown stays visible');
      assert.ok(ops.some(o=>o[0]==='#54362d'),'custom ear coat remains visible');
    }
  }
});
test('carrying adds a seven-pixel red-orange toy at the moving mouth and hides behind',()=>{
  for(const breed of breeds)for(const dir of dirs)for(const pose of ['idle','walk']){
    const options={dir,pose,time:.14};
    const base=frame(breed,options),held=frame(breed,{...options,carrying:true});
    assert.deepEqual(frame(breed,{...options,carrying:false}),base);
    if(dir==='up'){assert.deepEqual(held,base);continue;}
    const ball=held.filter(o=>['#a94e45','#dd7562','#b9584b','#fff0cc'].includes(o[0]));
    // Puff's natural highlight shares the cream; only the appended toy is measured.
    const toy=ball.filter(o=>o[0]!=='#fff0cc');
    const [x,y,r,b]=bounds(toy);assert.equal(r-x,7);assert.equal(b-y,7);
    assert.ok(held.some(o=>o[0]==='#fff0cc'&&o[1]>=x&&o[1]<r&&o[2]>=y&&o[2]<b));
    assert.ok(y< -5&&b<0);
  }
});
test('pressure and lean have bounded distinct responses without moving grounded paws',()=>{
  for(const breed of breeds)for(const dir of ['down','right','left'])for(const pose of ['pet-head','pet-ear','pet-back']){
    const low=frame(breed,{dir,pose,pressure:0}),high=frame(breed,{dir,pose,pressure:1});
    assert.notDeepEqual(low,high);
    assert.deepEqual(low.filter(o=>o[2]>=-2),high.filter(o=>o[2]>=-2));
    assert.deepEqual(frame(breed,{dir,pose,pressure:4,lean:4}),frame(breed,{dir,pose,pressure:1,lean:1}));
    assert.deepEqual(frame(breed,{dir,pose,pressure:-4,lean:-4}),frame(breed,{dir,pose,pressure:0,lean:-1}));
    assert.notDeepEqual(frame(breed,{dir,pose:'offer-ear',lean:-1}),frame(breed,{dir,pose:'offer-ear',lean:1}));
  }
});
test('bow keeps paws grounded while greeting lifts one forepaw; wag remains animated',()=>{
  for(const breed of breeds)for(const dir of ['down','right','left']){
    const idle=frame(breed,{dir,pose:'idle'}),bow=frame(breed,{dir,pose:'bow'}),paw=frame(breed,{dir,pose:'paw'});
    assert.equal(bounds(bow)[3],0);assert.equal(bounds(paw)[3],0);
    assert.ok(paw.filter(o=>o[2]>=-4).length<idle.filter(o=>o[2]>=-4).length);
    assert.notDeepEqual(bow,frame(breed,{dir,pose:'bow',time:.08}));
  }
});
test('crown travels exactly with the head when leaning into an offered ear',()=>{
  const pet={breed:'hana',crown:true};
  const left=frame('hana',{pet,pose:'offer-ear',lean:-1}),right=frame('hana',{pet,pose:'offer-ear',lean:1});
  const a=bounds(left.filter(o=>o[0]==='#ffca41')),b=bounds(right.filter(o=>o[0]==='#ffca41'));
  assert.equal(b[0]-a[0],6);assert.equal(b[2]-a[2],6);assert.equal(b[1],a[1]);
});
