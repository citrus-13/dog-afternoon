import {drawDog} from './town-dogs.js?v=release10';

// Neighbour stories progress through successful, local play events. There is
// no timer, daily streak, random drop, currency cost or friendship prerequisite.
const ids=['puff','corgi','bear'];
const treasure={pinecone:'松果',shell:'贝壳',feather:'羽毛',ball:'网球',acorn:'橡果',button:'旧纽扣',bell:'铜铃',bow:'蝴蝶结',bone:'化石骨'};
const stories={
  puff:{name:'福宝',title:'不敢响的风铃',gift:'云朵小窝',
    intro:'福宝用领巾裹住风铃：「声音太大，会不会吵到大家？」可它又想听见风。',
    choices:['陪它试试响亮的声音','一起留下轻轻的声音'],
    consequence:['它松开领巾，约你排练一个勇敢的节拍。','它留下一小片软布，想做一串适合午睡的风铃。'],
    routes:[[
      {event:'dig',action:'sniff',label:'闻闻，挖一件小宝物',hint:'在小镇挖出任意宝物，试试它的声音。'},
      {event:'paw',action:'fiveRun',label:'回家练习击掌',hint:'完成一次击掌游戏，教福宝一个不慌张的节拍。'}
    ],[
      {event:'dig',action:'sniff',label:'闻闻，挖一件小宝物',hint:'在小镇挖出任意宝物，挑一件挂在窗边。'},
      {event:'nap',action:'napRun',label:'回家陪它小睡',hint:'完成一次小睡，让福宝试试轻轻的铃声。'}
    ]],
    middle:['福宝把@举到风里：「有声音了！可我的爪子还在发抖。」','福宝把@垫在软布上：「这次小声多了，试着睡一会儿？」'],
    ending:['叮、叮、当。福宝终于敢放开领巾，还按你们的节拍摇了三下。','风掀动软布，只响了轻轻一声。福宝蜷起尾巴，终于睡着了。'],
    callbacks:[['@，听！我今天也敢让它响三下。','窗边还是你教我的节拍。你坐过的位置，我留着呢。'],['@，今天的风很轻，正好适合我们的小铃。','我给你留了最软的一角。铃声再轻，你也听得到。']]},
  corgi:{name:'麦麦',title:'画反了的小路',gift:'花园书架',
    intro:'麦麦藏起一张地图。它把回家的箭头画反了：「大家会不会笑我？」纸角却画满了漂亮的小花。',
    choices:['把弯路变成一次探险','先给回家路种个记号'],
    consequence:['麦麦翻开地图：绕远一点，也许会遇见好东西。','麦麦在纸角添了一朵花：先认得回家的方向。'],
    routes:[[
      {event:'shore',action:'coast',label:'去海边翻一处沙堆',hint:'完成一次挖沙，给地图添上第一个发现。'},
      {event:'race',action:'park',label:'去草场跑完一圈',hint:'完成一场运动会，快慢都算新的路线。'}
    ],[
      {event:'plant',action:'farm',label:'去菜圃种下一个记号',hint:'种任意作物；菜地满了可先收获一株。'},
      {event:'found',friend:'corgi',action:'hide:1',label:'和麦麦玩一次捉迷藏',hint:'找到麦麦，让它试试自己认路。'}
    ]],
    middle:['麦麦在海边画了一个圈：「这里不是走错，是我们发现的地方。」','麦麦把新苗画在地图上：「有了这个记号，我想自己试一次。」'],
    ending:['麦麦把歪箭头画成一条笑弯的尾巴。「原来绕路，也能画进地图。」','麦麦找到那株小苗，尾巴摇得飞快。「这次不用把地图藏起来了！」'],
    callbacks:[['@，今天我们要不要再走一条地图上没有的路？','我把那条弯路留着了，旁边写着我们俩的名字。'],['@，我记得那株小苗，也记得你等我的地方。','回家的箭头画好了。不过纸角的小花，一朵也没擦掉。']]},
  bear:{name:'阿松',title:'讲到一半的故事',gift:'蜂蜜格毯',
    intro:'阿松的故事总停在「后来」。它挠挠耳朵：「如果结尾不够精彩，大家还会来听吗？」',
    choices:['陪主角再冒险一次','给主角一个安心的结尾'],
    consequence:['阿松让主角藏进树林，等一个朋友来找。','阿松让主角走到海边，准备慢慢回家。'],
    routes:[[
      {event:'found',friend:'bear',action:'hide:2',label:'去找躲起来的阿松',hint:'完成一局和阿松的捉迷藏，接上故事的下一句。'},
      {event:'ball',action:'toyRun',label:'回家把球叼回来',hint:'完成一次客厅玩球，让主角带着宝物回家。'}
    ],[
      {event:'shore',action:'coast',label:'陪主角去海边挖沙',hint:'翻开一处沙堆，给旅程留一件小发现。'},
      {event:'nap',action:'napRun',label:'回家安心小睡',hint:'完成一次小睡，让主角在朋友身边醒来。'}
    ]],
    middle:['「后来，朋友真的找到了它。」阿松停了一下，这次没有合上书。','「后来，海风送它回家。」阿松把下一页留成了一张小床。'],
    ending:['「后来，它把宝物带回家，朋友还在等它。」阿松第一次把故事讲完。','「后来，它睡醒了，朋友还在旁边。」阿松笑了：原来安静也是好结尾。'],
    callbacks:[['@，今天故事里的朋友还是你。结尾我记得很清楚。','我又讲了一次，这回说到「后来」，一点也不害怕了。'],['@，你来的时候，我就知道故事可以安心结束了。','今天没有大冒险。只有毯子、朋友，和一个不用着急的下午。']]}
};
const integer=(n,max)=>Number.isInteger(n)&&n>=0&&n<=max?n:0;
const safe=text=>String(text).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

