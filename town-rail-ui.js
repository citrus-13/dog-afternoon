import {pastureGame} from './town-pasture.js?v=flock24';
import {drawPasture,drawLamb} from './town-pasture-art.js?v=flock24';
import {playNames,stopPage,stations,passenger,shift,ribbon,cup} from './town-rail.js?v=flock24';
import {drawEngine,drawRail} from './town-rail-art.js?v=flock24';
import {echoGame,promiseGame} from './town-rail-games.js?v=flock24';
import {discGame} from './town-disc.js?v=flock24';
import {skiffGame} from './town-skiff.js?v=flock24';

const games={echo:echoGame,disc:discGame,skiff:skiffGame,promise:promiseGame,pasture:pastureGame};
const tips={echo:'看它领唱，记住顺序',disc:'瞄准金圈，指挥起跳',skiff:'绕礁、停船、捞星',promise:'摸摸头，揉耳朵，碰爪',pasture:'画路线，把羊赶进圈'};
const tiers=['练习','标准','高手'];
const stars=n=>'★'.repeat(n)+'☆'.repeat(3-n);
const badge=()=>'<canvas width="24" height="24" class="rtLamb" aria-hidden="true"></canvas>';
const tabs={trip:'旅程',jobs:'委托',play:'游乐场',book:'车票册'};
const token=r=>({turn:r.turn,stop:r.stop,route:r.route});
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const button=(id,label,style='')=>'<button type="button" class="rtButton '+style+'" data-rail="'+id+'">'+label+'</button>';
const scene='<canvas id="railScene" width="240" height="112" aria-hidden="true"></canvas>';
const line=(title,hint)=>'<div class="rtLine"><strong>'+title+'</strong><span>'+hint+'</span></div>';
const ticket=(r,i,path)=>i<3?i<r.stop:i<r.stop&&path===r.route||!!(r.ends&(1<<path));

