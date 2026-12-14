import {test} from 'node:test';
import assert from 'node:assert/strict';
import {act,activeSpots,fresh,key,readTown} from '../town-state.js';
import {readStory,page,beaconRoute,guides} from '../town-story.js';
import {letterPage} from '../town-letters.js';
import {encodeSave,decodeSave} from '../town-backup.js';

const now=+new Date(2026,11,14,10),day=86400000;
function perform(s,type,extra={},t=now){return act(s,{type,...extra},t);}
function turn(s,route=s.story.route){
  const chapter=s.story.chapter;
  assert.equal(perform(s,'storyTurn',{chapter,route}),true);
  assert.equal(perform(s,'storyTurn',{chapter,route}),undefined);
  assert.equal(s.story.chapter,chapter+1);
}
function restore(s,t=now){
  const text=encodeSave({getItem:k=>k===key?JSON.stringify(s):null},t);
  return readTown(decodeSave(text,t).town,t);
}
function shore(s,t=now){
  return perform(s,'shore',{turn:s.life.excavated,i:0},t);
}
function follow(s,route){
  if(!s.story.chapter){
    assert.equal(shore(s),'bottle');
    turn(s,route);
  }
  assert.equal(s.story.route,route);
  for(const id of route?['puff','corgi']:['corgi','puff']){
    perform(s,'found',{id,hits:3,wins:s.life.seekWins});
    assert.equal(s.story.ready,id===page(s).friend);
  }
  assert.ok(letterPage(s).lit);
  turn(s);
  assert.equal(page(s).event,route?'ball':'dig');
  perform(s,'learn',{gesture:'earR'});
  assert.equal(s.story.ready,false);
  if(route)perform(s,'learn',{gesture:'ball'});
  else{
    const before=s.bag.button;
    perform(s,'dig',{i:activeSpots(s)[0],turn:s.dug});
    assert.equal(s.bag.button,before+1);
  }
  turn(s);
  perform(s,'race',{hits:0});turn(s);
  const old=s.story.games;
  assert.equal(perform(s,'lights',{count:2,turn:old}),undefined);
  assert.equal(perform(s,'lights',{count:3,turn:old}),true);
  assert.equal(perform(s,'lights',{count:3,turn:old}),undefined);
  turn(s);
  perform(s,'learn',{gesture:'paw'});turn(s);
  assert.equal(perform(s,'bell',{chapter:6,step:2}),undefined);
  assert.equal(perform(s,'bell',{chapter:6,step:0}),true);
  assert.equal(perform(s,'bell',{chapter:6,step:0}),undefined);
  assert.equal(perform(s,'bell',{chapter:6,step:1}),true);
  s=restore(s);
  assert.equal(s.story.bells,2);
  const before=s.bones;
  assert.equal(perform(s,'bell',{chapter:6,step:2}),12);
  assert.equal(perform(s,'bell',{chapter:6,step:2}),undefined);
  assert.equal(s.bones,before+12);
  assert.equal(beaconRoute(s.story),route);
  assert.equal(s.story.high,7);
  assert.equal(s.story.chapter,7);
  return s;
}
for(const route of [0,1])test('both endings, letter archive and real lamp survive replay from route '+route,()=>{
  let s=follow(fresh(now),route);
  assert.equal(s.story.endings,1<<route);
  shore(s);
  assert.equal(perform(s,'otherRoute',{chapter:7}),true);
  assert.equal(beaconRoute(s.story),route);
  assert.match(letterPage(s,'memory',6).body,route?/蓝色/:/金色/);
  assert.match(letterPage(s,'memory',2).body,route?/蓝线/:/木扣/);
  s=restore(follow(s,1-route));
  assert.equal(s.story.endings,3);
  assert.equal(perform(s,'otherRoute',{chapter:7}),undefined);
  assert.match(letterPage(s,'archive').body,/福宝.*麦麦/);
  assert.equal(s.story.mail,1);
  assert.equal(page(s).done,true);
});
test('all seven postcards rotate by completions, not calendar streaks or repeated same-day wins',()=>{
  let s=follow(fresh(now),1);
  const titles=new Set();
  for(let i=0;i<7;i++){
    const t=now+i*12*day;
    s=restore(s,t);
    const q=page(s);
    titles.add(q.title);
    assert.equal(q.done,false);
    const play=()=>{
      if(i===0)return shore(s,t);
      if(i===1)return perform(s,'found',{id:'bear',hits:3,wins:s.life.seekWins},t);
      if(i===3)return perform(s,'race',{hits:2},t);
      if(i===4)return perform(s,'lights',{turn:s.story.games,count:3},t);
      return perform(s,'learn',{gesture:q.event},t);
    };
    const before=s.bones;
    assert.ok(play());assert.ok(s.bones>=before+4);
    assert.ok(play());assert.equal(s.story.mail,i+1);
    assert.equal(page(s).done,true);
    assert.equal(letterPage(s,'stamp',i).postcard,true);
    assert.equal(guides(s.story).length,i===6?2:1);
    assert.equal(letterPage(s,'stamp',i).title,q.title);
    assert.equal(page(s).title,q.title);
  }
  assert.equal(titles.size,7);
  assert.equal(page(restore(s,now+90*day)).title,[...titles][0]);
});
test('companions are optional and only reward one successful home dig per local day',()=>{
  let s=follow(fresh(now),0);
  assert.equal(guides(s.story).length,1);
  assert.equal(perform(s,'restLights',{chapter:7,resting:true}),true);
  s=restore(s);
  assert.ok(s.story.resting);
  const dig=(x,extra={},t=now)=>perform(x,'dig',{i:activeSpots(x)[0],turn:x.dug,...extra},t);
  dig(s);assert.equal(s.story.guideDay,0);
  assert.equal(perform(s,'restLights',{chapter:7,resting:false}),true);
  assert.equal(perform(s,'restLights',{chapter:7,resting:false}),undefined);
  dig(s,{away:true});assert.equal(s.story.guideDay,0);
  assert.equal(dig(s,{turn:0}),undefined);
  const before=s.bones;dig(s);
  assert.equal(s.bones-before,3);
  assert.equal(s.story.guideDay,s.day);
  s=restore(s);dig(s);assert.equal(s.bones-before,5);
  assert.ok(perform(s,'otherRoute',{chapter:7}));
  s=follow(s,1);assert.equal(guides(s.story).length,2);
  s.story.mail=7;assert.equal(guides(s.story).length,3);
  const all=restore(s,now+day),solo=restore(s,now+day);
  solo.story.resting=true;
  dig(all,{},now+day);dig(solo,{},now+day);assert.equal(all.bones-solo.bones,3);
});
test('old saves keep their pet, only validated local actions count, extra story fields are dropped',()=>{
  const old=fresh(now);
  old.life.pet.name='奇奇';delete old.story;
  const s=restore(old);
  assert.equal(s.life.pet.name,'奇奇');
  assert.deepEqual(s.story,readStory());
  assert.equal(perform(s,'shore',{i:6,turn:0}),undefined);
  perform(s,'shore',{i:1,turn:0,away:true});
  assert.equal(perform(s,'storyTurn',{chapter:0,route:1}),undefined);
  assert.equal(perform(s,'lights',{count:3,turn:0,away:true}),undefined);
  assert.equal(s.story.ready,false);
  s.story.photo='private';
  assert.equal(restore(s).story.photo,undefined);
  s.story=readStory({chapter:7,route:1,endings:0,bells:9999});
  assert.equal(s.story.chapter,0);
  assert.equal(s.story.bells,0);
  assert.equal(s.story.last,0);
});
