// The game can ask the enclosing dashboard to show a confirmation. The
// dashboard owns device configuration, authorization and the physical action.
const topic = 'dog-afternoon:';
const statusText = {
  confirm: '请在家庭面板确认这份狗粮。',
  sent: '已发出指令，正在等喂食器回报。',
  reported: '喂食器已回报出粮。可在家庭面板查看记录。',
  cancelled: '这次已取消。',
  blocked: '家庭面板未允许这次出粮，请查看面板提示。',
  unknown: '还没有确认出粮，请先查看家庭面板的记录。'
};
const pairedHint = '已连接家庭面板。放好饭碗后，可确认给它出一份真粮。';

function newRequestId() {
  if (globalThis.crypto.randomUUID) return globalThis.crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = Array.from(bytes, v => v.toString(16).padStart(2, '0')).join('');
  return [hex.slice(0,8),hex.slice(8,12),hex.slice(12,16),hex.slice(16,20),hex.slice(20)].join('-');
}

export function bindHouseholdMeals({panel, button, status, onBowl, onLink, requireReady=false}) {
  const embedded = window.parent !== window && new URLSearchParams(location.search).get('home') === 'feeder';
  if (!embedded || !document.referrer) return { selectDog() {}, request() {} };
  const origin = new URL(document.referrer).origin;
  if (origin === 'null') return { selectDog() {}, request() {} };
  let selected = null, connectedDog = null, pending = null, timer,available=false;
  let message = pairedHint;

  function send(type, data = {}) {
    window.parent.postMessage({type: topic + type, ...data}, origin);
  }
  function render() {
    panel.hidden = !selected || selected !== connectedDog;
    button.disabled = Boolean(pending) || (requireReady && !available);
    onLink?.(!panel.hidden,available);
    status.textContent = panel.hidden ? '' : message;
  }
  function endRequest(note) {
    clearTimeout(timer);
    pending = null;
    message = note;
    render();
  }
  function watchRequest(milliseconds) {
    clearTimeout(timer);
    timer = setTimeout(() => endRequest(statusText.unknown), milliseconds);
  }
  function selectDog(id) {
    if (id === selected) return;
    if (pending) send('withdraw-meal', {dogId: pending.dogId, requestId: pending.requestId});
    selected = id;
    endRequest(pairedHint);
  }
  function request(id) {
    if (!id || id !== selected || id !== connectedDog || pending || document.hidden || (requireReady&&!available)) return;
    pending = {dogId: id, requestId: newRequestId()};
    message = '正在打开家庭面板确认…';
    render();
    send('request-meal', pending);
    watchRequest(20_000);
  }
  window.addEventListener('message', event => {
    if (event.source !== window.parent || event.origin !== origin) return;
    const data = event.data;
    if (data?.type===topic+'availability' && connectedDog && connectedDog===data.dogId) {
      available=data.available===true;render();return;
    }
    if (data?.type === topic + 'bowl-sound') {
      if (!connectedDog || connectedDog === selected) onBowl();
      return;
    }
    if (data?.type === topic + 'home-ready') {
      const id = typeof data.dogId === 'string' && /^[a-z0-9][a-z0-9_-]{0,47}$/i.test(data.dogId) ? data.dogId : null;
      if (id !== connectedDog) {
        connectedDog = id;
        available = false;
        endRequest(pairedHint);
      }
      return;
    }
    if (data?.type !== topic + 'home-status' || !pending || data.dogId !== pending.dogId ||
        data.requestId !== pending.requestId || !Object.hasOwn(statusText, data.status)) return;
    if (data.status === 'confirm' || data.status === 'sent') {
      message = statusText[data.status];
      render();
      watchRequest(120_000);
    } else {
      endRequest(statusText[data.status]);
    }
  });
  button.addEventListener('click', () => request(selected));
  const hello = () => send('home-hello');
  window.addEventListener('pageshow', hello);
  hello();
  return {selectDog, request};
}
