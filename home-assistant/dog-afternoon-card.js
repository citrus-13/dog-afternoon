// Household-owned bridge. Game messages contain intent and identifiers only.
// Quantities, native confirmation and HA credentials remain in this parent.
const gameURL = new URL('https://citrus-13.github.io/dog-afternoon/town.html?home=feeder');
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
      <p role="status"></p></section><iframe title="尾巴镇" referrerpolicy="origin" allow="fullscreen"></iframe></ha-card>`;
    this.frame = root.querySelector('iframe');
    this.label = root.querySelector('p');
    this.lastTime = null;
    this.onDisconnected = () => { this.offline = true; this.renderReport(); };
    this.onReady = () => { this.offline = false; this.lastTime = null; this.renderReport(); };
    this.onMessage = event => this.handleMessage(event);
    this.mealLabel = document.createElement('p');
    root.querySelector('section').append(this.mealLabel);
    this.dietPanel = document.createElement('section');
    this.dietPanel.hidden = true;
    root.querySelector('ha-card').insertBefore(this.dietPanel, this.frame);
    this.confirmation = document.createElement('section');
    this.confirmation.hidden = true;
    this.confirmation.setAttribute('role', 'dialog');
    this.confirmation.setAttribute('aria-label', '确认实体喂食器出粮');
    root.querySelector('ha-card').insertBefore(this.confirmation, this.frame);
    this.frame.addEventListener('load', () => this.sendReady());
  }
  setConfig(config) {
    if (!sensorId.test(config.last_dispensed) ||
        (config.daily_amount != null && !sensorId.test(config.daily_amount))) {
      throw new Error('请填写上次实际出粮时间的 sensor 实体，可选填今日累计出粮量实体。');
    }
    if (config.last_dispensed !== this.config?.last_dispensed) this.lastTime = null;
    if (config.dog_id != null && (!/^[a-z][a-z0-9_-]{0,39}$/.test(config.dog_id) ||
        config.meal_status !== `sensor.dog_afternoon_${config.dog_id.replaceAll('-', '_')}`)) {
      throw new Error('实体喂食请同时配置 dog_id 和对应的 sensor.dog_afternoon_<dog_id>。');
    }
    const changedDog = this.config?.dog_id !== config.dog_id;
    if (changedDog) this.cancelConfirmation();
    this.config = config;
    if (config.diet && !this.dietLoading) {
      this.dietLoading = true;
      import('./household-diet.js?v=1').then(module => {
        this.renderDiet = module.renderHouseholdDiet;
        this.refreshDiet();
      }).catch(() => {
        this.dietPanel.hidden = false;
        this.dietPanel.textContent = '家庭饮食资料未加载，请检查本地 household-diet.js 和 diet-estimate.js 文件。';
      });
    }
    this.refreshDiet();
    if (changedDog || !this.frame.hasAttribute('src')) {
      const url = new URL(gameURL);
      if (config.dog_id) url.searchParams.set('dog', config.dog_id);
      this.frame.src = url.href;
    }
    this.sendReady();
    this.renderReport();
  }
  set hass(hass) {
    this.home = hass;
    this.bindConnection(this.isConnected ? hass.connection : null);
    this.renderReport();
  }
  connectedCallback() {
    window.addEventListener('message', this.onMessage);
    this.bindConnection(this.home?.connection);
    this.renderReport();
  }
  disconnectedCallback() {
    window.removeEventListener('message', this.onMessage);
    this.cancelConfirmation();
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
    this.refreshMeal();
    this.sendAvailability();
    this.refreshDiet();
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
      message = (sensor.attributes?.timestamp_basis === 'report_received' ? '上次出粮报告约于　' : '上次出粮　') + formatTime.format(time);
      const daily = this.home.states[this.config.daily_amount];
      if (daily?.state?.trim() && Number.isFinite(Number(daily.state)) && Number(daily.state) >= 0) {
        const value = this.home.formatEntityState?.(daily) ?? [daily.state, daily.attributes?.unit_of_measurement].filter(Boolean).join(' ');
        message += '　今日累计 ' + value + (daily.attributes?.measurement_basis === 'portion_estimate' ? '（按份数估算）' : '');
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
  refreshDiet() {
    if (!this.dietPanel) return;
    this.dietPanel.hidden = !this.config?.diet;
    if (this.config?.diet && this.renderDiet && this.home) this.renderDiet(this.dietPanel, this.config, this.home);
  }
  post(payload) {
    this.frame.contentWindow?.postMessage(payload, gameURL.origin);
  }
  sendReady() {
    this.post({ type: 'dog-afternoon:home-ready', dogId: this.config?.dog_id ?? null });
    this.sendAvailability();
  }
  sendAvailability() {
    if(!this.config?.dog_id)return;
    const state=this.snapshot();
    const available=!!state && !this.pending && state.portion_grams>0 &&
      ['ready','reported'].includes(state.sensor.state) && state.remaining_grams>=state.portion_grams;
    this.post({ type:'dog-afternoon:availability', dogId:this.config.dog_id, available });
  }
  status(status, request = this.pending) {
    if (request) {
      const messages = { confirm: '请在家庭面板确认本次出粮。', sent: '指令已发送，等待设备报告；请勿重复操作。', reported: '设备已报告出粮；不代表已经吃下。', cancelled: '本次出粮已取消。', blocked: '当前出粮受限，请查看家庭额度、设备状态或等待中的请求。', unknown: '出粮结果未知，请核对实体设备；系统不会重试。' };
      const reason = ['blocked', 'unknown'].includes(status) ? this.home?.states[this.config?.meal_status]?.attributes?.reason : '';
      this.mealLabel.textContent = (messages[status] || '') + (typeof reason === 'string' && reason ? ` ${reason.slice(0, 500)}` : '');
      this.post({ type: 'dog-afternoon:home-status', dogId: request.dogId,
      requestId: request.requestId, status });
    }
  }
  snapshot() {
    const sensor = this.home?.states[this.config?.meal_status];
    const a = sensor?.attributes;
    const age = Date.now() - Date.parse(a?.checked_at);
    if (!this.isConnected || this.offline || this.home?.connected === false || !a ||
        a.dog_id !== this.config?.dog_id || !Number.isFinite(age) || age < 0 || age > 30000 ||
        ![a.portion_grams, a.today_dispensed_grams, a.remaining_grams].every(v => typeof v === 'number' && Number.isFinite(v) && v >= 0)) return null;
    return { sensor, ...a };
  }
  handleMessage(event) {
    if (event.origin !== gameURL.origin || event.source !== this.frame.contentWindow) return;
    const data = event.data;
    if (!data || typeof data !== 'object') return;
    if (data.type === 'dog-afternoon:home-hello') { this.sendReady(); return; }
    if (data.dogId !== this.config?.dog_id || !this.config?.dog_id ||
        typeof data.requestId !== 'string' || !/^[a-zA-Z0-9_-]{16,80}$/.test(data.requestId)) return;
    if (data.type === 'dog-afternoon:withdraw-meal') {
      if (this.pending?.requestId === data.requestId && !this.pending.submitted) this.cancelConfirmation();
      return;
    }
    if (data.type !== 'dog-afternoon:request-meal') return;
    // Ignore all supplied extra fields: never accept portions, services or URLs.
    const request = { dogId: data.dogId, requestId: data.requestId, submitted: false };
    if (this.pending) {
      if (this.pending.requestId === request.requestId) return;
      this.status('blocked', request); return;
    }
    const state = this.snapshot();
    if (!state || state.portion_grams<=0 || !['ready', 'reported'].includes(state.sensor.state) || state.remaining_grams < state.portion_grams) {
      this.status('blocked', request); return;
    }
    this.pending = request;
    this.confirmedPortion = state.portion_grams;
    this.confirmedToday = state.today_dispensed_grams;
    this.confirmedRemaining = state.remaining_grams;
    clearTimeout(this.confirmTimer);
    this.confirmTimer = setTimeout(() => {
      if (this.pending === request && !request.submitted) this.cancelConfirmation();
    }, 60000);
    this.confirmation.replaceChildren();
    const copy = document.createElement('p');
    const pet = this.config.diet?.name || this.config.pet_name || request.dogId;
    copy.textContent = `${pet} · 本次 ${state.portion_grams} g。今天${state.measurement_basis === 'portion_estimate' ? '按设备份数估算' : '设备已报告'} ${state.today_dispensed_grams} g，家庭额度还余 ${state.remaining_grams} g。`;
    const confirm = document.createElement('button');
    confirm.textContent = '确认实体出粮';
    confirm.addEventListener('click', () => this.submitMeal(request));
    const cancel = document.createElement('button');
    cancel.textContent = '取消';
    cancel.addEventListener('click', () => this.cancelConfirmation());
    this.confirmation.append(copy, confirm, cancel);
    this.confirmation.hidden = false;
    this.status('confirm');
    cancel.focus();
  }
  cancelConfirmation() {
    clearTimeout(this.confirmTimer);
    if (this.pending && !this.pending.submitted) {
      this.status('cancelled');
      this.pending = null;
    }
    if (this.confirmation) this.confirmation.hidden = true;
    this.sendAvailability();
  }
  async submitMeal(request) {
    if (request !== this.pending || request.submitted) return;
    const state = this.snapshot();
    if (!state || !['ready', 'reported'].includes(state.sensor.state) ||
        state.portion_grams !== this.confirmedPortion || state.today_dispensed_grams !== this.confirmedToday || state.remaining_grams !== this.confirmedRemaining || state.remaining_grams < state.portion_grams) {
      this.status('blocked'); this.pending = null; this.confirmation.hidden = true; return;
    }
    clearTimeout(this.confirmTimer);
    request.submitted = true;
    this.confirmation.hidden = true;
    try {
      await this.home.callService('dog_afternoon', 'request_meal', {
        dog_id: request.dogId, request_id: request.requestId,
      });
      if (this.pending === request) this.status('sent');
      this.refreshMeal();
    } catch {
      // A transport failure could occur after HA sent a command. Never retry.
      if (this.pending === request) {
        const current = this.snapshot();
        this.status(current?.sensor.state === 'blocked' && current.request_id === request.requestId ? 'blocked' : 'unknown');
      }
      this.refreshMeal();
    }
  }
  refreshMeal() {
    if (!this.pending) return;
    const state = this.snapshot();
    if (!this.pending.submitted) {
      if (!state || !['ready', 'reported'].includes(state.sensor.state) || state.portion_grams !== this.confirmedPortion || state.today_dispensed_grams !== this.confirmedToday || state.remaining_grams !== this.confirmedRemaining || state.remaining_grams < state.portion_grams) {
        this.status('blocked'); this.pending = null; this.confirmation.hidden = true;
      }
      return;
    }
    if (!state) { this.status('unknown'); return; }
    if (state.reconciled_request_id === this.pending.requestId && state.sensor.state === 'ready') {
      this.status('unknown');
      this.mealLabel.textContent = '管理员已核对并解除锁定；原请求不会重发，原预留额度保留。';
      this.pending = null;
      return;
    }
    if (state.request_id !== this.pending.requestId) return;
    if (['sent', 'reported', 'blocked', 'unknown'].includes(state.sensor.state)) {
      this.status(state.sensor.state);
      if (['reported', 'blocked'].includes(state.sensor.state)) this.pending = null;
    }
  }
  show(message) {
    if (this.label.textContent !== message) this.label.textContent = message;
  }
  getCardSize() { return 12; }
}
if (!customElements.get('dog-afternoon-card')) customElements.define('dog-afternoon-card', DogAfternoonCard);
