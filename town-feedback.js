// Local, per-device choices. No remote audio assets, analytics or autoplay.
const key='tail-town.feedback.v1';
export function feedback(){
  let sound=false,haptic=true,ctx;
  try{
    const saved=JSON.parse(localStorage.getItem(key));
    sound=saved?.sound===true;haptic=saved?.haptic!==false;
  }catch{}
  const audio=window.AudioContext||window.webkitAudioContext;
  const bridge=window.__TAIL_TOWN_NATIVE__&&window.Capacitor;
  const vibrations=!!bridge||typeof navigator.vibrate==='function';
  function unlock(){
    if(!sound||!audio)return;
    try{
      ctx??=new audio();
      if(ctx.state==='suspended')ctx.resume().catch(()=>{});
    }catch{sound=false;}
  }
  window.addEventListener('pointerdown',unlock,{passive:true});
  window.addEventListener('keydown',unlock);
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden&&ctx?.state==='running')ctx.suspend().catch(()=>{});
  });
  const tones={whistle:[932,1245],drive:[1245,932],bark:[294,233],note0:[392],note1:[494],note2:[587],stroke:[392,494],brush:[440],paw:[587,880],sniff:[330,392],found:[523,659,784,1047],
    dig:[440,659,880],pick:[494,740],gift:[523,659,784],fetch:[392,523,659],shore:[659,988],
    race:[440,554,659],celebrate:[523,659,784,1047],water:[587,494],plant:[330,523],place:[392,523]};
  function signal(kind,tactile=true){
    if(document.hidden)return;
    if(vibrations&&haptic&&tactile&&['stroke','brush','paw','found','bark','whistle','drive'].includes(kind)){
      try{
        if(bridge?.Plugins?.Haptics)bridge.Plugins.Haptics.impact({style:kind==='found'?'MEDIUM':'LIGHT'}).catch(()=>{});
        else navigator.vibrate(kind==='stroke'?8:kind==='brush'?5:kind==='found'?[10,55,12]:12);
      }catch{}
    }
    if(!sound||ctx?.state!=='running'||!Object.hasOwn(tones,kind))return;
    try{
      tones[kind].forEach((hz,i)=>{
        const start=ctx.currentTime+i*.088;
        const osc=ctx.createOscillator(),gain=ctx.createGain();
        osc.type='sine';osc.frequency.value=hz;
        gain.gain.setValueAtTime(0,start);
        gain.gain.linearRampToValueAtTime(kind==='stroke' ? .025 : kind==='brush' ? .013 : .055,start+.012);
        gain.gain.exponentialRampToValueAtTime(.0001,start+.28);
        osc.connect(gain);gain.connect(ctx.destination);
        osc.onended=()=>{osc.disconnect();gain.disconnect();};
        osc.start(start);osc.stop(start+.31);
      });
    }catch{/* An audio interruption must never interrupt saving. */}
  }
  function toggle(kind){
    if(kind==='sound'){sound=!sound;unlock();if(sound)signal('pick');}
    if(kind==='haptic'){haptic=!haptic;if(haptic)signal('paw');}
    try{localStorage.setItem(key,JSON.stringify({sound,haptic}));}catch{}
  }
  function controls(){
    const button=(key,title,on)=>'<button class="row" role="switch" aria-checked="'+on+'" data-action="toggle:'+key+'">'+title+'<small>'+(on?'开':'关')+'</small></button>';
    return '<div class="pair switches">'+(audio?button('sound','音效',sound):'')+(vibrations?button('haptic','振动',haptic):'')+'</div>';
  }
  return {signal,toggle,controls};
}

export const privacy=`<article class="privacy">
  <h2>本机进度</h2><p>可以直接以游客身份玩。清除浏览器数据、换浏览器或换设备，可能找不到原进度。换机前可以导出存档，或登录后绑定云存档。</p>
  <h2>照片和邀请</h2><p>照片在这台设备上取色，生成像素形象。小镇首次分享时生成随机门牌，用来分辨同名好友。邀请和回访链接都会带门牌。邀请链接会带上狗狗昵称、外观、小院和客厅布置。回访链接带昵称、外观、客厅和所选爪印。搭档链接仅带随机门牌、狗狗昵称、外观和任务信息。气味链接包含小狗昵称、外观、随机门牌、礼物、游戏里的三处脚印和随机编号，不获取你的实际位置。拿到链接的人都能看到这些信息。</p>
  <h2>登录与云存档</h2><p>登录由 Firebase 提供。绑定后同步狗狗资料、生日、偏好、成长、心事簿、装修、邻居故事、好友册和小镇进度，保留最近 5 份历史版本。原始照片、家庭设备设置和实际出粮流水不在云存档里。</p>
  <p>退出账号后，本机仍保留该账号的离线进度。共用设备请留意隐私。导出的存档文件也包含狗狗资料，请自行保管。</p>
  <h2>私人日记</h2><p>绑定后，日记按天单独同步，包含留言、当日小狗形象和游戏天气。好友无法查看。每日自动备份保存在本机，最多保留 14 个游戏日。清除设备数据可能同时清除本机备份。独立加密文件由你保管，授权文件夹自动备份后，浏览器会保存文件夹授权和不可导出的加密密钥。停用后已有文件仍保留。</p>
  <h2>好友来信</h2><p>自愿开通后，知道完整小镇号的已验证玩家可以查询小狗昵称、外观和用于联系的账号标识。申请、串门、任务、礼物和最近 80 条共同故事仅双方可见。注销会清除账号、云端进度、日记、好友关系和本机该账号副本，无法撤回。自行导出的文件和其他设备的离线副本请另行处理。</p>
  <h2>喂食</h2><p>玩游戏只会投喂虚拟狗粮。实体出粮需要另行配对家庭面板并确认。</p>
  <a href="https://firebase.google.com/support/privacy?hl=zh-cn" target="_blank" rel="noopener noreferrer">Firebase 隐私说明 ↗</a>
</article><button class="row" data-action="account">返回账号与存档</button>`;
