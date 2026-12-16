// The game also plays in a plain browser. Installation and cache status are independent.
let promptEvent,launched=false,offline='正在准备离线资源…',busy=false,prepareAgain=false;
let update=null,onUpdate=()=>{},beforeReload=()=>{},reloading=false;
const standalone=()=>launched||navigator.standalone===true||matchMedia('(display-mode: standalone)').matches;
const $=q=>document.querySelector(q);
const iOS=()=>/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const release='1.10.0';
const title='尾巴镇 · '+release;
const apk='https://github.com/citrus-13/dog-afternoon/releases/download/v'+release+'-beta.1/TailTown-'+release+'.apk';
const mobile=()=>iOS()||/Android/.test(navigator.userAgent);
const embedded=()=>/MicroMessenger|Instagram|FBAN|FBAV|; wv\)/i.test(navigator.userAgent);
// Always construct a clean URL: invitation hashes, account and device parameters stay private.
const join=new URL('./town.html',location.href).href;
const shell=()=>document.querySelector('script[type="module"][src*="town.js"]')?.src;
async function reload(){
  if(!update||reloading)return;
  reloading=true;
  try{await beforeReload();location.reload();}
  catch{reloading=false;offline='暂时无法更新，请稍后重试';reflect();}
}
function acceptStatus(status){
  if(!status?.ready)return;
  offline='离线已就绪';
  const current=shell();
  if(current&&status.shell&&current!==status.shell&&update?.release!==status.release){
    update={available:true,release:status.release,reload};
    onUpdate(update);
  }
  reflect();
}
function reflect(){
  if(!$('#installPage'))return;
  $('#offlineState').textContent=offline;
  $('#offlineState').dataset.ready=String(offline==='离线已就绪');
  $('#nativeInstall').hidden=!promptEvent||standalone();
  $('#retryOffline').hidden=busy||offline==='离线已就绪';
  $('#updateTown').hidden=!update;
  $('#updateState').hidden=!update;
  $('#installGuide').textContent=standalone()?'已从主屏幕打开':embedded()?'从右上角选择用'+(iOS()?' Safari ':' Chrome ')+'打开':
    iOS()?'装到 iPhone 或 iPad 主屏幕':
    /Android/.test(navigator.userAgent)?'Chrome 菜单 → 添加到主屏幕 → 安装':
    '手机扫码，用 Safari 或 Chrome 打开';
}
export function installPanel(popup){
  popup(title,'<div id="installPage">'+
    '<img class="townLogo" width="70" height="70" src="./assets/town-192.png" alt="红领巾哈娜">'+
    (!mobile()&&!standalone()?'<img class="joinCode" width="158" height="158" alt="手机安装二维码" src="./assets/town-join.png">':'')+
    '<p id="installGuide"></p>'+
    (iOS()&&!standalone()?'<div class="appleSteps" id="appleSteps">'+
      '<p><b>1</b>在 Safari 里点「共享」</p><p><b>2</b>选「添加到主屏幕」</p>'+
      '<p><b>3</b>若有「作为网页 App 打开」，开启后点「添加」</p>'+
      '<small>首次从主屏幕打开时请联网。已有进度先绑定云存档或导出。</small></div>':'')+
    (iOS()&&!standalone()&&embedded()?'<button class="row" id="copySafari">复制 Safari 安装链接</button>':'')+
    '<p id="offlineState" role="status"></p>'+
    '<p id="updateState" role="status" hidden>新版已准备好，可以继续玩，方便时再更新。</p>'+
    '<button class="row primary" id="updateTown" hidden>保存并使用新版</button>'+
    '<button class="row primary" id="nativeInstall" hidden>安装尾巴镇</button>'+
    '<button class="row" id="retryOffline" hidden>重新准备离线资源</button>'+
    '<button class="row primary" data-action="close">进入小镇</button>'+
    (!iOS()&&!embedded()&&!globalThis.__TAIL_TOWN_NATIVE__?
      '<a class="textAction" id="androidDownload" rel="noopener noreferrer" target="_blank" href="'+apk+'">下载安卓 APK · '+release+'</a>':'')+
    '<button class="textAction" id="shareTown">分享小镇链接</button></div>');
  const copy=$('#copySafari');
  if(copy)copy.onclick=async()=>{
    const url=join+'?install=1';
    try{await navigator.clipboard.writeText(url);copy.textContent='已复制 · 在 Safari 粘贴打开';}
    catch{const input=document.createElement('input');input.readOnly=true;input.value=url;copy.replaceWith(input);input.select();}
  };
  $('#nativeInstall').onclick=async()=>{
    const event=promptEvent;if(!event)return;
    promptEvent=null;reflect();
    try{await event.prompt();await event.userChoice;}catch{/* menu is still available */}
  };
  $('#retryOffline').onclick=prepare;
  $('#updateTown').onclick=reload;
  $('#shareTown').onclick=async e=>{
    try{
      if(navigator.share){await navigator.share({title,url:join});return;}
      await navigator.clipboard.writeText(join);e.target.textContent='已复制小镇链接';
    }catch(err){
      if(err.name!=='AbortError'&&e.target.isConnected){
        const field=document.createElement('input');field.value=join;field.readOnly=true;
        e.target.replaceWith(field);field.select();
      }
    }
  };
  reflect();
}
async function inspect(worker){
  if(!worker)return null;
  const channel=new MessageChannel();
  return new Promise(resolve=>{
    let done=false;
    const finish=value=>{if(done)return;done=true;clearTimeout(timer);channel.port1.close();resolve(value);};
    const timer=setTimeout(()=>finish(null),5000);
    channel.port1.onmessage=e=>finish(e.data);
    try{worker.postMessage({type:'town-cache-check',shell:shell()},[channel.port2]);}catch{finish(null);}
  });
}
async function prepare(){
  if(busy){prepareAgain=true;return;}
  busy=true;offline='正在准备离线资源…';reflect();
  let timer;
  try{
    if(!('serviceWorker' in navigator))throw Error();
    const sw=navigator.serviceWorker;
    let active=sw.controller;
    if(!active||navigator.onLine){
      try{
        const reg=await sw.register('./town-sw.js',{scope:'./',updateViaCache:'none'});
        active=reg.active||active;
      }catch(err){if(!active)throw err;}
    }
    if(!active){
      const registration=await Promise.race([sw.ready,new Promise((_,reject)=>{timer=setTimeout(reject,24000);})]);
      active=registration.active;
    }
    const status=await inspect(active);
    if(sw.controller&&sw.controller!==active){prepareAgain=true;return;}
    if(!status?.ready)throw Error();
    offline='离线已就绪';acceptStatus(status);
  }catch{offline='尚未离线保存，请联网重试';}
  finally{clearTimeout(timer);busy=false;reflect();if(prepareAgain){prepareAgain=false;prepare();}}
}
export function initInstall(options={}){
  if(window.top!==window)return;
  onUpdate=options.onUpdate||onUpdate;
  beforeReload=options.beforeReload||beforeReload;
  window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();promptEvent=event;reflect();});
  window.addEventListener('appinstalled',()=>{launched=true;promptEvent=null;reflect();});
  window.addEventListener('online',prepare);
  window.addEventListener('focus',prepare);
  navigator.serviceWorker?.addEventListener('controllerchange',prepare);
  navigator.serviceWorker?.addEventListener('message',event=>{
    if(event.data?.type==='town-shell-ready'&&(!event.source||event.source===navigator.serviceWorker.controller))acceptStatus(event.data);
  });
  prepare();
}
