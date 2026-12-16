import {hills} from './town-wind.js?v=wind41';
import {waymark,postPage,paintPost} from './town-wind-ui.js?v=wind41';
import {sites,scentSide} from './town-scent-path.js?v=wind41';
import {sceneFor,activity,mountActivity} from './town-encounter.js?v=wind42';
import {leadWalk,asidePoint,postalPartner} from './town-lead.js?v=wind41';
import {drawLead} from './town-lead-art.js?v=wind41';
import {trailPage,paintTrail} from './town-echo-ui.js?v=wind41';
import {railway} from './town-rail-ui.js?v=coast30';
import {lettersUI} from './town-letters-ui.js?v=ink15';
import {journal,localDay} from './town-journal.js?v=safe20';
import {dailyVault,nativeCheckpoint} from './town-vault.js?v=wind41';
import {socialUI} from './town-social.js?v=mail19';
import {shareNativeFile} from './town-native-auth.js?v=ink15';

import {STORAGE_KEY} from './care.js?v=match-1';
import {readLife,lifeView} from './hana-life.js?v=match-1';
import {beds,spots,friends,houses,slots,W,H,free,distance,route,spawn} from './town-world.js?v=release10';
import {key,readTown,today,act,stage,names,activeSpots,wish,decor} from './town-state.js?v=wind41';
import {painter,darkness} from './town-art.js?v=wind41';
import {panel,icons,icon,atlas} from './town-ui.js?v=wind41';
import {forecast,seasons,invitation,parseInvitation,stamps} from './town-life.js?v=snout14';
import {album,detail,renderCard,downloadCard} from './town-album.js?v=wind41';
import {memoryKey} from './town-bond.js?v=snout14';
import {editor,portrait} from './town-portrait.js?v=snout14';
import {places} from './town-places.js?v=wind41';
import {bindHouseholdMeals} from './household-meals.js?v=mobile1';
import {accounts} from './town-accounts.js?v=wind41';
import {localProfile,activeKey} from './town-session.js?v=wind41';
import {initInstall,installPanel} from './town-install.js?v=wind43';
import {hiding} from './town-hide.js?v=wind41';
import {feedback,privacy} from './town-feedback.js?v=whistle26';

import {lights} from './town-lights.js?v=hearth12';
import {mission,duty,keeperSpot} from './town-bay.js?v=tide33';
import {keeper} from './town-homecoming-art.js?v=tide33';
import {pierMarkup,mountPier} from './town-pier-ui.js?v=guide35';
import {guideSettings,guideBar,guidePage,townGoal,sceneGoal} from './town-guide.js?v=wind41';
import {page} from './town-story.js?v=wind41';
import {letterPage,paintLetter,drawMail} from './town-letters.js?v=wind41';
import {porch} from './town-porch.js?v=run28';
import {parseInterior,shareInterior} from './town-furnish.js?v=snout14';
import {markName} from './town-post.js?v=snout14';
import {growing} from './town-grow-ui.js?v=ink15';
import {parseNose,partners} from './town-days.js?v=snout14';
import {parseTeam} from './town-growing.js?v=snout14';
const $=sel=>document.querySelector(sel);
const canvas=$('#world'), targets=$('#targets'), dialog=$('dialog'), body=$('#content'), draw=painter(canvas);
const clamp=(x,lo,hi)=>Math.min(hi,Math.max(lo,x));
const {round,abs,hypot}=Math;
const keys=new Set(),cam={x:0,y:0};
let account,vault;
const slot=localProfile(()=>account?.queue());
const tips=guideSettings(slot),showTip=guideBar($('#townGuide'),tips);
const checkpoint=slot&&window.__TAIL_TOWN_NATIVE__===true&&globalThis.indexedDB?nativeCheckpoint(slot):null;
if(checkpoint)await checkpoint.recover();
let persist=!!slot,lastRaw=null,state=readTown(null,Date.now());
function refresh(){
  if(!persist)return;
  try{
    const raw=slot.getItem(key);
    if(raw!==lastRaw){state=readTown(JSON.parse(raw),Date.now());lastRaw=raw;}
  }catch{persist=false;}
}
refresh();
const hero={id:'hana',...state.pos,dir:'down',pose:'idle'};
const npcs=friends.map((friend,i)=>({...friend,friend,dir:'down',pose:'idle',path:[],roam:12+i}));
// Short, predictable circuits keep each neighbour near their own landmark.
const walks=[
  [{x:306,y:285},{x:279,y:285}],
  [{x:77,y:304},{x:88,y:339}],
  [{x:665,y:412},{x:674,y:363}]
];
for(const p of npcs)if(state.buddy===p.id){
  const near=route(hero,p.friend)[0];
  if(near){
    const r=Math.min(1,32/distance(hero,near));
    p.x=hero.x+(near.x-hero.x)*r;p.y=hero.y+(near.y-hero.y)*r;
  }
}
let path=[],goal=null,action=null,fx=[],editing='',mode='',index=0,toastTimer,stick=null,t=0;
let game=null;
let climate=forecast(new Date()),preview=-1,letter=parseInvitation(location.hash,decor),visiting=false,company=null;
const args=new URLSearchParams(location.search);
const teamInvite=parseTeam(location.hash),noseInvite=parseNose(location.hash);
const dashboard=window.parent!==window&&args.get('home')==='feeder';
const {signal,toggle,controls}=feedback();
const hide=hiding({get:()=>state,change,signal,toast});
const inside=places({get:()=>state,interior:()=>visiting?guestRoom:state.interior,change,toast,popup,homeGift,close,visiting:()=>visiting,storage:slot,signal});
const nativeApp=window.__TAIL_TOWN_NATIVE__===true;
const siteBase=nativeApp?'https://citrus-13.github.io/dog-afternoon/town.html':location.href;
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const rail=railway({get:()=>state,sky:()=>({climate,night}),change,popup,body,close,signal,travel:clickAction,reduced,icon});
const growth=growing({get:()=>state,weather:()=>climate,editDog,change,popup,body,signal,reduce:reduced,siteBase,icon,
  shareButtons:navigator.share||nativeApp?'<button class="row" data-action="sendInvite">'+icon('paw')+'分享给朋友</button>':''});
const session=()=>account?.session()||null;
let diaryRefresh;
const diary=journal({slot,get:()=>state,session,changed:refreshPage=>{
  vault?.queue();
  // A deliberate diary edit merits a full checkpoint before the phone sleeps.
  // Cloud pulls may update many days and still use the batched timer.
  if(!refreshPage){vault?.save().catch(()=>{});return;}
  clearTimeout(diaryRefresh);diaryRefresh=setTimeout(()=>letters.refresh(),250);
}});
vault=dailyVault(slot,diary,checkpoint);
const letters=lettersUI({get:()=>state,popup,body,toast,...diary,signal,async download(){
  const text=diary.exportText(),filename='尾巴镇日记-'+localDay()+'.json';
  if(nativeApp){await shareNativeFile({filename,text});return '请在系统菜单中选择保存位置';}
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([text],{type:'application/json'}));a.download=filename;
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000);
}});
const social=socialUI({get:()=>state,popup:(title,html)=>popup(title,html,true),body,toast,session,signal,
  waitForSession:()=>account?.waitForSession(),account:()=>account?.open(),
  visit(dog){
    if(visiting||dashboard)return;
    if(inside.live())inside.enter('');
    change('visitor',{pet:dog});company=null;close();hud();happy();toast(dog.name+'来找你玩啦');
  },
  play:(dog,won)=>growth.catchTogether(dog,async()=>{close();happy();await won();})});
let guestRoom=null;
const porchUI=porch({get:()=>state,change,popup,body,close,toast,enter,inside,visiting:()=>visiting?letter:null,
  visit:incoming=>{letter=incoming;acceptLetter();},share:showShare,icon,signal,reduce:reduced.matches});
