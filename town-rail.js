import {memoryKey} from './town-bond.js?v=snout14';
import {readSprint,recordSprint} from './town-sprint-record.js?v=run28';
// The last passenger. Station tickets and the two return trips travel in a
// normal town save. A game can finish a shift and a story errand together.
export const playNames={echo:'汪汪乐队',disc:'追风飞盘',skiff:'月河捞星',promise:'掌心车票',pasture:'牧羊试炼'};
const chores={
  dig:['帮阿松找回埋下的车钥匙','闻闻挖宝','sniff'],
  shore:['陪麦麦在沙滩找一颗贝壳','去贝壳湾','coast'],
  lights:['替福宝把三盏萤火灯送回站台','提灯引萤','glow'],
  found:['阿松的尾巴露出来啦','找阿松','hide:2'],
};
const orders={
  echo:['叫醒贪睡的报站员','替乐队试试新琴','给晚归的乘客唱首歌'],
  disc:['让风把车票送过来','帮福宝接住三顶帽子','和麦麦练习空中接力'],
  skiff:['给小站捞三颗灯芯','送阿松去收河里的星星','为末班车捞三盏夜灯'],
};
const count=(n,max=9999999)=>Number.isSafeInteger(n)&&n>=0&&n<=max?n:0;
// The same three trials and seed for every town on its local calendar day.
// Each event retains its best ribbon. The board awards its bonus only once.
const sports=['disc','skiff','echo','pasture'];
export function ribbon(level,misses){
  if(!Number.isSafeInteger(misses)||misses<0||![0,1,2].includes(level))return 0;
  if(level>0&&misses<=level-1)return 3;
  return misses<=level*2?2:1;
}
export function cup(s){
  const day=s.day,n=day%3,m=s.rail?.meet;
  const events=[sports[n],sports[(n+1)%3],'pasture'].map((id,i)=>({
    id,seed:(Math.imul(day,1657)+i*53)>>>0,best:m?.day===day?m.marks[i]:0
  }));
  return {events,day,total:events.reduce((a,b)=>a+b.best,0),won:events.every(e=>e.best>0)};
}
function readMeet(m){
  const marks=[0,1,2].map(i=>count(m?.marks?.[i],3));
  return {day:count(m?.day),marks,cups:count(m?.cups)};
}
export function readRail(raw){
  const ends=count(raw?.ends,3);
  let route=raw?.route===1?1:0;
  let stop=count(raw?.stop,9);
  if(ends===3)stop=9;
  else if(ends){
    const completed=ends===2?1:0;
    route=stop===9?completed:1-completed;
    stop=Math.max(stop,3);
  }else if(stop===9)stop=8;
  return {stop,route:stop<3?0:route,ends,ready:stop<9&&raw?.ready===true,
    turn:count(raw?.turn),day:count(raw?.day),jobs:count(raw?.jobs,7),shifts:count(raw?.shifts),
    wins:Object.keys(playNames).map((_,i)=>count(raw?.wins?.[i])),
    ...(raw?.sprint?{sprint:readSprint(raw.sprint)}:{}),
    ...(raw?.meet?{meet:readMeet(raw.meet)}:{})};
}
export function passenger(route){return route?{name:'麦麦',breed:'corgi'}:{name:'福宝',breed:'puff'};}
export const stations=['贝壳站','枫叶坡','月亮河','松果林','风车岭','石拱桥','白雪山','夜潮湾','星光站'];
export function stopPage(s,i=s.rail?.stop||0,route=s.rail?.route||0){
  const d=s.life.pet.name,p=passenger(route);
  const rows=[
    ['没有名字的车票',d+' 从长椅底下叼出一张双人票。站长阿松说，汽笛已经哑了好多年。','你们对上了三个音。车灯亮起来，空车厢里传来一声小小的「汪」。','echo','跟着它敲响汽笛'],
    ['风里的红帽子','窗外飘过一顶红帽子。'+d+' 把前爪搭上窗沿，急得尾巴直扫玻璃。','帽檐里藏着一张旧照片。三只小狗挤在长椅上，中间空着一个位子。','disc','抛飞盘，练习接帽子'],
    ['倒着流的星星','月亮河上漂来三点微光。'+d+' 先跳进了船，又回头等你。','三盏灯照出两串脚印。福宝带着旧邮包，麦麦背着小手风琴。先找谁？','skiff','跟着鼻尖捞星星'],
    ['树后有谁',p.name+' 躲在松林里。'+(route?'琴箱有点沉，走几步就漏出一个音。':'邮包破了个洞，松针上挂着一圈红毛线。'),p.name+' 把照片翻过来。背面写着「别忘了来接那个总是等你的人」。','found','和'+d+'找'+p.name,'hide:'+route],
    route?['风车上的曲谱','麦麦试着拉琴，风车就跟着转。'+d+' 一抬头，风又把最后一页吹走了。','谱子落在爪子上。最后一个音符旁，画着一只牵绳的手。','disc','迎着风练习跳接']:
      ['写给风的信','福宝的信封一只也打不开。'+d+' 听见里面传出和汽笛一样的三个音。','信口松开了。「那年下雨，你把伞都偏到了我这边。」','echo','和它哼出开信的调子'],
    route?['桥下的节拍','桥下只有两块木板在响。'+d+' 用鼻子拱拱泥土，第三块就埋在附近。','翻开的土里还有一块铭牌。「星光站 · 接人专列」。','dig','去小镇闻闻','sniff']:
      ['不怕黑的桥','雨停了，桥上黑漆漆的。福宝往后退了一步，'+d+' 也停下来陪它。','萤火亮起来，福宝走过了整座桥。它悄悄把一封信放到你的口袋里。','lights','一起提灯过桥','glow'],
    route?['雪里的小合唱','阿松、麦麦和'+d+' 朝山谷各叫了一声，山那头却多答了一声。','最后那声是你笑的回音。麦麦把它也写进了曲谱。','echo','接住山谷的回音']:
      ['邮袋里的雪','风卷起三封没寄出的信。'+d+' 在雪里刨出一条小跑道。','最后一封落地时，信封上的爪印正好和'+d+' 的脚重在一起。','disc','把飞盘抛向风里'],
    ['最后一盏灯','火车开到海边就没轨道了。'+d+' 把小船推下水。海上还有一站。','水里亮出熟悉的屋顶。原来这一路，大家都在偷偷送你回家。','skiff','划船点亮归途'],
    ['留给你的座位',d+' 跳上照片里的长椅，往边上挪了挪。车票上空着的地方，刚好能放下你的手。',
      route?'麦麦奏起那支曲子。每晚你走到家门口，'+d+' 都会认出你的脚步，抢先唱最后一个音。':
        '你拆开口袋里的信。只有一排歪歪的小爪印。「以前你来接我，今天换我来接你。」','promise','和它盖一张双人票'],
  ];
  if(!Number.isInteger(i)||i<0||i>=rows.length)return null;
  const [title,intro,ending,event,label,action]=rows[i];
  return {i,station:stations[i],title,intro,ending,event,label,action,friend:i===0?{name:'阿松',breed:'bear'}:i>2?p:null};
}
export function shift(s){
  const day=s.day,r=s.rail,mask=r?.day===day?r.jobs:0;
  const n=day%3, games=['echo','disc','skiff'];
  const keys=[games[n],['dig','shore','lights','found'][day%4],games[(n+1+Math.floor(day/3)%2)%3]];
  return keys.map((id,i)=>{
    const [label,cta,action]=chores[id]||[orders[id][Math.floor(day/3+i)%3],playNames[id]];
    return {id,label,cta,action,done:!!(mask&(1<<i))};
  });
}
export function railAction(s,a){
  if(a.away)return;
  if(a.type==='sprint')return recordSprint(s,a);
  const r=s.rail||readRail();
  if(a.type==='railStart'){
    if(s.rail)return;
    s.rail=r;return true;
  }
  if(a.turn!==r.turn||a.stop!==r.stop||a.route!==r.route||r.turn===9999999)return;
  if(a.type==='railWin'){
    const i=Object.keys(playNames).indexOf(a.game);
    if(a.owner!==undefined&&a.owner!==memoryKey(s.life))return;
    if(i<0||a.count!==3||!Number.isInteger(a.level)||a.level<0||a.level>2)return;
    if(a.meet!==undefined){
      const board=cup(s),k=board.events.findIndex(e=>e.id===a.game);
      const points=ribbon(a.level,a.misses);
      if(!points||k<0||a.meet!==s.day||a.seed!==board.events[k].seed||r.meet?.day>s.day)return;
      if(r.meet?.day!==s.day)r.meet={day:s.day,marks:[0,0,0],cups:r.meet?.cups||0};
      r.meet.marks[k]=Math.max(r.meet.marks[k],points);
      if(!board.won&&r.meet.marks.every(Boolean)){
        r.meet.cups=Math.min(9999999,r.meet.cups+1);s.bones+=10;
      }
    }
    r.wins[i]=Math.min(9999999,r.wins[i]+1);
    r.turn++;s.rail=r;return true;
  }
  if(a.type==='railTurn'&&r.ready&&r.stop<9){
    if(r.stop===2){
      if(a.path!==0&&a.path!==1)return;
      r.route=a.path;
    }
    const finish=r.stop===8,bonus=finish?10:2;
    if(finish&&(r.ends&(1<<r.route)))return;
    if(finish)r.ends|=1<<r.route;
    if(r.stop===3||r.stop===6){
      const id=passenger(r.route).breed;
      s.bonds[id]=Math.min(10,s.bonds[id]+1);
    }
    r.stop++;r.ready=false;r.turn++;s.bones+=bonus;return bonus;
  }
  if(a.type==='railAgain'&&r.stop===9&&r.ends!==3){
    r.route=1-r.route;r.stop=3;r.turn++;return true;
  }
}
export function observeRail(s,a){
  const r=s.rail;
  if(!r||a.away||a.type==='railStart'||a.type==='railTurn'||a.type==='railAgain')return;
  const event=a.type==='railWin'?a.game:a.type;
  if(!['echo','disc','skiff','promise','dig','shore','lights','found'].includes(event))return;
  if(!r.ready&&r.stop<9){
    const q=stopPage(s);
    if(q.event===event&&(event!=='found'||a.id===q.friend?.breed))r.ready=true;
  }
  if(r.day>s.day)return;
  const k=shift(s).findIndex(j=>j.id===event&&!j.done);
  if(k<0||event==='found'&&a.id!=='bear')return;
  if(r.day<s.day){r.day=s.day;r.jobs=0;}
  r.jobs|=1<<k;s.bones+=2;
  if(r.jobs===7){s.bones+=5;r.shifts=Math.min(9999999,r.shifts+1);}
}
