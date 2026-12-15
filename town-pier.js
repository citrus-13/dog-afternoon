/* Two dogs, one tide. Pure rules shared by the scene, hints and saved replays.
 * A bridge stays up only while a dog holds its matching lowercase switch.
 * Goals belong to their dog; reaching both ends the round immediately. */
const WIDTH=6,HEIGHT=5,CELLS=WIDTH*HEIGHT,STATES=CELLS*CELLS*2;
const LEVELS=[
  {name:'帮我踩一下',rows:['~~~~~~','~~~~s~','~.A..~','~a~~~~','~..~~~'],starts:[13,25],goals:[16,26]},
  {name:'换我等你',rows:['~~~~~~','~a~bs~','~.A..~','~.B..~','~~~~~~'],starts:[13,19],goals:[15,16]},
  {name:'绕一圈的星光',rows:['s.~...','..A.b.','.a~~.~','~.B...','..~~..'],starts:[6,25],goals:[3,29]},
  {name:'两座小岛',rows:['..~.s.','.a~.~.','..A.b.','..B...','..~~..'],starts:[0,25],goals:[3,29]},
  {name:'绕过小水湾',rows:['s.~~..','.a~.b.','..A.~.','~.B...','~.~~..'],starts:[6,25],goals:[5,29]},
  {name:'潮间小径',rows:['..a..s','..~~..','~A~~B~','...~..','..b...'],starts:[0,4],goals:[18,29]},
  {name:'灯塔后的小路',rows:['a.~.s.','..~.~.','..A...','~.~.b.','..B.~.'],starts:[6,25],goals:[3,29]},
  {name:'先去那边等',rows:['s..a..','..~...','~A~~B~','..~...','....b.'],starts:[1,5],goals:[18,29]},
  {name:'回头接你',rows:['a.~~..','.~A.b.','...~.s','~.B...','..~~..'],starts:[12,24],goals:[4,29]},
  {name:'潮水的两边',rows:['..a...','..~...','~A~~B~','......','s.~.b.'],starts:[0,5],goals:[18,29]},
  {name:'留一个空位',rows:['a.~~s.','..A...','~.~~b~','..B...','.~~~..'],starts:[6,24],goals:[5,29]},
  {name:'一起到灯下',rows:['a.~~.s','..AA..','.~~~.b','..BB..','..~~..'],starts:[6,24],goals:[4,29]},
];
const index=(n,max)=>Number.isInteger(n)&&n>=0&&n<=max?n:0;
const pair=x=>Array.isArray(x)&&x.length===2&&[0,1].every(i=>Object.hasOwn(x,i)&&Number.isInteger(x[i])&&x[i]>=0&&x[i]<CELLS);

/** Eight deterministic reflections / dog-role exchanges of each authored map. */
export function pierBoard(level=0,variant=0){
  level=index(level,LEVELS.length-1);variant=index(variant,7);
  const source=LEVELS[level],tiles=Array(CELLS),transform=p=>{
    const x=p%WIDTH,y=Math.floor(p/WIDTH);
    return ((variant&2)?HEIGHT-1-y:y)*WIDTH+((variant&1)?WIDTH-1-x:x);
  };
  [...source.rows.join('')].forEach((tile,p)=>{tiles[transform(p)]=tile;});
  const starts=source.starts.map(transform),goals=source.goals.map(transform);
  if(variant&4){starts.reverse();goals.reverse();}
  return {id:`pier-${level}-${variant}`,level,variant,width:WIDTH,height:HEIGHT,name:source.name,tiles:tiles.join(''),starts,goals};
}