let pierPlay=null,paper=null,bookTime=0,lightTurn=0;
const glow=lights({root:$('#lights'),get:()=>state,signal,finish(){
  const ok=change('lights',{turn:lightTurn,count:3});
  lightTurn=state.story.games;
  if(ok)signal('found');
  const q=page(state);
  $('#lights .lightsHome').textContent=rail.returning()?'回车站':state.story.bay.reply?'读小满的回信':q.ready&&q.event==='lights'?(q.after?'看明信片':'继续拆信'):'回到小镇';
},exit:win=>{
  const q=page(state);
  leaveLights();
  if(win&&rail.returning())rail.open(rail.returning());
  else if(win&&state.story.bay.reply)readLetter('keeper');
  else if(win&&q.ready&&q.event==='lights')readLetter(q.after?'post':'story');
}});
function leaveLights(){
  glow.leave();document.body.classList.remove('lighting');
  $('#toast').classList.remove('show');hud();
}
function playLights(){
  if(visiting||dashboard){toast('回自己的小镇再出发吧');return;}
  stop();release();close();lightTurn=state.story.games;
  $('#toast').classList.remove('show');document.body.classList.add('lighting');glow.enter();hud();
}
let echoCard=null,windCard=null,fieldPlay=null,paintedAt=0;
const realGoal=()=>townGoal(state,tips.skip);
const walksAllowed=()=>!visiting&&!dashboard&&window.top===window&&!game&&!editing&&!hide.live()&&!glow.live()&&!inside.live();
const trail=leadWalk({hero,get:()=>state,main:realGoal,walk:advance,change,signal,notify:toast,quiet:()=>reduced.matches,
  encounter:playField,
  arrive(task){
    syncPosition();
    if(task.action.startsWith('pier:'))clickAction(task.action);
    else playErrand(task.action,task.guest?keeper:null);
  }
});
function playField(i,receipt=null){
  if(!walksAllowed())return;
  const wind=i>=6,n=wind?i-6:i,replay=!receipt;
  const w=wind?state.story.wind:state.story.echo;
  if(replay&&n>=w.path.length)return;
  const scene=sceneFor(i,state,signal,reduced.matches),card=activity(i,replay);
  popup(card.title,card.body);
  mode='field';
  fieldPlay=mountActivity(body,scene,()=>{
    if(replay)return true;
    const ok=change(wind?'windFind':'echoFind',{...receipt,index:i,side:scentSide(receipt.path)});
    if(ok)happy();
    return !!ok;
  },ok=>{
    if(!ok){close();toast('进度已更新，请重新出发');return;}
    (wind?windPanel:trailPanel)(replay?String(n):'show');
  });
}
function windPanel(which='book'){
  const card=postPage(state,which);
  popup(card.title,card.body);
  mode='wind';windCard=card;
  paintPost(body,state,card.index,reduced.matches?0:t);
}
function windAction(id){
  if(!walksAllowed())return;
  const w=state.story.wind;
  if(id==='start'){
    if(w.path.length===4||w.step===3){windPanel(w.step?'show':'book');return;}
    stop();release();close();$('#toast').classList.remove('show');
    if(!trail.start('wind'))windPanel();
    return;
  }
  if(/^pick[01]$/.test(id)){
    if(!dialog.open||mode!=='wind'||!windCard?.receipt)return;
    const ok=change('windAnswer',{...windCard.receipt,choice:Number(id.at(-1))});
    if(ok){signal('paw');happy();}
    windPanel(ok?String(w.path.length-1):'book');return;
  }
  if(/^again[0-3]$/.test(id)){playField(6+Number(id.at(-1)));return;}
  windPanel(id);
}
function refreshPanel(){
  if(!dialog.open||!mode)return;
  if(mode==='trail')trailPanel();
  else if(mode==='wind')windPanel();
  else if(mode==='field')close();
  else show(mode,index);
}
function trailPanel(which='book'){
  const card=trailPage(state,realGoal(),which);
  popup(card.title,card.body);
  mode='trail';echoCard=card;
  paintTrail(body,card,state,reduced.matches?0:t);
}
function trailAction(id){
  if(!walksAllowed())return;
  const e=state.story.echo;
  if(/^again[0-5]$/.test(id)){playField(Number(id.at(-1)));return;}
  if(id==='start'||id==='main'||id==='direct'){
    stop();release();close();$('#toast').classList.remove('show');
    if(id==='direct'){clickAction(realGoal().action);return;}
    if(id==='start'&&e.step>=3){trailPanel('show');return;}
    if(!trail.start(id==='start'))trailPanel();
    return;
  }
  if(id==='pick0'||id==='pick1'||id==='keep'){
    if(!dialog.open||mode!=='trail'||!echoCard?.receipt)return;
    const keep=id==='keep';
    const ok=change(keep?'echoKeep':'echoAnswer',{...echoCard.receipt,choice:Number(id.at(-1))});
    if(ok){signal(keep?'pick':'paw');happy();}
    trailPanel(!ok||keep?'book':'show');return;
  }
  trailPanel(id);
}
function trailTip(){
  if(!walksAllowed()||dialog.open)return null;
  const hint=trail.tip();
  if(hint)return hint;
  const e=state.story.echo;
  const w=state.story.wind;
  if(!goal&&!action&&!path.length&&!stick&&!keys.size&&w.step&&(w.step===3||!state.story.ready&&!state.story.bay.reply&&!state.story.bay.draft)){
    return {stage:'风信邮局 · '+(w.path.length+1)+'/4',text:w.step===3?'看看小狗的发现':'接着去'+hills[w.path.length].name,action:'wind:start'};
  }
  if(!goal&&!action&&!path.length&&!stick&&!keys.size&&e.step){
    if(e.step>=3)return {stage:'回声小径',text:e.step===3?'看看小狗叼来了什么':'收好刚才的发现',action:'trail:start'};
    if(!state.story.ready&&!state.story.bay.reply&&!state.story.bay.draft)return {stage:'回声小径 · '+(e.path.length+1)+'/6',text:e.step===1?'接着跟小狗走':'继续 · '+sites[e.path.length].task,action:'trail:start'};
  }
  return null;
}
function currentTip(){
  return trailTip()||sceneGoal(state,{skip:tips.skip,blocked:visiting||dashboard||window.parent!==window||editing||game||hide.live()||glow.live(),
    zone:inside.where(),activity:inside.live()?inside.guideActivity():'',
    next:!$('#letterNext').hidden,digging:goal?.kind==='dig'||['sniff','dig'].includes(action?.pose)});
}
function openGuide(){
  if(!visiting&&!dashboard)popup('怎么玩',guidePage(state,tips.skip));
}
function followGuide(type,id){
  if(visiting||dashboard||game||editing||hide.live()||glow.live())return;
  if(type==='foldGuide'){tips.fold(!tips.folded);showTip(currentTip());return;}
  if(type==='guide'){openGuide();return;}
  if(type==='followGuide'){
    const a=currentTip()?.action;
    if(a&&!dialog.open)clickAction(a);
    return;
  }
  if(!dialog.open||!body.querySelector('.guidePage'))return;
  if(id==='wind'){
    if(inside.live())inside.enter('');
    close();storyHud();windPanel();return;
  }
  if(id==='trail'||id==='lead'){
    if(inside.live())inside.enter('');
    close();storyHud();trailAction(id==='lead'?'main':'book');return;
  }
  const a=id==='next'?townGoal(state,tips.skip).action:id==='play'?'rail:play':id;
  if(!['next','story','sniff','room','bayMap','play','friends','letters'].includes(id))return;
  if(inside.live())inside.enter('');
  close();storyHud();clickAction(a);
}
function storyHud(){
  const mail=$('#storyMail'),p=state.story,q=page(state);
  mail.hidden=visiting||dashboard;
  const train=$('#railStop');
  train.hidden=mail.hidden;rail.hud(train);
  const reply=p.bay.reply;
  mail.classList.toggle('unread',reply||p.ready||(!p.high&&p.chapter===0)||(q.after&&!q.done));
  const tag=mail.querySelector('span');
  tag.textContent=reply?'读回信':p.ready?'拆信':q.after?p.bay.path.length<6?'小满回家':'巡湾':!p.high?'灯塔来信':'故事';
  tag.hidden=!tag.textContent;
  drawMail(mail.querySelector('canvas'),reply||p.ready||q.done);
  const next=$('#letterNext');
  const here=hide.live()?q.event==='found':inside.live()&&
    ({coast:['shore'],home:['paw','ball','nap'],park:['race']}[inside.where()]||[]).includes(q.event);
  const back=rail.returning();
  next.dataset.action=back?'rail:'+back:'story';
  if(back&&!visiting&&!dashboard&&(hide.live()||inside.live())){
    next.hidden=false;next.textContent='回车站 ›';return;
  }
  if(!visiting&&!dashboard&&reply&&(hide.live()||inside.live())){
    next.hidden=false;next.dataset.action='keeper';next.textContent='读回信 ›';return;
  }
  if(!back&&q.after)next.dataset.action='post';
  next.hidden=visiting||dashboard||!q.ready||!here;
  next.textContent=q.after?'看明信片':'拆信 ›';
}
const storySky=()=>({season:climate.season,night,reduced:reduced.matches});
function playPier(id){
  if(visiting||dashboard)return;
  const m=mission(state,/^\d+$/.test(id)?'practice':id,Number(id));
  if(!m){readLetter();return;}
  if(inside.live())inside.enter('');
  if(hide.live())hide.exit();
  if(glow.live())leaveLights();
  $('#toast').classList.remove('show');
  popup((m.kind==='daily'?'巡湾 · ':'')+m.board.name,pierMarkup(m));
  pierPlay=mountPier(body,m,{get:()=>state,change,sky:storySky,signal,reduced:reduced.matches});
}
function readLetter(view='story',which=0){
  if(visiting||dashboard){toast('回自己的小镇再拆信吧');return;}
  if(inside.live())inside.enter('');
  if(hide.live())hide.exit();
  if(glow.live())leaveLights();
  $('#toast').classList.remove('show');
  if(view==='story'&&state.story.chapter===0)tips.startStory();
  const data=letterPage(state,view,which);
  popup(data.title,data.body);
  paper={...data,canvas:$('#postcard'),step:state.story.chapter};
  mode='story';
  paintLetter(paper.canvas,state,paper,t,storySky());
}
function advanceBook(type,id){
  const n=Number(id),p=state.story;
  if(visiting||dashboard)return;
  if(['story','archive','memory','ending','stamp','branch','lit','keeper','keepsake','souvenir','post','bayMap'].includes(type)){
    readLetter(type,n);return;
  }
  if(mode!=='story'||paper?.step!==p.chapter){readLetter();return;}
  if(type==='keeperVisit'&&p.bay.endings.some(Boolean)){enter('home',keeper);return;}
  if(type==='bayAgain'||type==='bayPlan'||type==='bayNext'){
    const task=duty(state,n);
    if(!paper.receipt||!change(type,{...paper.receipt,choice:n})||type!=='bayPlan'||!task){readLetter('keeper');return;}
    if(task.action==='pier')playPier('keeper');else playErrand(task.action,keeper);
    return;
  }
  if(type==='storySprint'){
    rail.open('sprint');
    const back=body.querySelector('.rtBack');
    if(back){back.removeAttribute('data-rail');back.dataset.action='story';back.textContent='‹ 回到故事';}
    return;
  }
  if(type==='restLights'){
    if(change(type,{chapter:p.chapter,resting:n===1}))signal('pick');
    readLetter('archive');return;
  }
  if(type==='storyTurn'||type==='otherRoute'){
    if(change(type,{chapter:p.chapter,route:n}))signal('pick');
    readLetter();return;
  }
  const q=page(state);
  if(q.ready||!q.action){readLetter();return;}
  playErrand(q.action);
}
function playErrand(a,guest){
  if(a==='toyRun'||a==='fiveRun'||a==='napRun'){
    enter('home',guest);
    inside.perform(a==='toyRun'?'toy':a==='fiveRun'?'five':'nap');
    if(a==='fiveRun')toast('碰一碰亮起来的小爪子');
  }else if(a==='park'&&guest)enter('park',guest);
  else clickAction(a);
}

