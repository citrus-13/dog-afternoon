import { bindHaptics } from './haptics.js?v=hana-1';
import { YardMeals, YARD_STORAGE_PREFIX } from './yard-meal.js?v=life-1';
import { bindRoomLife } from './room-life.js?v=match-1';
import { bindChallenge } from './room-challenge.js?v=match-1';

const el = id => document.getElementById(id);
const haptics = bindHaptics(el('haptic-setting'));
const ledger = new YardMeals();
const measure = grams => grams + ' 克';
let state = ledger.state();
let scene = null;
let busy = false;
let game = null, ballInMotion = false;
let asleep = false;
const toyHint = '拖动绳球，让她用鼻尖碰一碰';
const rollHint = '点球或向前划，把球滚给她';
const handHint = '在鼻尖旁按住，让她闻闻手';
let eating = null;
let hintTimer;
let pourUntil = 0;
const sleepHint = '哈娜打起了盹';
const drowsyHint = '她眯起了眼，松手试试';
const hintForMode = () => ({roll:rollHint,rope:toyHint,hand:handHint})[game] || (asleep ? sleepHint : '');
const callLabel = () => game==='hand' ? '递近' : game==='roll' ? '推球' : asleep ? '唤醒' : '唤她';
const life=bindRoomLife({
  scene:()=>scene, tell,
  available:()=>!challenge.active && !game && !eating && !asleep && !el('view').hasAttribute('data-touching'),
  inBowl:()=>state.inBowl,
  practice:()=>{if (!eating) { setPlaying(null); scene?.callDog(true); }},
  onChange:refreshCareButtons,
});
const challenge=bindChallenge({scene:()=>scene,life,leaveFreePlay:()=>setPlaying(null),refresh:sync});
function callButton() {
  const call=el('call');
  call.querySelector('span').textContent=callLabel();
  const learned=!game && !asleep && life.state?.tier;
  call.classList.toggle('learned',!!learned);
  call.querySelector('use').setAttribute('href', learned ? '#i-paw' : '#i-call');
  call.setAttribute('aria-label',learned ? '唤她握手' : callLabel());
}
function refreshCareButtons({fullness}) {
  callButton();
  el('meal').classList.toggle('main-action', !game && (!!state.inBowl || fullness<30));
  el('pet').classList.toggle('main-action',!game && !state.inBowl && fullness>=30);
  const full=fullness>=95;
  el('serve').disabled = !scene || busy || full || state.inBowl > 0;
  el('meal-sheet').querySelector('fieldset').disabled=full;
  el('meal-sheet').querySelector('.sheet-note').textContent=full ? '哈娜吃饱了，晚点再来吧。' : '这份粮会放进虚拟食碗。';
}

function tell(message, duration = 4500) {
  clearTimeout(hintTimer);
  el('hint').textContent = message;
  if (duration) hintTimer = setTimeout(() => { el('hint').textContent = hintForMode(); }, duration);
}

function sync() {
  state = ledger.state();
  el('served').textContent = measure(state.served);
  el('eaten').textContent = measure(state.eaten);
  el('left').textContent = measure(state.inBowl);
  el('save-note').textContent = state.persisted ? '客厅的模拟记录已保存在此浏览器。' : '本次模拟记录仅在当前页保留。';
  life.render();
  el('meal').querySelector('span').textContent = eating ? '正在吃…' : state.inBowl ? '叫她吃饭' : '添狗粮';
  el('meal').disabled = !scene || busy || Boolean(eating) || performance.now() < pourUntil;
  el('pet').disabled = !scene || Boolean(eating);
  el('look').disabled = !scene;
  el('play').disabled = !scene || busy || Boolean(eating);
  el('roll').disabled = el('play').disabled;
  el('challenge').disabled=el('play').disabled;
  el('play-record').disabled=el('play').disabled;
  el('offer').disabled=el('play').disabled;
  el('offer').querySelector('span').textContent=game==='hand' ? '收手' : '伸手';
  el('offer').setAttribute('aria-pressed',String(game==='hand'));
  el('play').querySelector('span').textContent = game === 'rope' ? '收起绳球' : '玩绳球';
  el('roll').querySelector('span').textContent = game === 'roll' ? '收起滚球' : '滚球';
  el('play').setAttribute('aria-pressed',String(game === 'rope'));
  el('roll').setAttribute('aria-pressed',String(game === 'roll'));
  el('call').disabled = !scene || Boolean(eating) || game === 'rope' || (game === 'roll' && ballInMotion);
  el('practice').disabled=!!eating || !scene;
  if (!eating) scene?.setGrams(state.inBowl);
}

