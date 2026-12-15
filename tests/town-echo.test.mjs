import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {echoPage,echoEnding} from '../town-echo.js';

const paths=n=>Array.from({length:2**n},(_,i)=>n?i.toString(2).padStart(n,'0'):'');
const length=text=>[...text].length;
const kinds=['boat','bell','ribbon','lamp','shell','letter'];
const objects=['纸船','铃铛','丝带','提灯','海螺','信'];
const state=(route=0,home='000000',dog='原来的小狗阿栗')=>({
  life:{pet:{name:dog}},
  story:{chapter:7,high:7,route,endings:1<<route,bay:{path:home,endings:[home,'']}}
});
function freeze(value){
  for(const item of Object.values(value))if(item&&typeof item==='object')freeze(item);
  return Object.freeze(value);
}
function plain(text,max){
  assert.equal(typeof text,'string');assert.ok(text.length);
  assert.doesNotMatch(text,/[<>@#]|&(?:amp|lt|gt|quot);/);
  if(max)assert.ok(length(text)<=max,`${length(text)} > ${max}: ${text}`);
}

test('all 63 page paths, both friends and maximum valid dog names fit the plain-text contract',()=>{
  const dog='一二三四五六七八九十';
  for(const route of [0,1]){
    const s=freeze(state(route,'000000',dog));
    for(let i=0;i<6;i++)for(const path of paths(i)){
      const page=echoPage(s,path);
      assert.deepEqual(Object.keys(page).sort(),['body','invite','kind','options','title']);
      assert.equal(page.kind,kinds[i]);assert.ok(page.title.includes(objects[i]));
      plain(page.title);plain(page.invite,12);plain(page.body,58);
      assert.ok(page.body.includes(dog));assert.equal(page.options.length,2);
      for(const option of page.options){
        assert.deepEqual(Object.keys(option).sort(),['label','reply']);
        plain(option.label,12);plain(option.reply,42);
        assert.match(option.label,/^(陪它|和它)/);
        assert.ok(option.reply.includes(dog));
      }
      assert.notEqual(page.options[0].reply,page.options[1].reply);
      assert.deepEqual(echoPage(s,path),page);
    }
  }
});

test('every immediate choice changes the next clue and carries a concrete discovery forward',()=>{
  const clues=[
    [[/铃印/,/纸船上的铃印/],[/船头.*小路/,/纸船朝向的小路/]],
    [[/丝带花纹/,/铃底的花纹/],[/丝带.*晃/,/摇晃的那片草/]],
    [[/灯油味/,/灯油味/],[/箭头转向小路/,/转过来的箭头/]],
    [[/海螺图/,/灯脚的小海螺/],[/海螺.*海边/,/高灯指的方向/]],
    [[/信封小印/,/壳口的信封印/],[/红蜡/,/壳底的红蜡味/]]
  ];
  for(let i=0;i<5;i++)for(const path of paths(i)){
    const s=state(),before=echoPage(s,path);
    const next=[0,1].map(bit=>echoPage(s,path+bit));
    assert.notEqual(next[0].body,next[1].body);
    for(const bit of [0,1]){
      assert.match(before.options[bit].reply,clues[i][bit][0]);
      assert.match(next[bit].body,clues[i][bit][1]);
    }
  }
});

test('all 64 paths reach two endings and each of the six choices can alter the destination',()=>{
  const s=freeze(state(1,'111111','一二三四五六七八九十'));
  const endings=new Map();
  for(const path of paths(6)){
    const end=echoEnding(s,path);
    assert.deepEqual(Object.keys(end).sort(),['body','title']);
    plain(end.title);plain(end.body,80);
    assert.ok(end.body.includes(s.life.pet.name));
    assert.match(end.body,/滚进院的那颗球/);
    endings.set(end.title,(endings.get(end.title)||0)+1);
  }
  assert.deepEqual([...endings.values()].sort(),[32,32]);
  for(let i=0;i<6;i++)assert.ok(paths(6).some(path=>{
    const changed=path.slice(0,i)+(path[i]==='0'?'1':'0')+path.slice(i+1);
    return echoEnding(s,path).title!==echoEnding(s,changed).title;
  }),`choice ${i+1} must sometimes change the ending`);
  assert.equal(echoEnding(s,'000001').title,echoEnding(s,'000000').title);
  assert.equal(echoEnding(s,'111110').title,echoEnding(s,'111111').title);
  assert.match(echoEnding(s,'000000').body,/摊平的纸船/);
  assert.match(echoEnding(s,'111111').body,/朝向小路的纸船/);
});

test('the first books keep their reveal, objects and chosen friend when the trail is backfilled',()=>{
  const first=readFileSync(new URL('../town-story.js',import.meta.url),'utf8');
  const second=readFileSync(new URL('../town-homecoming.js',import.meta.url),'utf8');
  assert.match(first,/route\?'麦麦':'福宝'/);
  assert.match(first,/福宝把铜铃挂到塔门口/);
  assert.match(first,/麦麦把绣着爪印的帆送给了小满/);
  assert.match(second,/在门槛上睡着了/);
  assert.match(second,/球滚进院里/);
  for(const route of [0,1])for(let i=0;i<6;i++)for(const path of paths(i)){
    const before=state(route),after=state(route,'111111');
    before.story.chapter=i===0?0:i===1?1:i===2?2:i===3?4:7;
    before.story.endings=i<4?0:1<<route;
    before.story.bay.path=i<5?'':'000000';
    const page=echoPage(before,path),backfill=echoPage(after,path);
    assert.deepEqual(page,backfill);
    const text=JSON.stringify(page);
    assert.doesNotMatch(text,/铜铃|蓝帆|绣着爪印的帆|蓝毯/);
    assert.doesNotMatch(text,/明天|天亮|还没回来|还在海上|没靠岸|等到/);
    if(i<5)assert.doesNotMatch(text,/小满|回信地址|第二只碗|接班/);
    if(i===2){
      assert.ok(page.body.includes(route?'麦麦':'福宝'));
      assert.ok(!text.includes(route?'福宝':'麦麦'));
    }
    if(i===1)assert.match(page.body,/旧铁铃/);
    if(i===5)assert.match(page.body,/小满.*练习回家/);
  }
});

test('the ending remembers the completed homecoming choice even during a replay',()=>{
  for(const trail of ['000000','111111']){
    assert.match(echoEnding(state(0,'000000'),trail).body,/门槛边那一觉/);
    assert.match(echoEnding(state(0,'111111'),trail).body,/滚进院的那颗球/);
    const s=state(0,'000000');
    s.story.bay.path='1';
    assert.match(echoEnding(s,trail).body,/门槛边那一觉/);
    s.story.bay.endings=['','111111'];s.story.bay.path='0';
    assert.match(echoEnding(s,trail).body,/滚进院的那颗球/);
    s.story.bay.endings=['',''];
    assert.match(echoEnding(s,trail).body,/一起走过的那些路/);
  }
});

test('invalid paths yield no page, calls are pure, and returned options are not shared',()=>{
  const s=state(),copy=structuredClone(s);
  for(const value of [null,false,1,{},[],'2','0\n','０','0000000']){
    assert.equal(echoPage(s,value),null);assert.equal(echoEnding(s,value),null);
  }
  assert.equal(echoPage(s,'000000'),null);
  for(const value of [undefined,'','0','00000'])assert.equal(echoEnding(s,value),null);
  const initial=echoPage(s);initial.options[0].reply='changed';initial.options.pop();
  assert.equal(echoPage(s).options.length,2);
  assert.notEqual(echoPage(s).options[0].reply,'changed');
  echoEnding(s,'101010');assert.deepEqual(s,copy);
  assert.match(echoPage(undefined).body,/狗狗/);
  assert.match(echoEnding(undefined,'000000').body,/狗狗/);
});