export function readNeighbors(raw){
  return Object.fromEntries(ids.map(id=>{
    const r=raw?.[id],route=r?.route===0||r?.route===1?r.route:null;
    const step=route===null?0:integer(r?.step,2),done=route!==null&&step===2&&r?.done===true;
    return [id,{route,step,done,chats:done?integer(r?.chats,6):0,
      found:route!==null&&step>0&&Object.hasOwn(treasure,r?.found)?r.found:''}];
  }));
}
function progress(s,id){
  if(!ids.includes(id))return;
  if(!s.neighbors)s.neighbors=readNeighbors();
  return s.neighbors[id];
}
function friendship(s,id,n){
  if(!s.bonds)s.bonds={};
  s.bonds[id]=Math.min(10,integer(s.bonds[id],10)+n);
}
export function neighborAction(s,a,t){
  if(!a||a.away)return;
  const p=progress(s,a.id);if(!p)return;
  if(a.type==='neighborChoose0'||a.type==='neighborChoose1'){
    if(p.route!==null)return;
    p.route=a.type==='neighborChoose1'?1:0;friendship(s,a.id,1);return 'heart';
  }
  if(a.type==='neighborFinish'){
    if(p.route===null||p.step!==2||p.done)return;
    p.done=true;friendship(s,a.id,2);return 'heart';
  }
  if(a.type==='neighborChat'&&p.done){p.chats=(p.chats+1)%6;return 'heart';}
}
export function observeNeighbors(s,a,t,result){
  if(!result||!a||a.away)return;
  const event=a.type==='learn'?a.gesture:a.type;
  for(const id of ids){
    const p=progress(s,id);if(!p||p.route===null||p.done||p.step===2)continue;
    const task=stories[id].routes[p.route][p.step];
    if(task.event!==event||(task.friend&&task.friend!==a.id))continue;
    p.step++;
    if(a.type==='dig'&&Object.hasOwn(treasure,result))p.found=result;
  }
}
export function neighborLabel(s,id){
  const p=s.neighbors?.[id];
  return p?.done?'聊聊那件小事':p?.step===2?'把好消息告诉它':p?.route!=null?'继续它的小故事':'听听它的心事';
}
const button=(action,label,sub='',primary=false)=>'<button class="neighborButton'+(primary?' primary':'')+'" data-action="'+action+'"><span>'+label+'</span>'+(sub?'<small>'+sub+'</small>':'')+'</button>';
export function neighborPanel(s,id){
  if(!ids.includes(id))return ['邻居的小故事',''];
  const q=stories[id],p=s.neighbors?.[id]||readNeighbors()[id];
  if(!q||!p)return ['邻居的小故事',''];
  const name=safe(s.life?.pet?.name||'哈娜'),bond=integer(s.bonds?.[id],10);
  let text=q.intro,actions='',note='选择会留在你们的回忆里。';
  if(p.route===null){
    actions=q.choices.map((choice,i)=>button('neighborChoose'+i+':'+id,choice,q.consequence[i],i===0)).join('');
  }else if(p.done){
    text=q.callbacks[p.route][p.chats%2].replaceAll('@',name);
    actions=button('neighborChat:'+id,'再聊一句')+button('unpack:'+id,'摆上'+q.gift,'已解锁 · 预览新布置',true);
    note='记得那天：'+q.choices[p.route]+'。';
  }else if(p.step===2){
    text=q.ending[p.route];
    actions=button('neighborFinish:'+id,'收下'+q.name+'的心意',q.gift+' · 好感 +2',true);
    note='两件小事都做到了，回来一起留住这段回忆。';
  }else{
    const task=q.routes[p.route][p.step];
    text=p.step?q.middle[p.route].replaceAll('@',treasure[p.found]||'小宝物'):q.consequence[p.route];
    actions=button(task.action.includes(':')?task.action:task.action+':'+id,task.label,task.hint,true);
    note='做完后，再来找'+q.name+'聊聊。';
  }
  const steps=p.route===null?['选一个陪伴的办法','一起做两件小事','收到家里的小礼物']:
    q.routes[p.route].map((task,i)=>(p.step>i?'✓ ':'○ ')+task.label);
  return [q.name+' · '+q.title,'<section class="neighborStory" data-neighbor="'+id+'">'+
    '<canvas data-neighbor-art="'+id+'" width="272" height="104" role="img" aria-label="'+q.name+'与小狗的像素回忆"></canvas>'+
    '<div class="neighborMeta"><span>好感 '+bond+'/10</span><span>'+(p.done?'共同回忆':p.route===null?'一段小心事':p.step+'/2 件小事')+'</span></div>'+
    '<p class="neighborSpeech">'+text+'</p><p class="neighborNote">'+note+'</p>'+
    '<div class="neighborSteps" aria-label="故事进度">'+steps.map(step=>'<span>'+step+'</span>').join('')+'</div>'+
    '<div class="neighborActions">'+actions+'</div>'+button('visit:'+ids.indexOf(id),'回到'+q.name+'身边')+'</section>'];
}

