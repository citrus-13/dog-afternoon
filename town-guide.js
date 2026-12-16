import {echoReady} from './town-scent-path.js?v=wind41';
import {page} from './town-story.js?v=wind41';
import {duty,mission,starCount} from './town-bay.js?v=tide33';
import {memoryKey} from './town-bond.js?v=snout14';

const cue=(stage,text,action='',target='')=>({stage,text,action,target});
const mail=(stage,text,action='story')=>cue(stage,text,action,'#storyMail');
const nav=action=>'#placeNav [data-action="'+action+'"]';
const touched=s=>s.life.habits?.some(h=>h.id===memoryKey(s.life)&&h.recent.some(v=>['head','back','earL','earR','tail'].includes(v)));
const discovered=s=>s.dug>0||s.story.echo.path.length>0;
const beginning=s=>!s.story.chapter&&!s.story.high&&!s.story.ready&&!s.story.endings;
const bookOne=['打开灯塔来信','找出花丛里的朋友','找材料修补船帆','跑到岬角去送信','引三束萤火去灯塔','跟小狗击掌三次','两只狗一起守灯'];
const bookTwo=['陪小满进门','去车站找红邮包','过桥捡回落水的信','回应小满的暗号','把值夜表送上灯塔','给小满留个家'];
const inRoom=['paw','nap','ball'];

// Derive goals from actual accomplishments. A dismissed letter, an interrupted
// walk or opening a room must not count as having done the task.
export function townGoal(s,skip=false){
  const p=s.story,b=p.bay;
  if(b.reply)return mail('小满回家 · '+b.path.length+'/6','读小满的回信','keeper');
  if(p.ready)return mail('灯塔 · '+(p.chapter+1)+'/7',p.chapter===0?'拆信，选一位领路的朋友':'任务完成，拆下一封信');
  if(b.draft){
    for(const kind of ['first','keeper']){
      const m=mission(s,kind);
      if(m?.moves.length)return mail('已走 '+m.moves.length+' 步','接着带两只狗过桥','pier:'+kind);
    }
  }
  if(beginning(s)&&!skip){
    if(!discovered(s))return cue('初见 1/3','点「闻闻」找第一件宝藏','sniff','#sniff');
    if(!touched(s))return cue('初见 2/3',s.story.echo.path?'带纸船回家，摸摸它':'回家摸摸小狗','room','#hud [data-action="room"]');
    return mail('初见 3/3','打开灯塔来信');
  }
  if(p.chapter<7){
    const text=p.chapter===1?'在花丛找'+(p.route?'麦麦':'福宝')+'三次':
      p.chapter===2?(p.route?'把球抛给它，叼回线头':'让它闻闻，找帆上的木扣'):bookOne[p.chapter];
    return mail('灯塔 · '+(p.chapter+1)+'/7',text);
  }
  if(b.path.length<6){
    const task=duty(s);
    return mail('小满 · '+(b.path.length+1)+'/6',task?'继续 · '+task.label:bookTwo[b.path.length],'keeper');
  }
  if(b.stamp!==s.day)return cue('今日巡湾','和伙伴一起走栈桥','pier:daily');
  if(!page(s).done)return mail('明信片','看看今天的来信','post');
  if(starCount(b)<12)return cue('星星 '+starCount(b)+'/12','挑一关，带一颗星回来','bayMap');
  return cue('游乐场','和小狗挑战今日三项赛','rail:cup','#railStop');
}
export function sceneGoal(s,ctx={}){
  const {zone,activity,skip=false}=ctx;
  if(ctx.blocked)return null;
  if(!zone){
    if(ctx.digging)return cue('寻宝','跟着小狗，看它挖出什么');
    return townGoal(s,skip);
  }
  if(ctx.next)return null; // Existing reply/return button owns the next step.
  if(zone==='park')return activity==='busy'?null:activity==='jump'?cue('跨栏','栏杆快到脚边时点屏幕','race',nav('race')):
    cue('跨栏','开跑，遇到栏杆点跳跃','race',nav('race'));
  if(zone==='coast')return activity==='dig'?cue('挖沙','等小狗把宝物叼回来'):
    cue('海边','点发光的沙堆，或点「挖沙」','seek',nav('seek'));
  if(zone!=='home')return null;
  if(activity==='busy')return null;
  if(activity==='party')return cue('生日会','点蛋糕，一起吹蜡烛');
  if(activity==='sleep')return cue('小睡','等小狗睡醒');
  if(activity==='aim')return cue('抛球','点一下地毯，选球的落点');
  if(activity==='fetch')return cue('接球','等小狗叼球回来');
  if(activity?.startsWith('paw:'))return cue('击掌 '+activity.slice(4)+'/3','点发光的小爪子');
  const q=page(s),task=duty(s);
  const event=task?.event||(!q.ready&&(!q.after||s.story.bay.path.length===6)&&q.event);
  if(inRoom.includes(event)){
    if(event==='paw')return cue('击掌','点这里让小狗抬爪','five');
    if(event==='ball')return cue('玩球','点「玩球」，再点地毯','toy',nav('toy'));
    return cue('陪伴','点「小睡」，陪它睡一会','nap',nav('nap'));
  }
  if(!skip&&beginning(s)&&discovered(s)){
    if(touched(s))return cue('初见 3/3','收到灯塔来信，去拆信','story');
    return cue('初见 2/3','摸摸头，或点「摸摸」','stroke',nav('stroke'));
  }
  if(!touched(s))return cue('陪伴','按住小狗，试着轻轻摸它','stroke',nav('stroke'));
  return null;
}

