import {socialStore,eraseSocial,prettyCode,publicDog,giftNames,replyNames,giftReady,eventText} from './town-social-data.js?v=ink15';
import {portrait} from './town-portrait.js?v=snout14';
export {eraseSocial} from './town-social-data.js?v=ink15';

const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const button=(action,label,primary=false,disabled=false)=>'<button type="button" class="row'+(primary?' primary':'')+'" data-social-action="'+action+'"'+(disabled?' disabled':'')+'>'+label+'</button>';
const note=text=>'<p class="socialNote">'+text+'</p>';
const errText=error=>({
  'social-code':'请填完整的 12 位小镇号。','social-self':'这是你自己的小镇号。','social-pending':'申请已经寄出，等对方接住吧。',
  'social-state':'这封来信的状态变了，刷新后再试试。','social-missing':'这段来信已经关闭。','social-optin':'先开启好友来信，再认识新朋友。',
  'social-notfound':'没有找到这个小镇号。检查 12 位数字，或请朋友重新分享。',
  'social-visit-wait':'刚发过邀请，五分钟后可以再寄。','social-collision':'暂时没领到镇号，请再试一次。',
  'social-version':'这份社交记录需要更新游戏后再打开。','permission-denied':'这次操作没有通过许可检查。请刷新来信或重新登录。',
  unavailable:'网络暂时没连上。来信还没有寄出，请联网后再试。','failed-precondition':'暂时不能写入来信，请稍后刷新重试。'
}[error?.code]||'暂时没能完成，请检查网络再试。');

