import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fresh,readTown,act,key} from '../town-state.js';
import {encodeSave,decodeSave} from '../town-backup.js';
import {leadTask,leadWalk,asidePoint} from '../town-lead.js';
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
function harness(s,quiet=false){
  const hero={...s.pos},calls=[];
  const game=leadWalk({hero,get:()=>s,main:()=>townGoal(s),walk:advance,change(type,fields){
    const result=act(s,{...fields,type},now);
    if(result)s.pos={x:hero.x,y:hero.y};
    return result;
  },signal:name=>calls.push(name),notify:name=>calls.push(name),found:()=>calls.push('reply'),arrive:task=>calls.push(task.action),quiet:()=>quiet});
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
  assert.equal(resumed.game.view().phase,'search');
  const silent=harness(fresh(now),true);
  silent.game.offer(4);silent.run(65);assert.equal(distance(silent.hero,spawn),0);
});
test('all six routes are reachable. Search gestures, false scents and checkpoints survive a backup',()=>{
  let s=late();
  for(let i=0;i<6;i++){
    const {game,run,hero,calls}=harness(s);
    assert.ok(game.start(true));run();assert.equal(game.view().phase,'wait');
    game.step();run();assert.equal(game.view().phase,'search');
    assert.ok(distance(hero,sites[i])<1&&free(hero));
    const k=game.view().focus;
    game.tap(1-k);assert.equal(game.view().progress,0);assert.ok(calls.some(t=>t.includes('闻了闻')));
    const pos=sites[i].spots[k];game.down(k,pos,12);
    if(i===1){game.up();assert.equal(game.view().progress,.5);game.tap(k);}
    else if(i===3||i===4)run(21);
    else game.move({x:pos.x+51,y:pos.y});
    assert.equal(game.view().phase,'found');run(34);assert.ok(calls.includes('reply'));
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
test('accessibility taps work at every station and no reading, stale dog, forged or guest action advances it',()=>{
  const s=fresh(now);const {game,run}=harness(s);
  assert.ok(!progress(s,'echoAnswer',{choice:1}));assert.ok(!progress(s,'echoWalk',{away:true}));
  assert.ok(!progress(s,'echoWalk',{owner:'another'}));
  game.start(true);run();game.step();run();
  assert.ok(!progress(s,'echoFind',{side:1-scentSide('')}));
  game.step();game.step();assert.equal(s.story.echo.step,3);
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
test('neighbours step clear of the lead dog and the two touch targets at every clue',()=>{
  for(const site of sites)for(const p of [site,...site.spots]){
    const target=asidePoint(p,site,{phase:'search',spots:site.spots});
    assert.ok(free(target));assert.ok(distance(target,site)>30);
    assert.ok(site.spots.every(b=>distance(b,target)>29));
    assert.ok(distance(leg(p,target,false).at(-1),target)<5);
  }
});
