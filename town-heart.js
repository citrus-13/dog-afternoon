import {drawDog} from './town-dogs.js?v=release10';
import {preference,memoryKey} from './town-bond.js?v=snout14';

// Only completed, deliberate actions are memories. Time away never erases them.
// Appearance hashes keep dogs separate without storing names or photos twice.
const kinds={
  sprint:['海风追上了我们','你在灯塔那儿喊我的名字。风好大，我还是听见了。','再跑一次','ball','rail:sprint','去海边跑跑'],
  pasture:['牧场的最后一只羊','我放轻脚步，它就肯跟着我们回家了。','再去牧场','paw','rail:pasture','再去牧场'],
  echo:['我们的三声汽笛','我唱一声，你答一声，连山谷也跟着学会了。','再唱一次','paw','rail:echo','再合唱一次'],
  disc:['风把飞盘还给我','接住飞盘那一刻，我先回头，看看你有没有在看。','再抛一次吧','ball','rail:disc','再追飞盘'],
  skiff:['船头的小水花','你一划桨，月亮就碎了。我用爪子捞起三颗。','去捞星星','head','rail:skiff','再去划船'],
  promise:['两个人的车票','这次我先把爪子伸出来。就知道你会接住。','还想碰爪','paw','rail:promise','再碰一次爪'],
  head:['手心的温度','你把手放在我头上，我就不用到处找你了。','脑袋给你','head','pet','再摸摸头'],
  earL:['左耳的小秘密','左边这只耳朵，交给你啦。','左耳给你','ear','pet','再揉揉耳朵'],
  earR:['右耳的小秘密','你找到我右耳边最舒服的地方了。','右耳给你','ear','pet','再揉揉耳朵'],
  back:['慢慢顺着毛','你的手从背上经过，我把身子放松了一点。','靠近一点','back','pet','坐近一点'],
  tail:['尾巴藏不住','本来想安静坐好，尾巴先说喜欢你了。','尾巴摇摇','tail','pet','再摸摸我'],
  ball:['总会叼回来','球跑得很远，可我想把它送回你脚边。','球留给你','ball','toyRun','再扔一次'],
  paw:['我们的暗号','左、右、左。碰到你的手，就知道你在这里。','还记得暗号','paw','fiveRun','再碰三下'],
  nap:['醒来还有你','你陪我睡过一个小觉。这个角落也变得暖暖的。','一起歇会儿','nap','napRun','再陪我小睡'],
  shore:['带回家的海风','我们一起翻过沙堆。脚上的沙掉了，海风还记得。','想起海风','head','coast','再去海边'],
  found:['我闻得到你','一起找到朋友的时候，我开心得尾巴停不下来。','找到你啦','paw','hide','再找朋友'],
  race:['终点有人等','跑到最后一栏，回头还是能看到你。','陪我跑跑','ball','park','再跑一圈'],
  gift:['分一份喜欢','你陪我把礼物送出去，回家时我也很开心。','分享过喜欢','paw','friends','看看朋友'],
  host:['多一双小脚印','朋友来过家里，地毯上留下了一起玩耍的记忆。','朋友的脚印','paw','callGuest','再请朋友来'],
  celebrate:['一起吹的小愿望','蜡烛熄了，你还在旁边。这就是我的愿望。','小愿望还在','paw','birthday','再许个小愿望'],
  lights:['草里的小星星','我们把三点萤光送到一起，夜路也没有那么远。','想起小星星','head','glow','再去引萤']
};
const own=(o,k)=>Object.hasOwn(o,k);
const cap=(v,n)=>Number.isSafeInteger(v)&&v>=0?Math.min(v,n):0;
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function readHeart(raw){
  const dogs=[];
  if(Array.isArray(raw?.dogs))for(const d of raw.dogs.slice(0,8)){
    if(typeof d?.id!=='string'||!/^[0-9a-f]{8}$/.test(d.id)||dogs.some(x=>x.id===d.id))continue;
    const memories=[];
    if(Array.isArray(d.memories))for(const m of d.memories.slice(0,24)){
      if(typeof m?.kind!=='string'||!own(kinds,m.kind)||memories.some(x=>x.kind===m.kind))continue;
      const first=cap(m.first,9999999),last=cap(m.last,9999999),count=cap(m.count,999999);
      if(!first||last<first||!count)continue;
      const flank=m.kind==='pasture'&&[-1,1].includes(m.flank)?{flank:m.flank}:{};
      memories.push({kind:m.kind,...flank,first,last,count,days:Math.max(1,Math.min(cap(m.days,999999),count,last-first+1)),at:cap(m.at,8640000000000000)});
    }
    if(memories.length)dogs.push({id:d.id,memories});
  }
  return {dogs};
}
export function rememberHeart(s,a,t,result){
  if(!result||!a||(a.type==='sprint'&&result!=='treat')||a.away||!s.life?.pet||!Number.isFinite(t))return false;
  const kind=a.type==='learn'?a.gesture:a.type==='railWin'?a.game:a.type;
  if(typeof kind!=='string'||!own(kinds,kind))return false;
  const day=cap(s.day,9999999);if(!day)return false;
  const heart=readHeart(s.heart),id=memoryKey(s.life);
  const dog=heart.dogs.find(d=>d.id===id)||{id,memories:[]};
  let m=dog.memories.find(m=>m.kind===kind);
  if(m&&(day<m.last||t<m.at||t-m.at<600))return false;
  if(m){m.count=Math.min(999999,m.count+1);if(day>m.last)m.days=Math.min(999999,m.days+1);m.last=day;m.at=Math.floor(t);}
  else{m={kind,first:day,last:day,count:1,days:1,at:Math.floor(t)};dog.memories.push(m);}
  if(kind==='pasture'&&a.type==='railWin'&&[-1,0,1].includes(a.flank)){
    if(a.flank)m.flank=a.flank;
    else delete m.flank;
  }
  dog.memories.sort((a,b)=>b.at-a.at);
  s.heart={dogs:[dog,...heart.dogs.filter(d=>d.id!==id)].slice(0,8)};
  return true;
}
export function heartMemories(s){return readHeart(s.heart).dogs.find(d=>d.id===memoryKey(s.life))?.memories||[];}
// Completed outings belong to this dog. Previous saves already hold these
// memories, so learning survives a rename, a restore and an upgrade.
export const lessons={
  pasture:['认出落单的羊','途中调整站位'],
  disc:['起跳前叫一声','侧身补接'],
  skiff:['遇险前提醒','探身捞远星']
};
export function trainingFor(s,kind){
  const m=own(lessons,kind)&&heartMemories(s).find(m=>m.kind===kind);
  const runs=m?.count||0;
  return {runs,skill:runs>=3?2:runs?1:0,flank:m?.flank||0};
}
export function heartCue(s){
  const memories=heartMemories(s),m=memories.find(m=>m.last<s.day);
  if(!m)return null;
  const spec=kinds[m.kind];
  return {kind:m.kind,gesture:spec[3],lean:m.kind==='earL'?-1:m.kind==='earR'?1:0,text:spec[2],days:s.day-m.last};
}
// Familiarity is derived from completed memories, never from time spent in the
// room. The recent preference chooses the part; its own day/count history sets
// the response. A long absence neither promotes nor erases a relationship.
export function touchCue(s){
  const memories=heartMemories(s).filter(m=>['head','earL','earR','back','tail'].includes(m.kind)&&m.last<=s.day);
  if(!memories.length)return null;
  const favorite=Array.isArray(s.life?.habits)?preference(s.life):null;
  const wanted=favorite?.touch==='ear'?(favorite.lean<0?'earL':'earR'):favorite?.touch;
  const m=(favorite?.best&&memories.find(m=>m.kind===wanted))||memories.sort((a,b)=>b.days-a.days||b.count-a.count||b.at-a.at)[0];
  const level=m.days>=4&&m.count>=6?3:m.days>=2&&m.count>=3?2:1;
  return {key:memoryKey(s.life)+':'+s.day,kind:m.kind,gesture:kinds[m.kind][3],
    lean:m.kind==='earL'?-1:m.kind==='earR'?1:0,text:kinds[m.kind][2],
    level,count:m.count,days:m.days,returning:m.last<s.day,
    response:m.kind==='back'?'settle':m.kind==='tail'?'paw':'nuzzle'};
}
function description(m,s){
  if(!m)return '摸摸、击掌、把球叼回来……做完的一件小事，会留在这里。';
  const spec=kinds[m.kind];
  return m.days>1?'你在不同的 '+m.days+' 天陪我做过这件事。我记得，也想再和你做一次。':spec[1];
}
function timing(m,s){
  if(!m)return '等我们一起留下第一段回忆';
  return (m.first===s.day?'今天第一次记住':(s.day-m.first)+' 天前第一次记住')+' · 一起 '+m.count+' 次';
}
export function heartPanel(s){
  const memories=heartMemories(s),m=memories[0],spec=m&&kinds[m.kind];
  return [s.life.pet.name+'记得的小事','<section class="heartBook">'+
    '<canvas class="heartScene" width="256" height="112" role="img" aria-label="'+esc(s.life.pet.name)+'的像素回忆"></canvas>'+
    '<div class="heartCaption"><strong data-heart-title>'+esc(spec?.[0]||'我们的第一页')+'</strong><span data-heart-time>'+timing(m,s)+'</span></div>'+
    '<p data-heart-story>'+description(m,s)+'</p>'+
    (memories.length?'<div class="heartTabs" aria-label="翻看回忆">'+memories.map((v,i)=>'<button data-heart-pick="'+v.kind+'" aria-pressed="'+!i+'">'+kinds[v.kind][0]+'</button>').join('')+'</div>':'')+
    '<div class="heartActions"><button class="row" data-heart-replay>重放这一刻</button><button class="row primary" data-heart-go data-action="'+(spec?.[4]||'pet')+'">'+(spec?.[5]||'回家摸摸我')+'</button></div>'+
    '<small class="heartFoot">只记住你们一起做过的小事。久别回来，也还在。</small></section>'];
}
export function drawHeartScene(g,s,kind='',time=0){
  const r=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),w,h);};
  r(0,0,256,112,'#f2dcb2');r(0,72,256,40,'#c38b60');
  for(let i=0;i<8;i++)r(i*36,73,2,39,'#b67c53');
  r(18,10,57,51,'#825840');r(21,13,51,45,'#c6e7dc');r(45,13,3,45,'#fff0cf');r(21,34,51,3,'#fff0cf');
  r(172,23,56,4,'#80533f');r(179,12,10,11,'#c68376');r(204,11,13,12,'#93a97d');
  r(82,80,113,22,'#895f4a');r(85,82,107,17,'#d7ad82');r(88,86,101,2,'#f3d9aa');
  const age=time%4.8,ball=kind==='sprint'||kind==='ball'||kind==='race'||kind==='disc',nap=kind==='nap',paw=['paw','echo','promise','pasture','found','host','gift','celebrate'].includes(kind);
  const x=ball?126+Math.round(Math.sin(Math.min(age/4.2,1)*Math.PI)*36):126;
  g.save();g.translate(x,89);g.scale(1.7,1.7);
  drawDog(g,s.life?.pet?.breed||'hana',0,0,{time,pet:s.life?.pet,scarf:s.scarf,pose:nap?'sleep':paw?'paw':ball&&age<3.8?'walk':kind.startsWith('ear')?'offer-ear':kind?'pet-head':'idle',dir:ball?(age<2.1?'right':'left'):nap?'right':'down',lean:kind==='earL'?-1:kind==='earR'?1:0,carrying:ball&&age>2&&age<4.2,pressure:.6});
  g.restore();
  if(kind==='disc'&&age<2){r(173,67,18,4,'#a94e45');r(176,66,12,2,'#ffdea6');}
  else if(ball&&age<2){r(181,78,8,7,'#a94e45');r(183,79,4,2,'#ffdea6');}
  if(kind==='shore'){r(211,82,15,4,'#fff3d4');r(214,78,9,4,'#dc9c8b');r(217,76,3,6,'#fff3d4');}
  if(kind==='echo')for(let i=0;i<3;i++){const y=50-10*Math.sin(i+time*3);r(61+i*12,y,5,4,'#613c35');r(65+i*12,y-8,2,10,'#613c35');}
  if(kind==='promise'){r(155,76,33,14,'#fff0c1');r(160,78,2,10,'#c78153');r(181,78,2,10,'#c78153');}
  if(kind==='lights'||kind==='skiff')for(let i=0;i<3;i++){r(95+i*34,32+Math.round(Math.sin(time*2+i)*4),3,3,'#fff6b0');r(96+i*34,31,1,1,'#e1a34b');}
  if(nap){r(155,46,7,2,'#76503e');r(159,48,3,2,'#76503e');r(155,50,7,2,'#76503e');}
  else if(kind){const y=31-Math.round(Math.sin(time*3)*2);r(130,y,4,3,'#d67471');r(137,y,4,3,'#d67471');r(129,y+3,13,4,'#d67471');r(132,y+7,7,3,'#d67471');r(134,y+10,3,2,'#d67471');}
}
export function paintHeart(root,s){
  const book=root.querySelector('.heartBook');if(!book)return;
  const canvas=book.querySelector('canvas'),g=canvas?.getContext('2d');if(!g)return;
  g.imageSmoothingEnabled=false;
  const memories=heartMemories(s);let selected=memories[0],run=0;
  function replay(){
    const token=++run,started=globalThis.performance?.now?.()||0;
    drawHeartScene(g,s,selected?.kind||'',0);
    if(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches||!globalThis.requestAnimationFrame)return;
    function frame(now){
      if(token!==run||book.isConnected===false)return;
      drawHeartScene(g,s,selected?.kind||'',(now-started)/1000);
      if(now-started<4800)requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }
  for(const button of book.querySelectorAll('[data-heart-pick]'))button.onclick=()=>{
    selected=memories.find(m=>m.kind===button.dataset.heartPick);if(!selected)return;
    const spec=kinds[selected.kind];
    book.querySelector('[data-heart-title]').textContent=spec[0];book.querySelector('[data-heart-time]').textContent=timing(selected,s);
    book.querySelector('[data-heart-story]').textContent=description(selected,s);
    const go=book.querySelector('[data-heart-go]');go.dataset.action=spec[4];go.textContent=spec[5];
    for(const b of book.querySelectorAll('[data-heart-pick]'))b.setAttribute('aria-pressed',String(b===button));
    replay();
  };
  book.querySelector('[data-heart-replay]').onclick=replay;replay();
  return ()=>{run++;};
}
