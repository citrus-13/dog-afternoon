import { HanaChallenge, ROUND_COUNT } from './hana-challenge.js?v=match-1';

const el=id=>document.getElementById(id);
const prompts={
  stroke:'沿箭头轻轻划过哈娜的额头，也可以按空格。',
  sniff:'在亮圈按住手指，等她凑过来闻。也可以按回车。',
  roll:'把球划向哈娜的前爪，也可以按上方向键。',
};

// Short, user-enabled chimes. Never start an audio context on page load.
function makeChimes(button) {
  const Audio=window.AudioContext || window.webkitAudioContext;
  button.hidden=!Audio;
  let context, enabled=false;
  function ring(notes) {
    if (!enabled || context?.state!=='running') return;
    notes.forEach((hz,i)=>{
      const tone=context.createOscillator(), gain=context.createGain();
      const at=context.currentTime+i*.095;
      tone.frequency.value=hz;
      gain.gain.setValueAtTime(.0001,at);
      gain.gain.exponentialRampToValueAtTime(.058,at+.013);
      gain.gain.exponentialRampToValueAtTime(.0001,at+.32);
      tone.connect(gain); gain.connect(context.destination);
      tone.start(at); tone.stop(at+.34);
    });
  }
  button.onclick=async()=>{
    enabled=!enabled;
    if (enabled) {
      try {
        context ||= new Audio();
        await context.resume();
        ring([523,784]);
      } catch { enabled=false; }
    }
    button.setAttribute('aria-pressed',String(enabled));
  };
  return ring;
}

