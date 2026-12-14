import {test} from 'node:test';
import assert from 'node:assert/strict';
import {act,key,fresh,readTown} from '../town-state.js';
import {looks,checkedName,drawPreview} from '../town-portrait.js';
import {memoryKey,preference} from '../town-bond.js';
import {heartMemories} from '../town-heart.js';
import {myDays,noseLink,parseNose,preset} from '../town-days.js';
import {profile} from '../town-session.js';
import {encodeSave,decodeSave} from '../town-backup.js';
import {panel} from '../town-ui.js';
import {faceCrop} from '../town-coat-fit.js';

const now=+new Date(2026,11,14,9);
const edit=(s,name,look=looks[0],args={})=>act(s,{type:'editPet',owner:memoryKey(s.life),pet:{name,...look},birthday:'08-27',...args},now);
test('The six styles retain distinct appearances after a portable save; photos and private identifiers never go in invites',()=>{
  const keys=new Set();
  for(const look of looks){
    const s=fresh(now);
    assert.ok(edit(s,'福宝',{...look,pixels:[255,123],photo:'original.jpg'}));
    act(s,{type:'openDoor',tag:'abcdef1234567890'},now);
    const copy=encodeSave({getItem:id=>id===key?JSON.stringify(s):null},now);
    assert.doesNotMatch(copy,/original.jpg|pixels/);
    const r=decodeSave(copy,now).town;
    const dog=r.life.pet;
    assert.equal(dog.name,'福宝');
    assert.equal(r.life.birthday,'08-27');
    assert.equal(dog.breed,look.breed);assert.deepEqual(dog.colors,look.colors);
    const link=noseLink(r,{id:'fedcba0987654321',path:preset(1),gift:0});
    assert.doesNotMatch(Buffer.from(link.slice(6),'base64url').toString('utf8'),/memoryId|original.jpg|birthday/);
    assert.deepEqual(parseNose(link).dog,dog);
    const marks=[];
    drawPreview({fillStyle:'',fillRect(x,y,w,h){marks.push([x,y,w,h,this.fillStyle]);}},dog,s.scarf,1,true);
    keys.add(JSON.stringify(marks));
  }
  assert.equal(keys.size,6);
});
test('Renaming and choosing a new look preserve a legacy pet’s ear, scent, friends and story through backup',()=>{
  const s=fresh(now);
  act(s,{type:'learn',gesture:'earR'},now);
  act(s,{type:'learn',gesture:'earR'},now+800);
  const owner=memoryKey(s.life);
  assert.ok(act(s,{type:'findScent',hits:3,owner,turn:0,who:'puff',gift:2},now));
  assert.ok(act(s,{type:'yearTurn',owner,turn:1,who:'puff',step:0,chapter:0,choice:1},now));
  delete s.life.memoryId;
  const r=readTown(s,now);
  assert.ok(edit(r,'小哈娜',looks[1]));assert.ok(edit(r,'Bao 2',looks[3]));
  const restored=decodeSave(encodeSave({getItem:id=>id===key?JSON.stringify(r):null},now),now).town;
  assert.equal(memoryKey(restored.life),owner);
  assert.equal(preference(restored.life).lean,1);assert.equal(preference(restored.life).best,'ear');
  assert.deepEqual(heartMemories(restored),heartMemories(s));
  assert.deepEqual(myDays(restored),myDays(s));assert.equal(myDays(restored).year.step,1);
  assert.equal(restored.life.pet.name,'Bao 2');
  assert.match(panel('bag',restored,0,now,true)[0],/Bao 2/);
  assert.equal(edit(restored,'不改',looks[1],{away:true}),undefined);
  assert.equal(edit(restored,'不改',looks[1],{owner:'123abcde'}),undefined);
});
test('One phone stores different names for guest and two account slots; invalid input never substitutes a nickname',()=>{
  const db=new Map(),storage={getItem:k=>db.get(k)??null,setItem:(k,v)=>db.set(k,v)};
  const owners=[['','小狗'],['a','云朵'],['b','Rana']];
  for(const [id,n] of owners){
    const s=fresh(now);assert.ok(edit(s,n));
    profile(storage,id).setItem(key,JSON.stringify(s));
  }
  for(const [id,n] of owners)assert.equal(readTown(JSON.parse(profile(storage,id).getItem(key)),now).life.pet.name,n);
  for(const v of ['  ','--','<img>','一二三四五六七八九十多','👎'])assert.equal(checkedName(v),null);
  for(const v of ['阿布','Rana','Éclair','米·米','小白 2'])assert.equal(checkedName(' '+v+' '),v);
});
test('Auto-framing locates an off-centre dark eye pair and nose, ignores flat images and invalid sizes',()=>{
  const w=260,h=320,p=new Uint8ClampedArray(w*h*4).fill(230);
  assert.equal(faceCrop(p,w,h),null);
  for(const [u,v,r] of [[137,140,4],[178,141,4],[157,166,9]]){
    for(let i=0;i<w*h;i++)if(Math.hypot(i%w-u,Math.floor(i/w)-v)<=r)p.set([25,22,17,255],i*4);
  }
  const pos=faceCrop(p,w,h);
  assert.ok(Math.abs(pos.x*w-157)<2&&Math.abs(pos.y*h-149)<3);
  assert.ok(pos.zoom>1.8&&pos.zoom<2.1);
  assert.equal(faceCrop(p,130,320),null);assert.equal(faceCrop(null,48,48),null);
});
