import {drawDog} from './town-dogs.js?v=release10';
import {dailyAdventure,keepsakeCollection,drawKeepsake} from './town-life.js?v=snout14';
import {drawItem} from './town-items.js?v=release10';
import {friends,houses,beds,spots,W,H,stream,radius,bridges,trees} from './town-world.js?v=release10';
import {hills} from './town-wind.js?v=wind41';
import {names,crops,finds,decor,stage,activeSpots,wish,tasks,scarves,scarfReady} from './town-state.js?v=wind41';

import {neighborLabel} from './town-neighbors.js?v=hearth12';
const dog=id=>id==='hana'||friends.some(f=>f.id===id);
export function icon(id){return '<canvas data-icon="'+id+'" aria-hidden="true"></canvas>';}
export function icons(root){
  for(const canvas of root.querySelectorAll('[data-icon]')){
    const id=canvas.dataset.icon,scarf=id.startsWith('wear-')?id.slice(5):null,size=dog(id)||scarf?36:16;
    canvas.width=canvas.height=size;
    const g=canvas.getContext('2d');
    if(id.startsWith('keepsake-')){drawKeepsake(g,id.slice(9),8,8);continue;}
    const ink='#61371f',green='#77ae54',red='#e66841',gold='#ffd456',cream='#fffacd';
    function r(x,y,w,h,c=ink){g.fillStyle=c;g.fillRect(x,y,w,h);}
    function box(x,y,w,h,c){r(x,y,w,h);r(x+1,y+1,w-2,h-2,c);}
    if(dog(id)){drawDog(g,id,18,33,{pose:'happy',time:.2});continue;}
    if(scarf){drawDog(g,'hana',18,33,{scarf});continue;}
    switch(id){
      case 'guide':
        box(6,0,4,4,gold);r(3,3,10,12);r(1,5,14,8);r(4,4,8,10,gold);r(2,6,12,6,gold);
        r(4,5,8,8,cream);r(3,7,10,4,cream);r(7,14,2,1);
        for(let i=0;i<5;i++)r(5+i,10-i,2,2,i<2?'#337879':red);
        r(7,8,2,2);r(10,5,1,1,red);break;
      case 'cup':
        box(0,2,16,6,gold);r(2,3,12,3,cream);box(3,1,10,8,gold);box(5,7,6,4,gold);
        r(4,3,2,4,cream);r(4,2,8,1,cream);r(6,7,4,2,gold);r(6,10,4,3);r(7,10,2,3,gold);
        box(3,12,10,4,gold);r(5,13,6,1,cream);break;
      case 'sun':
        for(const [x,y] of [[7,0],[7,14],[0,7],[14,7],[2,2],[2,12],[12,2],[12,12]])r(x,y,2,2,'#c57432');
        box(3,5,10,6,gold);box(5,3,6,10,gold);r(4,5,8,6,gold);r(5,5,3,2,cream);break;
      case 'moon':
        r(4,1,6,14);r(2,3,10,10);r(1,5,13,6);r(3,4,8,8,gold);r(2,5,10,5,gold);r(5,2,4,12,gold);
        g.clearRect(8,0,9,4);g.clearRect(7,3,9,3);g.clearRect(9,6,7,2);g.clearRect(11,8,5,1);
        r(12,1,1,5,'#c98132');r(10,3,5,1,'#c98132');break;
      case 'diary':
        box(2,1,12,14,red);r(4,2,1,12,'#b03b29');r(4,12,9,2,cream);
        r(7,4,2,3,cream);r(10,4,2,3,cream);r(8,6,3,2,cream);r(9,8,1,1,cream);r(10,11,2,4,green);break;
      case 'map':
        for(let i=0;i<3;i++){box(3+i*4,i===1?1:3,5,11,cream);r(2+i*4,i===1?2:4,2,9,i===1?'#91caaa':green);}
        r(1,3,1,11);r(4,8,6,2,'#ebb555');r(9,4,4,3,red);r(10,7,2,2,red);r(10,5,2,1,cream);break;
      case 'home':
        box(2,7,12,8,'#ffde82');box(6,9,4,6,green);
        for(let i=0;i<7;i++){r(7-i,1+i,i*2+2,2);r(8-i,2+i,i*2,1,red);}
        for(let i=0;i<5;i++)r(7-i,3+i,i*2+2,1,red);
        r(7,4,2,2,cream);break;
      case 'paw':
        for(const [x,y] of [[0,5],[4,2],[9,2],[13,5]]){r(x,y,3,3);r(x+1,y-1,1,5);}
        r(5,8,6,6);r(3,10,10,4);r(4,9,8,6);r(7,14,2,1,gold);r(5,10,2,1,'#bd7949');break;
      default:drawItem(g,id,8,8);
    }
  }
}

