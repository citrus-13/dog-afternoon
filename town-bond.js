// A short, per-dog memory. Only deliberate play changes it. Wall time, hunger,
// idle animations and time spent away have no effect on a learned preference.
const gestures=['head','earL','earR','back','tail','ball','nap','paw'];
const partOf=id=>id==='earL'||id==='earR'?'ear':id;
const capacity=8;
const notes={head:'喜欢把脑袋送到手心',ear:'喜欢揉耳朵',back:'喜欢你顺着背毛摸',tail:'喜欢和你玩尾巴',ball:'最爱叼球找你玩',nap:'喜欢打盹',paw:'一见你就想击掌'};

// Old saves partitioned memories by appearance. Pin that same key when
// editing a pet, so a haircut or a new name never starts an empty history.
export function memoryKey(life){
  return typeof life?.memoryId==='string'&&/^[a-f0-9]{8}$/.test(life.memoryId)?life.memoryId:identity(life?.pet);
}
function identity(pet={}){
  const value=[pet.name,pet.breed,...(pet.colors||[]),Number(pet.blaze)].join('|').toLowerCase();
  let hash=2166136261;
  for(let i=0;i<value.length;i++)hash=Math.imul(hash^value.charCodeAt(i),16777619);
  return (hash>>>0).toString(16).padStart(8,'0');
}
export function readHabits(raw){
  const slots=[];
  if(Array.isArray(raw))for(const item of raw.slice(0,capacity)){
    if(typeof item?.id!=='string'||!/^[0-9a-f]{8}$/.test(item.id)||!Array.isArray(item.recent)||slots.some(x=>x.id===item.id))continue;
    const recent=item.recent.slice(-8).filter(v=>gestures.includes(v));
    if(recent.length)slots.push({id:item.id,recent});
  }
  return slots;
}
export function learn(life,gesture){
  if(!gestures.includes(gesture))return;
  const id=memoryKey(life),slots=life.habits;
  const recent=[...(slots.find(s=>s.id===id)?.recent||[]),gesture].slice(-8);
  life.habits=[{id,recent},...slots.filter(s=>s.id!==id)].slice(0,capacity);
  return true;
}
export function preference(life){
  const id=memoryKey(life),recent=life.habits.find(s=>s.id===id)?.recent||[];
  const counts={},scores={};
  let best='',touch='',lean=0;
  // Recent interactions count more. Two matching strokes can start a habit,
  // but a stray tap never displaces a favourite.
  for(let i=recent.length-1;i>=0;i--){
    const action=recent[i],part=partOf(action);
    if(part==='ear'&&!lean)lean=action==='earL'?-1:1;
    counts[part]=(counts[part]||0)+1;
    scores[part]=(scores[part]||0)+9-recent.length+i;
  }
  for(const part of Object.keys(scores)){
    if(counts[part]<2)continue;
    if(!best||scores[part]>scores[best])best=part;
    if(['head','ear','tail','back'].includes(part)&&(!touch||scores[part]>scores[touch]))touch=part;
  }
  return {best,touch:touch||'head',lean,description:notes[best]||''};
}
