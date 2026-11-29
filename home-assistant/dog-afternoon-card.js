// Install this module on the household dashboard. Only a short sound cue crosses
// into the game. The time, quantities and Home Assistant session stay here.
const gameURL = new URL('https://citrus-13.github.io/dog-afternoon/?home=feeder');
const sensorId = /^sensor\.[a-z0-9_]+$/;
const formatTime = new Intl.DateTimeFormat('zh-CN', { dateStyle: 'short', timeStyle: 'short' });

class DogAfternoonCard extends HTMLElement {
  constructor() {
    super();
    const root = this.attachShadow({ mode: 'open' });
    root.innerHTML = `<style>
      ha-card { display:block; overflow:hidden }
      section { padding:14px 18px; border-bottom:1px solid var(--divider-color,#ddd); }
      h2 { font:inherit; font-weight:600; margin:0 0 5px }
      p { margin:0; font-size:14px; line-height:1.5 }
      iframe { display:block; width:100%; height:clamp(530px,77vh,800px); border:0 }
    </style><ha-card><section><h2>家里的喂食器</h2>
      <p role="status"></p></section><iframe title="狗狗午后" referrerpolicy="origin" allow="fullscreen"></iframe></ha-card>`;
    this.frame = root.querySelector('iframe');
    this.label = root.querySelector('p');
    this.lastTime = null;
    this.onDisconnected = () => { this.offline = true; this.renderReport(); };
    this.onReady = () => { this.offline = false; this.lastTime = null; };
  }
  setConfig(config) {
    if (!sensorId.test(config.last_dispensed) ||
        (config.daily_amount != null && !sensorId.test(config.daily_amount))) {
      throw new Error('请填写上次实际出粮时间的 sensor 实体，可选填今日累计出粮量实体。');
    }
    if (config.last_dispensed !== this.config?.last_dispensed) this.lastTime = null;
    this.config = config;
    if (!this.frame.hasAttribute('src')) this.frame.src = gameURL.href;
    this.renderReport();
  }
  set hass(hass) {
    this.home = hass;
    this.bindConnection(this.isConnected ? hass.connection : null);
    this.renderReport();
  }
  connectedCallback() {
    this.bindConnection(this.home?.connection);
    this.renderReport();
  }
  disconnectedCallback() {
    this.bindConnection(null);
    this.lastTime = null;
  }
  bindConnection(connection) {
    if (this.connection === connection) return;
    this.connection?.removeEventListener('disconnected', this.onDisconnected);
    this.connection?.removeEventListener('ready', this.onReady);
    this.connection = connection;
    this.lastTime = null;
    this.offline = connection?.connected === false;
    connection?.addEventListener('disconnected', this.onDisconnected);
    connection?.addEventListener('ready', this.onReady);
  }
  renderReport() {
    if (!this.home || !this.config) return;
    const sensor = this.home.states[this.config.last_dispensed];
    let message;
    const stamp = sensor?.state || '';
    // HA timestamp entities include a timezone. Do not mistake an entity's
    // last_updated, a schedule, or a bare number for a completed dispense.
    const time = /^\d{4}-\d\d-\d\dT\d\d:\d\d.*(?:Z|[+-]\d\d:\d\d)$/i.test(stamp)
      ? Date.parse(stamp) : NaN;
    const now = Date.now();
    if (this.offline || this.home.connected === false) message = '家庭面板连接已断开';
    else if (!sensor || stamp === 'unavailable') message = '设备记录暂不可用';
    else if (stamp === 'unknown') message = '暂无出粮记录';
    else if (!Number.isFinite(time) || time > now) message = '请检查出粮记录的时间';
    else {
      message = '上次出粮　' + formatTime.format(time);
      const daily = this.home.states[this.config.daily_amount];
      if (daily?.state?.trim() && Number.isFinite(Number(daily.state)) && Number(daily.state) >= 0) {
        const value = this.home.formatEntityState?.(daily) ?? [daily.state, daily.attributes?.unit_of_measurement].filter(Boolean).join(' ');
        message += '　今日累计 ' + value;
      }
      if (this.isConnected && !document.hidden && this.lastTime !== null &&
          time > this.lastTime && now - time <= 30000) {
        this.frame.contentWindow?.postMessage({ type: 'dog-afternoon:bowl-sound' }, gameURL.origin);
      }
      this.lastTime = Math.max(this.lastTime ?? time, time);
      this.show(message);
      return;
    }
    this.lastTime = null;
    this.show(message);
  }
  show(message) {
    if (this.label.textContent !== message) this.label.textContent = message;
  }
  getCardSize() { return 12; }
}
if (!customElements.get('dog-afternoon-card')) customElements.define('dog-afternoon-card', DogAfternoonCard);