const prefs='tail-town.guide.v1';
export function guideSettings(slot){
  let folded=false,skip=false;
  try{const raw=JSON.parse(slot?.getItem(prefs)||'{}');folded=raw?.folded===true;skip=raw?.skip===true;}catch{}
  function save(){try{slot?.setItem(prefs,JSON.stringify({folded,skip}));}catch{}}
  return {get folded(){return folded;},get skip(){return skip;},
    fold(value){folded=!!value;save();},startStory(){if(!skip){skip=true;save();}}};
}
const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
export function guidePage(s,skip){
  const next=townGoal(s,skip);
  const row=(action,icon,title,detail,primary='')=>'<button class="row '+primary+'" data-action="tour:'+action+'"><canvas data-icon="'+icon+'"></canvas><span><b>'+escape(title)+'</b><small>'+escape(detail)+'</small></span><i>›</i></button>';
  return '<div class="guidePage">'+row('next','paw',next.stage,next.text,'primary')+
    row('lead','hana','让小狗带路','跟着脚印，等它回头再点它')+
    row('wind','keepsake-boat','风信邮局 · '+s.story.wind.path.length+'/4',s.story.wind.path.length===4?'读豆包的回信，重走邮路':'追上红风筝，找小邮差')+
    row('trail','keepsake-bell','回声小径 · '+s.story.echo.path.length+'/6',echoReady(s.story)?'它闻到线索了，去看看':'翻看小狗捡回来的东西')+
    (beginning(s)&&!skip?row('story','keepsake-boat','直接开始故事','打开灯塔来信，跳过初见指引'):
      row('story','keepsake-boat','继续故事','读右上角的信，做完任务再拆信'))+
    row('sniff','shovel','找宝藏','点地面走路，点「闻闻」追踪气味')+
    row('room','home','回家陪它','摸摸头、抛球，饿了点饭碗')+
    row('bayMap','keepsake-bell','双犬栈桥','踩住机关，让两只狗各到同色旗')+
    row('play','ball','游乐场','跑步、接飞盘、赶羊，选一项开玩')+
    row('friends','puff','认识邻居','选一位朋友，去拜访或送礼')+
    row('letters','diary','写日记','给今天的小狗留一句话')+'</div>';
}

// The subtitle is textContent only. Highlight the actual control, which can
// be re-created in-place by the room toolbar after an action.
export function guideBar(root,settings){
  const go=root.querySelector('[data-action="followGuide"]'),fold=root.querySelector('[data-action="foldGuide"]');
  const label=go.querySelector('span'),stage=go.querySelector('small');
  let marked=null;
  return function show(goal){
    const target=goal?.target&&!settings.folded?document.querySelector(goal.target):null;
    if(target!==marked){
      marked?.classList.remove('guided');target?.classList.add('guided');marked=target;
    }
    const hidden=!goal;if(root.hidden!==hidden)root.hidden=hidden;
    if(!goal)return;
    const compact=settings.folded;
    if(root.classList.contains('compact')!==compact){
      root.classList.toggle('compact',compact);
      fold.setAttribute('aria-expanded',String(!compact));
      fold.setAttribute('aria-label',compact?'展开下一步':'收起指引');
    }
    if(label.textContent!==goal.text)label.textContent=goal.text;
    if(stage.textContent!==goal.stage)stage.textContent=goal.stage;
    if(go.disabled!==!goal.action)go.disabled=!goal.action;
  };
}