let paired=false,allowed=false;
const feeder=bindHouseholdMeals({panel:$('#paired'),button:$('#real'),status:$('#report'),requireReady:true,
  onBowl:()=>toast('家庭面板收到出粮报告'),
  onLink:(linked,ready)=>{paired=linked;allowed=ready;deviceInfo();}});
function deviceInfo(){
  const info=$('#feedInfo');
  info.textContent=paired?(allowed?'已连接 · 申请后请在家庭面板确认':'已配对 · 暂不可出粮，请检查家庭面板'):
    '未连接 · 普通游戏只提供虚拟狗粮。请在 Home Assistant 家庭面板里配对设备。';
  if(!paired){
    const a=document.createElement('a');a.textContent='查看接入说明';a.target='_blank';a.rel='noopener noreferrer';
    a.href='https://github.com/citrus-13/dog-afternoon/tree/main/home-assistant';info.append(a);
  }
}
let night=0,stamp='',lastSecond=0,zoomX,zoomY,lastMove=0;
const first=!lastRaw;
icons(document);
function toast(text,ms=2200){
  clearTimeout(toastTimer);
  $('#toast').textContent=text;
  $('#toast').classList.add('show');
  toastTimer=setTimeout(()=>$('#toast').classList.remove('show'),ms);
}
function hud(){
  storyHud();
  $('#wallet b').textContent=state.bones;
  $('#dot').hidden=Object.keys(state.done).length===4;
  $('#avatar span').textContent=state.life.memoryId||state.life.pet.name!=='哈娜'?state.life.pet.name:'选狗 · 起名';
  $('#avatar').title=state.life.pet.name+' · 名字与外形';
  portrait($('#avatar canvas'),{...state.life.pet,crown:state.life.crown},state.scarf);
  $('#clock b').textContent=seasons[climate.season]+' · '+climate.weather;
  $('#visitBar').hidden=!visiting&&!state.life.guest;
  $('#visitBar').textContent=visiting?'在'+letter.dog.name+'家':(state.life.guest?.name||'')+'来啦';
}
function save(){
  state.pos={x:round(hero.x),y:round(hero.y)};
  hud();
  if(!persist)return;
  try{
    if((localStorage.getItem(activeKey)||'')!==slot.id)return;
    const raw=JSON.stringify(state);
    if(raw!==lastRaw){
      slot.setItem(key,raw);
      if(slot.getItem(key)!==raw)throw Error('Storage write failed');
      checkpoint?.stage(lastRaw,raw);
      lastRaw=raw;
    }
  }catch{persist=false;toast('无法保存，进度只在本次游玩有效',5000);}
}
function syncPosition(){refresh();save();}
function change(type,params={}){
  refresh();
  const steps=friends.map(f=>state.neighbors[f.id].step);
  const result=act(state,{type,...params,away:visiting||dashboard},Date.now());
  if(result){
    save();signal(type);
    const changed=friends.filter((f,i)=>steps[i]!==state.neighbors[f.id].step);
    if(changed.length){
      const note=changed.map(f=>f.name+' '+state.neighbors[f.id].step+'/2').join(' · ');
      setTimeout(()=>{if(!dialog.open&&!visiting)toast(note+' · 到朋友里接着聊',3000);},1000);
    }
  }
  return result;
}
function homeGift(){
  refresh();
  if(!state.done.room){
    // Reading the daily stamp must not age and re-save the dog on every page view.
    let stamps;
    try{
      const dog=JSON.parse(slot?.getItem(STORAGE_KEY)||'null')?.dogs?.[state.life.pet.colors?'town_pet':'sheepdog'];
      if(dog?.life)stamps=lifeView(readLife(dog.life,Date.now()),dog.affection).stamps;
    }catch{}
    if(stamps?.some(Boolean)){
      const bonus=change('room');
      if(bonus)toast('陪伴'+state.life.pet.name+'  ·  饼干 +'+bonus);
    }
  }
  hud();
}
function updateClock(now){
  const date=new Date(now),text=[date.getHours(),date.getMinutes()].map(n=>String(n).padStart(2,'0')).join('∶');
  if(text!==stamp){
    const light=darkness(date),next=forecast(date,preview);
    if(light!==night||next.season!==climate.season||next.weather!==climate.weather)backdropDirty=true;
    stamp=text;night=light;
    climate=next;hud();
    $('#sky').innerHTML=icon(night>.45?'moon':'sun');icons($('#sky'));
    $('time').textContent=text;
    if(forecast(date).rain){
      for(const [i,p] of state.plots.entries())if(p&&!p.watered&&p.ready>now)change('water',{i});
    }
  }
  if(today(now)>state.day){
    refresh();state=readTown(state,now);save();homeGift();
    refreshPanel();
  }
  if(dialog.open&&mode==='bed'&&$('#seconds')){
    const left=Math.ceil(((state.plots[index]?.ready??0)-now)/1000);
    if(left>0)$('#seconds').textContent=left;
    else show('bed',index);
  }
}
let backdropDirty=true;
function resize(){
  backdropDirty=true;
  if(inside.live())inside.size();
  if(hide.live())hide.resize();
  if(glow.live())glow.resize();
  const {innerWidth:w,innerHeight:h}=window;
  const scale=Math.max(w/772,h/581,Math.min(w/242,h/320));
  canvas.width=round(w/scale);canvas.height=round(h/scale);
  zoomX=w/canvas.width;zoomY=h/canvas.height;
  followCamera(true);
}
function followCamera(snap=false,dt=.016){
  const center=editing?{x:365,y:300}:hero;
  for(const [k,size,world,d] of [['x',canvas.width,W,.5],['y',canvas.height,H,.55]]){
    const goal=clamp(round(center[k]-size*d),0,world-size);
    const diff=goal-cam[k];
    cam[k]=snap||Math.abs(diff)<5?goal:round(cam[k]+diff*(1-Math.exp(-dt*12)));
  }
}