function idleAfterMeal() {
  eating = null;
  scene?.react('idle');
  sync();
}

async function finishEating(meal) {
  if (eating !== meal || meal.committing) return;
  meal.committing = true;
  try {
    await ledger.eatExclusive(meal.id);
  } catch {
    tell('碗里的粮已经变了。');
    if (eating === meal) idleAfterMeal();
    return;
  }
  try {
    const receipt=ledger.lastMeal();
    if (receipt) await life.record('meal',receipt);
    tell('吃完了，这一份已记入客厅手账。');
  } finally {
    if (eating === meal) idleAfterMeal();
  }
}

function frame(dt, atFood) {
  if (challenge.active) { challenge.frame(dt); return; }
  if (!eating || eating.committing) return;
  eating.time += dt;
  if (atFood) {
    eating.contact += dt;
    if (eating.contact >= .24) scene.setGrams(0);
    if (eating.contact >= 3.2) void finishEating(eating);
  } else if (eating.time > 8) {
    idleAfterMeal();
    tell('这份粮还留在碗里。');
  }
}

const touches = {pet:'轻抚额头',ear:'轻挠耳根',cheek:'轻抚脸颊',chin:'挠挠下巴',chest:'摸摸胸口',back:'顺顺背毛',paw:'碰到爪子了',nose:'碰到鼻尖了',tail:'碰到尾巴了'};
function setPlaying(value) {
  if (!scene || game===value) return;
  game=value; ballInMotion=false;
  scene.setPlaying(value);
  tell(hintForMode(),0);
  sync();
}
function onNudge() {
  if (game === 'rope') tell('她用鼻尖顶了绳球',1500);
}
function onCue(cue,details) {
  if (challenge.active) {
    if (cue==='retry') challenge.retry();
    if (cue==='handTouch') challenge.contact('sniff');
    if (cue==='pawCaught') challenge.contact('paw');
    if (cue==='returned') challenge.contact('roll');
    if (cue==='awake') asleep=false;
    return;
  }
  if (cue==='handTouch') life.record('sniff');
  if (cue==='grip') life.record('grip');
  if (cue==='returned') life.record('roll',details);
  if (cue==='asleep') life.record('nap');
  if (cue==='offeringPaw') tell('按住抬起的前爪，或在画面上按回车。');
  if (cue==='pawCaught') tell('握住了，松开手。');
  if (cue === 'asleep' || cue === 'awake') {
    asleep = cue === 'asleep';
    callButton();
    if (asleep || el('hint').textContent === sleepHint) tell(hintForMode(),0);
    return;
  }
  if (cue === 'drowsy') { tell(drowsyHint); return; }
  if (cue === 'offered' || cue === 'ready') {
    ballInMotion = cue === 'offered';
    el('call').disabled = ballInMotion;
  }
  const message = {call:'哈娜抬头看过来',grip:'她把爪子搭上来了',offered:'哈娜看着球',returned:'她把球拨回来了',missed:'球停住了，可以再推一次',handFar:'再把手递近一点',handTouch:'她用鼻尖碰了碰你的手'};
  if (message[cue]) tell(message[cue],cue === 'returned' ? 2500 : 2100);
}
el('call').addEventListener('click', () => {
  if (game==='hand') scene?.presentHand();
  else if (game==='roll') scene?.sendBall();
  else if (scene?.pawActive) scene.holdOfferedPaw();
  else scene?.callDog();
});
el('offer').addEventListener('click',()=>{ if (!eating && !busy) setPlaying(game==='hand' ? null : 'hand'); });
el('play').addEventListener('click', () => { if (!eating && !busy) setPlaying(game === 'rope' ? null : 'rope'); });
el('roll').addEventListener('click', () => { if (!eating && !busy) setPlaying(game === 'roll' ? null : 'roll'); });
function pet(zone='chest', input=null) {
  if (!scene || eating) return;
  if (scene.react(zone,input)) tell(scene.drowsy ? drowsyHint : touches[zone] || touches.pet,2200);
}
el('pet').addEventListener('click', () => { setPlaying(null); scene?.guideStroke(); });
function onViewChange(close) {
  el('look').setAttribute('aria-pressed', String(close));
  el('look').setAttribute('aria-label', close ? '回到全景镜头' : '切换近景镜头');
}
el('look').addEventListener('click', () => scene.toggleClose());
el('journal').addEventListener('click', () => { scene?.releaseHands(); sync(); el('record-sheet').showModal(); });
el('meal').addEventListener('click', () => {
  if (busy || eating || !scene) return;
  scene.releaseHands();
  setPlaying(null);
  sync();
  if (state.inBowl) {
    eating = { time: 0, contact: 0, id: state.servingId, committing: false };
    scene.react('eat');
    tell('开饭了', 0);
    sync();
    return;
  }
  document.querySelector(`input[name="portion"][value="${state.portion}"]`).checked = true;
  el('meal-sheet').showModal();
});
el('serve').addEventListener('click', async () => {
  if (busy || !scene || life.state?.fullness>=95) return;
  busy = true;
  sync();
  try {
    const grams = Number(document.querySelector('input[name="portion"]:checked').value);
    await ledger.serveExclusive(grams);
    pourUntil = performance.now() + 1750;
    setTimeout(sync, 1780);
    tell(measure(grams)+'已入碗');
  } catch {
    tell('碗里还有粮。');
  } finally {
    busy = false;
    el('meal-sheet').close();
    sync();
  }
});
for (const dialog of document.querySelectorAll('dialog')) {
  dialog.querySelector('.close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close();
  });
}
function refreshFromStorage() {
  if (eating && !eating.committing && ledger.state().servingId !== eating.id) {
    idleAfterMeal(); tell('碗里的粮已经变了。');
  } else sync();
}
window.addEventListener('storage', event => { if (!event.key || event.key.startsWith(YARD_STORAGE_PREFIX)) refreshFromStorage(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshFromStorage(); });
window.addEventListener('pageshow', refreshFromStorage);
el('reload').addEventListener('click', () => location.reload());
function unavailable() {
  scene = null;
  challenge.exit();
  eating = null;
  game = null; ballInMotion = false;
  el('yard').dataset.ready = 'false';
  el('load-message').textContent = '3D 画面暂时无法打开。可以重试或使用照片模式。';
  document.querySelector('.spinner').hidden = true;
  el('loading').hidden = false;
  el('reload').hidden = false;
  el('flat-fallback').hidden = false;
  sync();
}
sync();
try {
  const { openYard } = await import('./yard-scene.js?v=match-1');
  scene = await openYard(el('view'), { pet, frame, onLost: unavailable, onViewChange, onNudge, onCue, haptics,
    onCare:(kind,details)=>challenge.active ? challenge.contact(kind) : life.record(kind,details),
    onPawTarget:life.showPaw });
  scene.setGrams(state.inBowl);
  el('dog-name').textContent = scene.displayName;
  scene.start();
  el('loading').hidden = true;
  el('yard').dataset.ready = 'true';
  sync();
  life.hideWish();
  const meal=ledger.lastMeal();
  if (meal && Date.now()>=meal.at && Date.now()-meal.at<60000) life.record('meal',meal);
  if (new URLSearchParams(location.search).get('play')==='match') challenge.start();
  else if (life.state?.tier) scene.greet();
  life.takeMemory();
} catch (error) {
  console.error('客厅加载失败', error);
  unavailable();
}