// Firestore Lite reads are polled only in this visible sheet. Each response is
// tied to its account, sheet generation and route so stale work cannot reopen
// a closed dialog or paint another account's social data.
export function socialUI({get,popup,body,toast,session,waitForSession,account,visit,play,signal=()=>{}}){
  let generation=0,request=0,active=false,root=null,timer=null,context=null,store=null;
  let mine=null,rows=[],dogs=new Map(),history=[],historyKey='',historyLimit=20,view='friends',selected='',found=null,busy=false,status='',playing=0;
  const same=()=>{const s=session();return !!s&&s.uid===context?.uid&&s.db===context?.db;};
  const live=()=>active&&same()&&!!root&&body.contains(root)&&root.closest('dialog')?.open!==false;
  const owns=(g,r)=>generation===g&&request===r&&live();
  const stopPoll=()=>{if(timer!==null)clearTimeout(timer);timer=null;};
  function leave(){active=false;++generation;++request;stopPoll();root=null;busy=false;}
  function later(){
    stopPoll();if(!live())return;
    timer=setTimeout(()=>{
      if(!live()){leave();return;}
      if(globalThis.document?.visibilityState==='hidden'||busy||root.contains(globalThis.document?.activeElement)&&globalThis.document?.activeElement?.tagName==='INPUT'){later();return;}
      refresh(false);
    },15000);
  }
  const otherIndex=p=>p.members[0]===context.uid?1:0;
  const otherDog=p=>dogs.get(p.codes[otherIndex(p)])?.dog||{name:'离开的小狗',breed:'hana',colors:null,blaze:false,scarf:'hana'};
  const sides=p=>p.members[0]===context.uid?{own:'A',peer:'B',self:'a',other:'b'}:{own:'B',peer:'A',self:'b',other:'a'};
  const notices=p=>{
    if(p.status==='pending')return p.from!==context.uid?1:0;
    if(p.status!=='accepted')return 0;
    const s=sides(p),g=p['gift'+s.peer],sent=p['gift'+s.own];
    return Number(g.n>0&&!g.opened)+Number(!!sent.reply&&!sent.seen)+Number(p['visit'+s.peer].state==='pending')+Number(p['visit'+s.own].state==='approved');
  };
  function draw(title,html,portraits=[]){
    popup(title,'<div id="townSocial" class="townSocial">'+html+(status?'<p class="socialStatus" role="status">'+esc(status)+'</p>':'')+'</div>');
    root=body.querySelector('#townSocial');
    if(!root)return;
    root.querySelectorAll('[data-social-face]').forEach((canvas,i)=>portrait(canvas,portraits[i]||publicDog(null),(portraits[i]||{}).scarf));
    root.onclick=e=>{
      const el=e.target.closest?.('[data-social-action]');if(!el||!root.contains(el))return;
      e.preventDefault();e.stopPropagation();if(!el.disabled)return action(el.dataset.socialAction);
    };
    const form=root.querySelector('form');
    if(form)form.onsubmit=e=>{e.preventDefault();return search(form.querySelector('input').value);};
  }
  function nav(){
    const count=rows.reduce((n,p)=>n+notices(p),0);
    return '<div class="socialTabs" role="navigation" aria-label="好友来信">'+[['friends','朋友'],['inbox','信箱'+(count?' · '+count:'')],['code','我的镇号']].map(([id,label])=>
      '<button type="button" data-social-action="tab:'+id+'" aria-pressed="'+(view===id)+'">'+label+'</button>').join('')+'</div>';
  }
  function render(){
    if(!active)return;
    if(!mine){
      if(rows.length){
        draw('好友来信',note('小镇号已经关闭，还有共同记录等待清理。完成后，可以重新开启好友来信。')+button('erase','完成上次的来信清理',true));return;
      }
      draw('好友来信', '<div class="socialCover"><span aria-hidden="true">✉</span><h2>把小镇号递给朋友</h2>'+note('开启后，已验证账号可以凭完整小镇号看见你的狗狗名字和像素形象。')+'</div>'+
        note('好友申请、来访和双人任务由双方确认。私人日记、照片、邮箱与云存档不会公开。')+button('join','开启好友来信',true));return;
    }
    const photos=[];
    const face=dog=>{photos.push(dog);return '<canvas data-social-face width="40" height="40" aria-label="'+esc(dog.name)+'的像素形象"></canvas>';};
    const row=(p,sub)=>{const dog=otherDog(p);return '<button type="button" class="socialFriend" data-social-action="detail:'+p.id+'">'+face(dog)+'<span><b>'+esc(dog.name)+'</b><small>'+esc(sub)+'</small></span><i aria-hidden="true">›</i></button>';};
    let html=nav();
    if(view==='code'){
      html+='<div class="socialTownNumber"><p>我的小镇号</p><strong>'+prettyCode(mine.code)+'</strong>'+note('只把它分享给你想认识的人。')+button('copy','复制小镇号',true)+'</div>'+
        button('update-dog','更新公开的狗狗形象')+note('只更新名字、品种、毛色、白额和领巾。照片仍留在本机。')+
        '<details class="socialPrivacy"><summary>来信与隐私</summary>'+note('共同故事只记录这里发生的申请、接球、礼物和来访，最多保留最近 80 条；私人日记始终留在自己的存档里。')+
        button('erase-confirm','关闭好友来信')+'</details>';
    }else if(view==='erase'){
      html+=note('关闭后，你的小镇号会失效，全部好友关系、共同故事、礼物和来访许可都会删除。对方也不能再打开这段来信。自己的养成存档和私人日记会保留。')+
        button('erase','确认关闭并删除来信',true)+button('tab:code','先保留');
    }else if(view==='remove'){
      const p=rows.find(p=>p.id===selected);
      html+=note('关闭后，双方不能再寄礼物、开始任务或来访。只有你重新申请，对方同意后，才能恢复这段来信。')+
        (p?button('do:remove','关闭这段来信',true):'')+button('detail:'+selected,'先保留');
    }else if(view==='detail'){
      const p=rows.find(p=>p.id===selected);
      if(!p){html+=note('对方可能关闭了好友来信。')+button('tab:friends','返回朋友');}
      else{
        const dog=otherDog(p),s=sides(p),g=p['gift'+s.peer],sent=p['gift'+s.own],inv=p['visit'+s.own],incoming=p['visit'+s.peer],present=dogs.has(p.codes[otherIndex(p)]);
        html+='<div class="socialPair">'+face(dog)+'<div><h2>'+esc(dog.name)+'</h2><p>共同友谊 '+p.bond+' <span aria-hidden="true">♥</span></p></div></div>';
        if(!present)html+=note('对方已经关闭好友来信，暂时无法互动。');
        else if(p.status==='pending')html+=p.from===context.uid?note('申请已寄出，等对方确认。')+button('do:cancel','收回申请'):
          note('它想和你成为朋友。')+'<div class="socialPairButtons">'+button('do:accept','成为朋友',true)+button('do:decline','暂时婉拒')+'</div>';
        else if(p.status!=='accepted')html+=note(p.closedBy===context.uid?'这段来信由你关闭。重新申请还需要对方同意。':'对方关闭了这段来信。')+
          (p.closedBy===context.uid?button('do:request','重新递上好友申请',true):'');
        else{
          html+='<section class="socialCard"><h3>两地接球 · 第 '+p.task.round+' 轮</h3>'+note('各自在小镇接住一轮球，凑齐两只爪印。搭档不必同时在线。')+
            '<div class="socialProgress" aria-label="共同进度 '+(Number(p.task.a)+Number(p.task.b))+' / 2"><span class="'+(p.task[s.self]?'done':'')+'">你 '+(p.task[s.self]?'✓':'○')+'</span><span class="'+(p.task[s.other]?'done':'')+'">搭档 '+(p.task[s.other]?'✓':'○')+'</span></div>'+
            (p.task.a&&p.task.b?note('两只爪印齐了 · 友谊已加 2')+button('do:task-new','再来一轮',true):
              p.task[s.self]?note('你的爪印已经寄到，等搭档来接球。'):button('play','和它接一轮球',true))+'</section>';
          html+='<section class="socialCard"><h3>来我的小镇玩</h3>';
          if(incoming.state==='pending')html+=note('对方想请你的小狗去它的小镇做客。')+'<div class="socialPairButtons">'+button('do:approve','答应来访',true)+button('do:visit-decline','这次不了')+'</div>';
          else if(incoming.state==='approved')html+=note('已经答应对方的邀请，等它来接小狗。');
          else if(incoming.state==='arrived')html+=note('你的小狗已经去对方的小镇玩过啦。');
          if(inv.state==='pending')html+=note('邀请已寄出，等对方答应。')+button('do:visit-cancel','收回来访邀请');
          else if(inv.state==='approved')html+=note('对方答应啦！')+button('arrive','接'+esc(dog.name)+'来玩',true)+button('do:visit-cancel','取消这次来访');
          else if(inv.state==='arrived')html+=button('guest','让它继续陪我玩',true)+note('这次已经来过啦，不会重复增加友谊。');
          else html+=button('do:invite','请它来我的小镇',true)+note(inv.state==='declined'?'这次邀请已关闭，稍后可以再问问。':'需要对方同意，只会带来它的公开狗狗形象。');
          html+='</section><section class="socialCard"><h3>礼物与回信</h3>';
          if(g.n&&!g.opened)html+=note('收到一份'+esc(giftNames[g.item]||'小礼物')+'。')+button('do:open','拆开礼物',true);
          else if(g.n&&g.opened&&!g.reply)html+=note('喜欢收到的'+esc(giftNames[g.item])+'？选一张回信吧。')+'<div class="socialGiftChoices">'+Object.entries(replyNames).map(([id,name])=>button('reply:'+id,name)).join('')+'</div>';
          if(sent.reply&&!sent.seen)html+=note('收到回礼：'+esc(replyNames[sent.reply]))+button('do:return-read','读过啦',true);
          else if(sent.n)html+=note(sent.reply?'对方送回了'+esc(replyNames[sent.reply])+'。':sent.opened?'对方已经拆开礼物。':'你寄出的礼物还在路上，等对方拆开。');
          html+='<div class="socialGiftChoices">'+Object.entries(giftNames).map(([id,name])=>button('gift:'+id,'寄'+name,false,!giftReady(sent))).join('')+'</div>'+note('免费小心意，每位朋友每 24 小时可寄一份。')+'</section>';
        }
        html+='<section class="socialCard"><h3>我们的小故事</h3>'+note('这里是共同来信记录，不包含任何私人日记。')+
          (history.length?'<ol class="socialStory">'+history.slice(0,historyLimit).map(e=>'<li>'+esc(eventText(e,e.by===context.uid))+'</li>').join('')+'</ol>':note('第一张小纸条，正在路上。'))+
          (history.length>historyLimit?button('history-more','看看更早的小故事'):'')+'</section>'+
          (p.status==='accepted'?button('remove-confirm','关闭这段来信'):'')+button('tab:friends','返回朋友');
      }
    }else if(view==='inbox'){
      const pending=rows.filter(p=>notices(p));html+='<h2>等你打开的来信</h2>'+(pending.length?pending.map(p=>row(p,p.status==='pending'?'新好友申请':notices(p)+' 件来信 · 点开查看')).join(''):
        note('信箱空空的。给朋友寄一点小心意吧。'));
    }else{
      html+='<form class="socialSearch"><label for="townFriendNumber">凭小镇号找朋友</label><div><input id="townFriendNumber" name="townCode" inputmode="numeric" autocomplete="off" maxlength="20" placeholder="12 位小镇号" required><button type="submit">查找</button></div></form>';
      if(found){
        const existing=rows.find(p=>p.codes.includes(found.code));
        html+='<div class="socialFound">'+face(found.dog)+'<div><b>'+esc(found.dog.name)+'</b><small>'+prettyCode(found.code)+'</small></div></div>'+
          (found.uid===context.uid?note('找到自己啦。'):existing?button('detail:'+existing.id,'打开我们的来信',true):button('request-found','递上好友申请',true));
      }
      const incoming=rows.filter(p=>p.status==='pending'&&p.from!==context.uid),friends=rows.filter(p=>p.status==='accepted'),sent=rows.filter(p=>p.status==='pending'&&p.from===context.uid);
      if(incoming.length)html+='<h2>新朋友敲门</h2>'+incoming.map(p=>row(p,'想和你成为朋友')).join('');
      html+='<h2>我的朋友 · '+friends.length+'</h2>'+(friends.length?friends.map(p=>row(p,'友谊 '+p.bond+' ♥'+(notices(p)?' · 有新来信':''))).join(''):note('先交换小镇号，再把第一张纸条递出去。'));
      if(sent.length)html+='<h2>已经寄出的申请</h2>'+sent.map(p=>row(p,'等待对方确认')).join('');
    }
    html+='<div class="socialRefresh">'+button('refresh','刷新来信')+'<small>打开时每 15 秒更新</small></div>';
    draw('好友来信',html,photos);
  }
  async function refresh(showLoading=true){
    if(!live()||busy)return;
    const g=generation,r=++request;
    try{
      const p=await store.me();if(!owns(g,r))return;mine=p;
      if(!mine){rows=await store.links();if(!owns(g,r))return;dogs.clear();render();later();return;}
      const records=await store.links();if(!owns(g,r))return;
      const codes=[...new Set(records.map(p=>p.codes[otherIndex(p)]))];
      const results=await Promise.all(codes.map(async code=>[code,await store.lookup(code)]));if(!owns(g,r))return;
      rows=records;dogs=new Map(results.filter(([,p])=>p));
      if(view==='detail'){
        const link=rows.find(p=>p.id===selected),key=link?link.id+':'+link.seq:'';
        if(key!==historyKey){history=link?await store.story(selected):[];if(!owns(g,r))return;historyKey=key;}
      }
      status='';const scroll=body.scrollTop;render();if(!showLoading)body.scrollTop=scroll;
    }catch(error){if(owns(g,r)){status=errText(error);render();}}
    finally{if(g===generation)later();}
  }
  async function run(work,success=''){
    if(!live()||busy)return;
    const g=generation,r=++request;busy=true;stopPoll();
    root.querySelectorAll('button,input').forEach(el=>el.disabled=true);
    try{
      const result=await work();if(!owns(g,r))return;
      status='';busy=false;if(success)toast(success);signal('pick');await refresh();return result;
    }catch(error){if(owns(g,r)){status=errText(error);busy=false;render();later();}}
    finally{if(g===generation)busy=false;}
  }
  async function search(text){
    await run(async()=>{const match=await store.lookup(text);if(!match){found=null;throw Object.assign(Error('missing'),{code:'social-notfound'});}found=match;});
  }
  async function action(text){
    if(!live()||busy)return;
    const [a,value]=text.split(':');
    if(a==='tab'||a==='detail'){
      ++request;view=a==='tab'?value:'detail';if(a==='detail'){selected=value;history=[];historyKey='';historyLimit=20;}
      status='';render();await refresh();return;
    }
    if(a==='refresh'){await refresh();return;}
    if(a==='history-more'){historyLimit=Math.min(80,historyLimit+20);render();return;}
    if(a==='join'){await run(async()=>{mine=await store.join({...get().life.pet,scarf:get().scarf});},'小镇号领到啦');return;}
    if(a==='update-dog'){await run(()=>store.updateDog({...get().life.pet,scarf:get().scarf}),'公开形象已更新');return;}
    if(a==='request-found'&&found){await run(async()=>{selected=await store.request(found);view='detail';historyKey='';},'好友申请已寄出');return;}
    if(a==='copy'){
      const g=generation,r=request;
      try{await navigator.clipboard.writeText(mine.code);if(owns(g,r))toast('小镇号已复制');}
      catch{if(owns(g,r)){status='可以长按上方小镇号复制。';render();}}return;
    }
    if(a==='erase-confirm'||a==='remove-confirm'){view=a==='erase-confirm'?'erase':'remove';render();return;}
    if(a==='erase'){
      await run(async()=>{await eraseSocial(context);mine=null;rows=[];dogs.clear();found=null;view='friends';},'好友来信已关闭');return;
    }
    const p=rows.find(p=>p.id===selected);if(!p)return;
    if(a==='do'||a==='gift'||a==='reply'){
      await run(()=>store.act(p.id,a==='do'?value:a==='gift'?'gift':'return',a==='do'?'':value),'来信已更新');return;
    }
    if(a==='arrive'||a==='guest'){
      const dog=dogs.get(p.codes[otherIndex(p)])?.dog;if(!dog)return;
      await run(async()=>{
        const latest=await store.link(p.id);if(latest?.status!=='accepted')throw Object.assign(Error('state'),{code:'social-state'});
        const s=sides(latest),state=latest['visit'+s.own].state;
        if(a==='arrive')await store.act(p.id,'arrive');else if(state!=='arrived')throw Object.assign(Error('state'),{code:'social-state'});
        if(!live())return;leave();visit(publicDog(dog));
      });return;
    }
    if(a==='play'){
      const dog=dogs.get(p.codes[otherIndex(p)])?.dog;if(!dog)return;
      const owner=context,round=p.task.round,id=p.id,token=++playing;let won=false;
      const current=()=>{const s=session();return token===playing&&s?.uid===owner.uid&&s?.db===owner.db;};
      const gameStore=socialStore(owner,current);leave();
      play(publicDog(dog),async()=>{
        if(won||!current())return;won=true;
        try{await gameStore.act(id,'task-step',round);if(current()){toast('你的接球爪印已寄到朋友那里');signal('found');}}
        catch(error){if(current())toast(errText(error));}
      });
    }
  }
  async function open(){
    leave();++playing;context=session();active=true;view='friends';selected='';mine=null;rows=[];dogs.clear();history=[];historyKey='';found=null;status='';
    const starting=!context&&waitForSession?.();
    if(starting){
      const ticket=generation;
      draw('好友来信',note('正在取来小镇信箱…'));
      const sheet=root;
      await starting;
      if(ticket!==generation||!active||!sheet||sheet!==root||!body.contains(sheet)||sheet.closest('dialog')?.open===false)return;
      context=session();
    }
    if(!context){
      draw('好友来信',note('登录并验证邮箱后，就能领小镇号、交换好友申请。养成进度和私人日记始终属于你自己。')+button('account','登录或注册',true));
      const login=root?.querySelector('[data-social-action="account"]');if(login)login.onclick=e=>{e.stopPropagation();leave();account();};return;
    }
    const owner=context,g=generation;
    store=socialStore(owner,()=>generation===g&&same()&&live());
    draw('好友来信',note('正在取来小镇信箱…'));await refresh();
  }
  return {open,leave};
}