function validBoard(board){
  return !!board&&typeof board.tiles==='string'&&board.tiles.length===CELLS&&/^[.~abABs]{30}$/.test(board.tiles)&&
    (board.tiles.match(/s/g)||[]).length<=1&&pair(board.starts)&&pair(board.goals)&&
    new Set([...board.starts,...board.goals]).size===4&&
    [...board.starts,...board.goals].every(p=>board.tiles[p]==='.');
}
function occupiedBridgeIsOpen(tiles,a,b){
  const heldA=tiles[a]==='a'||tiles[b]==='a',heldB=tiles[a]==='b'||tiles[b]==='b';
  return (tiles[a]!=='A'&&tiles[b]!=='A'||heldA)&&(tiles[a]!=='B'&&tiles[b]!=='B'||heldB);
}
function validState(board,state){
  if(!state||!pair(state.dogs)||typeof state.star!=='boolean')return false;
  const [a,b]=state.dogs;
  return a!==b&&board.tiles[a]!=='~'&&board.tiles[b]!=='~'&&
    (state.star||board.tiles[a]!=='s'&&board.tiles[b]!=='s')&&occupiedBridgeIsOpen(board.tiles,a,b);
}
const won=(board,a,b)=>a===board.goals[0]&&b===board.goals[1];

// Used only with validated input. Checks both dogs after moving: leaving a
// switch must never drop the other dog into a closing bridge.
function step(tiles,a,b,star,cmd){
  const dog=cmd>>2,dir=cmd&3,from=dog?b:a,x=from%WIDTH;
  if(dir===0&&from<WIDTH||dir===1&&x===WIDTH-1||dir===2&&from>=CELLS-WIDTH||dir===3&&x===0)return null;
  const to=from+[-WIDTH,1,WIDTH,-1][dir];
  if(to===(dog?a:b)||tiles[to]==='~')return null;
  const nextA=dog?a:to,nextB=dog?to:b;
  if(!occupiedBridgeIsOpen(tiles,nextA,nextB))return null;
  return {dogs:[nextA,nextB],star:star||tiles[to]==='s'};
}

/** Commands 0..3 move dog 0, 4..7 move dog 1: up, right, down, left. */
export function pierMove(board,state,cmd){
  if(!validBoard(board)||!validState(board,state)||!Number.isInteger(cmd)||cmd<0||cmd>7||won(board,...state.dogs))return null;
  return step(board.tiles,...state.dogs,state.star,cmd);
}

export function pierWon(board,state){
  return validBoard(board)&&validState(board,state)&&won(board,...state.dogs);
}

const encode=(a,b,star)=>(a*CELLS+b)*2+Number(star);
function decode(n){return {dogs:[Math.floor(n/(CELLS*2)),Math.floor(n/2)%CELLS],star:!!(n&1)};}

/** Exact shortest solution; at most 1,800 states, with no search after a win. */
export function pierSolve(board,state,wantStar=false){
  if(!validBoard(board)||!validState(board,state)||typeof wantStar!=='boolean')return null;
  const start=encode(...state.dogs,state.star),queue=new Int16Array(STATES),previous=new Int16Array(STATES),commands=new Uint8Array(STATES);
  previous.fill(-2);previous[start]=-1;queue[0]=start;let head=0,tail=1;
  while(head<tail){
    const key=queue[head++],current=decode(key),[a,b]=current.dogs;
    if(won(board,a,b)){
      if(wantStar&&!current.star)continue;
      const path=[];let cursor=key;
      while(previous[cursor]!==-1){path.push(commands[cursor]);cursor=previous[cursor];}
      return path.reverse();
    }
    for(let cmd=0;cmd<8;cmd++){
      const next=step(board.tiles,a,b,current.star,cmd);if(!next)continue;
      const nextKey=encode(...next.dogs,next.star);if(previous[nextKey]!==-2)continue;
      previous[nextKey]=key;commands[nextKey]=cmd;queue[tail++]=nextKey;
    }
  }
  return null;
}

/** Validate a saved attempt. Partial attempts are valid; post-win moves aren't. */
export function pierReplay(board,commands){
  if(!validBoard(board)||!Array.isArray(commands)||commands.length>200)return null;
  let state={dogs:[...board.starts],star:false};
  for(let i=0;i<commands.length;i++){
    if(!Object.hasOwn(commands,i))return null;
    state=pierMove(board,state,commands[i]);if(!state)return null;
  }
  return state;
}
