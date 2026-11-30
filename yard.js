import { YardMeals, YARD_STORAGE_PREFIX } from './yard-meal.js';

const el = id => document.getElementById(id);
const ledger = new YardMeals();
const measure = grams => grams + ' 克';
let state = ledger.state();
let scene = null;
let busy = false;
let eating = null;
let hintTimer;
let pourUntil = 0;

function tell(message, duration = 4500) {
  clearTimeout(hintTimer);
  el('hint').textContent = message;
  if (duration) hintTimer = setTimeout(() => { el('hint').textContent = '拖动环顾 · 双指缩放'; }, duration);
}

function sync() {
  state = ledger.state();
  el('served').textContent = measure(state.served);
  el('eaten').textContent = measure(state.eaten);
  el('left').textContent = measure(state.inBowl);
  el('record-date').textContent = new Intl.DateTimeFormat('zh-CN', { month: 'long', day: 'numeric' }).format(new Date());
  el('save-note').textContent = state.persisted ? '小院的模拟记录已保存在此浏览器。' : '本次模拟记录仅在当前页保留。';
  el('meal').textContent = eating ? '正在吃…' : state.inBowl ? '叫它吃饭' : '添狗粮';
  el('meal').disabled = !scene || busy || Boolean(eating) || performance.now() < pourUntil;
  el('pet').disabled = !scene || Boolean(eating);
  el('look').disabled = !scene;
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
    tell('碗空了，它抬起了头。');
  } catch {
    tell('碗里的粮已经变了。');
  } finally {
    if (eating === meal) idleAfterMeal();
  }
}

function frame(dt) {
  if (!eating || eating.committing) return;
  eating.time += dt;
  // Let the muzzle reach the raised bowl before food begins to disappear.
  if (eating.time >= 1.05) scene.setGrams(0);
  if (eating.time >= 4.0) void finishEating(eating);
}

function pet() {
  if (!scene || eating) return;
  scene.react('pet');
  tell('它歪了歪头，摇起尾巴。');
}

el('pet').addEventListener('click', pet);
function onViewChange(close) {
  el('look').textContent = close ? '全景' : '近看';
  el('look').setAttribute('aria-pressed', String(close));
  el('look').setAttribute('aria-label', close ? '回到全景镜头' : '切换近景镜头');
}
el('look').addEventListener('click', () => scene.toggleClose());
el('journal').addEventListener('click', () => { sync(); el('record-sheet').showModal(); });
el('meal').addEventListener('click', () => {
  if (busy || eating || !scene) return;
  sync();
  if (state.inBowl) {
    eating = { time: 0, id: state.servingId, grams: state.inBowl, committing: false };
    scene.react('eat');
    tell('它低下头，凑近食碗。', 0);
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
    tell('粮落进碗里了，叫它来吃吧。');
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
  el('yard').dataset.ready = 'false';
  el('load-message').textContent = '3D 画面暂时无法打开。你可以重试，或点「回屋」继续玩。';
  document.querySelector('.spinner').hidden = true;
  el('loading').hidden = false;
  el('reload').hidden = false;
  sync();
}
sync();
try {
  const { openYard } = await import('./yard-scene.js?v=1');
  scene = await openYard(el('view'), { pet, frame, onLost: unavailable, onViewChange });
  scene.setGrams(state.inBowl);
  scene.start();
  el('loading').hidden = true;
  el('yard').dataset.ready = 'true';
  sync();
} catch (error) {
  console.error('小院加载失败', error);
  unavailable();
}
