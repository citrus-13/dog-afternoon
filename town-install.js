// The beta also plays in a plain browser. Installation and cache status are independent.
let promptEvent,launched=false,offline='正在准备离线资源…',busy=false;
const standalone=()=>launched||navigator.standalone===true||matchMedia('(display-mode: standalone)').matches;
const $=q=>document.querySelector(q);
const iOS=()=>/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const mobile=()=>iOS()||/Android/.test(navigator.userAgent);
const embedded=()=>/MicroMessenger|Instagram|FBAN|FBAV|; wv\)/i.test(navigator.userAgent);
const join=new URL('./town.html?install=1',location.href).href;
function reflect(){
  if(!$('#installPage'))return;
  $('#offlineState').textContent=offline;
  $('#offlineState').dataset.ready=String(offline==='离线已就绪');
  $('#nativeInstall').hidden=!promptEvent||standalone();
  $('#retryOffline').hidden=busy||offline==='离线已就绪';
  $('#installGuide').textContent=standalone()?'已从主屏幕打开':embedded()?'从右上角选择用'+(iOS()?' Safari ':' Chrome ')+'打开':
    iOS()?'Safari 共享 → 添加到主屏幕 → 作为网页 App 打开':
    /Android/.test(navigator.userAgent)?'Chrome 菜单 → 添加到主屏幕 → 安装':
    '手机扫码，用 Safari 或 Chrome 打开';
}
export function installPanel(popup){
  popup('尾巴镇 · 内测版','<div id="installPage">'+
    '<img class="townLogo" width="70" height="70" src="./assets/town-192.png" alt="红领巾哈娜">'+
    (!mobile()&&!standalone()?'<img class="joinCode" width="158" height="158" alt="手机安装二维码" src="./assets/town-join.png">':'')+
    '<p id="installGuide"></p><p id="offlineState" role="status"></p>'+
    '<button class="row primary" id="nativeInstall" hidden>安装尾巴镇</button>'+
    '<button class="row" id="retryOffline" hidden>重新准备离线资源</button>'+
    '<button class="row primary" data-action="close">进入小镇</button>'+
    '<button class="textAction" id="inviteBeta">分享内测链接</button></div>');
  $('#nativeInstall').onclick=async()=>{
    const event=promptEvent;if(!event)return;
    promptEvent=null;reflect();
    try{await event.prompt();await event.userChoice;}catch{/* menu is still available */}
  };
  $('#retryOffline').onclick=prepare;
  $('#inviteBeta').onclick=async e=>{
    try{
      if(navigator.share){await navigator.share({title:'尾巴镇',url:join});return;}
      await navigator.clipboard.writeText(join);e.target.textContent='已复制内测链接';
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
  if(!worker)return false;
  const channel=new MessageChannel();
  return new Promise(resolve=>{
    const finish=value=>{clearTimeout(timer);channel.port1.close();resolve(value);};
    const timer=setTimeout(()=>finish(false),5000);
    channel.port1.onmessage=e=>finish(e.data?.ready===true);
    worker.postMessage({type:'town-cache-check'},[channel.port2]);
  });
}
async function prepare(){
  if(busy)return;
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
    if(!await inspect(active))throw Error();
    offline='离线已就绪';
  }catch{offline='尚未离线保存，请联网重试';}
  finally{clearTimeout(timer);busy=false;reflect();}
}
export function initInstall(){
  if(window.top!==window)return;
  window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();promptEvent=event;reflect();});
  window.addEventListener('appinstalled',()=>{launched=true;promptEvent=null;reflect();});
  window.addEventListener('online',prepare);
  navigator.serviceWorker?.addEventListener('controllerchange',prepare);
  prepare();
}
