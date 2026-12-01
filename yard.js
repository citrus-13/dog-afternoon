import { bindHaptics } from './haptics.js?v=hana-1';
import { YardMeals, YARD_STORAGE_PREFIX } from './yard-meal.js?v=hana-1';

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
const gestureHint = '慢慢顺毛哄她睡 · 按爪握手';
const sleepHint = '哈娜打起了盹';
const drowsyHint = '她眯起了眼，松手试试';
const hintForMode = () => ({roll:rollHint,rope:toyHint,hand:handHint})[game] || (asleep ? sleepHint : gestureHint);
const callLabel = () => game==='hand' ? '递近' : game==='roll' ? '推球' : asleep ? '唤醒' : '唤她';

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
  el('record-date').textContent = new Intl.DateTimeFormat('zh-CN', { month: 'long', day: 'numeric' }).format(new Date());
  el('save-note').textContent = state.persisted ? '客厅的模拟记录已保存在此浏览器。' : '本次模拟记录仅在当前页保留。';
  el('meal').textContent = eating ? '正在吃…' : state.inBowl ? '叫她吃饭' : '添狗粮';
  el('meal').disabled = !scene || busy || Boolean(eating) || performance.now() < pourUntil;
  el('meal').classList.toggle('main-action', game === null);
  el('pet').disabled = !scene || Boolean(eating);
  el('look').disabled = !scene;
  el('play').disabled = !scene || busy || Boolean(eating);
  el('roll').disabled = el('play').disabled;
  el('offer').disabled=el('play').disabled;
  el('offer').textContent=game==='hand' ? '收手' : '伸手';
  el('offer').setAttribute('aria-pressed',String(game==='hand'));
  el('play').textContent = game === 'rope' ? '收起绳球' : '玩绳球';
  el('roll').textContent = game === 'roll' ? '收起滚球' : '滚球';
  el('play').setAttribute('aria-pressed',String(game === 'rope'));
  el('roll').setAttribute('aria-pressed',String(game === 'roll'));
  el('call').disabled = !scene || Boolean(eating) || game === 'rope' || (game === 'roll' && ballInMotion);
  el('call').textContent = callLabel();
  el('serve').disabled = !scene || busy || state.inBowl > 0;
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
    tell('吃完了，这一份已记入客厅手账。');
  } catch {
    tell('碗里的粮已经变了。');
  } finally {
    if (eating === meal) idleAfterMeal();
  }
}

function frame(dt, atFood) {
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
function onCue(cue) {
  if (cue === 'asleep' || cue === 'awake') {
    asleep = cue === 'asleep';
    el('call').textContent = callLabel();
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
  el('look').textContent = close ? '看全身' : '近看';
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
  if (busy || !scene) return;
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
  const { openYard } = await import('./yard-scene.js?v=hana-rest-1');
  scene = await openYard(el('view'), { pet, frame, onLost: unavailable, onViewChange, onNudge, onCue, haptics });
  scene.setGrams(state.inBowl);
  el('dog-name').textContent = scene.displayName;
  scene.start();
  el('loading').hidden = true;
  el('yard').dataset.ready = 'true';
  sync();
} catch (error) {
  console.error('客厅加载失败', error);
  unavailable();
}
