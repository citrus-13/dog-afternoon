import {pierMove,pierReplay,pierSolve,pierWon} from './town-pier.js?v=tide33';
import {drawPier} from './town-pier-art.js?v=guide35';
import {keeper} from './town-homecoming-art.js?v=tide33';
import {roster,starCount} from './town-bay.js?v=tide33';

// A tap may plot several tiles, but never changes dogs or moves past a win.
// The same step validator drives direct manipulation, hints and saved moves.
export function routeTo(board,state,dog,to){
  if(![0,1].includes(dog)||!Number.isInteger(to)||to<0||to>=30)return null;
  const seen=new Set(),queue=[[state,[]]];
  for(const [s,path] of queue){
    if(s.dogs[dog]===to)return path;
    if(seen.has(s.dogs[dog])||pierWon(board,s))continue;
    seen.add(s.dogs[dog]);
    for(let d=0;d<4;d++){
      const cmd=dog*4+d,next=pierMove(board,s,cmd);
      if(next&&!seen.has(next.dogs[dog]))queue.push([next,[...path,cmd]]);
    }
  }
  return null;
}
const control=(key,label)=>'<button data-pier="'+key+'" class="row">'+label+'</button>';
const action=(id,label,style='')=>'<button data-action="'+id+'" class="row '+style+'">'+label+'</button>';
const directions=['上','右','下','左'];
export const pierObjective='● 到红旗，◆ 到蓝旗 · ★ 可选';

