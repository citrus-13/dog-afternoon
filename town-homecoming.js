import {duty,quietEnding,boardNames,mission,roster,starCount} from './town-bay.js?v=tide33';
import {memoryKey} from './town-bond.js?v=snout14';

const button=(id,label,style='')=>'<button class="row '+style+'" data-action="'+id+'">'+label+'</button>';
const pair=(a,b)=>'<div class="pair">'+a+b+'</div>';
const note=t=>'<div class="postmark">'+t+'</div>';
const titles=['多摆的一只碗','无人认领的邮包','被潮水泡开的信','敲三下，等一等','今夜谁守塔','门里的脚印'];
const esc=text=>text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
function story(s,i,reply){
  const b=s.story.bay,path=b.path,pup=esc(s.life.pet.name);
  const old=path[0]==='0'?'门边那一觉':'那颗小球';
  const gift=s.story.endings&1?'福宝的铜铃':'麦麦的蓝帆';
  const lines=[
    ['船靠岸了。小满送大家回家，一直送到最后一扇门。'+pup+'往旁边挪了挪。它却不肯进来。',
      pup+'在门槛上睡着了。天亮时，它的下巴底下多了一只暖乎乎的爪子。爪子上沾着红线。',
      '球滚进院里。小满第一次追了进来，把球放下，又跑回门外。球上粘着一截红线。'],
    ['红线一直拖到车站。长凳下有一只开了线的邮包。一封信都没寄出去，车却快开了。',
      '阿松从草里钻出来，嘴里叼着邮包的背带。「小满每天都来，可它从不写地址。」',
      '邮车停在桥头。司机从座位下捡起一张纸条，上面画着小满的爪印和一个空框。'],
    [(path[1]==='0'?'阿松把背带系紧了。':'司机指着海面。')+'一封信飘到了桥那头。小满看看你，又看看脚下会沉的木板。',
      '小满踩稳木板，等'+pup+'叼回了信。湿纸上只剩一句话，「今晚也别等我吃饭。」',
      '浪头打过来。'+pup+'守住浮桥，小满咬住了信角。又是那行字，「今晚也别等我吃饭。」'],
    ['原来，瓶里的纸条也是小满写的。「船不回来，我不能走。船都回来了，我又能去哪儿呢？」',
      '左、右、左。是雾里的暗号。屋檐下也响了三声。原来，大家一直在外面等它。',
      '一盏，两盏。灯一亮，就从雨里照出一条摇晃的尾巴。最后一盏后面，躲着阿松。'],
    [(path[3]==='0'?'三声爪响过后，':'借着草灯的光，')+'大家在信背面排好值夜的班次。第一行写着阿松，最后一行留给小满。得在天黑前把信送上塔。',
      '这一次，小满只走几步就回头等你。塔门开了，阿松接过钥匙。「明天见，小满。」',
      '两只狗一起把信塞进门缝。门后传来一阵忙乱的脚步。阿松一边套上帽子，一边接了班。'],
    ['回到那扇门前，小满还记得'+old+'。这回，它自己把碗往里推了一点。信封上的地址还空着。',
      pup+'把毯子推过去。小满没有躺到另一头。它挨着你，挤在同一角。',
      '门响了三下。'+pup+'在里面也敲了三下。小满推开门，把湿脚印一路印到了窗边。']
  ];
  if(i===6)return '「收件人，小满。地址，'+pup+'家，靠窗的第二只碗。」'+(quietEnding(path)?'窗边铺着大家缝的蓝毯。':'门口挂着一只一碰就响的铜铃。')+gift+'也留在了灯塔。今晚轮到阿松写平安信。';
  return lines[i][reply?1+Number(path[i]):0];
}
function map(s){
  const b=s.story.bay,daily=mission(s,'daily'),stars=starCount(b);
  const grid=boardNames.map((name,i)=>button('pier:'+i,'<strong>'+name+'</strong><small>'+
    (b.stars&(1<<i)?'★ ':'☆ ')+(b.best[i]?b.best[i]+' 步':'第 '+(i+1)+' 关')+'</small>',b.stars&(1<<i)?'starred':'')).join('');
  const pending=b.draft&&[daily,mission(s,'first'),mission(s,'keeper'),...boardNames.map((_,i)=>mission(s,'practice',i))].find(x=>x?.moves.length);
  const resume=pending?button('pier:'+(pending.kind==='practice'?pending.index:pending.kind),'接着走 · '+boardNames[pending.index]+' · '+pending.moves.length+' 步','resume'):'';
  return {title:'双犬栈桥　★ '+stars+' / 12',body:'<div class="letterPaper">'+resume+button('pier:daily',roster[daily.pal][0]+'邀你巡湾 · '+boardNames[daily.index]+(b.stamp===s.day?' ✓':' ＋4'),'primary')+
    note(stars===12?'星星集齐 · 搭档戴上了小皇冠':'同色机关托起桥 · 集齐星星送搭档小皇冠')+
    '<div class="bayGrid">'+grid+'</div>'+button('story','回到故事','bookLink')+'</div>'};
}
export function homecomingPage(s,view,which){
  if(view==='bayMap')return map(s);
  if(view==='souvenir'&&[0,1].includes(which)&&s.story.bay.endings[which]){
    const bay={...s.story.bay,path:s.story.bay.endings[which],reply:false};
    const scene=homecomingPage({...s,story:{...s.story,bay}},'keeper');
    scene.body=scene.body.slice(0,scene.body.indexOf('<button'))+button('archive','回到绘本')+'</div>';
    return scene;
  }
  const b=s.story.bay,path=b.path;
  const archive=view==='keepsake'&&Number.isInteger(which)&&which>=0&&which<path.length;
  const reply=archive||b.reply,i=archive?which:path.length-(reply?1:0);
  const ending=i===6,choice=reply?Number(path[i]):Math.max(0,b.plan);
  const cover='<canvas id="postcard" width="184" height="86" aria-label="小满回家"></canvas>';
  let body=cover+note(ending?'第二卷 · 完':('小满回家　'+(i+1)+' / 6'+(reply?'　✓':'')))+
    '<p>'+(archive?story(s,i,false)+'</p><p>':'')+story(s,i,reply)+'</p>';
  if(archive)body+=button('archive','回到绘本');
  else if(ending){
    body+=pair(button('keeperVisit','叫小满来玩','primary'),button('pier:daily','一起去巡湾'))+
      pair(button('post','今日来信','bookLink'),button('archive','两卷绘本','bookLink'))+
      (b.endings.every(Boolean)?'':button('bayAgain','保留结局 · 再走另一条路','bookLink'));
  }else if(reply){
    body+=button('bayNext',i===5?'写上回信地址':'下一章 · '+titles[i+1],'primary');
  }else {
    for(const n of [0,1])body+=button('bayPlan:'+n,(b.plan===n?'继续 · ':'')+duty(s,n).label,b.plan===n?'primary':'');
  }
  if(!archive&&!ending)body+=pair(button('archive','绘本','bookLink'),button('post','明信片','bookLink'));
  return {title:ending?(quietEnding(path)?'一条蓝毯，两只狗':'铜铃响了三下'):titles[i],body:'<div class="letterPaper">'+body+'</div>',
    bay:{chapter:Math.min(i,5),choice,quiet:quietEnding(path),complete:reply||ending},chapter:i,
    receipt:{turn:b.turn,path,owner:memoryKey(s.life)}};
}
export function bookLinks(s){
  const b=s.story.bay;
  if(!s.story.endings)return '';
  return '<h2>小满回家 · '+b.path.length+' / 6</h2>'+button('keeper',b.path.length===6?'回到窗边':'接着读','primary')+
    b.endings.map((path,i)=>path?button('souvenir:'+i,i?'铜铃响了三下':'一条蓝毯，两只狗'):'').join('')+
    titles.slice(0,b.path.length).map((name,i)=>button('keepsake:'+i,name)).join('')+button('post','守塔犬的明信片');
}