export function bindChallenge({scene,life,leaveFreePlay,refresh}) {
  const hud=el('match'), guide=el('guide'), steps=el('steps'), reply=el('match-reply');
  const timer=hud.querySelector('.timer'), bar=timer.firstElementChild, canvas=el('view');
  const ring=makeChimes(el('match-audio'));
  const notes=[523,587,659,784,880,1047];
  let match=null, lastPoint=null, previousBest=0, retryAnimation, awaitingFirstGesture=false;
  for (let i=0;i<ROUND_COUNT;i++) {
    const mark=document.createElementNS('http://www.w3.org/2000/svg','svg');
    const use=document.createElementNS(mark.namespaceURI,'use');
    use.setAttribute('href','#i-paw'); mark.append(use); steps.append(mark);
  }
  function updateScore() {
    el('score').textContent=match.score;
    el('chain').textContent=match.chain>1 ? '×'+match.chain : '';
    [...steps.children].forEach((item,i)=>{
      const done=i<match.round;
      const state=done ? (match.results[i] ? 'hit' : 'miss') : (i===match.round ? 'next' : '');
      item.setAttribute('class',state);
      item.firstChild.setAttribute('href',state==='hit' ? '#i-love' : '#i-paw');
    });
  }
  function showTurn() {
    lastPoint=null;
    retryAnimation?.cancel();
    hud.dataset.kind=match.cue.kind;
    hud.dataset.phase='ready';
    hud.dataset.turn=match.round+1;
    guide.hidden=reply.hidden=true;
    timer.classList.remove('low');
    bar.style.transform='scaleX(1)';
    scene().beginCue(match.cue);
    updateScore();
  }
  function start() {
    if (!scene() || el('challenge').disabled) return;
    el('record-sheet').close();
    leaveFreePlay();
    life.hideWish();
    match=new HanaChallenge();
    awaitingFirstGesture=true;
    el('match-hint').textContent='';
    previousBest=life.state?.challengeBest || 0;
    hud.hidden=false;
    hud.classList.remove('paused');
    el('yard').classList.add('in-match');
    el('match-panel').hidden=true;
    canvas.focus({preventScroll:true});
    showTurn();
  }
  function exit() {
    if (!match) return;
    match=null; hud.hidden=true;
    el('yard').classList.remove('in-match');
    scene()?.beginCue(null);
    refresh();
    life.hideWish();
    el('challenge').focus({preventScroll:true});
  }
  function pause(value) {
    if (!match || match.phase==='end' || value===match.paused) return;
    match.paused=value;
    hud.classList.toggle('paused',value);
    el('match-panel').hidden=!value;
    el('resume').hidden=false;
    el('again').hidden=el('match-stats').hidden=true;
    reply.hidden=guide.hidden=true;
    if (value) {
      scene().acceptCue(false);
      scene().releaseHands();
      el('resume').focus({preventScroll:true});
    } else {
      if (match.phase==='play' || match.phase==='ready') {
        // The finger may have left the surface while switching apps.
        // Restore the same cue with its remaining time, never add points.
        scene().beginCue(match.cue);
        scene().acceptCue(match.playing && !match.grace);
      }
      canvas.focus({preventScroll:true});
    }
  }
  function place(node,x,y) {
    node.style.left=Math.round(x)+'px'; node.style.top=Math.round(y)+'px';
  }
  function drawTarget() {
    const point=scene().cueTarget();
    guide.hidden=!point || !!point.moving;
    if (guide.hidden) return;
    lastPoint=point;
    place(guide,point.x,point.y);
    guide.classList.toggle('tracking',scene().attempting);
    guide.style.setProperty('--fill',Math.round((point.progress||0)*100)+'%');
    if (point.to) {
      const dx=point.to.x-point.x,dy=point.to.y-point.y;
      const length=Math.hypot(dx,dy);
      guide.style.setProperty('--angle',Math.atan2(dy,dx)+'rad');
      guide.style.setProperty('--len',Math.max(34,length)+'px');
    }
  }
  function feedback(hit) {
    scene().acceptCue(false);
    guide.hidden=true;
    hud.dataset.phase=match.phase;
    updateScore();
    const point=lastPoint || scene().headPoint;
    const x=Math.min(canvas.clientWidth-63,Math.max(63,point.x));
    place(reply,x,Math.max(96,point.y-50));
    reply.querySelector('use').setAttribute('href',hit ? '#i-love' : '#i-moon');
    reply.querySelector('b').textContent=hit ? '+'+match.results.at(-1) : '';
    reply.hidden=false;
    if (hit) {
      scene().rewardCue();
      const tone=notes[match.chain-1];
      ring([tone,tone*1.5]);
      if (match.chain>=2 && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        for (let i=0;i<Math.min(7,match.chain+2);i++) {
          const spark=document.createElement('i');
          reply.append(spark);
          const offset=i%2 ? 1 : -1;
          const anim=spark.animate([
            {transform:'translate(0,0) scale(.5)',opacity:0},
            {opacity:1,offset:.24},
            {transform:'translate('+offset*(39+i*5)+'px,'+(-29+i*10)+'px) scale(1.25) rotate(65deg)',opacity:0}
          ],{duration:570,easing:'ease-out'});
          anim.onfinish=()=>spark.remove();
        }
      }
    }
  }
  function contact(kind) {
    if (!match?.respond(kind)) return;
    feedback(true);
  }
  function retry() {
    if (!match?.playing || match.grace || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    retryAnimation?.cancel();
    retryAnimation=guide.animate([
      {translate:'0 0'}, {translate:'-5px 0'}, {translate:'4px 0'}, {translate:'0 0'}
    ],{duration:270,easing:'ease-in-out'});
  }
  function finish() {
    const report=match.summary();
    scene().beginCue({kind:'end'});
    hud.dataset.phase='end';
    reply.hidden=guide.hidden=el('resume').hidden=true;
    el('again').hidden=el('match-stats').hidden=el('match-panel').hidden=false;
    if (report.hits) {
      scene().rewardCue();
      life.record('challenge',report);
      ring(report.hits===ROUND_COUNT ? [523,659,784,1047] : [659,784,988]);
    }
    [...hud.querySelectorAll('.medals svg')].forEach((star,i)=>star.classList.toggle('earned',report.hits>=[1,4,6][i]));
    el('final-score').textContent=report.score;
    el('final-hits').textContent=report.hits+' / '+ROUND_COUNT;
    el('high-score').textContent=Math.max(report.score,previousBest);
    el('match-hint').textContent='完成 '+report.hits+' 项，得分 '+report.score+'，最长连击 '+report.chain+'。';
    el('again').focus({preventScroll:true});
  }
  function frame(dt) {
    if (!match || match.paused || match.phase==='end') return;
    const before=match.phase;
    if (!awaitingFirstGesture || before!=='play') match.tick(dt,scene().attempting);
    if (before!==match.phase) {
      hud.dataset.phase=match.phase;
      if (match.phase==='ready') showTurn();
      if (match.phase==='miss') feedback(false);
      if (match.phase==='end') finish();
      if (match.phase==='play') {
        const {kind,side}=match.cue;
        const message=prompts[kind] || '按住抬起的前爪，或按'+(side ? '右' : '左')+'方向键。';
        el('match-hint').textContent='第 '+(match.round+1)+' 回合。'+message;
        scene().acceptCue(true);
      }
    }
    if (match.playing) {
      if (match.grace) scene().acceptCue(false);
      drawTarget();
      bar.style.transform='scaleX('+match.ratio+')';
      timer.classList.toggle('low',match.ratio<.25);
    }
  }
  el('challenge').onclick=el('play-record').onclick=el('again').onclick=start;
  // The opening paw waits for the visitor, including on slow shared links.
  canvas.addEventListener('pointerdown',()=>{if (match?.playing) awaitingFirstGesture=false;});
  canvas.addEventListener('keydown',e=>{
    if (match?.playing && ['ArrowLeft','ArrowRight'].includes(e.key)) awaitingFirstGesture=false;
  });
  el('exit-match').onclick=exit;
  el('pause-match').onclick=()=>pause(true);
  el('resume').onclick=()=>pause(false);
  window.addEventListener('blur',()=>pause(true));
  document.addEventListener('visibilitychange',()=>{ if (document.hidden) pause(true); });
  window.addEventListener('keydown',e=>{
    if (!match || e.key!=='Escape' || e.repeat) return;
    e.preventDefault();
    if (match.phase==='end') exit(); else pause(!match.paused);
  });
  return {start,frame,contact,retry,exit,get active(){return !!match;}};
}