function float(id,a=hero,dx=0,dy=-24,life=.95,offset=0){
  fx.push({id,x:a.x,y:a.y-27,dx,dy,start:t+offset,life});
}
function burst(id,p){
  for(let i=0;i<8;i++)float(id,{x:p.x,y:p.y+18},Math.sin(i*9)*15,7-i%3*3,.42,i*.055);
}
function happy(a=hero){
  a.dir='down';a.cheer=t+1.3;
  float('heart',a,-6);float('heart',a,8,-17,.95,.15);
}
function direction(a,dx,dy){
  if(hypot(dx,dy)>.01)a.dir=abs(dx)>abs(dy)?(dx<0?'left':'right'):(dy<0?'up':'down');
}
function release(){
  fieldPlay?.cancel();inside.clearContact();
  stick=null;keys.clear();$('#pad').hidden=true;
}
function stop(){
  trail.cancel();hero.scent=null;
  goal=action=null;path=[];hero.pose='idle';
}
function leavePanel(inSocial=false){
  fieldPlay?.leave();fieldPlay=null;
  windCard=echoCard=null;trail.resetIdle();
  pierPlay=null;rail.leave();growth.leave();letters.leave();if(!inSocial)social.leave();
}
function close(){leavePanel();if(dialog.open)dialog.close();mode='';$('#machine').hidden=true;}
function popup(title,html,inSocial=false){
  leavePanel(inSocial);stop();release();mode='';$('#machine').hidden=true;
  $('#heading').textContent=title;body.innerHTML=html;icons(body);
  for(const node of body.querySelectorAll('[data-card]'))renderCard(node,node.dataset.card,state.life.cards[node.dataset.card]);
  for(const canvas of body.querySelectorAll('canvas[data-icon="hana"],canvas[data-icon^="wear-"]')){
    portrait(canvas,state.life.pet,canvas.dataset.icon.split('-')[1]||state.scarf);
  }
  body.scrollTop=0;
  if(!dialog.open)dialog.showModal();
}
function show(kind,i=0){
  if(kind==='story'){readLetter();return;}
  if(visiting&&(kind==='shop'||kind==='yard')){
    close();toast('回自己的小镇再布置小院吧');return;
  }
  const [title,html]=panel(kind,state,i,Date.now(),persist);
  popup(title,html);
  mode=kind;index=i;
  if(kind==='map')atlas($('#atlas'),state,hero,npcs);
}
function arrange(id){
  editing=id;stop();close();release();
  $('#outdoor').hidden=!!id;$('#cancel').hidden=!id;
  $('#cancel').textContent='结束布置';
  $('#hud').hidden=!!id;
  if(id)toast(id==='clear'?'点一个摆件收起来':'点 ＋ 放下'+names[id],3600);
  else $('#toast').classList.remove('show');
}
// A fetch round starts at the player's feet. The ball can fly over a fence,
// but the dog must actually run through the gate, pick it up and return.
function playBall(i){
  if(!npcs[i]){show('friends');return;}
  close();stop();release();
  const dog=npcs[i];
  dog.path=[];hero.dir=dog.x<hero.x?'left':'right';
  game={dog,phase:'aim',ball:{x:hero.x,y:hero.y,z:13}};
  $('#cancel').hidden=false;$('#cancel').textContent='结束玩球';
  $('#outdoor').hidden=$('#hud').hidden=true;
  toast('点空地，把球抛给'+dog.name,4500);
}
function endBall(){
  if(!game)return;
  game.dog.path=[];game=null;release();
  $('#cancel').hidden=true;$('#outdoor').hidden=$('#hud').hidden=false;
  $('#toast').classList.remove('show');
}
function throwBall(pos){
  const {dog}=game;
  const dest=route(hero,pos).at(-1);
  if(!dest||distance(dest,hero)<26||distance(dest,pos)>13){toast('往远一点的空地抛');return;}
  const path=route(dog,dest);
  if(!path.length||distance(path.at(-1),dest)>8){toast('换个方向试试');return;}
  $('#toast').classList.remove('show');
  direction(hero,dest.x-hero.x,dest.y-hero.y);
  Object.assign(game,{dest,phase:'chase',start:t,duration:Math.min(.96,.38+distance(hero,dest)/350)});
  dog.path=path;
}
function fetchFrame(dt){
  const {ball,dog,phase,dest,start,duration}=game;
  if(phase==='aim'){
    direction(dog,hero.x-dog.x,hero.y-dog.y);
    dog.pose='happy';ball.z=16+Math.sin(t*5);return;
  }
  if(phase==='chase'){
    const f=clamp((t-start)/duration,0,1);
    ball.x=hero.x+(dest.x-hero.x)*f;ball.y=hero.y+(dest.y-hero.y)*f;
    ball.z=6+(1-f)*10+Math.sin(f*Math.PI)*37;
    if(t-start>.14)advance(dog,dog.path,dt*128);
    dog.pose=dog.path.length?'walk':'sniff';
    if(f===1&&!dog.path.length){
      game.phase='return';game.start=t;
      dog.path=route(dog,hero);
    }
  }else{
    const d=distance(dog,hero);
    dog.pose=t-start<.34?'sniff':'walk';
    if(d>29&&dog.pose==='walk')advance(dog,dog.path,dt*115);
    ball.x=dog.x+(dog.dir==='left'?-12:dog.dir==='right'?12:0);ball.y=dog.y;ball.z=12;
    direction(hero,dog.x-hero.x,dog.y-hero.y);
    if((d<=29||!dog.path.length)&&t-start>.35){
      const earned=change('fetch',{id:dog.id});
      endBall();happy();happy(dog);float('ball',dog);
      toast(dog.name+'把球叼回来了'+(earned?'  ·  饼干 +3':''));
    }
  }
}
function go(pos,kind='ground',i=0){
  close();stop();release();
  path=route(hero,pos);goal={kind,i};
  if(kind==='dig')goal.turn=state.dug;
  if(!path.length)arrive();
}
function arrive(){
  const {kind,i,turn}=goal;goal=null;hero.pose='idle';syncPosition();
  switch(kind){
    case 'dig':
      if(!activeSpots(state).includes(i)||distance(hero,spots[i])>24)return;
      hero.dir='right';action={pose:'dig',start:t,length:.78,i,turn};
      burst('soil',spots[i]);break;
    case 'home':enter('home');break;
    case 'shop':show('shop');break;
    case 'friend':{
      const a=npcs[i];
      if(distance(hero,a)>51){toast('再靠近一点吧');break;}
      direction(hero,a.x-hero.x,a.y-hero.y);direction(a,hero.x-a.x,hero.y-a.y);
      show('friend',i);break;
    }
    case 'bed':
      if(stage(state.plots[i],Date.now())===2)harvest(i);
      else show('bed',i);
      break;
    case 'farm':hero.dir='up';toast('点菜地播种、浇水或收获');break;
    case 'yard':arrange(i);break;
  }
}
function visit(i){
  const p=npcs[i];
  if(distance(hero,p)<=46){show('friend',i);return;}
  const approach=[-1,1].map(k=>({x:p.x+29*k,y:p.y+3})).filter(free)
    .sort((a,b)=>distance(hero,a)-distance(hero,b))[0]??p;
  go(approach,'friend',i);
}
function harvest(i){
  const id=change('pick',{i});
  close();
  if(id){
    float(id);happy();
    const f=friends.find(f=>wish(state,f)===id&&!state.given[f.id]);
    toast(names[id]+' +1'+(f?'  ·  '+f.name+'想要':''));
  }
}
function sniff(){
  close();stop();release();hero.dir='right';
  const i=activeSpots(state).sort((a,b)=>distance(hero,spots[a])-distance(hero,spots[b]))[0];
  action={pose:'sniff',length:.68,start:t,i};
  const p=spots[i],d=distance(p,hero)||1;
  for(let n=0;n<6;n++)float('star',{x:hero.x+(p.x-hero.x)*n*6/d,y:hero.y+17+(p.y-hero.y)*n*6/d},0,0,.7,n*.07);
}
function finish(a){
  action=null;
  if(a.pose==='sniff'){go(spots[a.i],'dig',a.i);return;}
  const before=state.bones;
  const lastGuideDay=state.story.guideDay;
  const button=!visiting&&state.story.chapter===2&&!state.story.route&&!state.story.ready;
  const id=change('dig',{i:a.i,turn:a.turn});
  if(id){
    float(id);happy();
    if(state.buddy)happy(npcs.find(p=>p.id===state.buddy));
    if(button&&id!=='button')float('button',hero,14,0,1.3,.24);
    const guided=lastGuideDay!==state.story.guideDay;
    if(guided)float('biscuit',hero,-16,-6,1.3,.32);
    const prefix=button&&id!=='button'?'帆上的木扣 · ':guided?'萤火相助 · ':'';
    toast(prefix+names[id]+' +1  ·  饼干 +'+(state.bones-before));
  }
}

