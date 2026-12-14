import {drawDog} from './town-dogs.js?v=release10';
import {drawDen} from './town-den.js?v=release10';
import {drawPark,drawObstacle} from './town-park.js?v=release10';
import {drawCoast,drawBeachItem} from './town-coast.js?v=release10';
import {drawItem} from './town-items.js?v=release10';
import {stamps} from './town-life.js?v=release10';
import {heart} from './town-art.js?v=release10';

export function renderCard(node,type,card){
  const scene=document.createElement('canvas');scene.width=480;scene.height=520;
  const g=scene.getContext('2d');
  if(type==='shore'){
    drawCoast(g,{time:2});drawBeachItem(g,'starfish',269,300);
    drawBeachItem(g,'conch',208,295);drawBeachItem(g,'crab',290,278);
  }else if(type==='race'){
    drawPark(g,{time:2});drawObstacle(g,'trophy',272,278);
  }else drawDen(g,{party:type==='celebrate',night:type==='room'?.8:0,time:2});
  const duo=['host','gift'].includes(type),pal=card.pal||{breed:'puff',scarf:'puff'};
  function dog(x,y,pet,dir){
    g.save();g.translate(x,y);g.scale(2,2);
    drawDog(g,pet.breed,0,0,{dir,pose:'happy',pet,scarf:pet.scarf,time:.21});g.restore();
  }
  if(duo){dog(200,302,card.pet,'right');dog(280,302,pal,'left');}
  else dog(240,302,card.pet,'down');
  if(type==='gift')drawItem(g,'daisy',240,295);
  if(type==='celebrate'){
    drawDog(g,'puff',184,288,{time:0,dir:'right'});drawDog(g,'bear',293,288,{dir:'left',time:0});
  }
  heart(g,duo?240:271,duo?242:231);
  const c=node.getContext('2d');
  node.width=224;node.height=144;c.imageSmoothingEnabled=false;
  c.drawImage(scene,128,171,224,144,0,0,224,144);
}
export function album(s){
  const count=Object.keys(s.life.cards).length;
  return '<div class="album">'+Object.entries(stamps).map(([id,[title,action,hint]])=>{
    const card=s.life.cards[id];
    return card?'<button data-action="card:'+id+'"><canvas data-card="'+id+'"></canvas>'+title+'</button>':
      '<button data-action="'+action+'"><b>＋</b>'+hint+'</button>';
  }).join('')+'</div><button class="row primary" data-action="crown" '+(count<3?'disabled':'')+'>'+
    (count<3?'再收集 '+(3-count)+' 张解锁小皇冠':s.life.crown?'摘下小皇冠':'戴上小皇冠')+'</button>';
}
export function detail(id,s){
  const item=s.life.cards[id];
  const date=new Date(item.day*86400000).toISOString().slice(0,10);
  return '<canvas class="memory" data-card="'+id+'"></canvas><p class="detail">'+item.pet.name+' · '+date+'</p>'+
    '<div class="pair"><button class="row" data-action="album">爪印相册</button><button class="row primary" data-action="print:'+id+'">保存纪念卡</button></div>';
}
export function downloadCard(id,s){
  const c=document.createElement('canvas'),g=c.getContext('2d'),card=s.life.cards[id];
  c.width=960;c.height=760;g.imageSmoothingEnabled=false;
  g.fillStyle='#fff4d6';g.fillRect(0,0,960,760);
  g.drawImage(document.querySelector('.memory'),32,32,896,576);
  g.fillStyle='#63391e';g.font='bold 44px system-ui';g.fillText(stamps[id][0],44,678);
  g.font='28px system-ui';g.fillText('尾巴镇 · '+card.pet.name+'   '+new Date(card.day*86400000).toISOString().slice(0,10),44,727);
  const a=document.createElement('a');a.href=c.toDataURL();a.download='尾巴镇-'+stamps[id][0]+'.png';a.click();
}
