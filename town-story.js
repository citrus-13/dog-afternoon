import {readWind} from './town-wind.js?v=wind41';
import {readEcho} from './town-scent-path.js?v=wind41';
import {readBay,bayAction,pierAction,noticeKeeper} from './town-bay.js?v=tide33';
// The quest listens to successful game events. Opening a scene, losing focus,
// a rejected action or tapping through a letter cannot complete an errand.
const int=(n,max)=>Number.isInteger(n)&&n>=0&&n<=max?n:0;
export function readStory(raw){
  const flags=int(raw?.endings,3),chapter=int(raw?.chapter,7);
  const route=raw?.route===1?1:0;
  const valid=chapter!==7||!!(flags&(1<<route));
  const story={bay:readBay(raw?.bay,!!flags),chapter:valid?chapter:0,route,ready:valid&&chapter<6&&raw?.ready===true,
    endings:flags,high:flags?7:int(raw?.high,6),
    resting:!!flags&&raw?.resting===true,guideDay:flags?int(raw?.guideDay,9999999):0,bells:chapter===6?int(raw?.bells,2):0,
    games:int(raw?.games,999999),mail:flags?int(raw?.mail,999999):0,
    last:flags?int(raw?.last,9999999):0};
  story.echo=readEcho(story,raw?.echo);
  story.wind=readWind(raw?.wind);
  return story;
}
const mail=[
  ['贝壳湾的小客人','退潮后有一排比爪子还小的脚印。陪我翻开沙堆看看？','和小螃蟹合了影。它横着走，我也试了试。','shore','coast','去挖沙',0],
  ['阿松的藏身术','阿松说这次只露出一点点尾巴。你猜我能闻到吗？','他躲得真好。不过，他刚吃过南瓜饼。','found','hide:2','找阿松',1],
  ['滚到海里的月亮','麦麦说月亮像我们的球。回家扔给我试试吧。','我把月亮叼回来了。等你再扔一次。','ball','toyRun','和我玩球',2],
  ['风吹过跑道','小旗子沙沙响。陪我绕一圈，慢慢跑也好。','跑到终点，我听见你一直在为我加油。','race','park','跑一圈',3],
  ['草丛里的星图','有三颗星星落在草里。我闻到了夏夜的味道。','我把它们送到塔下。现在海面上也有星星了。','lights','glow','一起引萤',4],
  ['雾天的暗号','起雾了。你还记得我们用爪子说的那句话吗？','左、右、左。是「我在这儿」。','paw','fiveRun','和我击掌',5],
  ['信箱旁的午觉','今天，船都到岸了。能陪我在家睡个午觉吗？','梦里我坐着纸船，一睁眼，你就坐在旁边。','nap','napRun','陪我小睡',6],
];
const scenes=[
  ['漂来的瓶子','最后一班船没靠岸。@追着一个漂流瓶跑到断桥边，阿松在对岸急得跺脚。','瓶里有半张航海图，背面写着「别等我吃饭」。@闻出两串脚印，一串沾着面粉，一串带着青草味。','shore','coast','去海边挖沙'],
  ['花丛里的叮当声','跟着#的脚印，@听见草丛里有声音。每当它停下，铃声也停了。','#把铜铃交给@。铃里卷着另半张图，拼起来是只小船，船头画着一只白狗。','found','',''],
  ['破了一角的帆','图上画着一条小船。#的帆破了，@闻到了旧帆布的味道。','@从土里翻出一枚木扣。#把帆边扣好，风又把它吹鼓了。','dig','sniff','闻闻，找木扣'],
  ['送往岬角的信','救援船出发了。#把信塞进@的领巾。涨潮前，得把图送到岬角。','阿松认出了字迹。「守塔犬小满每晚都等最后一班船。可今天，它自己还在海上。」','race','park','陪它跑完一圈'],
  ['草里有星星','船影已经看不清了。@竖起耳朵，草里一闪一闪的，像三盏小灯。','萤火虫停在灯罩里。海上忽然传来三声敲击，像有谁在敲门。','lights','glow','提灯引萤'],
  ['雾里的暗号','雾把船和岸隔开了。@抬起左爪，又换成右爪。它听懂了。','左、右、左。海上也响了三声。小船朝我们的灯转过来啦！','paw','fiveRun','碰三次亮起的爪子'],
  ['回家的灯','小满的船就在雾里。@跟#得各守一盏灯，船长才看得见两灯之间的航道。','','bell','',''],
];
export function page(s){
  const p=s.story,dog=s.life.pet.name,pal=p.route?'麦麦':'福宝';
  const after=p.chapter===7,done=after&&p.last===s.day;
  const id=after?(p.mail-(done?1:0)+mail.length)%mail.length:p.chapter;
  const entry=after?mail[id]:scenes[id];
  let [title,intro,ending,event,action,label,art=id]=entry;
  if(!after&&id===1){action='hide:'+p.route;label='跟@找#';}
  if(!after&&id===3)intro+=' 跑完草场，或在海边跑到 80 米。';
  if(!after&&id===2&&p.route){
    intro='小船的帆破了。#把线缠在小球上，想请@把线头叼过来。';
    ending='@叼回线头。#用蓝线缝好了帆，偷偷绣上一只爪印。';
    event='ball';action='toyRun';label='抛球，让它叼回来';
  }
  const format=text=>text.replaceAll('@',dog).replaceAll('#',pal);
  return {title,intro:format(intro),ending:format(ending),event,action,label:format(label),art,
    after,done,ready:after?done:p.ready,pal,friend:!after&&id===1?(p.route?'corgi':'puff'):after&&id===1?'bear':''};
}
// Each ending brings its own colour home. A full book brings the third.
export function guides(p){
  if(!p?.endings)return [];
  const colors=[];
  if(p.endings&1)colors.push('#ffce56');
  if(p.endings&2)colors.push('#87edff');
  if(p.mail>=7)colors.push('#ff9cb0');
  return colors;
}
export function storyAction(s,a){
  const p=s.story;
  if(a.away)return;
  if(a.type==='lights'){
    if(a.turn!==p.games||a.count!==3||p.games>=999999)return;
    p.games++;return true;
  }
  if(a.type==='bayAgain'||a.type==='bayPlan'||a.type==='bayNext')return bayAction(s,a);
  if(a.type==='pierMove'){
    const result=pierAction(s,a);
    if(result?.won&&a.kind==='first'&&p.chapter===6){
      // A solved crossing lights all remaining stations, including old saves
      // with one or two of the original three lamps already lit.
      const before=s.bones;
      while(p.chapter===6)storyAction(s,{type:'bell',chapter:6,step:p.bells});
      result.bonus+=s.bones-before;
    }
    return result;
  }
  // Old dialogs cannot advance a different chapter, select another route or trigger a second payout.
  if(a.chapter!==p.chapter)return;
  if(a.type==='restLights'&&p.endings&&a.resting===!p.resting){
    p.resting=a.resting;return true;
  }
  if(a.type==='storyTurn'){
    if(!p.ready||p.chapter>=6)return;
    if(p.chapter===0){
      if(a.route!==0&&a.route!==1)return;
      p.route=a.route;
    }
    p.chapter++;p.ready=false;return true;
  }
  if(a.type==='bell'){
    if(p.chapter!==6||p.bells!==a.step)return;
    if(++p.bells<3)return true;
    p.bells=0;p.chapter=7;
    const first=!(p.endings&(1<<p.route));
    p.endings|=1<<p.route;p.high=7;
    if(first){s.bones+=12;p.resting=false;}
    return first?12:true;
  }
  if(a.type==='otherRoute'&&p.chapter===7&&p.endings!==3){
    p.route=1-p.route;p.chapter=1;p.ready=false;return true;
  }
}
export function observe(s,a){
  if(!s.story||a.away)return;
  noticeKeeper(s,a);
  if(a.type==='dig'&&s.story.endings&&!s.story.resting&&s.story.guideDay!==s.day){
    s.story.guideDay=s.day;
    s.bones+=guides(s.story).length;
  }
  if(s.story.ready||s.story.chapter===6)return;
  const p=s.story,q=page(s);
  const event=a.type==='learn'?a.gesture:a.type;
  const express=!q.after&&p.chapter===3&&a.type==='sprint'&&a.metres>=80;
  if(q.done||(!express&&q.event!==event)||(q.friend&&a.id!==q.friend))return;
  if(q.after){
    p.mail=Math.min(999999,p.mail+1);p.last=s.day;s.bones+=4;
  }else{
    p.ready=true;
    p.high=Math.max(p.high,p.chapter+1);
  }
}
// A second journey keeps the first lamp on until the new one is lit.
export function beaconRoute(p){
  return p?.endings===1?0:p?.endings===2?1:p?.route||0;
}
export function finale(s,route=s.story.route){
  return route?'蓝色的光沿着海面铺开。麦麦把绣着爪印的帆送给了小满。':
    '金色的灯火映在海上。福宝把铜铃挂到塔门口，小满轻轻摇响了它。';
}
export const chapterName=i=>scenes[i]?.[0]||'守塔犬的来信';
export const stampName=i=>mail[i%7][0];
