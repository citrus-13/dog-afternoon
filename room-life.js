import { DogCare, STORAGE_KEY } from './care.js?v=match-1';
import { bondSteps } from './hana-life.js?v=match-1';
import { YARD_DOG_ID, withRoomLock } from './yard-meal.js?v=life-1';

const el=id=>document.getElementById(id);
const albumKey='dog-afternoon.hana.album.v1';
const stages=['初见','熟悉','信赖','默契'];
const places={pet:'额头',ear:'耳根',chin:'下巴',cheek:'脸颊',chest:'胸口',back:'后背'};
const icons={pet:'stroke',roll:'ball',meal:'bowl',call:'paw'};
const labels={pet:'给哈娜顺毛',roll:'陪哈娜滚球',meal:'给哈娜添粮',call:'接住哈娜递来的爪子'};
const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)');

function icon(id,name) {
  el(id).querySelector('use').setAttribute('href','#i-'+name);
}
function place(node,x,y) {
  node.style.left=Math.round(x)+'px';
  node.style.top=Math.round(y)+'px';
}
function loadAlbum() {
  try {
    const saved=JSON.parse(localStorage.getItem(albumKey));
    if (Array.isArray(saved)) return saved.filter(p=>/^\d{4}-\d{1,2}-\d{1,2}$/.test(p?.day)
      && typeof p.url==='string' && p.url.startsWith('data:image/jpeg;base64,')).slice(0,7);
  } catch { /* The diary still works in memory when storage is disabled. */ }
  return [];
}

