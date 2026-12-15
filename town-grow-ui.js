import {mountRamble} from './town-ramble.js?v=snout14';
import {seasonPages} from './town-seasons-ui.js?v=snout14';
import {drawReed} from './town-reed-art.js?v=garden13';
import {chapterText,epilogue} from './town-grow-book.js?v=garden13';
import {mountTrail} from './town-trail.js?v=garden13';
import {mountDew} from './town-dew.js?v=garden13';
import {mountDuet} from './town-duet.js?v=garden13';
import {sameHome,paintPost} from './town-post.js?v=snout14';
import {friends} from './town-world.js?v=release10';
import {bond,checkTeam,countBits,daily,randomTag,returning,souvenirs,teamLink,themes,todayMask,trails,treasures} from './town-growing.js?v=snout14';

const taskNames=['双狗寻宝','小狗带路','水花小队'];
const lead=['跟着搭档找三样东西','跟着鼻尖过三个路口','抖抖毛，浇三棵苗'];
const buddy=i=>({name:friends[i].name,breed:friends[i].id,scarf:friends[i].id});
const picture='<canvas class="pairPhoto" width="180" height="102" aria-label="小狗搭档合照"></canvas>';
const scene='<canvas class="growScene" width="184" height="86" aria-label="小狗的成长绘本"></canvas>';
const note=t=>'<p class="growNote">'+t+'</p>';
const act=(id,t,css='')=>'<button type="button" class="row '+css+'" data-grow="'+id+'">'+t+'</button>';
const main=(id,t)=>act(id,t,'primary');
const pair=(a,b)=>'<div class="growPair">'+a+b+'</div>';
const back=(id,t)=>act(id,t,'growBack');
const hint=t=>'<div class="growHint" role="status">'+t+'</div>';
const stamp=(n,id)=>'<span class="growCount">'+n+(id?' / '+id:'')+'</span>';
const dots=(i,n)=>'<div class="growPath" aria-label="进度 '+i+' / '+n+'">'+Array.from({length:n},(_,k)=>'<i class="'+(k<i?'isOn':'')+'"></i>').join('')+'</div>';
const townButton='<button class="row" data-action="room">回家看看</button>';
function award(win){
  if(!win)return '';
  const line=[win.perfect?'一气呵成':'一起完成了',win.coins?'饼干 +'+win.coins:'',win.prize>=0?'客厅挂上了'+souvenirs[win.prize]:''].filter(Boolean);
  return '<div class="growAward" role="status">'+line.join(' · ')+'</div>';
}
const teamTitle=(rounds=0)=>rounds>=8?'星光舞步':rounds>=4?'双狗转圈':rounds>=2?'碰碰鼻子':'挥挥爪';
function nextTrick(n){
  const next=[2,4,8].find(x=>x>n);
  return next?'再玩 '+(next-n)+' 局学会「'+teamTitle(next)+'」':'会一起跳星光舞了';
}