function editDog(resume){
  if(visiting){toast('回自己的小镇再给小狗打扮吧');return;}
  const owner=memoryKey(state.life),old=JSON.stringify([state.life.pet,state.life.birthday]);
  popup('我的小狗','');
  editor(body,state,(pet,birthday)=>{
    refresh();
    if(JSON.stringify([state.life.pet,state.life.birthday])!==old||!change('editPet',{pet,birthday,owner})){
      close();toast('资料有变化，请重新打开');return;
    }
    if(resume)return resume();
    close();happy();toast(pet.name+'，我们去玩吧！');
  });
}
function clickAction(command){
  const [type,id]=command.split(':'),f=friends[index],i=index;
  refresh();
  if(type==='close'){close();return;}
  if(type==='wind'){windAction(id);return;}
  if(type==='trail'){trailAction(id);return;}
  if(type==='leadStep'){if(walksAllowed()&&!dialog.open)trail.step();return;}
  if(['guide','foldGuide','followGuide','tour'].includes(type)){followGuide(type,id);return;}
  if(type==='rail'){
    if(visiting||dashboard){toast('先回自己的小镇吧');return;}
    if(inside.live())inside.enter('');
    if(hide.live())hide.exit();
    if(glow.live())leaveLights();
    $('#toast').classList.remove('show');
    rail.open(id||rail.returning()||'trip');return;
  }
  if(type==='letters'||type==='mail'){
    if(visiting||dashboard){toast('先回自己的小镇吧');return;}
    if(type==='letters')letters.open();else social.open();
    return;
  }
  if(type==='pier'){playPier(id);return;}
  if(['story','storyGo','storyTurn','otherRoute','lit','keeper','keepsake','souvenir','keeperVisit','bayAgain','bayPlan','bayNext','post','bayMap','storySprint','archive','stamp','memory','ending','branch','restLights'].includes(type)){
    advanceBook(type,id);return;
  }
  if(['grow','pack','dailyPack','nose','year','ramble','albumScents'].includes(type)){
    if(visiting||dashboard){toast('回自己的小镇再出发吧');return;}
    if(['nose','year','ramble','albumScents'].includes(type))growth[type==='ramble'?'walk':type]();
    else if(type==='grow')growth.book();
    else if(type==='dailyPack')growth.board();
    else if(id!==undefined&&state.post[Number(id)])growth.team(state.post[Number(id)]);
    else growth.choose();
    return;
  }
  if(type==='glow'){if(inside.live())inside.enter('');playLights();return;}
  if(type==='hideExit'){hide.exit();$('#toast').classList.remove('show');return;}
  if(type==='scent'){hide.sniff();return;}
  if(!dashboard&&porchUI.handle(type,id)){
    if(type==='forgetPost')company=null;
    return;
  }
  if(inside.live()&&['hide','glow','friends','visit','callGuest'].includes(type))inside.enter('');
  if(inside.perform(type,id))return;
  switch(type){
    case 'close':close();break;
    case 'cancel':if(game)endBall();else arrange('');break;
    case 'map':case 'today':case 'friends':case 'bag':show(type);break;
    case 'account':if(!dashboard)account?.open();break;
    case 'privacy':popup('隐私与存档',privacy);break;
    case 'toggle':toggle(id);weatherPanel();body.querySelector('[data-action="toggle:'+id+'"]')?.focus();break;
    case 'hide':
      stop();release();close();hide.enter(id===undefined?friends.findIndex(p=>p.id===state.buddy):Number(id));storyHud();break;
    case 'install':if(nativeApp)account?.open();else if(!dashboard)installPanel(popup);break;
    case 'sendInvite':nativeShare();break;
    case 'pasteInvite':receiveInvite();break;
    case 'joinInvite':joinInvite();break;
    case 'yard':if(visiting)showShare();else show(type);break;
    case 'room':enter('home');break;
    case 'coast':case 'park':enter(type);break;
    case 'birthday':enter('home');inside.perform('party');break;
    case 'device':
      if(visiting)return;
      popup('家里的喂食器','');deviceInfo();$('#machine').hidden=false;break;
    case 'editor':editDog();break;
    case 'weather':weatherPanel();break;
    case 'album':popup('爪印相册',album(state));break;
    case 'card':popup(stamps[id][0],detail(id,state));break;
    case 'print':downloadCard(id,state);break;
    case 'crown':if(change('crown')){close();happy();}break;
    case 'season':preview=Number(id);climate=forecast(new Date(),preview);hud();close();
      toast(preview<0?'已跟随本机日期':'预览 · '+seasons[preview]+'季');break;
    case 'callGuest':
      popup('请谁来串门？','<div class="grid">'+friends.map((f,i)=>'<button class="tile" data-action="host:'+i+'">'+icon(f.id)+f.name+'</button>').join('')+'</div>'+
        (state.life.guest?'<button class="row" data-action="host:guest">邀请'+state.life.guest.name+'</button>':''));break;
    case 'host':enter('home',id==='guest'?state.life.guest:friends[Number(id)]);break;
    case 'share':if(visiting)porchUI.handle('postcard');else showShare();break;
    case 'copy':copyLink();break;
    case 'accept':acceptLetter();break;
    case 'leave':leaveVisit();break;
    case 'removeGuest':change('visitor',{pet:null});company=null;close();break;
    case 'pet':enter('home');inside.perform('stroke');break;
    case 'wear':
      if(change('wear',{id})){close();happy();float('bow');}
      break;
    case 'fetch':playBall(mode==='friend'?i:friends.findIndex(f=>f.id===state.buddy));break;
    case 'sniff':sniff();break;
    case 'farm':go({x:396,y:321},'farm');break;
    case 'market':go({x:546,y:264},'shop');break;
    case 'visit':visit(Number(id));break;
    case 'pick':harvest(i);break;
    case 'plant':
      if(change('plant',{id,i})){
        const wet=forecast(new Date()).rain;
        if(wet)change('water',{i});
        close();float(id,beds[i]);toast('种下了'+names[id]+(wet?'，雨水浇好了':'，再点一下浇水'));
      }
      else show('bed',i);
      break;
    case 'water':
      if(change('water',{i})){close();burst('water',beds[i]);toast('浇好啦，剩余时间减半');}
      else show('bed',i);
      break;
    case 'greet':
      if(change(type,{id:f.id})){happy(npcs[i]);happy();}
      show('friend',i);break;
    case 'gift':{
      const k=wish(state,f);
      if(change(type,{id:f.id,item:k,pal:{breed:f.id,name:f.name,scarf:f.id}})){float(k,npcs[i]);happy(npcs[i]);happy();}
      show('friend',i);break;
    }
    case 'walk':
      if(change(type,{id:f.id})){
        close();happy(npcs[i]);happy();npcs[i].path=[];
        toast(state.buddy?'和'+f.name+'一起去挖宝吧':'明天见，'+f.name);
      }
      break;
    case 'buy':case 'sell':
      if(visiting){close();return;}
      if(change(type,{id})&&type==='buy'){
        go(spawn,'yard',id);return;
      }
      show('shop');break;
    case 'arrange':if(visiting)showShare();else go(spawn,'yard',id);break;
  }
}
document.addEventListener('click',e=>{
  const button=e.target.closest('[data-action]');
  if(button)clickAction(button.dataset.action);
  if(e.target===dialog){
    const b=dialog.getBoundingClientRect();
    if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)close();
  }
});
dialog.addEventListener('cancel',()=>{leavePanel();mode='';});
dialog.addEventListener('close',()=>{if(!dialog.open&&body.querySelector('.studio'))body.replaceChildren();});