export function paintNeighbor(root,s,id){
  if(!ids.includes(id))return;
  const canvas=root.querySelector('[data-neighbor-art="'+id+'"]');if(!canvas)return;
  const g=canvas.getContext('2d');if(!g)return;
  const p=s.neighbors?.[id],soft=p?.route===1;
  canvas.width=272;canvas.height=104;g.imageSmoothingEnabled=false;
  const r=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h);};
  r(0,0,272,104,'#f3dfb6');r(0,68,272,36,'#b7be88');r(0,70,272,2,'#81926d');
  for(let x=0;x<272;x+=17){r(x,84+(x%3)*3,8,1,'#91a273');r(x+8,97,3,1,'#d7d4a0');}
  r(29,20,50,48,'#956b4b');r(32,23,44,42,soft?'#b0c9c4':'#eabf77');
  r(51,23,4,42,'#f8e6bb');r(32,42,44,4,'#f8e6bb');r(26,66,56,3,'#765440');
  if(id==='puff'){
    r(99,16,1,29,'#795b49');r(89,43,21,2,'#916648');
    for(let i=0;i<3;i++){r(92+i*7,45,1,9+i*3,'#916648');r(89+i*7,54+i*3,7,5,soft?'#9ab6b3':'#d99a4b');}
    r(180,71,45,8,'#e7d0ac');r(184,67,37,5,'#fff0ce');r(190,64,24,4,'#fff7dd');
  }else if(id==='corgi'){
    r(101,37,42,29,'#fff0c8');r(104,40,36,23,'#e6d3a6');
    for(const [x,y] of [[109,55],[116,53],[119,46],[127,48],[134,43]])r(x,y,5,2,'#8e9b71');
    r(204,45,3,25,'#776046');r(196,42,20,5,'#a4b676');r(193,36,7,6,'#a4b676');r(212,34,8,6,'#b8c486');r(197,65,17,9,'#bc8b60');
  }else{
    r(91,74,45,5,'#bd8c57');r(94,71,39,3,'#efca82');
    for(let x=97;x<133;x+=8)r(x,72,3,2,'#b57e52');
    r(211,35,3,34,'#886247');r(199,36,25,3,'#886247');r(199,52,25,3,'#886247');
    for(let i=0;i<4;i++){r(199+i*6,39,4,12,['#a6b690','#d9a377','#d0b779','#95b3ac'][i]);}
  }
  drawDog(g,id,161,87,{pose:p?.done?'happy':soft?'idle':'paw',time:.2});
  drawDog(g,'hana',59,92,{dir:'right',pose:p?.done?'happy':'idle',pet:s.life?.pet,time:.4});
  if(p?.done){for(const [x,y] of [[145,16],[164,24],[184,14]]){r(x,y,3,7,'#d09a58');r(x-2,y+2,7,3,'#d09a58');r(x,y+2,2,2,'#fff1c8');}}
}
