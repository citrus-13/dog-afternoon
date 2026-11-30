// Healthy, fully weaned dogs only. These are starting estimates, not a diet,
// weight-loss prescription, illness/gestation plan, or a limit on drinking.
// RER, puppy factors, adult factors and TOTAL water (food + drinking):
// https://www.merckvetmanual.com/management-and-nutrition/nutrition-small-animals/nutritional-requirements-of-small-animals
// Low activity uses the upper end of PNA's inactive range (1.2–1.4):
// https://petnutritionalliance.org/wp-content/uploads/2023/03/MER.RER_.PNA_.pdf
// High activity represents light work only (2.0), not endurance/working dogs:
// https://www.aaha.org/resources/2021-aaha-nutrition-and-weight-management-guidelines/weight-reduction-in-the-obese-pet/
// Breed, body condition, health and temperature can change actual needs greatly.
// Age alone never reduces senior calories. For 12–24 months maturity must be
// explicitly supplied; below 12 months we assume growth, from 24 adult maintenance.
const finite = value => typeof value === 'number' && Number.isFinite(value);

export function numberIn(value, min, max, label) {
  if (!finite(value) || value < min || value > max) {
    throw new RangeError(`${label}须为 ${min}–${max} 之间的数字`);
  }
  return value;
}

export function profileData(profile) {
  if (!profile || typeof profile !== 'object' || Array.isArray(profile)) {
    throw new TypeError('请先完整填写狗狗资料');
  }
  const weightKg = numberIn(profile.weightKg, .1, 120, '体重（kg）');
  const ageMonths = numberIn(profile.ageMonths, 2, 360, '月龄（仅适用于已断奶犬）');
  const kcalPer100g = numberIn(profile.kcalPer100g, 10, 700, '每 100g 食物热量（kcal）');
  const moisturePct = numberIn(profile.moisturePct, 0, 95, '食物含水量（%）');
  if (!['low', 'normal', 'high'].includes(profile.activity)) throw new TypeError('请选择活动量');
  if (typeof profile.neutered !== 'boolean') throw new TypeError('请选择是否已绝育');
  if (ageMonths >= 12 && ageMonths < 24 && typeof profile.growing !== 'boolean') {
    throw new TypeError('12–24 月龄犬需确认是否仍在生长；不确定时请先咨询兽医');
  }
  if (profile.growing !== undefined && typeof profile.growing !== 'boolean') {
    throw new TypeError('生长阶段须为明确选择');
  }
  const result = { weightKg, ageMonths, activity: profile.activity,
    neutered: profile.neutered, kcalPer100g, moisturePct };
  if (profile.growing !== undefined) result.growing = profile.growing;
  return result;
}

export function estimate(profile) {
  const p = profileData(profile);
  let factor;
  if (p.ageMonths < 4) factor = 3;
  else if (p.ageMonths < 12 || (p.ageMonths < 24 && p.growing)) factor = 2;
  else factor = p.activity === 'low' ? 1.4 : p.activity === 'high' ? 2 : p.neutered ? 1.6 : 1.8;
  const kcal = 70 * p.weightKg ** .75 * factor;
  // kcalPer100g is the label's as-fed metabolizable energy, not dry-matter energy.
  // moisturePct deliberately does not reduce the TOTAL water reference range.
  return { foodG: kcal * 100 / p.kcalPer100g, kcal,
    waterLowMl: p.weightKg * 44, waterHighMl: p.weightKg * 66 };
}

// Project the bowl share for a full day of this single food. The actual diary
// uses the moisture saved with each eaten meal instead.
export function drinkingReference(profile, reference) {
  const fromFood = reference.foodG * profile.moisturePct / 100;
  const low = Math.max(0, Math.round(reference.waterLowMl - fromFood));
  const high = Math.max(0, Math.round(reference.waterHighMl - fromFood));
  if (high === 0) return '按这款食物的日参考量，食物水分可能已覆盖估算需求。仍请常备清水。';
  return `按这款食物吃足一天，预计另喝约 ${low}–${high} mL。随时可喝水。`;
}