const hits=new Map();
function hotspots(){
  const active=new Set();
  function add(name,label,p,w,h,dy,fn){
    const x=(p.x-cam.x)*zoomX,y=(p.y+dy-cam.y)*zoomY;
    if(x<-100||y<-100||x>innerWidth+100||y>innerHeight+100)return;
    w=Math.max(w*zoomX,39);h=Math.max(h*zoomY,39);
    active.add(name);
    let b=hits.get(name);
    if(!b){
      b=document.createElement('button');b.dataset.id=name;
      b.addEventListener('click',e=>{if(e.detail===0)b.activate();});
      targets.append(b);hits.set(name,b);
    }
    b.activate=fn;
    if(b.getAttribute('aria-label')!==label)b.setAttribute('aria-label',label);
    const style='width:'+round(w)+'px;height:'+round(h)+'px;transform:translate('+round(x-w/2)+'px,'+round(y-h/2)+'px)';
    if(b.layout!==style){b.layout=style;b.style.cssText=style;}
  }
  if(game){
    // The entire playing field takes a throw, including the usual hot spots.
  }else if(editing){
    slots.forEach((p,i)=>add('slot'+i,'摆放点 '+(i+1),p,29,25,0,()=>{
      if(editing==='clear'&&!state.yard[i])return;
      const item=change('place',{id:editing==='clear'?null:editing,i});
      arrange('');
      if(item){float(item,p);toast(item==='bag'?'收好啦':'布置好啦');}
    }));
  }else{
    houses.forEach((p,i)=>add(p.id,i?'饼干铺':state.life.pet.name+'的家',p,72,61,-29,()=>go({x:p.x,y:p.y+18},p.id)));
    beds.forEach((p,i)=>{
      const plot=state.plots[i],ready=stage(plot,Date.now())===2;
      add('bed'+i,(!plot?'播种':(ready?'收获':'照料')+names[plot.id])+' '+(i+1),p,28,27,-6,()=>go({x:p.x,y:p.y+(i<3?-20:34)},'bed',i));
    });
    npcs.forEach((p,i)=>add(p.id,p.name,p,34,state.given[p.id]?32:59,state.given[p.id]?-15:-29,()=>visit(i)));
    for(const i of activeSpots(state))add('spot'+i,'挖宝 '+(i+1),spots[i],27,26,-6,()=>go(spots[i],'dig',i));
    if(!visiting&&state.story.endings)add('keeper','小满 · 守塔犬',keeperSpot(state.story.bay),31,33,-14,()=>readLetter('keeper'));
    if(company)add('visitor',company.pet.name+' · 做客',company,30,30,-15,()=>showShare());
    if(hero.scent)add('nose','闻见你 · '+hero.scent.name,hero,39,26,-52,()=>hero.scent?.known?growth.walk(hero.scent.who):growth.nose());
    const v=trail.view(),waiting=v?.phase==='invite'||v?.phase==='wait';
    add('hana',state.life.pet.name,hero,waiting?44:29,waiting?46:29,waiting?-12:-15,()=>waiting?trail.step():show('hana'));
    hits.get('hana')?.classList.toggle('leading',waiting);
    const partner=postalPartner(hero,v);
    if(waiting&&partner)add('courier','跟豆包一起走',partner,29,30,-12,()=>trail.step());
    if(waiting)add('trailCall','跟着小狗去'+v.site.name,hero,42,33,-47,()=>trail.step());
    if(!visiting&&!dashboard&&!v){
      const site=hills[Math.min(3,state.story.wind.path.length)];
      add('windPost','风信邮局 · '+site.name,site,38,38,-39,()=>windPanel());
    }
  }
  for(const [k,b] of hits)if(!active.has(k)){b.remove();hits.delete(k);}
}

function screenPos(e){
  return {x:cam.x+e.clientX/zoomX,y:cam.y+e.clientY/zoomY};
}
window.addEventListener('pointerdown',e=>{
  if(inside.live()||hide.live()||glow.live()||dialog.open||stick||e.button!==0||!(e.target===canvas||targets.contains(e.target)))return;
  const {clientX:x,clientY:y}=e;
  stick={x,y,px:x,py:y,id:e.pointerId,pos:screenPos(e),tap:e.target.activate};
  canvas.setPointerCapture(e.pointerId);
});
window.addEventListener('pointermove',e=>{
  if(!stick||stick.id!==e.pointerId||editing||game)return;
  const dx=e.clientX-stick.x,dy=e.clientY-stick.y,d=hypot(dx,dy);
  if(d<9&&!stick.drag)return;
  if(!stick.drag){
    stop();stick.drag=true;
    $('#pad').hidden=false;
    $('#pad').style.left=stick.x-45+'px';$('#pad').style.top=stick.y-45+'px';
  }
  stick.px=e.clientX;stick.py=e.clientY;
  const k=Math.min(1,30/(d||1));
  $('#pad i').style.transform='translate('+round(dx*k)+'px,'+round(dy*k)+'px)';
});
window.addEventListener('pointerup',e=>{
  if(!stick||stick.id!==e.pointerId)return;
  const {tap,drag,pos}=stick;stick=null;$('#pad').hidden=true;
  if(game){if(game.phase==='aim')throwBall(screenPos(e));return;}
  if(drag){syncPosition();return;}
  if(tap)tap();
  else if(!editing)go(pos);
});
window.addEventListener('pointercancel',e=>{if(stick?.id===e.pointerId)release();});
window.addEventListener('blur',release);
const arrows={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0],
  KeyW:[0,-1],KeyS:[0,1],KeyA:[-1,0],KeyD:[1,0]};
window.addEventListener('keydown',e=>{
  if(dialog.open)return;
  if(glow.live()){if(e.key==='Escape')leaveLights();return;}
  if(hide.live()){
    if(e.key==='Escape')clickAction('hideExit');
    if(['Digit1','Digit2','Digit3'].includes(e.code)&&!e.repeat)document.querySelectorAll('[data-bush]')[Number(e.key)-1]?.click();
    if(e.code==='Space'&&!e.repeat&&!e.target.closest('button')){e.preventDefault();hide.sniff();}
    return;
  }
  if(inside.live()){
    if(e.key==='Escape')inside.perform('exit');
    if(e.code==='Space'&&!e.repeat&&inside.where()==='park'){e.preventDefault();inside.perform('race');}
    return;
  }
  if(e.key==='Escape'){if(game)endBall();else if(editing)arrange('');else stop();return;}
  if(editing||game||e.ctrlKey||e.altKey||e.metaKey)return;
  if(arrows[e.code]){e.preventDefault();stop();keys.add(e.code);}
  if((e.code==='Space'||e.code==='KeyE')&&!e.repeat&&!e.target.closest('button,a')){
    e.preventDefault();
    if(trail.view()){trail.step();return;}
    let next=null,min=43;
    for(const b of hits.values())if(b.dataset.id!=='hana'){
      const box=b.getBoundingClientRect(),d=distance(hero,{x:cam.x+(box.x+box.width/2)/zoomX,y:cam.y+(box.y+box.height/2)/zoomY});
      if(d<min){next=b;min=d;}
    }
    if(next)next.activate();else sniff();
  }
});
window.addEventListener('keyup',e=>{if(keys.delete(e.code)&&!keys.size)syncPosition();});

