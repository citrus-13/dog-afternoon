import test from 'node:test';
import assert from 'node:assert/strict';
import {lights,lightsRound} from '../town-lights.js';

function until(round,predicate,limit=900){
  const events=[];
  for(let i=0;i<limit&&!predicate(round.state());i++)events.push(...round.step(1/30));
  assert.ok(predicate(round.state()),'the requested destination is reachable without a time limit');
  return events;
}
test('a tap remains a destination; all three moving fireflies must be brought home before winning',()=>{
  const round=lightsRound(),events=[];
  for(let i=0;i<3;i++){
    round.guide(round.state().fireflies[i]);
    events.push(...until(round,s=>s.caught.includes(i)));
  }
  assert.equal(round.state().won,false);
  assert.equal(events.filter(e=>e.type==='caught').length,3);
  round.guide(round.state().home);events.push(...until(round,s=>s.won));
  for(let i=0;i<100;i++)events.push(...round.step(.25));
  assert.equal(events.filter(e=>e.type==='won').length,1);
  assert.equal(round.assist(),false);assert.equal(round.guide({x:0,y:0}),false);
});
test('the accessible guide follows moving targets, and waiting never loses progress',()=>{
  const round=lightsRound();
  for(let i=0;i<1600;i++)round.step(.25);
  assert.equal(round.state().caught.length,0);assert.equal(round.state().won,false);
  for(let n=1;n<=3;n++){
    assert.ok(round.assist());until(round,s=>s.caught.length>=n);
    for(let i=0;i<120;i++)round.step(.25);
    assert.equal(round.state().caught.length,n);
  }
  assert.ok(round.assist());until(round,s=>s.won);
});
test('keyboard steering overrides a tap, remains bounded and rejects invalid input',()=>{
  const round=lightsRound(),initial=round.state();
  for(const dt of [0,-1,NaN,Infinity])assert.deepEqual(round.step(dt),[]);
  assert.deepEqual(round.state(),initial);
  assert.equal(round.guide({x:NaN,y:0}),false);assert.equal(round.steer(Infinity,0),false);
  round.guide({x:-10,y:10});assert.deepEqual(round.state().target,{kind:'point',x:.02,y:.98});
  round.steer(1,-1);assert.equal(round.state().target,null);
  for(let i=0;i<60;i++)round.step(.25);
  assert.equal(round.state().dog.x,.98);assert.equal(round.state().dog.y,.03);
  round.steer(0,0);const stopped=round.state().dog;round.step(.25);assert.deepEqual(round.state().dog,stopped);
  const copy=round.state(),earned=[...copy.caught];copy.dog.x=300;copy.caught.push(100);copy.home.x=100;
  assert.notEqual(round.state().dog.x,300);assert.deepEqual(round.state().caught,earned);assert.ok(round.state().home.x<1);
});