export function railway({get,change,popup,body,close,signal,travel,reduced,icon}){
  let active=null,level=1,outing=null,serial=0;
  function leave(){
    if(active?.finger!=null)active.game.input('cancel',0,0);
    active=null;
  }
  function hud(node){
    const r=get().rail;
    if(!node.dataset.drawn){
      drawEngine(node.querySelector('canvas').getContext('2d'),16,12,0);
      node.dataset.drawn='true';
    }
    node.classList.toggle('waiting',!!r?.ready||!r);
    const label=node.querySelector('span');
    label.textContent=r?.ready?'回车站':!r?'小火车':'';
    label.hidden=!label.textContent;
  }
  function returning(){
    const s=get();
    if(!outing||!s.rail||outing.day!==s.day&&outing.view==='jobs')return '';
    if(outing.view==='jobs')return shift(s).some(j=>j.id===outing.id&&j.done)?'jobs':'';
    return s.rail.ready&&stopPage(s)?.event===outing.id?'trip':'';
  }
  function outside(q,view){
    outing={id:q.event||q.id,view,day:get().day};
    close();travel(q.action);
  }
  function show(view,title,html,options={}){
    const nav=Object.hasOwn(tabs,view)?'<div class="rtTabs">'+Object.entries(tabs).map(([v,name])=>
      button(v,name,v===view?'chosen':'')).join('')+'</div>':'';
    popup(title,'<section id="railPage">'+html+nav+'</section>');
    const root=body.querySelector('#railPage');
    for(const c of root.querySelectorAll('.rtLamb'))drawLamb(c.getContext('2d'),12,20);
    const canvas=root.querySelector('#railScene');
    const slot={root,view,canvas,g:canvas?.getContext('2d'),time:0,last:-1,...options};
    active=slot;
    root.addEventListener('click',e=>{
      const cmd=e.target.closest('[data-rail]')?.dataset.rail;
      if(cmd&&slot===active)press(slot,cmd);
    });
    frame(0,0);
    return slot;
  }
  function open(view='trip'){
    outing=null;
    if(!get().rail)change('railStart');
    const s=get(),r=s.rail;
    if(!r)return;
    const stamp=token(r);
    if(Object.hasOwn(games,view))return launch(view,'play',view==='pasture'&&!r.wins[4]?0:level);
    const race=cup(s);
    const sizes=tiers.map((v,i)=>button('level:'+i,v,i===level?'chosen':'')).join('');
    if(view==='cup'){
      const rows=race.events.map((e,i)=>button('stage:'+i,'<span>'+playNames[e.id]+'</span><b>'+stars(e.best)+' ›</b>','rtJob'+(e.best?' rtRibbon':''))).join('');
      return show('cup','今日三项赛',line('今日最佳',race.total+' / 9 ★')+
        '<div class="rtTabs">'+sizes+'</div>'+rows+
        '<div class="rtNote">'+icon('biscuit')+(race.won?'今日奖杯已到手 · 累计 '+r.meet.cups+' 座':'三项都通关，得奖杯和 10 块饼干')+'</div>'+
        '<div class="rtRule">练习最高两星 · 标准零失误、高手至多一次失误得三星</div>'+
        button('play','‹ 游乐场','rtBack'),{stamp,race});
    }
    if(view==='play'){
      const cards=Object.keys(games).filter(id=>id!=='pasture').map((id,i)=>button('game:'+id,
        icon(['keepsake-bell','ball','keepsake-boat','paw'][i])+'<b>'+playNames[id]+'</b><small>'+tips[id]+'</small><em>玩过 '+r.wins[i]+' 次</em>','rtCard')).join('');
      return show(view,'车站游乐场','<div class="rtTabs">'+sizes+'</div>'+
        button('game:pasture',badge()+'<span>牧羊试炼<small>画路线，绕到羊群背后</small></span><b>›</b>','rtMeadow')+
        button('cup',icon('cup')+'今日三项赛 <b>'+race.total+' / 9 ›</b>','rtMatch')+
        '<div class="rtGrid">'+cards+'</div>',{stamp});
    }
    if(view==='jobs'){
      const jobs=shift(s),n=jobs.filter(j=>j.done).length;
      return show(view,'今日委托',line('站长的小黑板',n+' / 3')+
        jobs.map((j,i)=>{
          const label='<span>'+j.label+'<small>'+j.cta+'</small></span><b>'+(j.done?'已完成':'+2 ›')+'</b>';
          return j.done?'<div class="rtButton rtDone">'+label+'</div>':button('job:'+i,label,'rtJob');
        }).join('')+'<div class="rtNote">'+icon('biscuit')+(n===3?'全做完啦 · 已多得 5 块饼干':'做满三件，再得 5 块饼干')+'</div>',{stamp,jobs});
    }
    if(view==='book'){
      const rows=[];
      for(let i=8;i>=0;i--)for(const path of i<3?[0]:[r.route,1-r.route]){
        if(!ticket(r,i,path))continue;
        const q=stopPage(s,i,path);
        rows.push(button('look:'+i+':'+path,'<span>'+q.station+' · '+q.title+'</span><small>'+(i<3?'双人票':passenger(path).name)+' ›</small>','rtJob'));
      }
      return show(view,'车票册',line('沿途的回忆',rows.length+' / 15')+(rows.join('')||
        scene+'<p>和'+esc(s.life.pet.name)+'走完一站，就能收藏一张车票。</p>'+button('trip','回到站台','rtGo')),{stamp,stop:0});
    }
    if(r.stop===9){
      const both=r.ends===3;
      return show('trip','星光站',line('双人票 · '+passenger(r.route).name,both?'两段回忆':'一段回忆')+scene+
        '<p>'+esc(stopPage(s,8,r.route).ending)+'</p>'+
        (both?button('book','翻翻我们的车票','rtGo'):button('again','从松果林出发，去找'+passenger(1-r.route).name,'rtGo')),{stamp,stop:8,complete:true});
    }
    const q=stopPage(s),dots=stations.map((_,i)=>'<i class="'+(i<q.i?'past':i===q.i?'here':'')+'"></i>').join('');
    let go=button('start',q.label+' ›','rtGo');
    if(r.ready)go=q.i===2?'<div class="rtPair">'+button('turn:0','跟福宝送信','rtGo')+button('turn:1','陪麦麦找谱','rtGo')+'</div>':
      button('turn',q.i===8?'收好双人票  +10':'去'+stations[q.i+1]+'  +2 ›','rtGo');
    show('trip','星夜小火车',line(q.title,q.station+' '+(q.i+1)+'/9')+scene+
      '<div class="rtTrack">'+dots+'</div><p>'+esc(r.ready?q.ending:q.intro)+'</p>'+go,{stamp,q,stop:q.i,friend:q.friend});
  }
  function press(slot,cmd){
    const [key,id,path]=cmd.split(':'),s=get(),r=s.rail;
    if(Object.hasOwn(tabs,key)||key==='cup')return open(key);
    if(key==='listen'&&!slot.won){slot.game.command('listen');frame(0,0);return;}
    if(key==='control'){
      const c=slot.game.controls[Number(id)];
      if(!c||slot.won||slot.finger!=null)return;
      if(c.cmd)slot.game.command(c.cmd);
      else {slot.game.input('down',c.x,c.y);slot.game.input('up',c.x,c.y);}
      frame(0,0);return;
    }
    if(!r||Object.entries(slot.stamp).some(([k,v])=>v!==r[k]))return open();
    if(key==='level'){level=Number(id);return open(slot.view);}
    if(key==='stage'){
      if(s.day!==slot.race.day)return open('cup');
      const e=slot.race.events[id];return launch(e.id,'cup',level);
    }
    if(key==='game'&&Object.hasOwn(games,id))return launch(id,slot.from||'play',slot.difficulty??level);
    if(key==='job'){
      const j=slot.jobs[id];
      if(!j||shift(s)[id].id!==j.id||shift(s)[id].done)return open('jobs');
      return j.action?outside(j,'jobs'):launch(j.id,'jobs',0);
    }
    if(key==='start'){
      const q=slot.q;
      if(r.ready)return open();
      return q.action?outside(q,'trip'):launch(q.event,'trip',q.i>=4?1:0);
    }
    if(key==='look'){
      const i=Number(id),route=Number(path);
      if(!ticket(r,i,route))return;
      const q=stopPage(s,i,route);
      return show('book',q.station,line(q.title,i<3?'双人票':passenger(route).name)+scene+'<p>'+esc(q.intro)+'</p><p>'+esc(q.ending)+'</p>'+
        button('book','收回车票册','rtGo'),{stamp:token(r),stop:i,route,friend:q.friend,complete:i===8});
    }
    if(key==='turn'||key==='again'){
      const ok=change(key==='turn'?'railTurn':'railAgain',{...slot.stamp,path:id===undefined?null:Number(id)});
      if(!ok||reduced.matches)return open();
      signal('pick');
      const current=get().rail;
      show('travel',current.stop===9?'到家啦':'下一站 · '+stations[current.stop],scene+
        button('trip','到站 ›','rtGo'),{stamp:token(current),stop:Math.min(current.stop,8),travel:true});
    }
  }
  function launch(id,from,difficulty){
    const s=get(),stamp=token(s.rail);
    const meet=from==='cup'?cup(s):null;
    const event=meet?.events.find(e=>e.id===id);
    if(meet&&!event)return open('cup');
    const seed=event?.seed??((Date.now()+ ++serial)>>>0);
    const game=games[id]({pet:{...s.life.pet,crown:s.life.crown},scarf:s.scarf,seed,paint:drawPasture,
      reduced:reduced.matches,signal,level:difficulty});
    const back=meet?'三项赛':tabs[from];
    const help=id==='echo'?button('listen','再听 · 记一次失误','rtBack'):'';
    const slot=show('game',playNames[id]+(id==='promise'?'':' · '+tiers[difficulty]),
      '<canvas id="railScene" data-play="'+id+'" width="240" height="'+(game.height||152)+'" aria-label="'+tips[id]+'"></canvas>'+
      '<div class="rtHint"><span role="status"></span><b></b></div><div class="rtPair"></div>'+
      '<div class="rtFooter">'+button(from,'‹ '+back,'rtBack')+help+'</div>',
      {game,id,stamp,from,difficulty,meet,seed,back});
    const c=slot.canvas;
    function pointer(e,kind){
      if(active!==slot||slot.won)return;
      if(kind==='down'){
        if(slot.finger!=null||e.button!==0)return;
        c.setPointerCapture(e.pointerId);slot.finger=e.pointerId;
      }
      if(slot.finger!==e.pointerId)return;
      const b=c.getBoundingClientRect();
      game.input(kind,(e.clientX-b.left)*240/b.width,(e.clientY-b.top)*(game.height||152)/b.height,
        e.pointerType==='pen'||(e.pointerType==='touch'&&e.pressure!==.5)?e.pressure:undefined);
      if(kind==='up'||kind==='cancel')slot.finger=null;
      frame(0,0);
    }
    for(const k of ['down','move','up','cancel'])c.addEventListener('pointer'+k,e=>pointer(e,k));
    c.addEventListener('lostpointercapture',e=>pointer(e,'cancel'));
  }
  function frame(dt,t){
    const v=active;
    if(!v||!v.g||document.hidden)return;
    v.time+=dt;
    const s=get();
    if(v.travel&&v.time>1.3)return open();
    if(!v.game){
      if(v.last>=0&&(reduced.matches||v.time-v.last<(v.travel ? .04 : .09)))return;
      v.last=v.time;
      drawRail(v.g,{pet:{...s.life.pet,crown:s.life.crown},scarf:s.scarf,stop:v.stop,route:v.route??s.rail?.route,
        friend:v.friend||null,complete:!!v.complete,travel:!!v.travel,reduced:reduced.matches,t:v.time});
      return;
    }
    const game=v.game;
    game.update(dt);
    if(!v.won&&game.done){
      v.won=true;
      const before=s.bones,wasReady=s.rail?.ready;
      const misses=game.misses||0;
      const ok=change('railWin',{...v.stamp,game:v.id,level:v.difficulty,count:game.count,
        ...(v.meet?{meet:v.meet.day,seed:v.seed,misses}:{})});
      const end=get(),advance=!wasReady&&end.rail?.ready;
      v.stamp=end.rail?token(end.rail):{};
      const next=advance&&!v.meet?'trip':v.from;
      const bonus=end.bones-before;
      const trophy=v.meet&&!v.meet.won&&cup(end).won;
      const result=(v.id==='promise'?game.hint:stars(ribbon(v.difficulty,misses))+' '+(trophy?'拿到奖杯！':misses?'失误 '+misses+' 次':'零失误'))+
        (bonus>0?' · 饼干 +'+bonus:'');
      v.result=ok?result:'进度有变化，请回车站';
      v.root.querySelector('.rtPair').innerHTML=button(next,next==='trip'?'继续旅程 ›':'回到'+v.back,'rtGo')+
        (advance&&v.meet?button('trip','继续旅程 ›'):advance||!ok?'':button('game:'+v.id,'再玩一次'));
      v.root.querySelector('.rtFooter').hidden=true;
    }
    if(dt&&v.time-v.last<.025)return;
    v.last=v.time;game.draw(v.g);
    const hint=v.result||game.hint;
    if(v.hint!==hint){v.hint=hint;v.root.querySelector('.rtHint span').textContent=hint;}
    if(v.count!==game.count){v.count=game.count;v.root.querySelector('.rtHint b').textContent=game.count+' / 3';}
    if(v.won)return;
    const labels=game.controls.map(c=>c.label).join('|');
    if(labels!==v.labels){
      v.labels=labels;
      v.root.querySelector('.rtPair').innerHTML=game.controls.map((c,i)=>button('control:'+i,c.label)).join('');
    }
  }
  return {leave,open,hud,frame,returning,playing:()=>!!active?.game};
}
