import {estimate, drinkingReference} from './diet-estimate.js?v=1';

const quantity = n => String(Math.round(n));
function householdDate(now, timeZone) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone, year:'numeric', month:'2-digit', day:'2-digit'
  }).formatToParts(now);
  const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return [values.year, values.month, values.day].join('-');
}

function ageMonths(birth, today) {
  if (typeof birth !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(birth) || birth > today)
    throw new Error('请核对出生日期');
  const date = new Date(birth + 'T12:00:00Z');
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== birth) throw new Error('出生日期无效');
  const [by, bm, bd] = birth.split('-').map(Number);
  const [y, m, d] = today.split('-').map(Number);
  return (y - by) * 12 + m - bm - Number(d < bd);
}

function daily(hass, entity, units, day, zone) {
  const sensor = hass.states[entity];
  if (!sensor || !units.includes(sensor.attributes?.unit_of_measurement) ||
      typeof sensor.state !== 'string' || sensor.state.trim() === '') return null;
  const reportDate = sensor.attributes.local_date;
  const lastUpdate = Date.parse(sensor.last_updated);
  const current = reportDate == null ? Number.isFinite(lastUpdate) && householdDate(lastUpdate, zone) === day : reportDate === day;
  const value = Number(sensor.state);
  return current && Number.isFinite(value) && value >= 0 ? value : null;
}

export function householdDietText(config, hass, now = new Date()) {
  if (!config.diet || !hass) return '';
  if (hass.connected === false || hass.connection?.connected === false) return '家庭饮食记录离线。';
  const diet = config.diet, zone = hass.config?.time_zone;
  if (!zone) return '等待家庭面板提供时区。';
  const day = householdDate(now, zone);
  const served = daily(hass, config.daily_amount, ['g'], day, zone);
  const eaten = daily(hass, diet.eaten_today, ['g'], day, zone);
  const water = daily(hass, diet.water_today, ['mL','ml'], day, zone);
  const approximate = hass.states[config.daily_amount]?.attributes?.measurement_basis === 'portion_estimate';
  const measured = ['设备已出 ' + (served == null ? '待回报' : (approximate ? '约 ' : '') + quantity(served) + ' g')];
  if (diet.eaten_today) measured.push('已吃 ' + (eaten == null ? '待回报' : quantity(eaten) + ' g'));
  if (diet.water_today) measured.push('已饮 ' + (water == null ? '待回报' : quantity(water) + ' mL'));
  const lines = [(diet.name || '家里的狗') + ' · ' + day, measured.join('　')];
  try {
    const reference = estimate({...diet, ageMonths: ageMonths(diet.birth_date, day)});
    const remaining = reference.foodG - served;
    const balance = served == null ? '' : remaining >= 0 ? '，按机器出粮还余约 ' + quantity(remaining) + ' g' : '，机器已超过参考约 ' + quantity(-remaining) + ' g';
    lines.push('每日食物参考约 ' + quantity(reference.foodG) + ' g' + balance + '。');
    lines.push('总水量参考 ' + quantity(reference.waterLowMl) + '–' + quantity(reference.waterHighMl) + ' mL，含食物中的水。');
    lines.push(drinkingReference(diet, reference));
  } catch (error) {
    lines.push('饮食参考暂缺。' + error.message);
  }
  return lines.join('\n');
}

export function renderHouseholdDiet(element, config, hass) {
  let value;
  try { value = householdDietText(config, hass); }
  catch { value = '家庭饮食资料暂不可用，请核对配置。'; }
  if (element.textContent !== value) element.textContent = value;
  element.style.whiteSpace = 'pre-line';
  element.hidden = !value;
}