class Element{
  hidden=false;disabled=false;textContent='';style={};dataset={};listeners=new Map();attributes=new Map();classes=new Set();
  constructor(){this.classList={toggle:(name,on)=>on?this.classes.add(name):this.classes.delete(name)};}
  addEventListener(name,fn){this.listeners.set(name,[...(this.listeners.get(name)||[]),fn]);}
  emit(name,props={}){const event={preventDefault(){this.prevented=true;},...props};for(const fn of this.listeners.get(name)||[])fn(event);return event;}
  click(){if(!this.disabled&&!this.hidden)this.emit('click');}
  setAttribute(name,value){this.attributes.set(name,value);}
  focus(){this.focused=true;}
  getBoundingClientRect(){return this.rect||{left:0,top:0,bottom:0,width:0,height:0};}
}
function context(){
  return {globalAlpha:1,fillStyle:'#000',draws:0,colors:new Set(),translations:[],
    fillRect(...args){assert.ok(args.every(Number.isFinite),'canvas coordinates remain finite');this.draws++;this.colors.add(this.fillStyle);},
    drawImage(){this.draws++;},save(){},restore(){},translate(...args){assert.ok(args.every(Number.isFinite));this.translations.push(args);},scale(...args){assert.ok(args.every(Number.isFinite));}};
}
function board(width=390,height=844,route=0){
  const root=new Element(),canvas=new Element(),ctx=context(),bg=context();
  const names=['.lightsHeader','.lightsFooter','.lightsProgress','.lightsMessage','.lightsAssist','.lightsAssistText','.lightsEnding','.lightsBack','.lightsHome','.lightsReplay'];
  const nodes=Object.fromEntries(names.map(name=>[name,new Element()]));
  const dots=[new Element(),new Element(),new Element()],count=new Element();
  nodes['.lightsProgress'].querySelector=()=>count;nodes['.lightsProgress'].querySelectorAll=()=>dots;
  root.querySelector=q=>q==='canvas'?canvas:nodes[q];
  const rect={left:0,top:0,width,height,bottom:height};root.rect=canvas.rect=rect;
  nodes['.lightsHeader'].rect={...rect,top:12,bottom:68,height:56};
  nodes['.lightsFooter'].rect={...rect,top:height-100,bottom:height-10,height:90};
  canvas.getContext=()=>ctx;canvas.setPointerCapture=id=>canvas.capture=id;
  canvas.hasPointerCapture=id=>canvas.capture===id;canvas.releasePointerCapture=()=>{canvas.capture=null;};
  const previous=new Element();previous.isConnected=true;
  root.ownerDocument={activeElement:previous,createElement:()=>({getContext:()=>bg})};
  const state={story:{route},life:{pet:{breed:'puff',name:'团团',colors:['#bb9977','#553322','#ffeecc']}},scarf:'hana'};
  let wins=0,exits=0;const sounds=[];
  const game=lights({root,get:()=>state,signal:name=>sounds.push(name),finish:()=>wins++,exit:()=>{exits++;game.leave();}});
  game.enter();
  function frames(predicate,max=180){for(let i=0;i<max&&!predicate();i++)game.frame(.25);assert.ok(predicate());}
  function win(){
    for(let n=1;n<=3;n++){nodes['.lightsAssist'].click();frames(()=>count.textContent.startsWith(String(n)));}
    assert.equal(nodes['.lightsEnding'].hidden,true);nodes['.lightsAssist'].click();frames(()=>!nodes['.lightsEnding'].hidden);
  }
  return {root,canvas,ctx,bg,nodes,dots,count,game,state,previous,sounds,win,frames,wins:()=>wins,exits:()=>exits};
}
test('real guide controls complete a round, announce progress, replay and award once per finish',()=>{
  const b=board();
  assert.equal(b.root.hidden,false);assert.equal(b.game.live(),true);
  assert.match(b.nodes['.lightsMessage'].textContent,/团团/);assert.ok(b.ctx.colors.has('#bb9977'),'render the player\'s dog');
  b.win();assert.equal(b.wins(),1);assert.equal(b.dots.filter(x=>x.classes.has('is-caught')).length,3);
  assert.equal(b.nodes['.lightsAssist'].hidden,true);assert.ok(b.nodes['.lightsHome'].focused);
  for(let i=0;i<40;i++){b.game.frame(.25);b.game.resize();}
  assert.equal(b.wins(),1);assert.equal(b.count.textContent,'3 / 3');
  b.nodes['.lightsReplay'].click();assert.equal(b.count.textContent,'0 / 3');assert.equal(b.nodes['.lightsAssist'].hidden,false);
  b.win();assert.equal(b.wins(),2);assert.equal(b.sounds.length,6);
  b.nodes['.lightsHome'].click();assert.equal(b.exits(),1);assert.equal(b.game.live(),false);assert.equal(b.root.hidden,true);
  const draws=b.ctx.draws;b.game.frame(1);b.game.resize();assert.equal(b.ctx.draws,draws);assert.ok(b.previous.focused);
});
test('tap, drag cancellation and keyboard move the rendered dog without blocking buttons',()=>{
  const b=board(),position=()=>b.ctx.translations.at(-1);
  const initial=position();
  b.canvas.emit('pointerdown',{button:2,pointerId:2,clientX:340,clientY:600});b.game.frame(.25);assert.deepEqual(position(),initial);
  b.canvas.emit('pointerdown',{button:0,pointerId:1,clientX:350,clientY:620});
  b.canvas.emit('pointerup',{pointerId:1});b.game.frame(.25);assert.ok(position()[0]>initial[0]);
  b.canvas.emit('pointerdown',{button:0,pointerId:3,clientX:340,clientY:610});
  b.canvas.emit('pointermove',{pointerId:3,clientX:25,clientY:620});
  const before=position()[0];b.game.frame(.25);assert.ok(position()[0]<before);
  b.canvas.emit('pointercancel',{pointerId:3});assert.equal(b.canvas.capture,null);
  b.canvas.emit('keydown',{key:'ArrowRight'});b.game.frame(.25);const right=position();
  b.canvas.emit('keyup',{key:'ArrowRight'});b.game.frame(.25);assert.deepEqual(position(),right);
  b.canvas.emit('keydown',{key:'ArrowLeft'});b.canvas.emit('blur');b.game.frame(.25);assert.deepEqual(position(),right);
  const event=b.canvas.emit('keydown',{key:' ',repeat:false});assert.equal(event.prevented,true);b.frames(()=>b.count.textContent==='1 / 3');
  b.canvas.emit('keydown',{key:'Escape'});assert.equal(b.exits(),1);
});
test('small portrait, landscape and wide layouts draw both routes with accessible controls',()=>{
  for(const [width,height] of [[320,568],[390,844],[844,390],[1440,900]]){
    for(const route of [0,1]){
      const b=board(width,height,route);b.game.frame(.016);b.game.resize();
      assert.equal(b.root.dataset.theme,route?'blue':'gold');assert.ok(b.ctx.draws>1000);assert.ok(b.bg.draws>1000);
      assert.ok(b.canvas.width>0&&b.canvas.height>0);
      assert.match(b.root.innerHTML,/aria-live="polite"/);assert.match(b.root.innerHTML,/萤火到岸啦/);
      b.game.leave();b.state.story.route=1-route;b.game.enter();assert.equal(b.count.textContent,'0 / 3');
      assert.equal(b.root.dataset.theme,route?'gold':'blue');b.game.leave();
    }
  }
});
