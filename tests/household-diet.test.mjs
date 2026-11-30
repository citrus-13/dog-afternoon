import assert from 'node:assert/strict';
import { test } from 'node:test';
import { householdDietText } from '../home-assistant/household-diet.js';
import { estimate, drinkingReference } from '../home-assistant/diet-estimate.js';

const profile = {weightKg:5, ageMonths:36, activity:'normal', neutered:true, kcalPer100g:350, moisturePct:10};
const config = {daily_amount:'sensor.served', diet:{...profile, birth_date:'2023-03-02', water_today:'sensor.water'}};
const now = new Date('2026-11-29T23:05:00Z');
const hass = {
  config:{time_zone:'Europe/Paris'}, connected:true,
  states:{
    'sensor.served':{state:'30', attributes:{local_date:'2026-11-30',unit_of_measurement:'g'}},
    'sensor.water':{state:'50', attributes:{local_date:'2026-11-29',unit_of_measurement:'mL'}}
  }
};

test('shared family reference uses household date, reported servings and units', () => {
  const report = householdDietText(config,hass,now);
  assert.match(report,/2026-11-30/);
  assert.match(report,/设备已出 30 g/);
  assert.match(report,/已饮 待回报/);
  assert.match(report,/每日食物参考约 107 g，按机器出粮还余约 77 g/);
  assert.match(report,/预计另喝约 209–319 mL/);
  assert.match(householdDietText(config,{...hass,connected:false},now),/离线/);
  assert.match(householdDietText({...config,diet:{...config.diet,birth_date:'2026-02-30'}},hass,now),/出生日期无效/);
});

test('wet food changes the projected bowl share, not total daily water or access', () => {
  const wet = {...profile,kcalPer100g:72,moisturePct:80};
  const reference = estimate(wet);
  assert.equal(reference.waterHighMl,330);
  assert.match(drinkingReference(wet,reference),/仍请常备清水/);
});