function button(action,id,title,sub='',cls='row',disabled=false){
  return '<button class="'+cls+'" data-action="'+action+'"'+(disabled?' disabled':'')+'>'+
    (id?icon(id):'')+'<span>'+title+'</span>'+(sub?'<small>'+sub+'</small>':'')+'</button>';
}
const grid=body=>'<div class="grid">'+body+'</div>';
const list=body=>'<div class="list">'+body+'</div>';
const note=t=>'<p class="detail">'+t+'</p>';
const heading=t=>'<h2>'+t+'</h2>';
const face=id=>'<div class="face">'+icon(id)+'</div>';
const toShop=()=>button('market','biscuit','去饼干铺','买摆件 · 卖作物','row primary');
const tile=(action,id,title,sub='')=>button(action,id,title,sub,'tile');
function adventure(s){
  const request=dailyAdventure(s),collection=keepsakeCollection(s.life.wishes),found=collection.filter(a=>a.count).length;
  // Free seeds always provide a route to a gift, even when the backpack is empty.
  const recipient=request.type==='gift'?friends.findIndex(f=>!s.given[f.id]&&s.bag[wish(s,f)]>0):-1;
  const action=recipient>=0?'visit:'+recipient:request.action;
  return button(action,'paw',request.ask,request.done?'✓  1 / 1':request.hint+' · 0 / 1','row wishRow'+(request.done?'':' primary'))+
    '<div class="shelf" aria-label="小回忆 '+found+' / 7">'+collection.map(a=>{
      const description=a.count?a.name+' ×'+a.count:'待发现';
      return '<div title="'+description+'" aria-label="'+description+'"'+(a.count?'':' class="muted"')+'>'+
        (a.count?icon('keepsake-'+a.id):'？')+'</div>';
    }).join('')+'</div>'+
    note('小回忆 '+found+' / 7 · '+(request.done?'已带回家':'今天可以带回「'+request.next[1]+'」'));
}
const bond=n=>'♥'.repeat(Math.floor(n/2))+(n%2?'♡':'')+' '+n+'/10';
export function panel(kind,s,i,now,canSave){
  const f=friends[i],p=s.plots[i];
  const count=Object.keys(s.done).length;
  switch(kind){
    case 'today':return ['第 '+s.visits+' 天 · '+s.life.pet.name+'的日记',
      button('letters','diary','给'+s.life.pet.name+'的一句话','写日记','row primary')+
      button('rail:sprint','paw','海风快跑')+
      '<div class="pair">'+button('rail:pasture','paw','牧羊试炼')+button('rail:cup','cup','今日三项赛')+'</div>'+
      button('rail','keepsake-bell','星夜小火车',s.rail?.stop===9?'已到站':(1+(s.rail?.stop||0))+' / 9')+
      '<div class="pair">'+button('nose','bow','闻见你')+button('rail:training','diary','默契手册')+'</div>'+
      '<div class="pair">'+button('ramble','ball','一起去玩')+button('year','diary','明年也坐这里')+'</div>'+
      button('grow','paw','等我一下',Math.min(6,(s.grow?.chapter||0)+1)+' / 6','row primary')+
      button('dailyPack','daisy','今日小队','一起出发')+
      button('story','keepsake-boat',s.story?.chapter===7?'小满回家':'灯塔来信',s.story?.chapter===7?(s.story.bay?.path.length||0)+' / 6':(1+(s.story?.chapter||0))+' / 7')+
      button('guide','guide','怎么玩','查看下一步')+
      button('bayMap','paw','双犬栈桥','十二关 · 每日巡湾')+
      button('heart','paw','心事簿','陪伴的回忆')+
      button('album','diary','爪印相册',Object.keys(s.life.cards).length+' / 6','row primary')+
      adventure(s)+
      note('今天的小事  '+count+' / 4 · 集齐再得 10 块饼干')+
      list(Object.keys(tasks).map((id,j)=>button(['sniff','farm','friends','room'][j],
        ['shovel','carrot','puff','home'][j],id==='room'?'回家陪'+s.life.pet.name:tasks[id],s.done[id]?'✓  已完成':'+ 2',s.done[id]?'row primary':'row')).join(''))+
      note(canSave?'进度自动保存在本机':'暂时无法存档，离开后进度可能丢失')+
      '<div class="pair phoneActions">'+button('account','diary','账号与存档')+button('install','home','安装与离线')+'</div>'];
    case 'map':return ['尾巴镇', '<canvas id="atlas" width="272" height="208" aria-label="小镇全景"></canvas>'+
      '<button class="row" data-action="wind:book">风信邮局 · '+s.story.wind.path.length+'/4</button>'+
      '<div class="pair">'+button('rail','keepsake-bell','星夜小火车')+button('rail:play','ball','游乐场')+'</div>'+
      '<div class="pair">'+button('story','keepsake-boat','灯塔来信')+button('glow','keepsake-bell','提灯引萤')+'</div>'+
      button('hide','paw','捉迷藏',s.life.seekWins?'完成 '+s.life.seekWins+' 局':'一起找朋友','row primary')+
      grid(tile('coast','shell','贝壳湾')+tile('park','ball','运动会')+tile('birthday','bow','生日会')+
        tile('room','home','回家')+tile('farm','carrot','菜圃')+tile('market','biscuit','饼干铺')+
        friends.map((f,i)=>tile('visit:'+i,f.id,f.name)).join(''))];
    case 'shop':return ['饼干铺 · 余 '+s.bones,
      grid(Object.keys(decor).map(id=>button(s.owned.includes(id)?'arrange:'+id:'buy:'+id,id,names[id],
        s.owned.includes(id)?'布置':decor[id]+' 块','tile',!s.owned.includes(id)&&decor[id]>s.bones)).join(''))+
      heading('卖一份作物')+list(Object.keys(crops).map(id=>button('sell:'+id,id,names[id]+' × '+s.bag[id],
        '+ '+crops[id][1]+' 块','row',!s.bag[id])).join(''))];
    case 'bag':return [s.life.pet.name+'的背包',
      grid(Object.keys(crops).map(id=>tile('farm',id,names[id]+' × '+s.bag[id])).join(''))+
      heading('闻到的宝物  '+s.collection.length+' / '+finds.length)+
      grid(finds.map(id=>'<div class="tile treasure'+(s.collection.includes(id)?'':' muted')+'">'+
        (s.collection.includes(id)?icon(id)+names[id]+' × '+s.bag[id]:'？')+'</div>').join(''))+
      note(s.collection.length<9?'集齐 9 件，奖励 20 块饼干':'宝物图鉴已集齐')+
      heading(s.life.pet.name+'的领巾')+'<div class="scarves">'+Object.keys(scarves).map(k=>
        button('wear:'+k,'wear-'+k,scarves[k],scarfReady(s,k)?(s.scarf===k?'穿着中':'换上'):friends.find(f=>f.id===k).name+' ♥4',
          'tile'+(s.scarf===k?' primary':''),!scarfReady(s,k))).join('')+'</div>'+toShop()];
    case 'yard':return ['布置小院',
      button('decorate','home','装修客厅','试试新搭配','row primary')+
      (s.owned.length?grid(s.owned.map(id=>tile('arrange:'+id,id,names[id],s.yard.includes(id)?'移动':'摆放')).join('')):
        note('先去饼干铺挑一个喜欢的摆件吧'))+
      (s.yard.some(Boolean)?button('arrange:clear','bag','收起摆件'):'')+toShop()];
    case 'bed':
      if(!p)return ['种点什么？',grid(Object.keys(crops).map(k=>tile('plant:'+k,k,names[k],crops[k][0]+' 秒')).join(''))+note('种子免费 · 浇水能让它快一倍')];
      return [names[p.id],face(p.id)+(stage(p,now)===2?button('pick',p.id,'收获','','row primary'):
        note('<span id="seconds">'+Math.ceil((p.ready-now)/1000)+'</span> 秒后成熟')+
        (p.watered?note('已经浇过水了'):button('water','can','浇水','剩余时间减半','row primary')))];
    case 'friends':return ['狗狗邻居',
      button('mail','diary','好友来信','小镇号 · 信箱','row primary')+
      button('rail','keepsake-bell','星夜小火车',s.rail?.stop===9?'已到站':(1+(s.rail?.stop||0))+' / 9')+
      button('nose','bow','闻见你','藏一件礼物')+
      '<div class="pair">'+button('ramble','ball','一起去玩')+button('albumScents','diary','气味册')+'</div>'+
      button('pack','paw','搭档任务','一起找宝贝','row primary')+
      '<div class="pair">'+button('post','diary','好友册',s.post.length?String(s.post.length)+' 位':'串门')+button('share','bow','邀请朋友')+'</div>'+list(friends.map((f,i)=>
      '<button class="row" data-dog data-action="visit:'+i+'">'+icon(f.id)+'<span>'+f.name+'<br><small>'+
      (s.buddy===f.id?'一起散步 · ':bond(s.bonds[f.id])+' · ')+neighborLabel(s,f.id)+'</small></span>'+icon(wish(s,f))+'</button>').join(''))+
      grid(tile('callGuest','home','请来家里')+tile('pasteInvite','bow','打开邀请')+tile('park','ball','运动会'))];
    case 'friend':{
      const k=wish(s,f),met=s.met[f.id],given=s.given[f.id],ready=s.bonds[f.id]>=2;
      return [f.name+'  '+bond(s.bonds[f.id]),face(f.id)+note(scarfReady(s,f.id)?
        '已收到'+f.name+'送的「'+scarves[f.id]+'」领巾':'好感达到 4，收到同款领巾')+list(
        button('neighbor:'+f.id,'diary',neighborLabel(s,f.id),'故事','row primary')+
        (!met?button('greet','paw','碰一碰鼻子','好感 +1'):'')+
        button('gift',k,given?'今天已送过啦':'送'+names[k],given?'♥':'背包 × '+s.bag[k],'row',given||!s.bag[k])+
        (!given&&!s.bag[k]?button('farm','can','去菜圃','种'+names[k]):'')+
        button('fetch','ball','一起玩球',s.games[f.id]?'再玩一次':'好感 +1','row primary')+
        button('hide:'+i,'paw','捉迷藏',s.life.seekDay===s.day?'再玩一次':'好感 +1')+
        button('walk','hana',s.buddy===f.id?'结束散步':'一起散步',ready?'挖宝多得 1 块':'好感达到 2','row primary',!ready))];
    }
    default:return [s.life.pet.name,face('hana')+list(button('editor','bow','名字与外形','选狗 · 照片')+button('pet','paw','摸摸头')+
      (s.buddy?button('fetch','ball','和'+friends.find(f=>f.id===s.buddy).name+'玩球'):'')+
      button('room','home','回客厅','喂食 · 玩球 · 抚摸'))];
  }
}

