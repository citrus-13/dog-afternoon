import {makeSeal,seal,unseal} from './town-archive.js?v=whistle26';
import {shareNativeFile} from './town-native-auth.js?v=ink15';
import {purgeVault} from './town-vault.js?v=whistle26';
import {journal} from './town-journal.js?v=safe20';
import {purgeSlot} from './town-session.js?v=whistle26';
import {connect,cloudEnabled,isSimulator,providerReady} from './town-cloud.js?v=safe20';
import {profile,activeKey,restore,synced,syncState} from './town-session.js?v=whistle26';
import {encodeSave,decodeSave} from './town-backup.js?v=whistle26';
import {key} from './town-state.js?v=whistle26';
import {portrait} from './town-portrait.js?v=snout14';

const $=q=>document.querySelector(q);
const button=(id,label,primary=false)=>'<button type="button" class="row'+(primary?' primary':'')+'" data-account="'+id+'">'+label+'</button>';
const note=text=>'<p class="detail">'+text+'</p>';
const pair=(a,b)=>'<div class="pair">'+a+b+'</div>';
const date=ts=>ts?.toDate?.().toLocaleString('zh-CN',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'})||'';
const errors={
  'auth/requires-recent-login':'请重新登录后再试','auth/user-mismatch':'请使用原来的账号验证',
  'auth/account-exists-with-different-credential':'请用最初的登录方式进入',
  'auth/operation-not-allowed':'这种登录方式尚未开通','auth/native-provider-unavailable':'请用邮箱登录或在浏览器打开',
  'auth/popup-closed-by-user':'已取消登录','auth/cancelled-popup-request':'已取消登录',
  'auth/network-request-failed':'网络不稳定，进度仍在本机','auth/popup-blocked':'请允许登录弹窗，或用系统浏览器打开',
  'auth/weak-password':'请用至少 8 位密码','auth/invalid-email':'请检查邮箱格式',
  'auth/invalid-credential':'邮箱或密码不正确','auth/wrong-password':'邮箱或密码不正确',
  'auth/user-not-found':'请检查邮箱和密码','auth/email-already-in-use':'这个邮箱已注册，可以直接登录',
  'auth/too-many-requests':'请求太频繁，稍后再试','auth/unauthorized-domain':'请从尾巴镇正式链接登录',
  'auth/operation-not-supported-in-this-environment':'请用 Safari 或 Chrome 打开',
  'permission-denied':'暂时没有云存档权限，请重新登录','unverified':'请先打开邮箱里的验证链接',
  'conflict':'另一台设备有新进度，请选择保留的存档','INVALID_SAVE':'无法识别这份存档',
  'STORAGE_ROLLBACK_FAILED':'恢复中断，请先保留原备份，检查本机空间后重试',
  'SAVE_TOO_LARGE':'这个文件太大了','STORAGE_WRITE_FAILED':'本机储存空间不足','sign-in':'请先登录并验证邮箱'
};
function explain(err){return errors[err?.code]||'操作未完成，本机进度仍在。请检查网络或重试';}

export function accounts({slot,popup,syncPosition,toast,letters,vault}){
  let api,loading,user,working=false,mode='home',files=[],pending=null,updateTimer,writing,conflict=false,authEpoch=0,readEpoch=0;
  let erasing=false,backups=[],folderInfo='',backupWarning='';
  // Firebase connect() can finish before its first persisted identity callback.
  // Mail opened by URL must wait for that callback on an existing account.
  let ready;
  const initialAuth=new Promise(resolve=>{ready=resolve;});
  const waitForSession=()=>slot?.id&&loading&&!authEpoch?initialAuth:null;
  const session=()=>!erasing&&owns()&&localStorage.getItem(activeKey)===slot.id&&api?.user?.()?.uid===slot.id?api.session(slot.id):null;
  const authMethod=()=>user?.providerData?.map(p=>p.providerId.split('.')[0]).find(id=>id==='password'||providerReady(id));
  let status=slot?.id?'检查云存档…':'游客 · 本机保存';
  const nativeApp=!!globalThis.__TAIL_TOWN_NATIVE__;
  const root=()=>document.querySelector('dialog[open] #accountPage');
  const owns=()=>!!slot?.id&&user?.uid===slot.id&&user.emailVerified;
  const canWrite=()=>!erasing&&owns()&&!conflict&&localStorage.getItem(activeKey)===slot.id;
  const current=(uid,epoch)=>user?.uid===uid&&user.emailVerified&&authEpoch===epoch
    &&(localStorage.getItem(activeKey)||'')===(slot?.id||'');
  function requireCurrent(uid,epoch){if(!current(uid,epoch))throw Object.assign(Error(),{code:'sign-in'});}
  function showStatus(s){
    status=s;
    if($('#syncStatus'))$('#syncStatus').textContent=s;
    $('#account').dataset.state=conflict?'conflict':owns()?'active':'';
  }
  function message(text){
    if(root())$('#accountMessage').textContent=text;
    else if(text)toast(text);
  }
  function setBusy(flag){
    working=flag;
    if(root())for(const item of root().querySelectorAll('button,input'))item.disabled=flag;
  }
  function activate(id){
    clearTimeout(updateTimer);
    if(id)localStorage.setItem(activeKey,id);else localStorage.removeItem(activeKey);
    location.reload();
  }
  function queue(){
    if(erasing)return;
    vault?.queue();
    if(!slot?.id||updateTimer||conflict)return;
    if(owns())showStatus('本机有新进度 · 待同步');
    updateTimer=setTimeout(()=>{updateTimer=null;upload().catch(()=>{});},12000);
  }
  async function upload(){
    if(writing)return writing;
    if(!canWrite())return;
    if(!navigator.onLine){showStatus('离线 · 进度保存在本机');return;}
    writing=(async()=>{
      const epoch=authEpoch;
      try{
        const {text,rev,dirty}=syncState(slot);
        if(dirty){
          showStatus('正在备份…');
          const next=await api.write(slot.id,rev,text);
          if(!current(slot.id,epoch)||localStorage.getItem(activeKey)!==slot.id)return;
          synced(slot,next,text);
        }
        if(syncState(slot).dirty){queue();showStatus('本机有新进度');}
        else showStatus('已同步 · 保留最近 5 份历史');
      }catch(err){
        if(!current(slot.id,epoch))return;
        if(err.code==='conflict')conflict=true;
        showStatus(explain(err));throw err;
      }
    })();
    try{return await writing;}finally{writing=null;}
  }
  async function checkCloud(){
    if(erasing||!owns()||localStorage.getItem(activeKey)!==slot.id)return;
    if(!navigator.onLine){showStatus('本机保存 · 待联网同步');return;}
    const epoch=authEpoch,ticket=++readEpoch;
    try{
      if(writing)await writing.catch(()=>{});
      if(!current(slot.id,epoch)||ticket!==readEpoch)return;
      const before=syncState(slot).rev;
      const data=await api.read(slot.id);
      if(!current(slot.id,epoch)||ticket!==readEpoch||localStorage.getItem(activeKey)!==slot.id)return;
      // A slow read can predate an upload. Re-read after that write settles.
      if(writing){await writing.catch(()=>{});return checkCloud();}
      const {rev,text,dirty}=syncState(slot);
      if(rev!==before)return checkCloud();
      if(data?.payload===text){synced(slot,data.revision,text);conflict=false;}
      else if((data?.revision??0)!==rev){
        conflict=true;showStatus('云端版本不同 · 请选择存档');return;
      }else if(dirty){await upload();return;}
      showStatus('已同步 · 保留最近 5 份历史');
    }catch(err){if(current(slot.id,epoch)&&ticket===readEpoch)showStatus(explain(err));}
  }
  function start(){
    if(!loading)loading=connect((u,client)=>{
      api=client;user=u;authEpoch++;readEpoch++;ready();
      if(slot?.id&&!owns())showStatus('尚未同步 · 请登录原账号');
      if(!slot?.id&&!u)showStatus('游客 · 本机保存');
      if(!slot?.id&&u)showStatus('本机游客进度 · 未绑定');
      if(owns()){checkCloud();letters?.sync();}
      if(root()&&!working&&mode==='home')render();
    }).catch(err=>{loading=null;ready();throw err;});
    return loading;
  }
  function render(next='home'){
    mode=next;
    let heading='账号与存档',html='';
    const actions=pair(button('export','导出存档'),button('import','导入存档'))+
      '<input id="loadGame" type="file" accept=".json,application/json" hidden>'+
      (slot?.getItem('rollback')?button('undo','找回上一次本机存档'):'');
    if(next==='vault'){
      heading='本机自动备份';
      html=note('每天留一份，最多 14 个游戏日。恢复时只补回缺失的日记。')+
        (backupWarning?note(backupWarning):'')+
        backups.map((b,i)=>button('vault-'+i,new Date(b.at).toLocaleDateString('zh-CN')+' · '+decodeSave(b.text).town.life.pet.name+' · '+JSON.parse(b.letters).entries.length+' 篇')).join('')+
        (!backups.length&&!backupWarning?note('这台设备还没有备份'):'')+
        (globalThis.crypto?.subtle?button('portableBackup','独立加密备份',true):'')+
        (folderInfo?note(folderInfo):'')+button('home','返回');
    }else if(next==='portableBackup'){
      heading='独立加密备份';
      html=note('存档和日记一起带走。请另设至少 10 位备份口令，忘记口令将无法解密。')+
        '<label>备份口令<input id="sealWord" type="password" autocomplete="new-password" maxlength="256"></label>'+
        pair(button('seal','保存文件',true),button('unseal','打开文件'))+
        '<input id="loadArchive" hidden type="file" accept=".json,application/json">'+
        (globalThis.showDirectoryPicker&&globalThis.indexedDB&&!nativeApp?'<hr>'+note('可选择自己的文件夹。游戏开启并有新进度时，每天更新一份加密文件，不自动清理旧文件。')+
          (folderInfo?note(folderInfo)+button('detach','停止文件夹备份'):'')+button('folder','选择自动备份文件夹'):'')+button(globalThis.indexedDB?'vault':'home','返回');
    }else if(next==='erase'){
      heading='注销账号';
      const method=authMethod();
      html=note('将永久删除此账号、云端进度、日记、好友关系和本机账号副本。游客进度、其他设备离线副本和自行导出的文件会保留。')+
        note('先导出需要的存档和日记。注销无法撤销，仅保留防止旧设备回传的账号摘要。')+
        (method?'<label>输入“注销”确认<input autocomplete="off" id="eraseWord" maxlength="2"></label>'+
          (method==='password'?'<label>当前密码<input id="erasePassword" type="password" autocomplete="current-password"></label>':'')+
          button('eraseNow',method==='password'?'验证密码并永久删除':'用 '+(method==='google'?'Google':'Apple')+' 验证并永久删除'):note('请用原来的登录方式在浏览器中注销'))+
        button('home','取消',true);
    }else if(next==='paste'){
      heading='粘贴存档';
      html='<textarea id="pasted" rows="4" maxlength="60000" aria-label="存档内容" placeholder="长按这里粘贴存档"></textarea>'+
        button('readPaste','预览存档',true)+button('home','返回');
    }else if(next==='transfer'){
      heading='存档副本';
      html=note('复制后请妥善保管，内容包含你的狗狗资料。')+
        '<textarea id="portable" aria-label="存档副本" rows="4" readonly></textarea>'+
        button('copySave','复制存档',true)+button('home','返回');
    }else if(next==='login'||next==='register'){
      const reg=next==='register';
      heading=reg?'邮箱注册':'邮箱登录';
      html='<form id="emailForm"><label>邮箱<input id="loginEmail" type="email" required autocomplete="email" inputmode="email" maxlength="254"></label>'+
        '<label>密码<input id="loginPass" type="password" required autocomplete="'+(reg?'new':'current')+'-password" minlength="'+(reg?8:1)+'" maxlength="256" placeholder="'+(reg?'至少 8 位':'请输入密码')+'"></label>'+
        '<button class="row primary" type="submit">'+(reg?'注册并发送验证邮件':'登录')+'</button></form>'+
        pair(button(reg?'login':'register',reg?'已有账号':'注册账号'),button('reset','忘记密码'))+button('home','返回');
    }else if(next==='versions'){
      heading='选择云存档';
      html=files.map((item,i)=>{
        let name='存档不可用';
        try{name=decodeSave(item.payload).town.life.pet.name;}catch{}
        return button('version'+i,(i?'历史 '+i:'最新')+' · '+name+' · '+date(item.at),!i);
      }).join('')+(files.length&&profile(localStorage,files[0].uid).getItem(key)?button('keepLocal','用本机进度更新云端'):'')+button('home','返回');
    }else if(next==='preview'){
      heading=pending.title;
      const s=decodeSave(pending.text).town;
      html='<div class="face"><canvas id="restorePortrait"></canvas><span>'+s.life.pet.name+' · 第 '+s.visits+' 天<br><small>纪念卡 '+Object.keys(s.life.cards).length+' 张 · 饼干 '+s.bones+'</small></span></div>'+
        note(pending.info)+pair(button('home','取消'),button('confirm',pending.cta,true));
    }else{
      html='<div class="accountTop"><canvas id="profilePic"></canvas><div><b id="owner"></b><small id="syncStatus"></small></div></div>';
      if(!slot)html+=note('本机未允许储存，当前进度仅本次有效');
      else if(!cloudEnabled)html+=note('云服务尚未连接');
      else if(!user){
        if(providerReady('google'))html+=button('google','使用 Google 登录',true);
        if(providerReady('apple'))html+=button('apple','使用 Apple 登录');
        html+=pair(button('login','邮箱登录'),button('register','注册账号'));
        if(slot.id)html+=button('guest','返回游客小镇');
      }else if(!user.emailVerified){
        html+=note('请打开邮箱里的验证链接')+button('verify','我已验证邮箱',true)+button('resend','重新发送验证邮件');
      }else if(!owns()){
        html+=button('link','进入我的云存档',true)+note('首次使用可带上游客进度，已有云存档会先预览');
      }else{
        html+=pair(button('sync','立即备份',true),button('history','历史版本'));
      }
      if(slot)html+='<hr>'+actions;
      if(slot)html+=button('pasteSave','粘贴存档副本');
      if(slot&&globalThis.indexedDB)html+=button('vault','本机自动备份');
      else if(slot&&globalThis.crypto?.subtle)html+=button('portableBackup','独立加密备份');
      if(user)html+=button('logout','退出登录')+button('erase','注销账号');
      html+=(nativeApp?'':'<button type="button" class="textAction" data-action="install">安装与离线</button>')+
        '<button type="button" class="textAction" data-action="privacy">隐私说明</button>';
    }
    popup(heading,'<div id="accountPage">'+(isSimulator?note('本机模拟环境'):'')+html+'<p class="detail" role="status" id="accountMessage"></p></div>');
    if($('#profilePic')){
      let state;try{state=JSON.parse(slot?.getItem(key));}catch{}
      if(state?.life?.pet)portrait($('#profilePic'),state.life.pet,state.scarf);
      $('#owner').textContent=user?.email||state?.life?.pet?.name||'哈娜';
      showStatus(status);
    }
    if($('#restorePortrait')){
      const s=decodeSave(pending.text).town;portrait($('#restorePortrait'),s.life.pet,s.scarf);
    }
    const form=$('#emailForm');
    if(form)form.onsubmit=e=>{e.preventDefault();run('submit');};
    const input=$('#loadGame');
    if(input)input.onchange=()=>{const file=input.files[0];input.value='';if(file)run('file',file);};
    const archive=$('#loadArchive');
    if(archive)archive.onchange=()=>{const file=archive.files[0];archive.value='';if(file)run('archive',file);};
    root().onclick=e=>{const action=e.target.closest('[data-account]');if(action)run(action.dataset.account);};
  }
  function preview(text,title,info,cta,apply){
    decodeSave(text);
    pending={text,title,info,cta,apply};
    render('preview');
  }
  function localRestore(text){
    preview(text,'恢复本机进度','替换当前小镇，原进度将保留一份可撤销的副本。','确认恢复',()=>{
      if((localStorage.getItem(activeKey)||'')!==slot.id)throw Object.assign(Error(),{code:'sign-in'});
      restore(slot,text);activate(slot.id);
    });
  }
  async function choose(link){
    const uid=user.uid,epoch=authEpoch;
    const dest=profile(localStorage,uid);
    if(writing)await writing.catch(()=>{});
    const remote=await api.read(uid);
    if(!current(uid,epoch)||!root())return;
    const revision=remote?.revision||0;
    const onThisDevice=!!dest.getItem(key);
    const openLocal=async text=>{
      requireCurrent(uid,epoch);
      // Complete the fallible guest transfer before creating either town copy.
      // Otherwise a retry sees the destination town and skips its missing diary.
      if(!onThisDevice&&!slot.id&&letters)journal({slot:dest}).merge(letters.exportText());
      const next=await api.write(uid,revision,text);
      requireCurrent(uid,epoch);
      if(!onThisDevice)restore(dest,text);
      synced(dest,next,text);activate(uid);
    };
    if(link&&onThisDevice){
      const here=syncState(dest);
      if(here.rev===revision||here.text===remote?.payload){activate(uid);return;}
    }
    if(!remote){
      if(slot.id&&slot.id!==uid&&!onThisDevice)throw Object.assign(Error(),{code:'sign-in'});
      const text=encodeSave(onThisDevice?dest:slot);
      preview(text,'绑定我的小镇','使用这份进度建立云存档。首次绑定时带上游客日记，游客副本留在本机。','开始同步',()=>openLocal(text));
      return;
    }
    files=[remote,...remote.history].map(item=>({...item,uid,revision,epoch}));
    render('versions');
  }
  async function run(action,file){
    if(working)return;
    if(['login','register','home','erase','portableBackup'].includes(action)){render(action);return;}
    if(action==='export'&&nativeApp){
      try{const text=encodeSave(slot);render('transfer');$('#portable').value=text;}
      catch(err){message(explain(err));}return;
    }
    if(action==='copySave'){
      const input=$('#portable');if(!input)return;
      try{await navigator.clipboard.writeText(input.value);message('已复制，请妥善保管');}
      catch{input.focus();input.select();message('请长按复制');}
      return;
    }
    if(action==='pasteSave'){render('paste');return;}
    if(action==='readPaste'){
      const text=$('#pasted').value.trim();
      if(text)try{localRestore(text);}catch(err){message(explain(err));}return;
    }
    if(action==='unseal'){
      if(!$('#sealWord')?.value){message('输入备份口令后再选文件');return;}
      $('#loadArchive').click();return;
    }
    if(action==='import'){$('#loadGame').click();return;}
    const email=$('#loginEmail')?.value.trim(),pass=$('#loginPass')?.value;
    message('');setBusy(true);
    try{
      if(action==='export'){
        const blob=new Blob([encodeSave(slot)],{type:'application/json'});
        const a=document.createElement('a');a.href=URL.createObjectURL(blob);
        a.download='尾巴镇-'+new Date().toISOString().slice(0,10)+'.json';
        document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000);return;
      }
      if(action==='file'){
        if(file.size>60000)throw Object.assign(Error(),{code:'SAVE_TOO_LARGE'});
        const text=await file.text();if(root())localRestore(text);return;
      }
      if(action==='vault'){
        backups=[];folderInfo='';backupWarning='';
        try{
          backups=await vault.versions();
          if(vault.saveFailed())backupWarning='这次备份没写入，请检查空间。仍可打开已有备份。';
        }catch{backupWarning='本机备份暂时无法读取，仍可使用独立加密文件。';}
        try{folderInfo=await vault.folderStatus();}catch{}
        if(root())render('vault');return;
      }
      if(action==='detach'){
        await vault.detach();folderInfo='';if(root()){render('portableBackup');message('已停止自动写入，已有文件仍保留');}return;
      }
      if(['archive','seal','folder'].includes(action)){
        const password=$('#sealWord')?.value;
        if(!password||password.trim().length<10){message('请设置至少 10 位备份口令');return;}
        try{
          if(action==='archive'){
            if(file.size>32*1024*1024)throw Error('format');
            const b=await unseal(await file.text(),password);
            if(!root()||mode!=='portableBackup')return;
            backups=[b];action='vault-0';
          }else if(action==='folder'){
            await vault.folder(password);folderInfo=await vault.folderStatus();
            if(root())render('portableBackup');return;
          }else{
            const text=await seal(vault.snapshot(),await makeSeal(password));
            const filename='尾巴镇-加密备份-'+new Date().toISOString().slice(0,10)+'.json';
            if(nativeApp)await shareNativeFile({filename,text});
            else{
              const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:'application/json'}));a.download=filename;
              document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000);
            }
            message('加密文件已准备好');return;
          }
        }catch(e){
          message(e.name==='AbortError'?'已取消':action==='archive'?'口令不对或文件不完整，当前进度未改变':'保存失败，请检查文件权限和空间');return;
        }
      }
      if(action.startsWith('vault-')){
        const b=backups[Number(action.slice(6))];
        const target=slot.id?'当前账号，联网后会同步':'本机游客小镇';
        preview(b.text,'恢复备份',new Date(b.at).toLocaleDateString('zh-CN')+' · '+JSON.parse(b.letters).entries.length+' 篇日记。将恢复到'+target+'。原进度可撤销，日记只补缺失日期。','恢复',()=>{
          if((localStorage.getItem(activeKey)||'')!==slot.id)throw Object.assign(Error(),{code:'sign-in'});
          restore(slot,b.text,{letters,raw:b.letters});activate(slot.id);
        });return;
      }
      if(action==='undo'){localRestore(slot.getItem('rollback'));return;}
      if(action==='confirm'){if(pending)await pending.apply();return;}
      if(action==='guest'){activate('');return;}
      if(!api)api=await start();
      if(action==='eraseNow'){
        if(!user||$('#eraseWord')?.value!=='注销'){message('请先输入“注销”');return;}
        const uid=user.uid,method=authMethod(),password=$('#erasePassword')?.value,epoch=authEpoch;
        if(!method||method==='password'&&!password){message('请验证原来的登录方式');return;}
        let started=false;
        try{
          await api.remove(uid,method,password,async()=>{
            if(!root()||authEpoch!==epoch||api.user()?.uid!==uid)throw Object.assign(Error(),{code:'sign-in'});
            started=erasing=true;clearTimeout(updateTimer);
            if(writing)await writing.catch(()=>{});
            await letters?.stop();await vault?.stop();
            message('正在清除账号数据…');
          });
          if(localStorage.getItem(activeKey)===uid)localStorage.removeItem(activeKey);
          purgeSlot(localStorage,uid);
          await purgeVault(uid);
          location.reload();
        }catch(e){
          if(started){
            message('删除过程未完成，请重新验证并重试。已删除的部分无法恢复。');
            return;
          }
          throw e;
        }
        return;
      }
      if(action==='submit'||action==='google'||action==='apple'){
        if(action!=='submit')await api.loginWith(action);
        else if(mode==='register')await api.signUp(email,pass);
        else await api.signIn(email,pass);
        user=api.user();if(root())render();return;
      }
      if(action==='reset'){
        if(!email){message('请先填入邮箱');return;}
        await api.reset(email);message('如果邮箱已注册，请查收重置邮件');return;
      }
      if(action==='resend'){await api.resend();message('请查收验证邮件');return;}
      if(action==='verify'){await api.verify();user=api.user();if(root())render();return;}
      if(action==='logout'){
        if(owns()&&navigator.onLine){await upload().catch(()=>{});await letters?.sync(false);}
        await vault?.save().catch(()=>{});
        await api.signOut();activate('');return;
      }
      if(action==='link'||action==='history'){await choose(action==='link');return;}
      if(action==='sync'){
        if(conflict){await choose(false);return;}
        await upload();if(letters)message(await letters.sync());return;
      }
      if(action==='keepLocal'){
        const {uid,revision,epoch}=files[0],dest=profile(localStorage,uid),text=encodeSave(dest);
        preview(text,'保留本机进度','更新云端，上一份云存档会进入历史版本。','更新云端',async()=>{
          requireCurrent(uid,epoch);
          const next=await api.write(uid,revision,text);requireCurrent(uid,epoch);synced(dest,next,text);activate(uid);
        });return;
      }
      if(action.startsWith('version')){
        const {payload,uid,revision,epoch}=files[Number(action.slice(7))];
        preview(payload,'恢复云存档','先保存当前账号的本机副本，再用这份进度继续。','使用这份',async()=>{
          requireCurrent(uid,epoch);
          const dest=profile(localStorage,uid);
          const next=await api.write(uid,revision,payload);
          requireCurrent(uid,epoch);
          restore(dest,payload);synced(dest,next,encodeSave(dest));activate(uid);
        });
      }
    }catch(err){
      if(err.code==='conflict'){conflict=true;if(root())render();}
      message(explain(err));
    }finally{setBusy(false);}
  }
  window.addEventListener('online',()=>{checkCloud();letters?.sync();});
  window.addEventListener('pagehide',()=>vault?.save().catch(()=>{}));
  vault?.queue();
  window.addEventListener('offline',()=>{if(slot?.id)showStatus('离线 · 本机保存');});
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)vault?.save().catch(()=>{});
    if(!owns())return;
    if(document.hidden)upload().catch(()=>{});else checkCloud();
  });
  if(slot&&cloudEnabled&&window.top===window)start().catch(()=>showStatus('云服务暂时不可用'));
  return {queue,open(){
    if(working)return;
    syncPosition();render();
    if(slot&&cloudEnabled&&!api)start().catch(err=>message(explain(err)));
  },session,waitForSession};
}
