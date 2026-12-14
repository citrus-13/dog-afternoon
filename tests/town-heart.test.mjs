import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readHeart,rememberHeart,heartMemories,heartCue,heartPanel,drawHeartScene,paintHeart} from '../town-heart.js';
const time=Date.UTC(2026,11,14,12),day=Math.floor(time/86400000);
const state=()=>({day,scarf:'hana',life:{pet:{name:'哈娜',breed:'hana',colors:null,blaze:false}},heart:readHeart()});
const complete=(s,gesture,t=time)=>rememberHeart(s,{type:'learn',gesture},t,true);
test('only successful completed local events create memories, with no reward or idle entry',()=>{
  const s=state();
  for(const a of [{type:'room'},{type:'learn',gesture:'bad'},{type:'learn',gesture:'paw',away:true},{type:'avatar'}])assert.equal(rememberHeart(s,a,time,true),false);
  assert.equal(rememberHeart(s,{type:'learn',gesture:'ball'},time,false),false);
  assert.equal(complete(s,'ball'),true);assert.equal(complete(s,'ball'),false);
  assert.equal(heartMemories(s)[0].count,1);assert.equal(s.bones,undefined);assert.equal(heartCue(s),null);
});
test('cross-day callbacks retain the original date, count distinct days and survive a long absence',()=>{
  const s=state();complete(s,'earL');s.day+=3;
  assert.deepEqual(heartCue(s),{kind:'earL',gesture:'ear',lean:-1,text:'左耳给你',days:3});
  complete(s,'earL',time+3*86400000);complete(s,'earL',time+3*86400000+1000);
  const m=heartMemories(s)[0];assert.equal(m.first,day);assert.equal(m.days,2);assert.equal(m.count,3);
  assert.match(heartPanel(s)[1],/不同的 2 天/);s.day+=90;
  assert.equal(heartCue(s).days,90);assert.equal(heartMemories(s)[0].count,3);
  assert.equal(complete(s,'earL',time),false);
});
test('switching dogs isolates memory while changing outfits preserves it',()=>{
  const s=state(),original={...s.life.pet};complete(s,'paw');
  s.life.pet={name:'小团',breed:'puff',colors:['#927254','#715135','#eacab1'],blaze:false};assert.equal(heartMemories(s).length,0);
  complete(s,'nap');s.life.pet={...original,scarf:'bear'};assert.equal(heartMemories(s)[0].kind,'paw');
  assert.doesNotMatch(JSON.stringify(s.heart),/哈娜|小团|927254/);
  s.heart=readHeart(JSON.parse(JSON.stringify(s.heart)));assert.equal(heartMemories(s)[0].kind,'paw');
});
test('untrusted histories are allowlisted, bounded, deduplicated and detached',()=>{
  const m={kind:'paw',first:day,last:day,count:1,days:50,at:time,secret:'ignored'};
  const raw={dogs:[{id:'badacafe',memories:[m,m,{...m,kind:'__proto__'}]},null]};
  const clean=readHeart(raw);assert.equal(clean.dogs[0].memories.length,1);assert.equal(clean.dogs[0].memories[0].days,1);
  assert.equal(clean.dogs[0].memories[0].secret,undefined);m.count=99;assert.equal(clean.dogs[0].memories[0].count,1);
  const s=state();for(let i=0;i<20;i++){s.life.pet.name='dog'+i;complete(s,'head');}assert.equal(s.heart.dogs.length,8);
});
test('heart page has a route from empty state and meaningful replayable event choices',()=>{
  const s=state();assert.match(heartPanel(s)[1],/data-action="pet"/);
  complete(s,'ball');complete(s,'paw',time+1000);
  const html=heartPanel(s)[1];assert.match(html,/data-heart-replay/);assert.match(html,/data-heart-pick="ball"/);assert.match(html,/data-action="fiveRun"/);
  assert.doesNotMatch(html,/undefined|NaN/);assert.equal(paintHeart({querySelector:()=>null},s),undefined);
});
test('pixel vignettes differ by remembered action and preserve real dog appearance',()=>{
  const s=state(),render=(kind,t=0)=>{const pixels=[];const g=new Proxy({fillRect(...r){assert.ok(r.every(Number.isFinite));pixels.push([this.fillStyle,...r]);}},{get:(o,k)=>k in o?o[k]:()=>{}});drawHeartScene(g,s,kind,t);return JSON.stringify(pixels);};
  const samples=['ball','paw','nap','shore','lights'].map(k=>render(k));assert.equal(new Set(samples).size,5);assert.notEqual(render('ball',0),render('ball',2.4));
  s.life.pet={name:'团团',breed:'puff',colors:['#927254','#715135','#eacab1']};assert.match(render('paw'),/#927254/);
});
test('selecting and replaying a memory changes its illustration and real action without earning another event',()=>{
  const s=state();complete(s,'ball');complete(s,'paw',time+1000);
  const marks=[],ctx=new Proxy({fillRect(...r){marks.push([this.fillStyle,...r]);}},{get:(o,k)=>k in o?o[k]:()=>{}});
  const choices=['paw','ball'].map(kind=>({dataset:{heartPick:kind},setAttribute(k,v){this[k]=v;}}));
  const nodes={'canvas':{getContext:()=>ctx},'[data-heart-title]':{},'[data-heart-time]':{},'[data-heart-story]':{},'[data-heart-go]':{dataset:{}},'[data-heart-replay]':{}};
  const book={querySelector:q=>nodes[q],querySelectorAll:()=>choices},before=JSON.stringify(s.heart);
  const cleanup=paintHeart({querySelector:()=>book},s);choices[1].onclick();
  assert.equal(nodes['[data-heart-go]'].dataset.action,'toyRun');assert.equal(choices[1]['aria-pressed'],'true');
  assert.match(nodes['[data-heart-title]'].textContent,/叼回来/);const count=marks.length;nodes['[data-heart-replay]'].onclick();assert.ok(marks.length>count);
  assert.equal(JSON.stringify(s.heart),before);cleanup();
});
test('cross-day room cue is visible without a popup; guest controls avoid local mutation',async()=>{
  const {fresh,act}=await import('../town-state.js');const {places}=await import('../town-places.js');
  const before=new Map(['document','innerWidth','innerHeight'].map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]));
  const s=fresh(time),log=[],captions=[];let visiting=false,html='',popups=0;
  act(s,{type:'learn',gesture:'earL'},time);s.day++;
  const ctx=new Proxy({fillText(v){captions.push(v);}},{get:(o,k)=>k in o?o[k]:()=>{}});
  const scene={dataset:{},getContext:()=>ctx},shortcuts={hidden:true,querySelectorAll:()=>[]};
  const nodes={'#place':scene,'#inside':{},'#placeNav':{querySelectorAll:()=>[]},'#placeLabel':{},'#homeShortcuts':shortcuts};
  const store=new Map(),storage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
  try{
    globalThis.document={querySelector:q=>nodes[q],createElement:()=>({getContext:()=>ctx}),body:{classList:{toggle(){}}},addEventListener(){}};
    globalThis.innerWidth=390;globalThis.innerHeight=844;
    const room=places({get:()=>s,storage,change:(type,args)=>{log.push(type);return act(s,{type,...args},time+86400000);},toast(){},popup:(_,body)=>{html=body;popups++;},homeGift(){},close(){},visiting:()=>visiting});
    room.enter('home');room.frame(.1,0,{weather:'clear'},false);
    assert.ok(captions.includes('左耳给你'));assert.equal(popups,0);assert.deepEqual(log,[]);assert.equal(shortcuts.hidden,false);
    room.perform('stroke');assert.deepEqual(log,['learn']);room.perform('stats');assert.match(html,/data-action="heart"/);assert.match(html,/data-action="decorate"/);
    visiting=true;room.enter('home',{name:'朋友',breed:'puff'});assert.deepEqual(log,['learn']);assert.equal(shortcuts.hidden,true);
    assert.match(nodes['#placeNav'].innerHTML,/data-action="relay"/);assert.match(nodes['#placeNav'].innerHTML,/data-action="postcard"/);assert.doesNotMatch(nodes['#placeNav'].innerHTML,/data-action="meal"|data-action="party"/);
    room.perform('stats');assert.match(html,/data-action="postcard"/);assert.doesNotMatch(html,/data-action="decorate"/);
  }finally{for(const [k,v] of before){if(v)Object.defineProperty(globalThis,k,v);else delete globalThis[k];}}
});
