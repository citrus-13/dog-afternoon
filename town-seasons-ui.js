import {myDays,partners,todayWalk,outings,labels,gifts,giftNames,preset,noseLink} from './town-days.js?v=snout14';
import {randomTag,trails} from './town-growing.js?v=snout14';
import {mountNose,perfume,drawMemory} from './town-nose.js?v=snout14';
import {drawYear,yearPage} from './town-year.js?v=snout14';
import {mountRamble} from './town-ramble.js?v=snout14';
import {mountTrail} from './town-trail.js?v=garden13';
import {mountDew} from './town-dew.js?v=garden13';
import {mountDuet} from './town-duet.js?v=garden13';

export function seasonPages({get,change,page,host,animate,mine,photo,signal,siteBase,shareButtons,door,icon,weather,editDog,
    picture,scene,act,main,back,hint,stamp,note,dots,pair,team}){
  const pals=()=>partners(get());
  const find=id=>pals().find(f=>f.who===id);
  const title=dog=>dog.name===mine().name?'两只'+dog.name:mine().name+'和'+dog.name;
  const named=dog=>dog.name===mine().name?'另一只'+dog.name:dog.name;
  const mark=d=>({owner:d.owner,turn:d.runs});
  const linkButton='<button class="row" data-action="pasteInvite">打开朋友的链接</button>';
  const again=()=>page('存档有变化',main('refresh','再闻一次'),()=>nose());
  const fragrance=who=>perfume(who)[2]+'味';
  function nose(){
    const s=get(),d=myDays(s),i=(s.day+d.runs)%6;
    const f=pals().filter(p=>!p.entry)[d.runs?i%3:0];
    hunt(f,{path:preset(i),gift:(s.day+d.runs)%3});
  }
  function incomingNose(entry){
    const s=get(),d=myDays(s),r=entry.nose,known=find(entry.tag)?.memory?.finds;
    if(s.door===entry.tag)return share(r);
    if(r.reply&&!d.out.some(o=>o.id===r.reply))
      return page('回礼',note('请用当初藏礼物的存档打开。这里能认出最近六条小路。')+main('go','去草地'),nose);
    const replay=d.seen.includes(r.id);
    page(named(entry.dog)+(r.reply?'送来了回礼':'留了一条小路'),picture+
      hint(known?mine().name+'一闻就认出了这股'+fragrance(entry.tag)+'！':'草地里，有一缕'+fragrance(entry.tag)+'。')+
      main('start',replay?'再走一次':'带'+mine().name+'去闻闻')+
      back('edit','选我的小狗 · 起名')+
      hint(replay?'这条小路已经记住啦':'收下礼物后，记进好友册'),id=>{
        if(id==='edit')return editDog(()=>incomingNose(entry));
        if(!door())return again();
        hunt({who:entry.tag,dog:entry.dog,memory:{finds:known}},r,entry);
      });
    photo(entry.dog,known||0,'paw');
  }
  function hunt(f,r,entry=null){
    const d=myDays(get()),name=named(f.dog),known=!!f.memory?.finds;
    const root=page('闻见你 · '+fragrance(f.who),'<div class="growGame noseGame"></div>'+
      pair(act('hide',icon('bow')+'我来藏'),act('book',icon('diary')+'气味册')),id=>id==='hide'?compose():album());
    host(root.firstChild,mountNose,{tag:f.who,friend:f.dog,...r,season:weather().season,known,back:album},()=>{
      const ok=change('findScent',{...mark(d),who:f.who,gift:r.gift,hits:3,entry});
      if(!ok)return again();
      if(entry&&location.hash.startsWith('#nose='))history.replaceState(null,'',location.pathname);
      const replay=ok==='again';
      const reply=entry&&myDays(get()).last?.nose.id===r.id?r.id:null;
      const root=page(title(f.dog),'<canvas width="184" height="154" class="noseField" aria-label="两只小狗的气味小路"></canvas>'+
        '<input type="range" class="noseTime" min="0" max="100" value="100" aria-label="回放两只狗的脚印">'+hint(replay?'还是那天的'+giftNames[r.gift]:known?'这次，远远就认出了'+name+'。':mine().name+'记住了'+name+'的'+fragrance(f.who)+'。')+
        main('hide',reply?'藏一件回礼':'给朋友藏礼物')+
        pair(act('walk','一起去玩'),act('book','气味册'))+back('again','再找一回'),id=>{
          if(id==='again')return nose();
          if(id==='book')return album();
          if(id==='walk')return walk(f.who);
          compose(reply);
        });
      const canvas=root.querySelector('canvas'),bar=root.querySelector('input'),g=canvas.getContext('2d');
      const scene={pet:mine(),friend:f.dog,...r,tag:f.who,season:weather().season};
      let progress=1,beat=3;
      function scrub(n){
        progress=n;bar.value=String(Math.round(n*100));
        if(Math.floor(n*3)!==beat){beat=Math.floor(n*3);signal('paw');}
        drawMemory(g,{...scene,progress,time:n*5});
      }
      bar.oninput=()=>scrub(Number(bar.value)/100);
      function slide(e){
        const b=canvas.getBoundingClientRect();
        scrub(Math.max(0,Math.min(1,(e.clientX-b.left)/b.width)));
      }
      canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);slide(e);};
      canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId))slide(e);};
      animate(t=>drawMemory(g,{...scene,progress,time:progress===1?t:progress*5}));
    });
  }
  function compose(reply=null){
    if(!door())return again();
    const d=myDays(get()),last=d.last;
    if(reply&&reply!==last?.nose.id)return again();
    page(reply?'给'+last.dog.name+'的回礼':'带上你的味道',
      hint(mine().name+'的'+fragrance(get().door)+'，藏在哪件宝贝里？')+
      gifts.map((g,i)=>act('gift:'+i,icon(g)+giftNames[i])).join('')+
      pair(back('edit','选狗 · 起名'),back('back','回到草地')),(id,n)=>{
        if(id==='edit')return editDog(()=>compose(reply));
        if(id==='back')return nose();
        const root=page('画一条气味小路','<div class="growGame noseGame"></div>');
        host(root.firstChild,mountNose,{tag:get().door,season:weather().season,gift:Number(n),back:()=>compose(reply)},({path,gift})=>{
          const route={path,gift,id:randomTag(),reply};
          if(!change('hideScent',{...mark(d),route}))return again();
          signal('found');share(route);
        });
      });
  }
  function share(route){
    const u=new URL('./town.html',siteBase);u.hash=noseLink(get(),route);
    const root=page('藏好啦',hint('让朋友带小狗，沿着你画的路来找。')+
      '<textarea id="invite" readonly rows="2" aria-label="气味链接"></textarea>'+shareButtons+
      '<button class="row primary" data-action="copy">复制气味链接</button>'+
      hint('链接含小狗昵称、外观、随机门牌、礼物和游戏路线')+
      pair(act('more','再藏一件'),act('book','气味册')),id=>id==='more'?compose():album());
    root.querySelector('#invite').value=u.href;
  }
  function album(){
    const s=get(),d=myDays(s),all=pals(),lead=all[0];
    const rows=d.log.map(v=>{
      const f=all.find(p=>p.who===v.who);
      if(!f)return '';
      const image=gifts[v.item]||['ball','shell','bell','feather','acorn','bow','diary'][v.item-3];
      const text=giftNames[v.item]||labels[v.item-3]||'明年也坐这里';
      return act('walk:'+f.who,icon(image)+f.dog.name+stamp(text));
    }).join('');
    page('气味册',hint(mine().name+'的鼻子，记得谁？')+
      (d.last?main('again','重走'+d.last.dog.name+'的小路')+act('reply','给它藏回礼'):'')+
      pair(act('hunt','去闻一闻'),act('hide','我来藏'))+linkButton+
      (rows||hint('找到礼物，留下两只狗的回忆。'))+
      (d.out.length?act('share','重发气味链接'+stamp(d.out.length)):'')+
      pair(act('walk:'+lead.who,'找'+lead.dog.name+'玩'),act('year','明年也坐这里')), (id,arg)=>{
        if(id==='hunt')return nose();
        if(id==='again')return incomingNose(d.last);
        if(id==='reply')return compose(d.last.nose.id);
        if(id==='hide')return compose();
        if(id==='year')return year();
        if(id==='walk')return walk(arg);
        page('寄过的小路',d.out.map((r,i)=>act('send:'+i,icon(gifts[r.gift])+(r.reply?'回礼 · ':'')+giftNames[r.gift]+stamp(i?'第 '+(i+1)+' 条':'最近'))).join('')+back('back','气味册'),
          (key,i)=>key==='back'?album():share(d.out[Number(i)]));
      });
  }
  function select(next){
    const all=pals();
    page('想和谁一起？',all.map((p,i)=>act('pick:'+i,icon(p.dog.breed)+p.dog.name+stamp(p.memory?.finds?fragrance(p.who):p.entry?'好友':'邻居'))).join(''),
      (_,i)=>next(all[Number(i)].who));
  }
  function play(title,kind,f,pattern,finish){
    const mount=({trail:mountTrail,dew:mountDew,duet:mountDuet})[kind]||mountRamble;
    const root=page(title,'<div class="growGame"></div>').firstChild;
    host(root,mount,{kind,pattern,route:trails[pattern],friend:f.dog,theme:0,easy:true},finish,mount===mountDew);
  }
  function walk(id){
    const s=get(),d=myDays(s),f=find(id)||pals()[0],i=todayWalk(s,weather()),name=named(f.dog);
    page('一起去玩',picture+hint(f.memory?.finds?mine().name+'闻到了熟悉的'+fragrance(f.who)+'。':f.score?mine().name+'叼着玩具来找'+name+'了。':'今天和'+name+'一起出发。')+
      main('play:'+i,labels[i])+pair(act('pick','换个伙伴'),act('all','换个地方'))+
      pair(act('nose','闻见你'),act('year','四季故事')),choose);
    photo(f.dog,f.score,['ball','shell','bell','feather','acorn','bow'][i],f.entry);
    function choose(action,k){
      if(action==='pick')return select(walk);
      if(action==='nose')return nose();
      if(action==='year')return year(f.who);
      if(action==='all')return page('去哪儿玩？',labels.map((v,j)=>act('play:'+j,v)).join(''),choose);
      const n=Number(k);
      play(labels[n],outings[n],f,(s.day+d.runs)%6,()=>{
        if(!change('walkWin',{...mark(d),who:f.who,kind:n,hits:3}))return again();
        signal('found');
        page(labels[n],picture+hint([name+'把球塞进你手里。','沙子抖了一地。','两只鼻头都亮亮的。','耳朵都甩干啦。','两串脚印挨着回了家。','彩球落在两只小狗中间。'][n])+
          main('hide','给朋友藏礼物')+pair(act('again','再玩一次'),act('year','四季故事'))+
          back('duet','搭档接力'),key=>{
            if(key==='hide')return compose();
            if(key==='duet')return team(f.entry);
            if(key==='year')return year(f.who);
            walk(f.who);
          });
        photo(f.dog,find(f.who).score,['ball','shell','bell','feather','acorn','bow'][n],f.entry);
      });
    }
  }
  function year(who,review){
    const s=get(),d=myDays(s),y=d.year,f=find(y.who)||find(who)||pals()[0],reading=review!=null;
    const chapter=reading?review:y.chapter,step=reading?2:y.step;
    const opts={...y,chapter,pet:mine(),friend:{...f.dog,name:named(f.dog)},route:y.chapter||y.step?y.route:s.grow.route};
    const c=yearPage(opts);
    const turn=extra=>change('yearTurn',{...mark(d),who:f.who,chapter,step,...extra})?year():again();
    const actions=reading?main('album','回到绘本'):!step?pair(...c.options.map((o,i)=>main('choose:'+i,o))):
      step===1?main('play',c.action):chapter===11?main('nose','给朋友留下一条小路'):main('next','下一章');
    const pages=chapter+Number(step===2);
    const root=page(c.title,dots(pages,12)+scene+hint(c.date+'　·　'+(chapter+1)+' / 12')+
      note([c.intro,c.play,c.end][step])+actions+
      (!reading?pair(!chapter&&!step?back('pick','搭档 · '+f.dog.name):back('walk','一起去玩'),back('album','明年也坐这里')):''),
      (id,k)=>{
        if(id==='pick')return select(year);
        if(id==='walk')return walk(f.who);
        if(id==='choose')return turn({choice:Number(k)});
        if(id==='next')return turn({});
        if(id==='play')return play(c.title,c.kind,f,(chapter+((y.choices>>chapter)&1)*3)%6,()=>turn({hits:3}));
        if(id==='nose')return compose();
        const n=y.chapter+Number(y.step===2);
        page('明年也坐这里',main('read','回到故事')+Array.from({length:n},(_,i)=>
          act('see:'+i,(i+1)+'　'+yearPage({...opts,chapter:i}).title)).join('')+back('walk','去找'+f.dog.name),(key,i)=>{
            if(key==='walk')return walk(f.who);
            year(f.who,key==='see'?Number(i):null);
          });
      });
    const ctx=root.querySelector('canvas').getContext('2d');
    animate(time=>drawYear(ctx,{...opts,ready:step===2,time}));
  }
  return {nose,incomingNose,walk,year,albumScents:album};
}