function advance(a,list,travel){
  while(list.length&&travel>0){
    const b=list[0],d=distance(a,b);
    direction(a,b.x-a.x,b.y-a.y);
    if(d<=travel){a.x=b.x;a.y=b.y;travel-=d;list.shift();}
    else{a.x+=(b.x-a.x)*travel/d;a.y+=(b.y-a.y)*travel/d;travel=0;}
  }
}
function update(dt){
  if(game)fetchFrame(dt);
  else if(!dialog.open&&!editing){
    if(walksAllowed()&&!action&&!keys.size&&!stick&&!path.length&&!tips.folded&&!(hero.cheer>t))trail.offer(dt);
    if(trail.view()){
      trail.update(dt);lastMove=t;
    }else if(action){
      hero.pose=action.pose;hero.phase=(t-action.start)/action.length;
      if(hero.phase>=1)finish(action);
    }else if(keys.size||stick?.drag){
      let dx=0,dy=0;
      if(stick?.drag){dx=stick.px-stick.x;dy=stick.py-stick.y;}
      for(const k of keys){dx+=arrows[k][0]*25;dy+=arrows[k][1]*25;}
      const d=hypot(dx,dy);
      if(d>3){
        const scale=dt*100/Math.max(25,d);
        direction(hero,dx,dy);
        if(free({x:hero.x+dx*scale,y:hero.y}))hero.x+=dx*scale;
        if(free({x:hero.x,y:hero.y+dy*scale}))hero.y+=dy*scale;
        hero.pose='walk';lastMove=t;
      }else hero.pose='idle';
    }else if(path.length){
      advance(hero,path,dt*111);hero.pose='walk';lastMove=t;
      if(!path.length&&goal)arrive();
    }else hero.pose=(hero.cheer>t?'happy':t-lastMove>52?'sleep':'idle');
  }
  if(!trail.view()&&!dialog.open&&!visiting&&!game&&!editing&&!action&&!keys.size&&!stick&&!path.length&&hero.pose==='idle'&&t-lastMove>1){
    if(!hero.scent){
      const f=partners(state)[0];
      hero.scent={...f.dog,who:f.who,known:f.score>0};
    }
  }else if(!stick||stick.drag)hero.scent=null;
  for(const [i,p] of npcs.entries()){
    if(game?.dog===p)continue;
    if(dialog.open||goal?.kind==='friend'&&goal.i===i){p.pose=p.cheer>t?'happy':'idle';continue;}
    const buddy=state.buddy===p.id;
    const lead=trail.view();
    // Do not cover the dog's invitation at a busy junction.
    if(lead&&lead.phase!=='run'&&(p.aside||distance(hero,p)<31)){
      if(!p.aside){
        const away=asidePoint(p,hero);
        p.aside=route(p,away);p.path=[];
      }
      if(p.aside.length){advance(p,p.aside,dt*68);p.pose='walk';}
      else{p.pose='idle';direction(p,hero.x-p.x,hero.y-p.y);}
      continue;
    }
    p.aside=null;
    if(!buddy&&t>p.roam&&distance(p,hero)>62){
      p.roam=t+8+i*1.7;
      p.leg=((p.leg??2)+1)%3;p.outing=walks[i][p.leg];
      p.path=[];
    }
    const dest=buddy?hero:p.outing??p.friend;
    const d=distance(p,dest);
    if(d>(buddy?34:5)){
      if(!p.path.length||t>p.rethink){
        p.path=route(p,dest);p.rethink=t+.25;
      }
      advance(p,p.path,Math.min(dt*(buddy?119:36),d-(buddy?30:0)));
      p.pose='walk';
    }else{
      p.path=[];p.pose=p.cheer>t?'happy':buddy&&hero.pose==='dig'||!buddy&&t%10>8?'sniff':'idle';
      if(buddy)direction(p,hero.x-p.x,hero.y-p.y);
      else p.dir='down';
    }
  }
  followCamera(false,dt);
}

let last=0,nextTipAt=0;
function frame(ms){
  const dt=Math.min(.05,(ms-last)/1000);
  if(dt<.015){requestAnimationFrame(frame);return;}
  last=ms;t+=dt;
  const now=Date.now();
  if(lastSecond!==Math.floor(now/1000)){lastSecond=Math.floor(now/1000);updateClock(now);}
  if(!dialog.open&&t>=nextTipAt){showTip(currentTip());nextTipAt=t+.1;}
  if(dialog.open){porchUI.animate(dt,t);rail.frame(dt,t);pierPlay?.frame(dt);fieldPlay?.frame(dt);}
  // A direct game link can open before the first world frame, and changing
  // orientation clears the canvas. Repaint the frozen scene once in either case.
  const playing=dialog.open&&(rail.playing()||!!pierPlay||!!fieldPlay);
  if(playing&&!backdropDirty){requestAnimationFrame(frame);return;}
  backdropDirty=false;
  if(dialog.open&&mode==='wind'&&windCard&&!reduced.matches&&t-paintedAt>=1/12){paintPost(body,state,windCard.index,t);paintedAt=t;}
  if(dialog.open&&mode==='trail'&&echoCard&&!reduced.matches&&t-paintedAt>=1/12){paintTrail(body,echoCard,state,t);paintedAt=t;}
  if(dialog.open&&mode==='story'&&paper?.canvas&&!reduced.matches&&t-bookTime>=1/12){
    paintLetter(paper.canvas,state,paper,t,storySky());bookTime=t;
  }
  if(glow.live()){
    glow.frame(dt);requestAnimationFrame(frame);return;
  }
  if(hide.live()){
    hide.frame(dt,night,climate);requestAnimationFrame(frame);return;
  }
  if(inside.live()){
    inside.frame(dt,night,climate,dialog.open);requestAnimationFrame(frame);return;
  }
  if(!playing){update(dt);followGuest(dt);fx=fx.filter(a=>t-a.start<a.life);}
  const sceneState=visiting?{...state,story:null,yard:letter.yard}:state;
  hero.tracking=!!trail.view()&&trail.view().phase!=='run';
  draw({cam,s:sceneState,hero,npcs,t,now,night,path,fx,editing,target:goal?.kind,guide:goal?.kind==='dig'?path[0]:spots[action?.i],ball:game?.ball,climate,company});
  if(!visiting&&!dashboard&&!editing&&!game)waymark(canvas.getContext('2d'),state.story.wind,reduced.matches?0:t,postalPartner(hero,trail.view()));
  if(trail.view()&&walksAllowed())drawLead(canvas.getContext('2d'),{...trail.view(),time:t,reduced:reduced.matches});
  if(!playing)hotspots();
  requestAnimationFrame(frame);
}
window.addEventListener('resize',resize);
window.addEventListener('storage',e=>{
  if(e.key===activeKey){location.reload();return;}
  if(!slot)return;
  if(e.key===slot.prefix+key){refresh();hud();refreshPanel();}
  if(e.key===slot.prefix+STORAGE_KEY)homeGift();
});
window.addEventListener('pagehide',syncPosition);
window.addEventListener('hashchange',()=>{
  const incoming=parseNose(location.hash)||parseTeam(location.hash)||parseInvitation(location.hash,decor);
  if(!incoming||dashboard)return;
  if(hide.live())hide.exit();
  if(glow.live())leaveLights();
  if(inside.live())inside.enter('');
  if(editing)arrange('');
  endBall();visiting=false;letter=incoming.job||incoming.nose?null:incoming;company=null;hud();
  if(incoming.nose)growth.incomingNose(incoming);else if(incoming.job)growth.incoming(incoming);else openLetter();
});
window.addEventListener('pageshow',e=>{if(e.persisted){stop();homeGift();}});
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){release();if(!visiting)syncPosition();}
  else homeGift();
});
resize();updateClock(Date.now());save();homeGift();
if(window.top===window){
  if(nativeApp)document.body.classList.add('nativeApp');
  else initInstall({
    onUpdate({available,reload}){
      const b=$('#updateGame');b.hidden=!available;b.onclick=reload;
    },
    beforeReload(){
      syncPosition();
      if(!persist){toast('无法保存，请先导出存档');throw Error('Storage unavailable');}
    }
  });
  account=accounts({slot,popup,syncPosition,toast,letters:diary,vault});
  $('#account').hidden=false;
}else document.body.classList.add('embedded');
if(dashboard){feeder.selectDog(args.get('dog'));enter('home');}
else if(noseInvite)growth.incomingNose(noseInvite);
else if(teamInvite)growth.incoming(teamInvite);
else if(letter)openLetter();
else if(args.has('install')&&window.top===window&&navigator.standalone!==true&&!matchMedia('(display-mode: standalone)').matches){
  installPanel(popup);
  const clean=new URL(location.href);clean.searchParams.delete('install');history.replaceState(null,'',clean);
}
else if(['rail','play','jobs','book','cup','training','sprint','pasture','disc','skiff','echo','promise'].includes(args.get('place')))clickAction('rail:'+args.get('place'));
else if(['letters','mail','account'].includes(args.get('place')))clickAction(args.get('place'));
else if(args.get('place')==='guide')openGuide();
else if(args.get('place')==='wind'&&walksAllowed())windAction('start');
else if(args.get('place')==='trail'&&walksAllowed())trailAction('start');
else if(args.get('place')==='pier')readLetter('bayMap');
else if(args.get('place')==='story')readLetter();
else if(args.get('place')==='dog')clickAction('editor');
else if(args.get('place')==='home')enter('home');
else if(['nose','walk','year'].includes(args.get('place')))growth[args.get('place')]();
else if(args.get('place')==='pack')growth.choose();
else if(args.get('place')==='grow')growth.book();
else if(args.get('place')==='daily')growth.board();
else if(first&&window.top===window&&!args.has('app'))clickAction('editor');
if(!persist)toast('当前浏览器无法存档，进度仅本次有效',5500);

