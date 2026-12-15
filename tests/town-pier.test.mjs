import {test} from 'node:test';
import assert from 'node:assert/strict';
import {pierBoard,pierMove,pierWon,pierSolve,pierReplay} from '../town-pier.js';

const initial=board=>({dogs:[...board.starts],star:false});

test('all 12 authored maps and eight variants have optional stars and valid cooperative solutions',()=>{
  const layouts=new Set();
  for(let level=0;level<12;level++)for(let variant=0;variant<8;variant++){
    const board=pierBoard(level,variant),before=structuredClone(board),start=initial(board),tag=`level ${level}, variant ${variant}`;
    assert.equal(board.width,6);assert.equal(board.height,5);assert.match(board.tiles,/^[.~abABs]{30}$/);
    assert.equal([...board.tiles].filter(t=>t==='s').length,1,tag);
    assert.equal(new Set([...board.starts,...board.goals]).size,4,tag);
    assert.ok([...board.starts,...board.goals].every(p=>board.tiles[p]==='.'),tag);
    layouts.add(JSON.stringify([board.tiles,board.starts,board.goals]));
    for(const wantStar of [false,true]){
      const path=pierSolve(board,start,wantStar);assert.ok(path,tag);assert.ok(path.length>0&&path.length<=200,tag);
      const end=pierReplay(board,path);assert.ok(pierWon(board,end),tag);if(wantStar)assert.equal(end.star,true,tag);
      assert.deepEqual(pierSolve(board,start,wantStar),path,'hints are deterministic');
      assert.equal(pierReplay(board,[...path,0]),null,'winning ends a replay immediately');
      for(let n=0;n<path.length;n++)assert.equal(pierWon(board,pierReplay(board,path.slice(0,n))),false,tag);
    }
    const withoutStar={...board,tiles:board.tiles.replace('s','~')},dryPath=pierSolve(withoutStar,start);
    assert.ok(dryPath,'the star is genuinely optional: '+tag);assert.equal(pierReplay(board,dryPath).star,false,tag);
    for(const gate of level===0?['A']:['A','B']){
      const blocked={...board,tiles:board.tiles.replaceAll(gate,'~')};
      assert.equal(pierSolve(blocked,start),null,`${tag} must use ${gate}`);
    }
    assert.deepEqual(board,before,'rules do not mutate a board');assert.deepEqual(start,initial(board));
  }
  assert.equal(layouts.size,96,'all reflected and role-swapped layouts are distinct');
});

test('the first two levels teach holding and then exchanging bridge duties',()=>{
  const first=pierBoard(0),second=pierBoard(1);
  assert.equal(pierSolve(first,initial(first)).length,6);
  assert.equal(pierSolve(first,initial(first),true).length,8);
  assert.equal(pierSolve(second,initial(second)).length,12);
  assert.equal(first.tiles.includes('B'),false);assert.equal(second.tiles.includes('B'),true);
  for(const board of [first,second]){
    const path=pierSolve(board,initial(board));
    assert.equal(new Set(path.map(cmd=>cmd>>2)).size,2,'both dogs participate');
  }
});

function fixture(replacements={}){
  const tiles=Array(30).fill('.');for(const [p,tile] of Object.entries(replacements))tiles[Number(p)]=tile;
  return {tiles:tiles.join(''),starts:[0,1],goals:[28,29]};
}
test('pressure gates require a holder and cannot close beneath either dog',()=>{
  for(const [switchTile,gateTile] of [['a','A'],['b','B']]){
    const board=fixture({8:switchTile,14:gateTile});
    assert.equal(pierMove(board,{dogs:[13,7],star:false},1),null,'inactive bridge');
    const before={dogs:[13,8],star:false},onBridge=pierMove(board,before,1);
    assert.deepEqual(onBridge,{dogs:[14,8],star:false});assert.deepEqual(before,{dogs:[13,8],star:false});
    assert.notEqual(onBridge,before);assert.notEqual(onBridge.dogs,before.dogs);
    assert.equal(pierMove(board,onBridge,5),null,'holder cannot abandon a dog on the bridge');
    const offBridge=pierMove(board,onBridge,1);assert.deepEqual(offBridge,{dogs:[15,8],star:false});
    assert.deepEqual(pierMove(board,offBridge,5),{dogs:[15,9],star:false});
    assert.equal(pierMove(board,{dogs:[8,2],star:false},2),null,'a dog cannot open a bridge for itself');
    const duplicate=fixture({8:switchTile,9:switchTile,14:gateTile});
    assert.deepEqual(pierMove(duplicate,onBridge,5),{dogs:[14,9],star:false},'another same-color switch keeps the bridge up');
  }
});