export function atlas(canvas,s,hero,npcs){
  const g=canvas.getContext('2d');
  function mark(x,y,w,h,c){g.fillStyle=c;g.fillRect(Math.round(x/3)-w/2,Math.round(y/3)-h/2,w,h);}
  mark(W/2,H/2,W/3,H/3,'#b4ce77');
  for(let y=0;y<H;y+=3)mark(stream(y),y,2*Math.round(radius(y)/3),2,'#67bfc0');
  for(const y of bridges)mark(stream(y),y,34,8,'#bc7a3d');
  for(const o of trees)mark(o.x,o.y,10,10,'#659851');
  for(const p of beds)mark(p.x,p.y,8,8,'#c2874a');
  for(const p of houses)drawItem(g,p.id==='home'?'kennel':'biscuit',Math.round(p.x/3),Math.round((p.y-36)/3));
  for(const i of activeSpots(s))mark(spots[i].x,spots[i].y,6,6,'#fff5bf');
  for(const [j,p] of hills.entries()){
    if(j>s.story.wind.path.length)continue;
    mark(p.x,p.y-21,10,9,'#744331');mark(p.x,p.y-22,8,7,'#ffecaf');
    mark(p.x,p.y-22,4,3,j===s.story.wind.path.length?'#db452e':'#538a6b');
  }
  for(const o of [...npcs,hero]){
    g.save();g.translate(Math.round(o.x/3),Math.round(o.y/3));g.scale(.75,.75);drawDog(g,o.id,0,0);g.restore();
  }
}
