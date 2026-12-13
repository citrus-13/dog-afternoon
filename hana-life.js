// Only completed, in-room interactions enter the diary. The keys are also
// used to look up the dog's preferred touch and the next gesture to offer.
export const softZones = ['pet','ear','chin','cheek','back','chest'];
export const bondSteps = [0, 3, 12, 30];
const activities = {
  stroke: { points:1, delay:2, energy:1 },
  sniff:  { points:1, delay:4, energy:0 },
  grip:   { points:1, delay:4, energy:0 },
  paw:    { points:2, delay:4, energy:-3 },
  rope:   { points:2, delay:3, energy:-7 },
  roll:   { points:2, delay:3, energy:-7 },
  nap:    { points:2, delay:20, energy:30 },
  meal:   { points:2, delay:0, energy:6 },
  challenge:{ points:3, delay:0, energy:-6 },
};
const clamp = (n, fallback, max=100) => Number.isFinite(n) ? Math.min(max,Math.max(0,n)) : fallback;
const dayKey = date => [date.getFullYear(),date.getMonth()+1,date.getDate()].join('-');
const count = n => Math.floor(clamp(n,0,1e9));

export function readLife(raw,now) {
  const day = dayKey(new Date(now));
  const today = raw?.day===day ? raw.counts : null;
  const life = {
    day, revision:count(raw?.revision), lastMeal:count(raw?.lastMeal),
    energy:clamp(raw?.energy,78), updatedAt:clamp(raw?.updatedAt,now,now),
    days:count(raw?.days), best:Math.min(3,count(raw?.best)), rally:count(raw?.rally),
    challengeBest:Math.min(1050,count(raw?.challengeBest)),
    challengeChain:Math.min(6,count(raw?.challengeChain)),
    touchWin:Boolean(today && raw?.touchWin===true), ballWin:Boolean(today && raw?.ballWin===true),
    counts:{}, recent:{}, touches:{},
  };
  for (const kind of Object.keys(activities)) {
    life.counts[kind]=count(today?.[kind]);
    if (Number.isFinite(raw?.recent?.[kind])) life.recent[kind]=clamp(raw.recent[kind],0,now);
  }
  for (const zone of softZones) life.touches[zone]=count(raw?.touches?.[zone]);
  // Quiet time restores ten energy points per hour, including time away.
  life.energy=Math.min(100,life.energy+(now-life.updatedAt)/360000);
  life.updatedAt=now;
  return life;
}

function dailyStamps({counts,ballWin,touchWin}) {
  return [touchWin || counts.stroke>0 || counts.sniff>0 || counts.grip>0 || counts.paw>0,
    ballWin || counts.roll>0 || counts.rope>0, counts.meal>0 || counts.nap>0];
}

export function lifeView(life, affection) {
  const {touches,energy,best,rally,days,day,challengeBest,challengeChain}=life;
  const favorite=softZones.reduce((a,b)=>touches[b]>touches[a] ? b : a);
  const tier=bondSteps.filter(min=>affection>=min).length-1;
  return {day,stamps:dailyStamps(life),tier,best,rally,days,challengeBest,challengeChain,energy:Math.round(energy),favorite:touches[favorite]>=2 ? favorite : null};
}

export function recordLife(life, kind, details, now) {
  if (!Object.hasOwn(activities,kind) || !details) return null;
  if (kind==='stroke' && !softZones.includes(details.zone)) return null;
  if (kind==='paw' && ![1,2,3].includes(details.rounds)) return null;
  if (kind==='meal') {
    if (!Number.isSafeInteger(details.order) || details.order<=life.lastMeal || ![10,20,30].includes(details.grams)) return null;
    life.lastMeal=details.order;
  }
  const rule=activities[kind];
  const recordPass=kind==='roll' && count(details.rally)>life.rally;
  if (recordPass) life.rally=count(details.rally);
  if (now-(life.recent[kind] ?? -Infinity)<rule.delay*1000) {
    if (!recordPass) return null;
    // Keep fast volleys in the book without farming affection or energy.
    life.revision++;
    return {points:0,completed:false,recordPass};
  }
  const wasComplete=dailyStamps(life).every(Boolean);
  if (kind==='challenge') {
    const {hits,score,chain,ball,touch}=details;
    if (![hits,score,chain].every(Number.isInteger) || hits<1 || hits>6 || chain<1 || chain>hits ||
        score<100*hits || score>150*hits+5*hits*(hits-1) || typeof ball!=='boolean' ||
        typeof touch!=='boolean' || hits<Number(ball)+Number(touch) || (!ball && !touch)) return null;
    life.challengeBest=Math.max(life.challengeBest,score);
    life.challengeChain=Math.max(life.challengeChain,chain);
    life.ballWin ||= ball===true;
    life.touchWin ||= touch===true;
  }
  const rested=life.energy>=12;
  life.counts[kind]++;
  life.recent[kind]=now;
  life.revision++;
  life.energy=clamp(life.energy+rule.energy,0);
  if (kind==='stroke') life.touches[details.zone]++;
  if (kind==='paw') life.best=Math.max(life.best,details.rounds);
  const completed=!wasComplete && dailyStamps(life).every(Boolean);
  if (completed) life.days++;
  const eligible=life.counts[kind]<=3 && (rule.energy>=0 || rested);
  const points=kind==='challenge' ? Math.ceil(details.hits/2) : rule.points;
  const result={points:(eligible ? points : 0)+(completed ? 3 : 0),completed};
  if (recordPass) result.recordPass=true;
  return result;
}
