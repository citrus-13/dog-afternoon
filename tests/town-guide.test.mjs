import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fresh,act,activeSpots,readTown} from '../town-state.js';
import {townGoal,sceneGoal,guidePage,guideSettings} from '../town-guide.js';
import {mission} from '../town-bay.js';
import {pierSolve,pierReplay} from '../town-pier.js';
import {memoryKey} from '../town-bond.js';

const now=+new Date(2026,11,15,12);
const keep=s=>readTown(JSON.parse(JSON.stringify(s)),now);
const event=(s,type,extra={})=>act(s,{type,...extra},now);
const home=(s,activity='')=>sceneGoal(s,{zone:'home',activity});

test('first trip advances on a real dig and touching the current dog, not on opening a room',()=>{
  let s=fresh(now);
  assert.equal(townGoal(s).action,'sniff');
  assert.equal(sceneGoal(s,{digging:true}).action,'');
  event(s,'dig',{i:99,turn:s.dug});assert.equal(townGoal(s).action,'sniff');
  event(s,'dig',{i:activeSpots(s)[0],turn:s.dug});
  s=keep(s);assert.equal(townGoal(s).action,'room');assert.equal(home(s).action,'stroke');
  event(s,'room');event(s,'learn',{gesture:'ball'});
  assert.equal(home(s).action,'stroke');
  event(s,'learn',{gesture:'earR'});
  s=keep(s);assert.equal(home(s).action,'story');assert.equal(townGoal(s).stage,'初见 3/3');
  event(s,'shore',{turn:s.life.excavated,i:0});
  assert.match(townGoal(s).text,/领路/);
  event(s,'storyTurn',{chapter:0,route:1});assert.match(townGoal(s).text,/麦麦/);
  assert.doesNotMatch(guidePage(s),/跳过初见/);
});

test('a saved bridge takes priority over an unfinished tutorial and a stale trace cannot hijack it',()=>{
  let s=fresh(now);
  const m=mission(s,'first'),moves=pierSolve(m.board,pierReplay(m.board,[])).slice(0,1);
  assert.ok(event(s,'pierMove',{...m,moves}));
  s=keep(s);assert.equal(townGoal(s).action,'pier:first');
  assert.match(townGoal(s).stage,/1 步/);
  s.story.bay.draft.id='wrong';assert.equal(townGoal(s).action,'sniff');
});

test('first and second volume each give a single relevant action across chapters and replies',()=>{
  const s=fresh(now);
  for(let n=0;n<7;n++){
    s.story.chapter=n;
    const goal=townGoal(s,true);assert.equal(goal.action,'story');assert.ok(goal.text);
    assert.ok(goal.stage.endsWith((n+1)+'/7'));
  }
  s.story.endings=1;s.story.chapter=7;
  const b=s.story.bay;
  for(let n=0;n<6;n++){
    b.path='0'.repeat(n);
    assert.equal(townGoal(s).action,'keeper');assert.ok(townGoal(s).text);
    b.plan=0;assert.match(townGoal(s).text,/继续/);
    b.plan=-1;b.reply=true;assert.match(townGoal(s).text,/回信/);b.reply=false;
  }
  b.path='000000';assert.equal(townGoal(s).action,'pier:daily');
  b.stamp=s.day;assert.equal(townGoal(s).action,'post');
  s.story.last=s.day;assert.equal(townGoal(s).action,'bayMap');
  b.stars=4095;assert.equal(townGoal(s).action,'rail:cup');
});

test('contextual prompts switch at the right moment and defer to existing controls',()=>{
  const s=fresh(now);
  s.story.chapter=5;assert.equal(home(s).action,'five');
  assert.equal(home(s,'paw:2').stage,'击掌 2/3');
  assert.equal(sceneGoal(s,{zone:'home',next:true}),null);
  assert.equal(sceneGoal(s,{blocked:true}),null);
  assert.equal(sceneGoal(s,{zone:'coast'}).action,'seek');
  assert.equal(sceneGoal(s,{zone:'park',activity:'jump'}).action,'race');
  assert.equal(home(s,'sleep').action,'');
  assert.equal(home(s,'busy'),null);
  s.story.chapter=7;s.story.endings=1;
  event(s,'bayPlan',{choice:1,turn:0,owner:memoryKey(s.life),path:''});
  assert.equal(home(s).action,'toy');
  assert.match(home(s,'aim').text,/地毯/);
  assert.match(home(s,'fetch').text,/叼球/);
  event(s,'learn',{gesture:'ball'});assert.match(townGoal(keep(s)).text,/回信/);
});

test('help is optional and available with corrupt or unavailable preference storage',()=>{
  const values=new Map(),storage={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)};
  const prefs=guideSettings(storage);prefs.fold(true);prefs.startStory();
  const next=guideSettings(storage);
  assert.ok(next.folded&&next.skip);assert.equal(townGoal(fresh(now),next.skip).action,'story');
  next.fold(false);assert.equal(guideSettings(storage).folded,false);
  assert.equal(guideSettings({getItem(){return 'oops';}}).skip,false);
  const none=guideSettings(null);none.fold(true);assert.ok(none.folded);
  assert.equal(guideSettings({}).folded,false);
  assert.match(guidePage(fresh(now),false),/tour:story/);
});
