import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {seekRound} from '../town-hide.js';
import {fresh,readTown,act,key} from '../town-state.js';
import {encodeSave,decodeSave} from '../town-backup.js';
import {invitation} from '../town-life.js';
import {panel} from '../town-ui.js';
import {privacy} from '../town-feedback.js';

test('a scent reveals one location and a missed patch stays ruled out',()=>{
  const game=seekRound(()=>.99);
  assert.equal(game.sniff(),true);
  assert.equal(game.state().target,2);
  assert.equal(game.sniff(),false);
  assert.equal(game.choose(-1),false);
  assert.equal(game.choose(1),true);
  assert.equal(game.choose(2),false);
  assert.equal(game.step(.9),'miss');
  game.step(1);
  assert.deepEqual(game.state().empty,[1]);
  assert.ok(game.state().hint>0);
  assert.equal(game.choose(1),false);
  assert.equal(game.choose(2),true);
  assert.equal(game.step(.9),'found');
  assert.equal(game.state().hits,1);
  assert.equal(game.step(1.7),'next');
  assert.notEqual(game.state().target,2);
  assert.deepEqual(game.state().empty,[]);
});
test('three dog-led finds finish exactly once without a time penalty',()=>{
  const game=seekRound(()=>0);
  for(let n=1;n<=3;n++){
    game.step(90);
    assert.ok(game.choose(game.state().target));
    assert.equal(game.step(.9),'found');
    assert.equal(game.choose(1),false);
    assert.equal(game.step(1.65),n===3?'won':'next');
  }
  assert.equal(game.state().phase,'done');
  assert.equal(game.state().hits,3);
  assert.equal(game.sniff(),false);
  assert.equal(game.choose(2),false);
  assert.equal(game.step(100),undefined);
});
test('hide-and-seek migrates old saves, protects progress and only rewards once per local day',()=>{
  const t=new Date(2026,11,14,20).getTime(),s=fresh(t),initial=s.bones;
  delete s.life.seekDay;delete s.life.seekWins;
  const town=readTown(s,t),link=invitation(town);
  const win={type:'found',wins:0,hits:3,id:'bear'};
  for(const a of [{hits:1},{id:'invalid'},{wins:-1}])assert.equal(act(town,{...win,...a},t),undefined);
  assert.equal(act(town,win,t),5);
  assert.equal(act(town,win,t),undefined);
  assert.equal(act(town,{...win,wins:1},t),true);
  assert.equal(town.bones,initial+5);assert.equal(town.bonds.bear,1);
  assert.equal(invitation(town),link);
  const saved=encodeSave({getItem:id=>id===key?JSON.stringify(town):null},t);
  const loaded=decodeSave(saved,t).town;
  assert.equal(loaded.life.seekWins,2);assert.equal(loaded.life.seekDay,town.day);
  assert.equal(act(loaded,{...win,wins:2},t+86400000),5);
  assert.equal(loaded.bonds.bear,2);
  assert.match(panel('map',loaded,0,t,true)[1],/完成 3 局/);
  assert.match(panel('friend',loaded,0,t,true)[1],/data-action="hide:0"/);
});
test('public entry ships versioned scenes and no beta messaging or automatic reload',()=>{
  const file=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
  assert.match(file('town.html'),/town\.js\?v=release101/);
  assert.match(file('town-cache.js'),/town-hide\.js\?v=release101/);
  assert.match(file('town-cache.js'),/town-feedback\.js\?v=release101/);
  assert.doesNotMatch(file('town-install.js')+file('town.html'),/内测/);
  assert.match(file('town.js'),/\$\('#outdoor'\)\.hidden/);
  assert.doesNotMatch(file('town.js'),/\$\('nav'\)/);
  assert.match(privacy,/照片在这台设备上取色/);
  assert.match(file('town-accounts.js'),/data-action="privacy"/);
});