// Recompute from the live board, never from a tutorial move counter. A saved
// detour, undo or role-swapped board therefore receives the same legal advice.
export function pierCoach(board,state,{active=0,names=['小狗','同伴'],cleared=false,requested=false}={}){
  if(pierWon(board,state)||(!requested&&(board.level!==0||cleared)))return null;
  const solution=pierSolve(board,state);
  if(!solution?.length)return {text:'暂时走不通 · 点「撤步」退一格，或「重来」',hint:null,cmd:null};
  const cmd=solution[0],dog=cmd>>2,next=pierMove(board,state,cmd),to=next.dogs[dog];
  const tile=board.tiles[to],held=board.tiles[state.dogs[1-dog]],otherHome=state.dogs[1-dog]===board.goals[1-dog];
  const phase=board.level===0?(otherHome?'③ 一起到旗':tile==='a'?'① 压住太阳':held==='a'?'② 同伴过桥':'① 调整站位'):'下一步';
  const name=(dog?'◆ ':'● ')+names[dog];
  const target=tile==='a'?'太阳机关':tile==='b'?'月亮机关':to===board.goals[dog]?'同形旗':tile==='s'?'星星':'木板';
  const switching=active!==dog;
  const text=switching?phase+' · 先点框里的'+name+'换手':
    phase+' · 点'+name+directions[cmd%4]+'方的'+target;
  return {text,hint:{dog,to:switching?state.dogs[dog]:to},cmd,to,phase,switching};
}
export function pierMarkup(m){
  const story=['first','keeper'].includes(m.kind);
  return '<div class="pierPlay"><div class="pierTeam">'+control('0','')+'<b></b>'+control('1','')+'</div>'+
    '<canvas tabindex="0" aria-label="点狗切换，点木板或拖动带路。键盘方向键移动，空格切换。" width="240" height="210"></canvas>'+
    '<div class="pierHelp"><div>'+pierObjective+'</div><div data-pier-guide role="status" aria-live="polite"></div></div><div class="pierTools">'+control('undo','撤步')+control('reset','重来')+control('hint','提示')+'</div>'+
    '<div class="pierFoot">'+action(story?m.kind==='first'?'story':'keeper':'bayMap',story?'‹ 故事':'‹ 航图')+
    action(story?'bayMap':'story',story?'十二关航图':'回到故事')+'</div></div>';
}
export function mountPier(body,m,{get,change,sky,signal,reduced}){
  const root=body.querySelector('.pierPlay'),find=q=>root.querySelector(q);
  const c=find('canvas'),g=c.getContext('2d'),help=find('[data-pier-guide]'),b=m.board;
  const start=get(),pet={...start.life.pet,crown:start.life.crown},scarf=start.scarf;
  const [name,breed]=roster[m.pal],partner=m.pal===3?{...keeper}:{name,breed,scarf:breed};
  const pets=[pet,partner],team=[find('[data-pier="0"]'),find('[data-pier="1"]')];
  let moves=m.moves,s=pierReplay(b,moves),active=(pierSolve(b,s)?.[0]||0)>>2;
  let time=0,last=-1,trace=null,hint=null,anim=null,won=false,stale=false,requested=false;
  const cleared=!!start.story.bay.best[0],marks=['● ','◆ '];
  function paint(){
    partner.crown=starCount(get().story.bay)===12;
    drawPier(g,b,s,{pet,scarf,partner,active,time,...sky(),reduced,hint,won,
      move:anim?.move,path:trace?.cells||anim?.tiles||[]});
    last=time;
  }
  function update(text){
    const guide=!anim&&!won&&!stale&&!trace?pierCoach(b,s,{active,names:pets.map(p=>p.name),cleared,requested}):null;
    if(guide)hint=guide.hint;
    team.forEach((button,i)=>{
      button.textContent=marks[i]+pets[i].name+(b.goals[i]===s.dogs[i]?' ✓':'');
      button.setAttribute('aria-pressed',String(i===active));
      button.disabled=!!anim||won||stale;
    });
    find('b').textContent=(s.star?'★ ':'☆ ')+moves.length+' 步';
    for(const k of ['undo','reset','hint'])find('[data-pier="'+k+'"]').disabled=!!anim||stale||won||(k!=='hint'&&!moves.length);
    help.textContent=guide?.text||text||'点狗换手 · 踩住日月机关托桥 · 卡住可点「提示」';
    paint();
  }
  function commit(cmds){
    const {kind,index,id,owner,turn}=m;
    const result=change('pierMove',{kind,index,id,owner,turn,moves:cmds});
    if(!result){stale=true;update('进度变了，请从航图重新进入');return null;}
    m.turn++;moves=cmds;
    return result;
  }
  function finish(result){
    won=true;signal('found');
    const next=m.kind==='keeper'?'keeper':m.kind==='first'?(get().story.chapter===7?'lit:'+get().story.route:'story'):'bayMap';
    const extra=result.bonus?' · 饼干 ＋'+result.bonus:'';
    update((s.star?'★ ':'')+(result.record?'新纪录':'一起到啦')+' · '+moves.length+' 步'+extra);
    find('.pierTools').hidden=true;
    find('.pierFoot').innerHTML=action(next,next==='bayMap'?'看航图':'接着读','primary')+
      (next==='bayMap'?action('pier:'+((m.index+1)%12),'下一关 ›'):action('bayMap','航图'));
  }
  function hintStep(){
    requested=true;update();
  }
  function walk(cmds){
    hint=null;trace=null;requested=false;
    if(!cmds?.length){update('路还没通 · 让同伴踩住同色机关');return;}
    const proof=[...moves,...cmds],end=pierReplay(b,proof);
    if(!end||(!pierWon(b,end)&&proof.length>=200)){update('先撤几步，或重新出发');return;}
    // Save one transaction per gesture before tweening. Backgrounding or
    // closing a sheet in mid-stride therefore never loses half a route.
    const result=commit(proof);
    if(!result)return;
    let pos=s;
    const steps=cmds.map(cmd=>pos=pierMove(b,pos,cmd));
    anim={result,steps,tiles:steps.map(p=>p.dogs[active]),move:null};
    step();update('跟着'+pets[active].name+'走');
    if(reduced){s=end;arrive();}
  }
  function step(){anim.move={dog:active,from:s.dogs[active],to:anim.tiles[0],progress:0};}
  function arrive(){
    const {result}=anim;anim=null;
    if(result.won){finish(result);return;}
    const tile=b.tiles[s.dogs[active]],other=1-active;
    if(tile==='a'||tile==='b'||s.dogs[active]===b.goals[active]){
      active=other;signal('pick');update((tile==='a'?'金桥升起':tile==='b'?'紫桥升起':'到旗子啦')+' · 换'+pets[active].name+'走');
    }else update(s.star?'星星到手，带两只狗回到各自的旗子':'点狗换手 · 踩住日月机关托起桥');
  }
  function frame(dt){
    time+=dt;
    if(anim){
      const stepTime=.145;
      anim.move.progress=Math.min(1,anim.move.progress+dt/stepTime);
      if(anim.move.progress===1){
        s=anim.steps.shift();anim.tiles.shift();
        if(!anim.steps.length){arrive();return;}
        step();
      }
      paint();
    }else if(!reduced&&time-last>=1/18)paint();
  }
  const busy=()=>anim||won||stale;
  function command(k){
    if(busy()||trace)return;
    hint=null;
    if(k==='hint'){hintStep();return;}
    if(k==='undo'||k==='reset'){
      requested=false;
      if(!moves.length)return;
      const prev=moves.at(-1);
      if(commit(k==='undo'?moves.slice(0,-1):[])){
        s=pierReplay(b,moves);active=k==='undo'?prev>>2:(pierSolve(b,s)?.[0]||0)>>2;
        update();
      }
    }else if(k==='0'||k==='1'){active=Number(k);update(pets[active].name+'带路 · 点木板，或拖着走');}
  }
  root.addEventListener('click',e=>command(e.target.closest('[data-pier]')?.dataset.pier));
  root.addEventListener('keydown',e=>{
    if(busy()||trace)return;
    const d=['ArrowUp','ArrowRight','ArrowDown','ArrowLeft'].indexOf(e.key);
    if(d>=0){
      e.preventDefault();const cmd=active*4+d;
      walk(pierMove(b,s,cmd)?[cmd]:null);
    }else if(e.code==='Space'&&e.target===c){e.preventDefault();command(String(1-active));}
  });
  const tileAt=e=>{
    const rect=c.getBoundingClientRect(),x=Math.round(((e.clientX-rect.left)*240/rect.width-25)/38),
      y=Math.round(((e.clientY-rect.top)*210/rect.height-32)/38);
    return x>=0&&x<6&&y>=0&&y<5?x+y*6:-1;
  };
  function extend(to){
    if(to<0||to===trace.over)return;
    trace.over=to;
    const prev=trace.cells.indexOf(to);
    if(prev>=0){
      trace.cells.length=prev+1;trace.states.length=prev+1;trace.cmds.length=prev;
    }else{
      const path=routeTo(b,trace.states.at(-1),active,to);
      if(!path)return;
      for(const cmd of path){
        const p=pierMove(b,trace.states.at(-1),cmd);
        trace.states.push(p);trace.cells.push(p.dogs[active]);trace.cmds.push(cmd);
      }
    }
    paint();
  }
  c.addEventListener('pointerdown',e=>{
    if(e.button!==0||busy()||trace)return;
    const to=tileAt(e);if(to<0)return;
    e.preventDefault();c.setPointerCapture(e.pointerId);hint=null;
    const dog=s.dogs.indexOf(to);if(dog>=0)active=dog;
    trace={id:e.pointerId,cells:[s.dogs[active]],states:[s],cmds:[],over:null};
    extend(to);update(pets[active].name+'带路 · 松手出发');
  });
  c.addEventListener('pointermove',e=>{if(trace?.id===e.pointerId)extend(tileAt(e));});
  c.addEventListener('pointerup',e=>{
    if(trace?.id!==e.pointerId)return;
    extend(tileAt(e));
    const {cmds,over}=trace;trace=null;
    if(!cmds.length&&s.dogs[active]===over)update(pets[active].name+'带路 · 点一块木板');
    else walk(cmds);
  });
  c.addEventListener('lostpointercapture',e=>{if(trace?.id===e.pointerId){trace=null;update();}});
  update(moves.length?'继续上次的路线 · 点狗换手':m.index===0?'让'+pets[active].name+'踩住金色太阳，再过桥':'点狗切换 · 踩住同色机关，各到一面旗');
  return {frame};
}