export function bindRoomLife({scene,available,tell,inBowl,practice,onChange}) {
  const care=new DogCare();
  const wish=el('wish'), paw=el('paw-target'), reply=el('reply');
  const goals=[...document.querySelectorAll('.goals button')];
  const meters=['love','food','energy'];
  let state, photoSaved=true, album=loadAlbum(), pendingPhoto=false;
  let idleSince=performance.now(), lastWish='', popAnimation;
  function drawAlbum() {
    const shelf=el('album');
    shelf.hidden=!album.length;
    shelf.replaceChildren();
    for (const {day,url} of album) {
      const card=document.createElement('button'), image=new Image();
      const [,month,date]=day.split('-');
      image.src=url; image.alt='哈娜的纪念照';
      card.append(image,month+' 月 '+date+' 日');
      card.onclick=()=>{
        const dialog=el('photo-sheet'), link=dialog.querySelector('a');
        dialog.querySelector('img').src=url;
        link.download='哈娜-'+day+'.jpg'; link.href=url;
        dialog.showModal();
      };
      shelf.append(card);
    }
  }
  function render() {
    state=care.companion(YARD_DOG_ID);
    if (!state) return;
    scene()?.setCompanion(state);
    const {tier,affection,fullness,energy,age,stamps,favorite,days,best,rally}=state;
    const next=bondSteps[tier+1] ?? 100;
    const values=[affection,fullness,energy];
    meters.forEach((meter,i)=>{
      const progress=(affection-bondSteps[tier])/(next-bondSteps[tier]);
      const pct=i===0 ? (tier+progress)*100/bondSteps.length : values[i];
      document.querySelector('#journal .'+meter).style.setProperty('--progress',pct+'%');
      el(meter+'-value').textContent=i===0 ? affection+' / '+next : values[i]+'%';
    });
    el('journal').setAttribute('aria-label',`哈娜的手账，好感 ${affection}，饱腹 ${fullness}%，精力 ${energy}%`);
    el('days').textContent=`相伴第 ${age} 天 · ${stages[tier]}`;
    el('practice').querySelector('span').textContent=tier
      ? `握手 · ${tier} 次${best ? '　最佳 '+best+' 次' : ''}`
      : `再攒 ${next-affection} 点好感，学会握手`;
    const memories=[favorite && '最爱你摸'+places[favorite],rally && '传球纪录 '+rally+' 次'].filter(Boolean);
    el('favorite').hidden=!memories.length;
    el('favorite').textContent=memories.join(' · ');
    el('play-record').hidden=!state.challengeBest;
    el('play-record').querySelector('span').textContent='默契挑战　'+state.challengeBest+' 分 · '+state.challengeChain+' 连击';
    onChange(state);
    const stampCount=stamps.filter(Boolean).length;
    el('record-date').textContent=`今天　${stampCount} / 3　·　`+(stampCount===3 ? `已集齐 ${days} 天` : '集齐留一张纪念照');
    stamps.forEach((done,i)=>{
      el('stamps').children[i].classList.toggle('done',done);
      goals[i].classList.toggle('done',done);
      goals[i].querySelector('use').setAttribute('href','#i-'+(done?'check':icons[goals[i].dataset.goal]));
    });
    if (!care.canSave || !photoSaved) el('save-note').textContent='存储空间不足或受限，部分进度仅在本页保留。';
  }
  function hideWish() {
    idleSince=performance.now();
    wish.hidden=true;
  }
  function suggest() {
    const room=scene(), elapsed=performance.now()-idleSince;
    if (!state || !room || !available() || room.pawActive || document.hidden || document.querySelector('dialog[open]')) {
      hideWish(); return;
    }
    if (elapsed<2400 || elapsed>12000) {
      wish.hidden=true;
      if (elapsed>35000) idleSince=performance.now();
      return;
    }
    const [company,played,cared]=state.stamps;
    let action='';
    if (state.energy<24) action='pet';
    else if (state.fullness<24) action='meal';
    else if (state.tier && state.best<state.tier) action='call';
    else if (!company) action='pet';
    else if (!played) action='roll';
    else if (!cared) action=state.fullness>80 ? 'pet' : 'meal';
    if (!action || el(action).disabled) { wish.hidden=true; return; }
    const head=room.headPoint;
    const h=el('view').clientHeight,w=el('view').clientWidth;
    const y=head.y-Math.min(h*.195,w*.32);
    if (y<105 || head.x<0 || head.x>w || y>h-185) { wish.hidden=true; return; }
    if (lastWish!==action) {
      icon('wish',icons[action]);
      wish.setAttribute('aria-label',labels[action]);
      lastWish=action;
    }
    place(wish,Math.min(w-43,head.x+Math.min(w*.24,140)),y);
    wish.hidden=false;
  }
  function pop(name) {
    const room=scene();
    if (!room) return;
    const head=room.headPoint,canvas=el('view');
    place(reply,Math.max(34,Math.min(canvas.clientWidth-34,head.x+65)),Math.max(105,head.y-75));
    reply.dataset.icon=name; icon('reply',name);
    popAnimation?.cancel();
    reply.hidden=false;
    popAnimation=reply.animate(reduceMotion.matches ? [{opacity:1},{opacity:0}] : [
      {opacity:0,scale:.6,translate:'0 10px'},{opacity:1,scale:1.1,offset:.24},
      {opacity:1,scale:1,offset:.64},{opacity:0,scale:.9,translate:'0 -28px'}
    ],{duration:1100,easing:'ease-out'});
    popAnimation.onfinish=()=>{reply.hidden=true;};
  }
  function takeMemory() {
    if (!scene() || !state || pendingPhoto || !state.stamps.every(Boolean) || album.some(p=>p.day===state.day)) return;
    pendingPhoto=true;
    const day=state.day;
    scene().takePhoto(url=>{
      pendingPhoto=false;
      if (!url) return;
      const prev=loadAlbum();
      if (prev.some(p=>p.day===day)) { album=prev; drawAlbum(); return; }
      album=[{day,url},...(photoSaved ? prev : album)].slice(0,7);
      try { localStorage.setItem(albumKey,JSON.stringify(album)); photoSaved=true; }
      catch { photoSaved=false; }
      drawAlbum(); pop('photo');
    });
  }
  function record(kind,details={}) {
    return withRoomLock('dog-afternoon.hana.care',()=>{
      const before=state?.tier;
      const result=care.interact(YARD_DOG_ID,kind,details);
      if (!result) return;
      hideWish();
      render();
      if (state.tier>before) {
        tell('哈娜可以连续握手'+state.tier+'次了。唤她，再按住她抬起的前爪。');
      }
      if (result.recordPass && state.rally>1) pop('ball');
      else if (kind==='paw' || result.points) pop('love');
      if (result.completed) setTimeout(takeMemory,850);
    });
  }
  function showPaw(target) {
    if (!target) { paw.hidden=true; return; }
    if (paw.hidden) {
      const dots=paw.querySelector('span');
      dots.hidden=target.total===1;
      [...dots.children].forEach((dot,i)=>{
        dot.hidden=i>=target.total;
        dot.className=i+1<target.round ? 'done' : i+1===target.round ? 'current' : '';
      });
      paw.hidden=false;
    }
    place(paw,target.x,target.y);
    paw.style.setProperty('--progress',target.progress*100+'%');
  }
  function activate(action) {
    el('record-sheet').close();
    if (action==='meal' && state?.fullness>80 && !inBowl()) action='pet';
    if (action==='call') practice();
    else el(action).click();
  }
  wish.onclick=()=>{hideWish();activate(lastWish);};
  for (const goal of goals) goal.onclick=()=>activate(goal.dataset.goal);
  el('practice').onclick=()=>activate(state?.tier ? 'call' : 'pet');
  el('yard').addEventListener('pointerdown',e=>{ if (!wish.contains(e.target)) hideWish(); },true);
  window.addEventListener('storage',e=>{
    if (!e.key || e.key===albumKey) { album=loadAlbum(); drawAlbum(); }
    if (!e.key || e.key===STORAGE_KEY) render();
  });
  document.addEventListener('visibilitychange',()=>{
    if (!document.hidden) { render(); hideWish(); }
  });
  setInterval(()=>{if (!document.hidden) render();},30000);
  setInterval(suggest,250);
  drawAlbum();
  return {record,render,showPaw,hideWish,takeMemory,get state(){return state;}};
}
