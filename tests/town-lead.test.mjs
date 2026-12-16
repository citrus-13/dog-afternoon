import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fresh,readTown,act,key} from '../town-state.js';
import {encodeSave,decodeSave} from '../town-backup.js';
import {leadTask,leadWalk,asidePoint,postalPartner} from '../town-lead.js';
import {echoReady,echoTicket,openStops,sites,scentSide,leg} from '../town-scent-path.js';
import {trailPage} from '../town-echo-ui.js';
import {townGoal} from '../town-guide.js';
import {spawn,free,distance} from '../town-world.js';
const now=+new Date(2026,11,15,12);
function restore(s){
  const text=encodeSave({getItem:k=>k===key?JSON.stringify(s):null},now);
  return readTown(decodeSave(text,now).town,now);
}
function advance(p,route,d){
  while(d>0&&route.length){
    const goal=route[0],length=distance(goal,p);
    if(length<=d){p.x=goal.x;p.y=goal.y;route.shift();d-=length;}
    else{p.x+=(goal.x-p.x)*d/length;p.y+=(goal.y-p.y)*d/length;break;}
  }
}
import {hills,windPage,windTicket,windEnding} from '../town-wind.js';
import {postPage} from '../town-wind-ui.js';
import {sceneFor,mountActivity} from '../town-encounter.js';
function harness(s,quiet=false){
  const hero={...s.pos},calls=[];
  const game=leadWalk({hero,get:()=>s,main:()=>townGoal(s),walk:advance,change(type,fields){
    const result=act(s,{...fields,type},now);
    if(result)s.pos={x:hero.x,y:hero.y};
    return result;
  },signal:name=>calls.push(name),notify:name=>calls.push(name),encounter:(index,receipt)=>calls.push({index,receipt}),arrive:task=>calls.push(task.action),quiet:()=>quiet});
  const run=(frames=150)=>{for(let i=0;i<frames&&game.view();i++)game.update(.04);};
  return {game,hero,calls,run};
}
function progress(s,type,more={}){return act(s,{...echoTicket(s),type,...more},now);}
function late(){
  const s=fresh(now);
  Object.assign(s.story,{chapter:7,endings:1,high:7});
  s.story.bay.path='010101';
  return restore(s);
}
test('invitations turn back and wait. They neither award anything nor play a task unattended',()=>{
  const s=fresh(now),{game,hero,run}=harness(s);
  game.offer(2.7);run(80);assert.equal(game.view().phase,'invite');
  assert.ok(distance(hero,spawn)>0&&distance(hero,spawn)<27);
  assert.equal(hero.dir,'down');assert.equal(s.story.echo.step,0);
  game.step();run();assert.equal(game.view().phase,'wait');
  assert.equal(s.story.echo.step,1);assert.equal(s.dug,0);
  run(900);assert.equal(game.view().phase,'wait');
  game.cancel();assert.equal(game.tip(),null);
  const resumed=harness(restore(s));resumed.game.start(true);resumed.run();
  assert.equal(resumed.game.view(),null);assert.equal(resumed.calls.at(-1).index,0);
  const silent=harness(fresh(now),true);
  silent.game.offer(4);silent.run(65);assert.equal(distance(silent.hero,spawn),0);
});
test('all six routes are reachable. Checkpoints and game receipts survive a backup',()=>{
  let s=late();
  for(let i=0;i<6;i++){
    const {game,run,hero,calls}=harness(s);
    assert.ok(game.start(true));run();assert.equal(game.view().phase,'wait');
    game.step();run();assert.equal(game.view(),null);
    assert.ok(distance(hero,sites[i])<1&&free(hero));
    const {index,receipt}=calls.at(-1);
    assert.equal(index,i);assert.equal(receipt.step,2);
    s=restore(s);assert.deepEqual(echoTicket(s),receipt);
    const scene=sceneFor(i,s,()=>{},true);
    for(let n=0;n<200;n++)scene.update(.05);
    assert.ok(!scene.done);
    for(let n=0;n<20&&!scene.done;n++)scene.input('help');
    assert.ok(scene.done);
    const found={...receipt,type:'echoFind',side:scentSide(receipt.path)};
    assert.ok(act(s,found,now));assert.ok(!act(s,found,now));
    s=restore(s);assert.equal(s.story.echo.step,3);
    const card=trailPage(s,townGoal(s),'show');
    assert.match(card.body,/trail:pick0/);
    const reply={type:'echoAnswer',...card.receipt,choice:i%2};
    assert.ok(act(s,reply,now));assert.ok(!act(s,reply,now));
    s=restore(s);assert.equal(s.story.echo.step,4);
    assert.match(trailPage(s,townGoal(s),'show').body,/trail:keep/);
    assert.ok(progress(s,'echoKeep'));
    assert.equal(s.story.echo.path.length,i+1);
    assert.equal(s.story.bay.path,'010101');
  }
  assert.ok(!echoReady(s.story));assert.equal(s.story.echo.path,'010101');
  assert.ok(trailPage(s,townGoal(s)).ending);
  assert.equal(s.bones,8);
});
test('tapping past the walk, stale owners, forged or guest actions cannot bypass a challenge',()=>{
  const s=fresh(now);const {game,run}=harness(s);
  assert.ok(!progress(s,'echoAnswer',{choice:1}));assert.ok(!progress(s,'echoWalk',{away:true}));
  assert.ok(!progress(s,'echoWalk',{owner:'another'}));
  game.start(true);run();game.step();run();
  assert.ok(!progress(s,'echoFind',{side:1-scentSide('')}));
  game.step();game.step();assert.equal(s.story.echo.step,2);
  assert.ok(progress(s,'echoFind',{side:scentSide('')}));
  assert.ok(!progress(s,'echoAnswer',{choice:'0'}));
  assert.ok(progress(s,'echoAnswer',{choice:0}));assert.ok(progress(s,'echoKeep'));
  assert.ok(!progress(s,'echoWalk'));assert.ok(!echoReady(s.story));
  assert.equal(townGoal(restore(s)).action,'room');assert.equal(s.dug,0);
  s.story.echo={path:'bad',step:4};assert.deepEqual(restore(s).story.echo,{path:'',step:0});
  delete s.story.echo;assert.deepEqual(restore(s).story.echo,{path:'',step:0});
});
test('clues follow story milestones, including replays. Both routes lead to their own real activities',()=>{
  const s=fresh(now),p=s.story;
  assert.equal(openStops(p),1);
  p.chapter=1;assert.equal(openStops(p),2);
  assert.equal(leadTask(s,townGoal(s)).action,'hide:0');
  p.route=1;assert.equal(leadTask(s,townGoal(s)).action,'hide:1');
  p.chapter=2;assert.equal(openStops(p),3);
  assert.equal(leadTask(s,townGoal(s)).action,'toyRun');
  p.route=0;assert.equal(leadTask(s,townGoal(s)).action,'sniff');
  p.high=4;assert.equal(openStops(p),4);
  p.endings=1;assert.equal(openStops(p),5);
  p.chapter=7;p.bay.plan=0;assert.equal(leadTask(s,townGoal(s)).action,'napRun');
  p.bay.endings[0]='000000';assert.equal(openStops(p),6);
  p.bay.reply=true;
  const {game}=harness(s);game.offer(4);assert.equal(game.view(),null);
});
test('ordinary town task walks require consent and return control without mutating story progress',()=>{
  const s=fresh(now);s.story.chapter=4;
  const {game,calls,run}=harness(s);
  game.start(false);run();assert.ok(!calls.includes('glow'));game.step();run();
  assert.ok(calls.includes('glow'));assert.equal(s.story.ready,false);
  const h=harness(fresh(now));h.game.start(true);h.hero.x+=3;
  h.game.cancel();assert.equal(h.game.view(),null);
  for(const p of sites)for(const d of sites)if(p!==d)assert.ok(distance(leg(p,d,false).at(-1),d)<1);
});
test('neighbours step clear of the lead dog at each stop',()=>{
  for(const site of [...sites,...hills]){
    const target=asidePoint(site,site);
    assert.ok(free(target));assert.ok(distance(target,site)>30);
    assert.ok(distance(leg(site,target,false).at(-1),target)<5);
  }
});
test('all four wind games are reachable on 16 paths with regressions for save boundaries and stale actions',()=>{
  const ends=new Set();
  for(let branch=0;branch<16;branch++){
    let s=fresh(now);
    const bits=branch.toString(2).padStart(4,'0');
    s.life.pet.name='<豆&>';
    for(let i=0;i<4;i++){
      const origin=harness(s);
      assert.ok(origin.game.start('wind'));origin.run();
      assert.equal(origin.game.view().phase,'wait');
      s=restore(s);
      const h=harness(s);assert.ok(h.game.start('wind'));h.run(270);
      assert.equal(h.game.view(),null);assert.ok(distance(h.hero,hills[i])<1);
      const {index,receipt}=h.calls.at(-1);
      assert.equal(index,i+6);assert.deepEqual(receipt,windTicket(s));
      s=restore(s);
      const action={type:'windFind',index,...receipt};
      for(const invalid of [{away:true},{owner:'other'},{index:8-i+.1},{step:0},{path:'11111'}])
        assert.ok(!act(s,{...action,...invalid},now));
      const scene=sceneFor(index,s,()=>{},true);
      scene.input('help');assert.ok(!scene.done);
      for(let j=0;j<20&&!scene.done;j++)scene.input('help');
      assert.ok(scene.done);
      assert.ok(act(s,action,now));assert.ok(!act(s,action,now));
      s=restore(s);
      const card=postPage(s,'show');
      assert.match(card.body,/wind:pick1/);assert.doesNotMatch(card.body,/<豆&>/);
      const pick={type:'windAnswer',choice:Number(bits[i]),...card.receipt};
      assert.ok(!act(s,{...pick,choice:'1'},now));
      assert.ok(!act(s,{...pick,away:true},now));
      assert.ok(act(s,pick,now));assert.ok(!act(s,pick,now));
      s=restore(s);assert.equal(s.story.wind.path,bits.slice(0,i+1));
      assert.match(postPage(s,String(i)).body,/wind:again/);
      assert.deepEqual(s.story.echo,{path:'',step:0});assert.equal(s.story.chapter,0);
      assert.equal(s.bones,8);
    }
    assert.ok(!harness(s).game.start('wind'));ends.add(windEnding(s).title);
    assert.ok(!act(s,{type:'windWalk',...windTicket(s)},now));
    assert.deepEqual(Array.from({length:4},(_,i)=>windPage(s,i).name),hills.map(x=>x.name));
  }
  assert.equal(ends.size,2);
});
test('new invitations respect decisions and old towns receive a clean second bookmark',()=>{
  const s=fresh(now);delete s.story.wind;
  const old=restore(s);assert.deepEqual(old.story.wind,{path:'',step:0});
  s.story.wind={path:'bad',step:3};assert.deepEqual(restore(s).story.wind,{path:'',step:0});
  old.story.echo.path='0';const h=harness(old);
  h.game.offer(3);assert.equal(h.game.view().site.name,'风车坡');
  h.game.step();h.run();assert.equal(old.story.wind.step,1);h.game.cancel();
  old.story.ready=true;h.game.offer(4);assert.equal(h.game.view(),null);
  old.story.ready=false;old.story.wind.step=3;h.game.offer(4);assert.equal(h.game.view(),null);
});
test('the last finger release cannot fall through to a choice, cancelled holds and stale inputs do not win',()=>{
  const canvas={getContext:()=>({save(){},restore(){}}),getBoundingClientRect:()=>({left:35,top:50,width:448,height:416}),
    setPointerCapture(){},releasePointerCapture(){},hasPointerCapture:()=>true};
  const help={},bar={},line={},events=[];
  const root={querySelector:q=>({canvas,button:help,progress:bar,'#fieldTip':line})[q]};
  const scene={input:(type,x,y)=>events.push([type,x,y]),draw(){},update(){},hint:()=>'',progress:0,done:false};
  const view=mountActivity(root,scene,()=>events.push('win'),()=>events.push('back'));
  const evt={button:0,clientX:135,clientY:90,pointerId:6,preventDefault(){}};
  canvas.onpointerdown(evt);canvas.onpointerdown({...evt,pointerId:11});view.cancel();
  assert.deepEqual(events,[['down',50,20],['cancel',0,0]]);
  canvas.onpointerdown(evt);scene.done=true;for(let i=0;i<50;i++)view.frame(.05);
  assert.equal(events.at(-1),'win');canvas.onpointerup(evt);
  for(let i=0;i<20;i++)view.frame(.05);
  assert.equal(events.at(-1),'back');view.leave();assert.equal(help.onclick,null);
});

test('Doubao leads or follows over the bridge according to the invitation',()=>{
  for(const [choice,kind] of [['1','guide'],['0','buddy']]){
    const s=fresh(now);s.pos={x:hills[2].x,y:hills[2].y};s.story.wind.path='00'+choice;
    const {game,hero}=harness(s);game.start('wind');
    let across=false,waiting=false;
    for(let i=0;i<320&&game.view();i++){
      game.update(.035);
      const v=game.view();if(!v)break;
      assert.equal(v.partner,kind);
      const p=postalPartner(hero,v);
      if(v.phase==='wait'){assert.ok(p);waiting=true;game.step();}
      if(!p)continue;
      if(p.x>140&&p.x<180){
        across=true;
        assert.ok(Math.abs(p.y-470)<16);
        assert.equal(p.x>hero.x,kind==='guide');
      }
    }
    assert.ok(across&&waiting);assert.equal(s.story.wind.step,2);
  }
});