test('all cardinal directions, borders, collisions and water use the same rules',()=>{
  const board=fixture({20:'~'}),state={dogs:[13,25],star:false};
  for(const [cmd,to] of [[0,7],[1,14],[2,19],[3,12]])assert.equal(pierMove(board,state,cmd).dogs[0],to);
  for(const [cmd,to] of [[4,19],[5,26],[7,24]])assert.equal(pierMove(board,state,cmd).dogs[1],to);
  for(const [p,cmd] of [[0,0],[0,3],[5,1],[24,2],[29,1],[29,2]])assert.equal(pierMove(board,{dogs:[p,13],star:false},cmd),null);
  assert.equal(pierMove(board,{dogs:[13,14],star:false},1),null);
  assert.equal(pierMove(board,{dogs:[13,14],star:false},7),null);
  assert.equal(pierMove(board,{dogs:[19,7],star:false},1),null);
});

test('stars persist, goals are ordered, and victory is terminal even when a star was missed',()=>{
  const board=fixture({14:'s'}),state={dogs:[13,7],star:false};
  const collected=pierMove(board,state,1);assert.equal(collected.star,true);
  assert.equal(pierMove(board,collected,3).star,true);
  const end={dogs:[...board.goals],star:false};assert.equal(pierWon(board,end),true);
  assert.equal(pierWon(board,{dogs:[...board.goals].reverse(),star:true}),false);
  assert.deepEqual(pierSolve(board,end),[]);assert.equal(pierSolve(board,end,true),null);
  for(let cmd=0;cmd<8;cmd++)assert.equal(pierMove(board,end,cmd),null);
  assert.deepEqual(pierSolve(board,{...end,star:true},true),[]);
});

test('shortest hints work from an interrupted attempt and isolated states have no solution',()=>{
  const board=pierBoard(11),solution=pierSolve(board,initial(board),true);
  for(let n=0;n<=solution.length;n++){
    const prefix=solution.slice(0,n),state=pierReplay(board,prefix),suffix=pierSolve(board,state,true);
    assert.equal(suffix.length,solution.length-n,'every suffix of a shortest route is shortest');
    assert.ok(pierWon(board,pierReplay(board,[...prefix,...suffix])));
  }
  const noStar=fixture();assert.equal(pierSolve(noStar,initial(noStar),true),null);
  const trapped={tiles:'.~~~~.~~~~~~~~~~~~~~~~~~.~~~~.',starts:[0,5],goals:[24,29]};
  assert.equal(trapped.tiles.length,30);assert.equal(pierSolve(trapped,initial(trapped)),null);
});

test('replays validate number arrays, command limits and state integrity without coercion',()=>{
  const board=pierBoard(0),start=initial(board),path=pierSolve(board,start);
  assert.deepEqual(pierReplay(board,[]),start);
  for(const commands of [null,undefined,'1',{},new Uint8Array(path),[null],['1'],[NaN],[Infinity],[-1],[8],[1.5],Array(1),Array(201).fill(0)])assert.equal(pierReplay(board,commands),null);
  for(const cmd of [null,undefined,'1',NaN,Infinity,-1,8,1.5])assert.equal(pierMove(board,start,cmd),null);
  for(const state of [null,{},[],{dogs:Array(2),star:false},{dogs:[,25],star:false},{dogs:[13,13],star:false},{dogs:['13',25],star:false},{dogs:[13,25]}, {dogs:[-1,25],star:false},{dogs:[30,25],star:false},{dogs:[0,25],star:false},{dogs:[14,25],star:false},{dogs:[13,25],star:1}]){
    assert.equal(pierMove(board,state,0),null);assert.equal(pierSolve(board,state),null);assert.equal(pierWon(board,state),false);
  }
  for(const bad of [null,{}, {...board,tiles:board.tiles+'~'},{...board,tiles:board.tiles+'\n'},{...board,tiles:board.tiles.replace('s','x')},{...board,starts:[13,13]},{...board,goals:board.starts},{...board,goals:[0,26]}]){
    assert.equal(pierReplay(bad,[]),null);assert.equal(pierSolve(bad,start),null);assert.equal(pierWon(bad,start),false);
  }
  assert.equal(pierSolve(board,start,'yes'),null);
});

test('board variants are fresh snapshots; malformed selectors safely use the opening board',()=>{
  const before=pierBoard(0);const changed=pierBoard(0);changed.starts[0]=0;changed.goals[0]=0;changed.tiles='';
  assert.deepEqual(pierBoard(0),before);
  for(const n of [-1,12,1.5,NaN,Infinity,'1',null])assert.deepEqual(pierBoard(n),before);
  for(const n of [-1,8,1.5,NaN,Infinity,'1',null])assert.deepEqual(pierBoard(0,n),before);
  const swapped=pierBoard(0,4);assert.deepEqual(swapped.starts,[...before.starts].reverse());assert.deepEqual(swapped.goals,[...before.goals].reverse());
});