export function growing({get,change,popup,body,signal,reduce,siteBase,icon,shareButtons,weather,editDog}){
  let cleanup,animation=0,live=0;
  const mine=()=>({...get().life.pet,scarf:get().scarf,crown:get().life.crown});
  const match=entry=>entry&&get().post.find(p=>sameHome(p,entry));
  function leave(){
    live++;
    if(animation)cancelAnimationFrame(animation);
    animation=0;cleanup?.();cleanup=null;body.onclick=null;
  }
  function page(title,html,listener){
    popup(title,'<section class="growBook">'+html+'</section>');
    const id=live;
    body.onclick=e=>{
      const b=e.target.closest('[data-grow]');
      if(b&&live===id&&body.contains(b))listener?.(...b.dataset.grow.split(':'));
    };
    return body.querySelector('.growBook');
  }
  function animate(fn){
    const id=live;
    let last=-100,start=performance.now();
    function draw(ms){
      if(live!==id)return;
      if(ms-last>65){last=ms;fn(reduce.matches?0:(ms-start)/1000);}
      if(!reduce.matches)animation=requestAnimationFrame(draw);
    }
    draw(start);
  }
  function photo(dog,n=0,item='paw',p=null){
    const c=body.querySelector('.pairPhoto');
    if(c)animate(t=>paintPost(c,mine(),dog,reduce.matches ? .8 : t,null,item,n,p,get().day));
  }
  function albumArt(g,ready){
    const ctx=body.querySelector('.growScene').getContext('2d');
    animate(time=>drawReed(ctx,{chapter:g.chapter,route:g.route,ready,pet:mine(),scarf:get().scarf,time}));
  }
  function book(win){
    const s=get(),g=s.grow,c=chapterText(g,mine().name),{chapter,step}=g;
    if(chapter===6){
      page('等我一下 · 后记',scene+note(epilogue(g))+hint('结局 '+countBits(g.ends)+' / 2　·　默契 '+countBits(g.perfect)+' / 6')+
        main('year','下一本 · 明年也坐这里')+act('team','带朋友去寻宝')+pair(act('album','翻看绘本'),act('restart','再长大一次')),id=>{
          if(id==='team')choose();
          if(id==='album')album();
          if(id==='year')return seasons.year();
          if(id==='restart'){change('growthPage',{chapter,step,restart:true});book();}
        });
      albumArt(g,true);return;
    }
    const choices=c.options.map((o,i)=>main('choose:'+i,o));
    const action=!step?(choices.length===1?choices[0]:pair(...choices)):step===1?main('start',c.action||c.taps[0]):
      main('next',chapter===5?'天亮以后':'下一章 · '+chapterText({...g,chapter:chapter+1},mine().name).title);
    page(c.title,dots(chapter+(step===2?1:0),6)+scene+hint(c.date+'　·　'+(chapter+1)+' / 6')+
      note([c.intro,c.play,c.end][step])+(c.taps?'':award(win))+action+
      pair(back('album','我的绘本'),back('team','搭档任务')), (id,arg)=>{
        if(id==='team')return choose();
        if(id==='album')return album();
        if(id==='choose'||id==='next'){
          change('growthPage',{chapter,step,choice:Number(arg)});book();return;
        }
        if(id==='start'){
          const a={kind:'story',chapter,turn:g.runs};
          if(c.taps)return waitTogether(a,c,g);
          run(c.game,a,{friend:buddy(1),theme:g.path?0:2,pattern:(s.day+g.runs)%6});
        }
      });
    albumArt(g,step===2);
  }
  function waitTogether(a,c,g){
    let steps=0,progress=0,frame=0,last=0;
    const root=page(c.title,scene+'<div class="growMarks"></div><p class="growNote" role="status"></p>'+main('wait',c.taps[1]),step);
    const ctx=root.querySelector('canvas').getContext('2d');
    const id=live;
    function draw(ms){
      if(live!==id)return;
      const dt=last?Math.min(100,ms-last):16;last=ms;
      progress=reduce.matches?steps/3:Math.min(steps/3,progress+dt/870);
      drawReed(ctx,{chapter:g.chapter,route:g.route,pet:mine(),scarf:get().scarf,time:reduce.matches?0:ms/1000,ready:progress>=1,progress});
      if(progress>=1&&!frame)frame=setTimeout(()=>complete(a,0),reduce.matches?180:560);
      if(!reduce.matches||progress<steps/3)animation=requestAnimationFrame(draw);
    }
    function step(){
      if(steps>=3)return;
      steps++;signal('stroke');
      root.querySelector('.growMarks').innerHTML=dots(steps,3);
      root.querySelector('p').textContent=c.hints[steps-1]||'碗沿轻轻响了一声。';
      const b=root.querySelector('button');b.textContent=c.taps[steps]||'听见了';b.disabled=steps===3;
      if(reduce.matches)draw(performance.now());
    }
    cleanup=()=>clearTimeout(frame);step();if(!reduce.matches)draw(performance.now());
  }
  function album(){
    const g=get().grow;
    const titles=Array.from({length:6},(_,i)=>i<g.high?act('see:'+i,(i+1)+'　'+chapterText({...g,chapter:i},mine().name).title+((g.perfect&(1<<i))?'　✦':'')):hint((i+1)+'　还没走到这里'));
    page('等我一下 · 绘本',main('story','继续故事')+titles.join(''),(id,arg)=>{
      if(id==='story')return book();
      const p={...g,chapter:Number(arg)},c=chapterText(p,mine().name);
      page(c.title,scene+note(c.end)+act('album','回到绘本'),album);albumArt(p,true);
    });
  }
  function board(win){
    const s=get(),g=s.grow,rounds=daily(s),mask=todayMask(s);
    const rows=rounds.map(({i,done})=>act('daily:'+i,icon(['paw','bell','can'][i])+'<span>'+taskNames[i]+'<small>'+lead[i]+'</small></span>'+stamp(done?'✓':'+3'),done?'':'primary')).join('');
    page('今日小队',award(win)+dots(mask===7&&!g.paws?3:g.paws,3)+hint(mask===7&&!g.paws?'挂件已送回家':'再集 '+(3-g.paws)+' 枚爪印得挂件 · 可以跨天')+
      rows+'<div class="growShelf">'+treasures.map((item,i)=>'<span class="'+((g.keeps&(1<<i))?'':'locked')+'" title="'+souvenirs[i]+'">'+icon(item)+'</span>').join('')+'</div>'+
      pair(act('grow','等我一下'),mask===7?townButton:act('team','找个搭档')), (id,arg)=>{
        if(id==='grow')return book();
        if(id==='team'||arg==='0')return choose();
        playDaily(Number(arg));
      });
  }
  function playDaily(i){
    const s=get(),turn=s.grow.runs;
    run(i===1?'trail':'dew',{kind:'daily',index:i,turn},{pattern:(s.day+turn)%6});
  }
  function choose(){
    const s=get(),p=s.post,n=s.grow.jobs.length;
    const cards=p.map((f,i)=>act('pick:'+i,icon(f.dog.breed)+f.dog.name+stamp(f.team.pending?'等你接棒':bond(f.team.rounds)))).join('');
    page('搭档任务',main('free',icon('paw')+'找三件宝贝，邀朋友接棒')+hint('朋友晚点来也行。两只狗会帮忙带路。')+
      cards+(n?act('outbox',icon('diary')+'等朋友的任务'+stamp(n)):'')+
      '<button class="row" data-action="pasteInvite">打开朋友的链接</button>'+
      pair(back('daily','今日小队'),back('grow','等我一下')), (id,arg)=>{
        if(id==='free')return team();
        if(id==='pick')return team(p[Number(arg)]);
        if(id==='outbox')return outbox();
        if(id==='daily')return board();
        if(id==='grow')return book();
      });
  }
  function outbox(){
    const jobs=get().grow.jobs;
    page('等朋友接棒',hint('最近 12 个任务，可以重新复制链接')+jobs.map((j,i)=>{
      const dog=get().post.find(p=>p.tag===j.to)?.dog;
      return act('resend:'+i,icon(treasures[j.theme])+returning[j.theme]+stamp(dog?.name||'邀朋友'));
    }).join('')+back('back','搭档任务'),(id,arg)=>id==='back'?choose():share(jobs[Number(arg)]));
  }
  function team(entry){
    const p=match(entry);
    if(entry&&!p)return choose();
    const s=get(),t=p?.team,theme=(s.day+s.grow.runs)%3,friend=p?.dog||buddy(theme);
    const jobs=[0,1,2].map(n=>(theme+n)%3).map((i,n)=>act('go:'+i,icon(treasures[i])+themes[i]+stamp(t?.pairs&(1<<i)?'双爪 ✓':'出发'),!n&&!t?.pending?'primary':'')).join('');
    const garden=t?.pairs?act('garden','我们的小院'+stamp(countBits(t.pairs),3)):'';
    page(p?friend.name+' · '+bond(t.rounds):'第一棒',picture+
      (p?hint(nextTrick(t.rounds)):hint('和邻居找宝贝，再把下一棒交给朋友'))+
      (t?.pending?main('reply','接棒 · '+returning[t.pending.theme]):'')+garden+jobs+
      pair(act('nose','闻见你'),act('walk','一起去玩'))+
      (t?.last?act('resend','再寄一次合照'):'')+back('back','换个搭档'),(id,arg)=>{
        if(id==='back')return choose();
        if(id==='walk')return seasons.walk(p?.tag);
        if(id==='nose')return seasons.nose();
        if(id==='garden')return showGarden(p);
        if(id==='resend')return share(t.last,true);
        if(id==='reply')return startTeam(p,t.pending.theme,t.pending);
        if(id==='go')return startTeam(p,Number(arg));
      });
    photo(friend,t?.rounds,'paw',p);
  }
  function showGarden(p,theme){
    const t=p.team,day=get().day;
    const young=['花苞合起来睡着了。','土里冒出两片小叶子。','球乖乖躺在草地上。'];
    const grown=['那天种的小花开了。','松树上已经挂了果子。','球又从窝里蹦出来了。'];
    const available=[0,1,2].filter(i=>t.pairs&(1<<i));
    const i=available.includes(theme)?theme:available[0];
    const label=day>t.planted[i]?grown[i]:young[i]+' 明天再来瞧瞧。';
    page(mine().name+'和'+p.dog.name+'的小院',picture+note(label)+
      '<div class="growPictures">'+available.map(k=>act('look:'+k,icon(treasures[k])+['花圃','小树','球窝'][k],i===k?'primary':'')).join('')+'</div>'+
      main('more','再一起玩')+back('home','搭档任务'),(id,k)=>{
        if(id==='look')return showGarden(p,Number(k));
        if(id==='more')return startTeam(p,([0,1,2].find(x=>!(t.pairs&(1<<x)))??(i+1)%3));
        team(p);
      });
    photo(p.dog,t.rounds,treasures[i],p);
  }
  function door(){
    if(!get().door)change('openDoor',{tag:randomTag()});
    return get().door;
  }
  function startTeam(entry,theme,job){
    if(!door())return choose();
    const s=get(),p=match(entry);
    if(entry&&!p)return choose();
    const turn=s.grow.runs,pattern=job?.pattern??((s.day+turn+theme)%6);
    run('duet',{kind:job?'reply':'team',turn,entry:p,job,theme,pattern,id:job?.id||randomTag()},
      {theme,pattern,friend:p?.dog||buddy(theme),reply:!!job});
  }
  function run(game,a,opts){
    const title=game==='duet'?(opts.reply?returning:themes)[opts.theme]:game==='dew'?'三棵小苗':game==='escort'?'带芝麻回家':'小狗带路';
    const root=page(title,'<div class="growGame"></div>').firstChild;
    const id=live;
    let won=false,timer;
    const stop=(game==='duet'?mountDuet:game==='dew'?mountDew:mountTrail)(root,{
      ...opts,route:trails[opts.pattern],escort:game==='escort',pet:mine(),scarf:get().scarf,reduce:reduce.matches,
      feedback:signal,easy:true,signal:game==='dew'?undefined:kind=>signal(kind==='soft'?'paw':kind),
      finish({misses=0}={}){
        if(won||id!==live)return;
        won=true;
        const win=record(a,misses);
        timer=setTimeout(()=>{if(id===live)result(a,win);},game==='trail'||game==='escort'?420:60);
      }
    });
    cleanup=()=>{clearTimeout(timer);stop();};
  }
  function record(a,misses){
    const win=change('growthWin',{...a,hits:3,misses});
    if(win)signal('found');return win;
  }
  function complete(a,misses){result(a,record(a,misses));}
  function result(a,win){
    if(!win)return page('进度已变化',main('go','回到小队'),()=>board());
    if(a.kind==='story')return book(win);
    const teamMode=a.kind==='team'||a.kind==='reply',p=match(a.entry);
    const dog=p?.dog||buddy(a.theme??a.index),reply=a.kind==='reply';
    const n=p?.team.rounds||0;
    const next=daily(get()).find(x=>!x.done);
    page(reply?'一起完成了！':teamMode?'找到三样啦！':'好默契！',picture+award(win)+
      (p?hint(bond(n)+' · '+([2,4,8].includes(n)?'学会了「'+teamTitle(n)+'」':nextTrick(n))):'')+
      (teamMode?main('send',reply?'把合照寄回去':'请朋友接棒 · '+returning[a.theme]):'')+
      (reply?act('garden','我们的小院'):'')+
      (next?act('next','接着玩 · '+taskNames[next.i],teamMode?'':'primary'):'')+
      pair(act('again','再来一局'),win.prize>=0?townButton:act('daily','今日小队')),id=>{
        if(id==='garden')return showGarden(p,a.theme);
        if(id==='send')return share(reply?p?.team.last:get().grow.jobs.find(j=>j.id===a.id),reply);
        if(id==='again')return teamMode?startTeam(p,(a.theme+1)%3):playDaily(a.index);
        if(id==='next')return next.i===0?choose():playDaily(next.i);
        if(id==='daily')return board();
      });
    photo(dog,n,treasures[a.theme??a.index],p);
  }
  function share(job,reply=false){
    if(!job)return choose();
    const u=new URL('./town.html',siteBase);
    u.hash=teamLink(get(),job,reply);
    page(reply?'寄回双狗合照':'等你接棒',note(reply?'发给第一棒的朋友。打开后，两家就都有这张合照了。':'把链接发给朋友。两只狗会一起'+returning[job.theme]+'。')+
      '<textarea id="invite" readonly rows="2" aria-label="搭档链接"></textarea>'+shareButtons+
      '<button class="row primary" data-action="copy">复制链接</button>'+
      hint('只分享小狗昵称、外观、随机门牌和任务编号')+
      pair(act('more','继续玩'),act('back','搭档任务')),id=>id==='more'?board():choose());
    body.querySelector('#invite').value=u.href;
  }
  function incoming(entry){
    const kind=checkTeam(get(),entry);
    const message={self:'这是自家的链接，发给朋友接棒吧。',other:'这张合照是给另一户人家的。',closed:'这份任务已经收好，或不在最近的任务里。',invalid:'没认出这份任务。'};
    if(message[kind])return page('搭档任务',note(message[kind])+main('go','看我的任务'),choose);
    const reply=entry.reply;
    page(entry.dog.name+(reply?'寄回了合照':'等你接棒'),picture+
      note(reply?'两只狗一起'+returning[entry.job.theme]+'，收下双爪印吧。':entry.dog.name+'找到了宝贝。轮到你们一起'+returning[entry.job.theme]+'了。')+
      main('accept',kind==='again'?'已经完成 · 再寄合照':reply?'收下合照':'带狗去接棒')+
      hint('接受后加入好友册 · 不用同时在线'),()=>{
        if(kind==='again')return share(match(entry)?.team.last,true);
        if(!door())return choose();
        const ok=change('teamAccept',{entry});
        if(!ok)return choose();
        history.replaceState(null,'',location.pathname);
        const p=match(entry);
        if(ok==='return'){signal('found');showGarden(p,entry.job.theme);}else startTeam(p,entry.job.theme,p.team.pending);
      });
    photo(entry.dog,0,treasures[entry.job.theme]);
  }
  function host(root,mount,opts,onFinish,dew=false){
    const id=live;
    let done=false;
    const stop=mount(root,{...opts,pet:mine(),scarf:get().scarf,reduce:reduce.matches,feedback:signal,
      signal:dew?undefined:signal,finish(result){
        if(!done&&live===id){done=true;onFinish(result);}
      }});
    if(live===id)cleanup=stop;else stop();
  }
  const seasons=seasonPages({get,change,page,host,animate,mine,photo,signal,siteBase,shareButtons,door,icon,weather,editDog,
    picture,scene,act,main,back,hint,stamp,note,dots,pair,team});
  function catchTogether(friend,won){
    const game=page('和'+friend.name+'一起追球','<div class="growGame"></div>').firstChild;
    host(game,mountRamble,{kind:'morning',friend,pattern:0},result=>{if(result?.hits===3)won();});
  }
  return {leave,book,board,choose,team,incoming,catchTogether,...seasons};
}