requestAnimationFrame(ms=>{
  frame(ms);
  $('#startup')?.remove();
});

function enter(name,visitor){
  endBall();stop();release();close();
  $('#toast').classList.remove('show');
  const companion=visiting?letter.dog:visitor||state.life.guest||friends.find(f=>f.id===state.buddy);
  inside.enter(name,companion);storyHud();
}
function weatherPanel(){
  const date=new Date();
  popup('尾巴镇 · '+(date.getMonth()+1)+'月'+date.getDate()+'日',
    '<div class="detail">每三小时更新游戏天气 · 下雨自动浇水</div><div class="grid">'+
    seasons.map((title,i)=>'<button class="tile" data-action="season:'+i+'">'+icon(['daisy','sun','acorn','moon'][i])+title+'季预览</button>').join('')+
    '<button class="tile primary" data-action="season:-1">跟随日期</button></div>'+controls()+
    (dashboard?'':'<div class="pair phoneActions"><button class="row" data-action="install">安装与分享</button><button class="row" data-action="account">账号与存档</button></div>'));
}
function shareUrl(reply,stamp){
  const u=new URL('./town.html',siteBase);
  if(!state.door&&globalThis.crypto?.getRandomValues){
    const tag=Array.from(crypto.getRandomValues(new Uint8Array(8)),n=>n.toString(16).padStart(2,'0')).join('');
    change('openDoor',{tag});
  }
  u.hash=invitation(state,reply,{tag:state.door,room:shareInterior(state.interior),stamp});
  return u.href;
}
function showShare(stamp='paw'){
  const label=visiting?'回信 · '+markName(stamp):'邀请朋友带狗来';
  popup(label,
    '<p class="detail">'+(visiting?'把回访链接发给主人，对方打开后就能接待你的狗狗。':
      '朋友可以带狗来家里玩，接力传球，再给你寄回一张合照。')+'</p>'+
    '<textarea id="invite" readonly rows="2" aria-label="做客链接"></textarea>'+
    (navigator.share||nativeApp?'<button class="row primary" data-action="sendInvite">'+icon('paw')+'分享给朋友</button>':'')+
    '<button class="row primary" data-action="copy">'+icon('bow')+'复制'+(visiting?'回访':'邀请')+'链接</button>'+
    '<p class="detail">异步串门 · 链接含随机门牌、昵称、外观、客厅'+(visiting?'和爪印':'和小院布置')+'，不含照片</p>'+
    (visiting?'<button class="row" data-action="postcard">换一枚爪印</button>':'<button class="row" data-action="post">打开好友册</button>')+
    (!dashboard?'<button class="row" data-action="pasteInvite">'+icon('diary')+'粘贴朋友的邀请</button>':'')+
    (visiting?'<button class="row" data-action="leave">返回自己的镇</button>':
    state.life.guest?'<button class="row" data-action="removeGuest">送别'+state.life.guest.name+'</button>':''));
  $('#invite').value=shareUrl(visiting,stamp);
}
async function nativeShare(){
  const url=$('#invite')?.value;
  if(!url)return;
  try{
    if(nativeApp&&window.Capacitor?.Plugins?.Share)await window.Capacitor.Plugins.Share.share({title:'尾巴镇',url});
    else await navigator.share({title:'尾巴镇',url});
  }catch(err){if(err.name!=='AbortError')copyLink();}
}
function receiveInvite(){
  popup('朋友的邀请','<textarea id="received" rows="3" maxlength="1600" placeholder="粘贴邀请或回访链接" aria-label="朋友的链接"></textarea>'+
    '<button class="row primary" data-action="joinInvite">打开邀请</button><p class="detail" role="status" id="inviteError"></p>');
}
function joinInvite(){
  if(dashboard)return;
  let incoming;
  try{
    const url=new URL($('#received').value.trim(),location.href);
    if(url.origin===new URL(siteBase).origin&&['./town.html','./','./index.html'].some(p=>new URL(p,siteBase).pathname===url.pathname))
      incoming=parseNose(url.hash)||parseTeam(url.hash)||parseInvitation(url.hash,decor);
  }catch{}
  if(!incoming){$('#inviteError').textContent='链接不完整，请复制完整的小镇链接';return;}
  if(inside.live())inside.enter('');
  visiting=false;company=null;letter=incoming.job||incoming.nose?null:incoming;hud();
  if(incoming.nose)growth.incomingNose(incoming);else if(incoming.job)growth.incoming(incoming);else openLetter();
}
async function copyLink(){
  const input=$('#invite');
  if(!input)return;
  try{await navigator.clipboard.writeText(input.value);if(input.isConnected)$('[data-action="copy"]').textContent='已复制';}
  catch{input.focus();input.select();$('[data-action="copy"]').textContent='请长按上方链接复制';}
}
function openLetter(){
  const {type,dog}=letter;
  popup(type==='visit'?dog.name+'邀请你来玩':dog.name+'来串门啦',
    (letter.stamp?'<canvas class="pairPhoto" width="180" height="102" aria-label="回信合照"></canvas><p class="detail">'+markName(letter.stamp)+'</p>':'<div class="face"><canvas id="guestPic"></canvas></div>')+
    '<button class="row primary" data-action="accept">'+(type==='visit'?'带'+state.life.pet.name+'去做客':'接到我的小镇')+'</button>'+
    '<p class="detail">'+(type==='visit'?'见见它的家，一起玩接球。接受后加入好友册。':'接待后加入好友册，和你一起散步。')+'</p>');
  if(letter.stamp)porchUI.photo(dog,letter.stamp);else portrait($('#guestPic'),dog,dog.scarf);
}
function acceptLetter(){
  if(!letter||dashboard)return;
  const {type,dog}=letter;
  change('filePost',{entry:letter});
  if(type==='visit'){visiting=true;guestRoom=parseInterior(letter.room);}
  else change('visitor',{pet:dog});
  company=null;close();hero.x=spawn.x;hero.y=spawn.y;hud();followCamera(true);
  history.replaceState(null,'',location.pathname);
  if(visiting)enter('home');
  toast(visiting?'来到'+dog.name+'家 · 试试双狗接力':dog.name+'加入散步啦');
}
function leaveVisit(){
  if(inside.live())inside.enter('');
  guestRoom=null;visiting=false;company=letter=null;close();hud();toast('回到自己的小镇');
}
function followGuest(dt){
  const pet=visiting?letter.dog:state.life.guest;
  if(!pet){company=null;return;}
  if(!company||company.pet!==pet){
    const start=[{x:hero.x-34,y:hero.y},{x:hero.x+34,y:hero.y},{x:hero.x,y:hero.y+34}].find(free)||hero;
    company={pet,x:start.x,y:start.y,pose:'idle',dir:'down',path:[],next:0};
  }
  const gap=state.buddy?57:32;
  if(company.next<t){
    company.next=t+.27;
    const goal=distance(company,hero)<17?{x:hero.x-34,y:hero.y+15}:hero;
    company.path=route(company,goal);
    if(goal!==hero)company.offset=true;
  }
  if(company.path.length&&(distance(company,hero)>gap||company.offset)){
    company.pose='walk';advance(company,company.path,dt*120);
    if(distance(company,hero)>29||!company.path.length)company.offset=false;
  }else{
    company.pose=hero.pose==='dig'?'sniff':'idle';
    direction(company,hero.x-company.x,hero.y-company.y);
  }
}
