import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fitCoat} from '../town-coat-fit.js';
import {pet} from '../town-life.js';
const size=144;
function photo({coat=[164,111,66],ear=coat,muzzle=coat,pointed=false,long=true,stripe=false,background=[63,119,155],whiteSpot=false}={}){
  const out=new Uint8ClampedArray(size*size*4);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const u=x/size,v=y/size;let c=background;
    if(((u-.5)/.29)**2+((v-.49)/.37)**2<1)c=coat;
    for(const side of [.19,.81]){
      if(((u-side)/.09)**2+((v-.45)/(long?.23:.105))**2<1)c=ear;
      if(pointed&&v>.08&&v<.35&&Math.abs(u-(side<.5?.22:.78))<(v-.075)*.43)c=ear;
    }
    if(v>.59&&v<.76&&Math.abs(u-.5)<.16)c=muzzle;
    if(stripe&&Math.abs(u-.5)<.035&&v>.17&&v<.54)c=[237,232,223];
    if((Math.hypot(u-.35,v-.45)<.022)||(Math.hypot(u-.65,v-.45)<.022)||Math.hypot(u-.5,v-.64)<.035)c=[25,25,25];
    if(whiteSpot&&(x*7+y*13)%31===0)c=[255,255,255];
    out.set([...c,255],4*(y*size+x));
  }
  return out;
}
test('four framed silhouettes produce compatible editable appearances',()=>{
  const cases=[
    [{pointed:true,long:false},'corgi'],
    [{coat:[52,44,37],ear:[42,35,30],muzzle:[171,127,83],long:false},'bear'],
    [{coat:[220,212,191],ear:[71,61,51],long:true},'hana'],
    [{coat:[164,111,66],ear:[131,83,48],long:true},'puff']
  ];
  for(const [options,breed] of cases){
    const coat=fitCoat(photo(options));assert.equal(coat.breed,breed);
    assert.deepEqual(pet({...coat,name:'小狗'}).colors,coat.colors);
    assert.equal(coat.colors.length,3);assert.ok(coat.colors.every(c=>/^#[0-9a-f]{6}$/.test(c)));
  }
});
test('fur sampling resists eyes, nose, scattered highlights and coloured corners',()=>{
  const colors=[];
  for(const background of [[63,119,155],[240,232,220],[20,35,24]]){
    const data=photo({background,whiteSpot:true}),before=data.slice(),coat=fitCoat(data);
    assert.deepEqual(data,before);colors.push(coat.colors);
    assert.equal(coat.colors[0],'#a46f42');assert.equal(coat.blaze,false);
  }
  assert.deepEqual(colors[0],colors[1]);assert.deepEqual(colors[1],colors[2]);
});
test('a forehead stripe is retained, but a white muzzle or all-white coat alone is not a blaze',()=>{
  assert.equal(fitCoat(photo({stripe:true})).blaze,true);
  const muzzle=fitCoat(photo({muzzle:[236,230,218]}));
  assert.equal(muzzle.blaze,false);assert.equal(muzzle.colors[2],'#ece6da');
  assert.equal(fitCoat(photo({coat:[236,230,218],ear:[235,226,211],muzzle:[240,234,225]})).blaze,false);
});
test('background at ear tips cannot alone turn a floppy dog into an upright-ear silhouette',()=>{
  for(const background of [[20,20,20],[170,110,66],[230,230,230]]){
    assert.equal(fitCoat(photo({background,long:true})).breed,'puff');
  }
});
test('transparent, malformed and non-finite data return a valid detached neutral appearance',()=>{
  const neutral=fitCoat(new Uint8ClampedArray(size*size*4));
  for(const pixels of [null,[],new Uint8Array(4),Array(size*size*4).fill(NaN),Array(size*size*4).fill(Infinity)])assert.deepEqual(fitCoat(pixels),neutral);
  for(const bad of [0,-1,15,144.5,2048,NaN])assert.deepEqual(fitCoat([],bad),neutral);
  const second=fitCoat(null);second.colors[0]='#000000';assert.equal(fitCoat(null).colors[0],'#d2d2d2');
});
test('transparent background and a partially transparent ear preserve opaque face colour',()=>{
  const pixels=photo({stripe:true});
  for(let y=0;y<size;y++)for(let x=0;x<size;x++)if(x<12||x>132||y<8)pixels[(y*size+x)*4+3]=0;
  const coat=fitCoat(pixels);assert.equal(coat.colors[0],'#a46f42');assert.equal(coat.blaze,true);
  assert.equal(coat.breed,'puff');
});
