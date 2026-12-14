import {bond} from './town-growing.js?v=garden13';
import {heartPanel,paintHeart} from './town-heart.js?v=hearth12';
import {neighborPanel,paintNeighbor} from './town-neighbors.js?v=hearth12';
import {furnishAction,furnishPanel,paintFurnishPreview} from './town-furnish.js?v=hearth12';
import {postStamps} from './town-life.js?v=hearth12';
import {sameHome,markName,paintPost,relay} from './town-post.js?v=garden13';
import {portrait} from './town-portrait.js?v=hearth12';
import {friends} from './town-world.js?v=release10';

const row=(cmd,label,primary=false)=>'<button class="row'+(primary?' primary':'')+'" data-action="'+cmd+'">'+label+'</button>';
const picture='<canvas class="pairPhoto" width="180" height="102" aria-label="两只小狗的合照"></canvas>';
export function porch({get,change,popup,body,close,toast,enter,inside,visiting,visit,share,icon,signal,reduce}){
  let draft,selected,entry,game;
  const mine=()=>({...get().life.pet,scarf:get().scarf});
  function decorate(id){
    if(id==='save'){
      const result=change('furnish',{id,draft});
      if(!result){toast('布置有变化，请重新挑选');decorate('open');return;}
      draft=null;close();if(inside.where()!=='home')enter('home');
      toast(result.msg||'布置好啦');return;
    }
    const result=furnishAction(get(),{type:'furnish',id,draft});
    if(result.closed){draft=null;close();return;}
    if(!result.ok){toast(result.msg||'这件还没解锁');return;}
    draft=result.draft;
    popup(...furnishPanel(get(),draft));paintFurnishPreview(body,get(),draft);
  }
  function book(){
    const pages=get().post;
    popup('好友册', '<div class="pair">'+row('share','发邀请')+row('pasteInvite','打开邀请',true)+'</div>'+
      (pages.length?'<div class="list">'+pages.map((p,i)=>
        '<button class="row" data-dog data-action="friendCard:'+i+'"><canvas data-portrait></canvas><span>'+p.dog.name+(p.tag?'<br><small>门牌 '+p.tag.slice(-4)+'</small>':'')+
        '</span><small>'+(p.team?.pending?'等你接棒':p.team?.rounds?bond(p.team.rounds):p.relay?'接球搭档':markName(p.stamp))+' ›</small></button>').join('')+'</div>'+
        '<p class="detail">最近 12 位 · 保存的是分享时的布置</p>':
        '<p class="detail">带狗去串门，或接待朋友的狗。合照会留在这里。</p>'));
    body.querySelectorAll('[data-portrait]').forEach((c,i)=>portrait(c,pages[i].dog,pages[i].dog.scarf));
  }
  function photo(dog,stamp){
    const c=body.querySelector('.pairPhoto');if(c)paintPost(c,mine(),dog,.6,null,stamp);
  }
  function card(p){
    if(!p)return book();
    selected=p;
    popup(p.dog.name+' · '+markName(p.stamp),picture+
      row('pack:'+get().post.indexOf(p),p.team?.pending?'接着做任务':'搭档任务 · '+bond(p.team?.rounds),true)+
      row('relay','双狗接力'+(p.relay?'  ✓':''))+
      '<div class="pair">'+row('visitPost','去它家')+row('hostPost','请到我家')+'</div>'+
      '<div class="pair">'+row('post','好友册')+row('forgetAsk','移除')+'</div>');
    photo(p.dog,p.stamp);
  }
  function active(){
    const p=visiting();
    return p?get().post.find(item=>sameHome(item,p))||p:selected;
  }
  function startRelay(){
    entry=active();if(!entry)return;
    game=relay();
    popup('双狗接力','<button id="catchIt" class="catchIt" data-action="catch">'+picture+
      '<span>抛球</span></button><p class="detail" role="status" id="rally"></p>'+
      row(visiting()?'postcard':'backCard','回到合照'));
    animate(0,0);
  }
  function animate(dt,t){
    if(!game)return;
    const c=body.querySelector('#catchIt canvas');
    if(!c||!c.closest('dialog')?.open){game=null;return;}
    const r=game.step(dt);
    const label=({ready:'抛球',fly:r.canCatch?'接住！':'等球靠近…',bounce:'接到了！',miss:'再抛一次'})[r.phase];
    const hint=r.hits+' / 4  ·  '+(r.phase==='miss'?'没关系，继续传':'爪子亮起时点一下');
    const line=body.querySelector('#rally'),button=c.parentElement;
    if(line.textContent!==hint)line.textContent=hint;
    if(button.lastChild.textContent!==label)button.lastChild.textContent=label;
    button.classList.toggle('ready',r.canCatch);
    paintPost(c,mine(),entry.dog,reduce?0:t,r);
  }
  function catchIt(){
    if(!game)return;
    const event=game.tap();
    if(event==='bounce')signal('paw');
    if(event!=='done')return;
    game=null;change('relayWin',{entry,hits:4});signal('found');
    selected=get().post.find(c=>sameHome(c,entry))||entry;
    popup('接球搭档！',picture+
      (visiting()?row('sendMark:ball','寄回接球合照',true):row('backCard','看合照',true))+row('relay','再来一局'));
    photo(entry.dog,'ball');
  }
  function postcard(){
    const p=active();if(!visiting()||!p)return;
    popup('给'+p.dog.name+'的回信',picture+row('relay',icon('ball')+'双狗接力',true)+
      '<div class="grid">'+postStamps.slice(0,3).map(id=>'<button class="tile" data-action="sendMark:'+id+'">'+icon(id)+markName(id)+'</button>').join('')+'</div>'+
      (p.relay?row('sendMark:ball','寄回接球合照'):'')+row('leave','回自己的小镇'));
    photo(p.dog,p.relay?'ball':'paw');
  }
  function handle(type,id){
    if(visiting()&&['decorate','heart','furnish','post','neighbor'].includes(type)){postcard();return true;}
    switch(type){
      case 'heart':popup(...heartPanel(get()));paintHeart(body,get());break;
      case 'decorate':decorate('open');break;
      case 'unpack':
        if(!visiting()&&get().neighbors[id]?.done){
          draft=furnishAction(get(),{type:'furnish',id:'open'}).draft;
          decorate('choose-'+({puff:'bed-cloud',corgi:'shelf-garden',bear:'rug-honey'})[id]);
        }
        break;
      case 'furnish':decorate(id);break;
      case 'neighbor':case 'neighborChoose0':case 'neighborChoose1':case 'neighborFinish':case 'neighborChat':
        if(!friends.some(f=>f.id===id)||visiting())break;
        if(type!=='neighbor')change(type,{id});
        popup(...neighborPanel(get(),id));paintNeighbor(body,get(),id);break;
      case 'toyRun':case 'fiveRun':case 'napRun':
        enter('home');inside.perform(type==='toyRun'?'toy':type==='fiveRun'?'five':'nap');
        if(type==='fiveRun')toast('碰一碰亮起来的小爪子');
        break;
      case 'post':book();break;
      case 'friendCard':card(get().post[Number(id)]);break;
      case 'backCard':card(selected);break;
      case 'visitPost':if(selected)visit({...selected,type:'visit'});break;
      case 'hostPost':if(selected){change('visitor',{pet:selected.dog});enter('home',selected.dog);}break;
      case 'forgetAsk':if(selected)popup('从好友册移除？',row('forgetPost','移除'+selected.dog.name)+row('backCard','留着',true));break;
      case 'forgetPost':if(selected)change('forgetPost',{entry:selected});selected=null;book();break;
      case 'relay':startRelay();break;
      case 'catch':catchIt();break;
      case 'postcard':postcard();break;
      case 'sendMark':if(visiting()&&postStamps.includes(id)&&(id!=='ball'||active()?.relay))share(id);break;
      default:return false;
    }
    return true;
  }
  return {handle,animate,photo};
}
