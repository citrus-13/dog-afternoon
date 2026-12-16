import {page,finale,chapterName,stampName,beaconRoute,guides} from './town-story.js?v=wind41';
import {drawStory} from './town-story-art.js?v=hearth12';

import {homecomingPage,bookLinks} from './town-homecoming.js?v=tide33';
import {drawHomecoming} from './town-homecoming-art.js?v=tide33';

const btn=(action,text,classes='')=>'<button class="row '+classes+'" data-action="'+action+'">'+text+'</button>';
const chapterPath=(n,ready)=>'<div aria-label="第 '+(n+1)+' 章，共 7 章" class="chapterPath">'+Array.from({length:7},(_,i)=>
  '<i class="'+(i<n||i===n&&ready?'passed':i===n?'current':'')+'"></i>').join('')+'</div>';
const cover='<canvas id="postcard" width="184" height="86" aria-label="贝壳湾绘本"></canvas>';
const show=(title,body,chapter,route,lit=false)=>({title,body:'<div class="letterPaper">'+body+'</div>',chapter,route,lit});
const escape=text=>text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
export function letterPage(s,view='story',which=0){
  const q=page(s),p=s.story;
  if(view==='bayMap'||p.endings&&(['keeper','keepsake','souvenir'].includes(view)||view==='story'&&q.after))
    return homecomingPage(s,view,which);
  if(view==='archive'){
    const opened=Math.min(7,p.high);
    const chapters=Array.from({length:7},(_,i)=>i<opened?btn('memory:'+i,'<b>'+(i+1)+'</b>'+chapterName(i)):'<div class="closedChapter">'+(i+1)+'　未拆封</div>').join('');
    const cards=Array.from({length:Math.min(p.mail,7)},(_,i)=>btn('stamp:'+i,stampName(i))).join('');
    const ends=(p.endings&1?btn('ending:0','金色的灯 · 福宝'):'')+(p.endings&2?btn('ending:1','蓝色的灯 · 麦麦'):'');
    const lights=p.endings?'<div class="postmark">萤火伙伴 · '+guides(p).length+' / 3　'+
      (p.endings!==3?'另一条路也有一只':p.mail<7?'集齐明信片再来一只':'全员到齐')+'</div>'+
      btn('restLights:'+(p.resting?0:1),p.resting?'带上萤火虫':'让萤火虫回家休息'):'';
    return show('贝壳湾 · '+opened+' / 7',btn('story','接着读','primary')+btn('trail:book','回声小径 · '+(p.echo?.path.length||0)+' / 6')+btn('bayMap','双犬栈桥 · 航图')+bookLinks(s)+'<h2>第一卷 · 回家的灯</h2>'+chapters+lights+(ends?'<h2>两盏灯 · 两个约定</h2>'+ends:'')+
      (cards?'<h2>守塔犬的明信片 · '+Math.min(7,p.mail)+' / 7</h2>'+cards:'')+
      (q.after&&p.endings!==3?btn('branch','看看另一条小路'):''));
  }
  if(view==='branch'&&q.after&&p.endings!==3){
    return show('另一条小路',cover+'<p>这次跟着'+(p.route?'福宝':'麦麦')+'去找铜铃。已点亮的灯和收过的明信片都会保留。</p>'+
      btn('otherRoute','从第二章出发','primary')+btn('archive','先不出发'),1,1-p.route);
  }
  if(view==='memory'&&which>=0&&which<p.high){
    const route=which<p.chapter||which===p.chapter&&p.ready?p.route:beaconRoute(p);
    const past=page({...s,story:{...p,chapter:which,route}});
    return show(past.title,cover+'<p>'+escape(which===6?finale(s,route):past.ending)+'</p>'+btn('archive','返回绘本'),which,route,true);
  }
  if(view==='stamp'&&which>=0&&which<Math.min(p.mail,7)){
    const past=page({...s,story:{...p,chapter:7,mail:which+1,last:s.day}});
    return {...show(past.title,cover+'<p>'+escape(past.ending)+'</p>'+btn('archive','返回绘本'),past.art,beaconRoute(p),true),postcard:true};
  }
  if((view==='ending'||view==='lit')&&(p.endings&(1<<which))){
    return show('贝壳湾亮了',cover+'<p>'+finale(s,which)+' '+escape(s.life.pet.name)+'的家门口，也亮起了同样的小灯。</p>'+
      (view==='lit'?'<div class="postmark">萤火虫跟回家啦 · 每天首次挖宝多带回饼干</div>':'')+
      btn('keeper','第二卷 · 小满回家','primary')+btn('archive','翻开绘本'),6,which,true);
  }
  const route=q.after||p.chapter>0?p.route:0;
  let html=cover+(q.after?'<div class="postmark">守塔犬的明信片　'+Math.min(7,p.mail)+' / 7</div>':chapterPath(p.chapter,p.ready));
  html+='<p>'+escape(q.ready?q.ending:q.intro)+'</p>';
  if(q.after&&q.done){
    html+='<div class="postmark">已收到 · 下一封是「'+stampName(p.mail)+'」</div>';
    if(p.mail===7)html+='<div class="postmark">集齐七封信 · 粉色萤火虫来啦</div>';
    html+=!p.resting&&p.guideDay!==s.day?btn('sniff','和萤火虫去寻宝','primary'):btn('glow','再去一次萤火草地','primary');
  }else if(!q.after&&p.chapter===6){
    html+=btn('pier:first','和'+q.pal+'一起守住两盏灯','primary');
  }else if(q.ready&&p.chapter===0){
    html+='<div class="pair paths">'+btn('storyTurn:0','<canvas data-icon="puff"></canvas>跟福宝走')+btn('storyTurn:1','<canvas data-icon="corgi"></canvas>跟麦麦走')+'</div>';
  }else if(q.ready)html+=btn('storyTurn:'+p.route,'下一章 · '+chapterName(p.chapter+1),'primary');
  else if(!q.after&&p.chapter===0)html+=btn('pier:first','和阿松过断桥','primary')+btn('storyGo','沿沙滩找瓶子');
  else {
    html+=btn('storyGo','<canvas data-icon="paw"></canvas>'+escape(q.label),'primary');
    if(!q.after&&p.chapter===2)html+=btn('pier:first','从栈桥送修船包');
    if(!q.after&&p.chapter===3)html+=btn('storySprint','海风快跑 · 80 米');
  }
  html+='<div class="pair">'+btn('archive','看绘本','bookLink')+btn('bayMap','双犬栈桥','bookLink')+'</div>';
  return {...show(q.title,html,q.art,route,q.ready||q.after),postcard:q.after};
}
export function paintLetter(canvas,s,card,t,sky={}){
  if(!canvas||!Number.isInteger(card?.chapter))return;
  if(card.bay)return drawHomecoming(canvas.getContext('2d'),{...card.bay,...sky,time:t,pet:{...s.life.pet,crown:s.life.crown},scarf:s.scarf});
  drawStory(canvas.getContext('2d'),{chapter:card.chapter,route:card.route,lit:!!card.lit,
    bells:s.story.bells,postcard:!!card.postcard,time:t,pet:{...s.life.pet,crown:s.life.crown},scarf:s.scarf});
}
export function drawMail(canvas,open){
  const g=canvas.getContext('2d');
  const box=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h);};
  g.clearRect(0,0,24,20);
  const brown='#673e2f';
  box(2,5,20,13,brown);box(3,6,18,11,'#e7a958');
  if(open){
    for(let i=0;i<6;i++)box(3+i,5-i,18-i*2,1,brown);
    box(5,2,14,11,brown);box(6,3,12,10,'#fffada');
    box(8,5,7,1,'#b57648');box(8,7,9,1,'#b57648');
  }
  for(let i=0;i<9;i++){
    const y=6+Math.floor(i*.68);
    if(!open)box(3+i,6,18-i*2,1+y-6,'#fff8cd');
    for(const x of [3+i,20-i]){
      box(x,y,1,1,brown);box(x,y+1,1,16-y,'#ffde8a');box(x,16-Math.floor(i*.55),1,1,'#cb8239');
    }
  }
  box(9,10,6,4,brown);box(10,9,4,6,brown);box(10,10,4,4,'#de5440');box(11,10,2,1,'#ffb992');
  box(20,0,1,5,'#fffae0');box(18,2,5,1,'#fffae0');
}
