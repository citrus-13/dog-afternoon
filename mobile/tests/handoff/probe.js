// Copied into disposable simulator apps only. Every network destination is
// loopback. Drive the game's actual email, account, preview and diary screens.
import {isSimulator} from './town-cloud.js';
import {profile,activeKey} from './town-session.js';
import {key,fresh} from './town-state.js';
import {journal} from './town-journal.js';

const cap=globalThis.Capacitor, os=cap?.getPlatform?.();
if(!isSimulator||!cap?.isNativePlatform?.()||!['android','ios'].includes(os)||!globalThis.__TAIL_TOWN_NATIVE__)throw Error('Requires the disposable native test build');
const filesystem=cap.Plugins?.Filesystem||cap.registerPlugin('Filesystem');
const source=os==='__SOURCE_OS__', tag='demo-handoff';
const email='hand-off@example.invalid',password='demo-only-local-42';
const first='晴豆把小海星放在了我的鞋尖上。';
const colors=['#BF7733','#FCFCF7','#252219'];
const button=name=>document.querySelector('[data-account="'+name+'"]:not(:disabled)');
const stage=()=>localStorage.getItem(tag);
const wait=async (fn,name)=>{
  // Cold WKWebView starts on hosted iOS can outlast the first network call.
  const deadline=Date.now()+(os==='ios'?110000:45000);
  while(Date.now()<deadline){
    const value=fn();if(value)return value;
    await new Promise(resolve=>setTimeout(resolve,220));
  }
  throw Error('timeout-'+name);
};
const click=async name=>(await wait(()=>button(name),name)).click();
const assert=(ok,label)=>{if(!ok)throw Error(label);};
const report=async state=>{
  document.title=state;
  await filesystem.writeFile({path:'transfer.txt',data:state,directory:'CACHE',encoding:'utf8'});
};
async function run(){
  await report('START');
  const uid=localStorage.getItem(activeKey);
  if(!stage()){
    assert(!uid&&!localStorage.getItem(key),'device-not-empty');
    if(source){
      const dog=fresh(Date.now());
      dog.life.pet={...dog.life.pet,name:'晴豆',breed:'corgi',colors,blaze:true};
      dog.bones=47;dog.life.birthday='07-19';
      const slot=profile(localStorage);
      slot.setItem(key,JSON.stringify(dog));
      journal({slot,get:()=>dog}).write(first);
    }
    localStorage.setItem(tag,'login');
  }
  await import('./town.js');
  if(stage()==='removed'){
    assert(!source&&!uid&&!Object.keys(localStorage).some(k=>k.startsWith('tail-town.user.')),'stale-local-profile');
    await wait(()=>button('login'),'logged-out');
    await report('REMOVED');return;
  }
  if(stage()==='login'){
    assert(!uid,'unexpected-local-account');
    await click(source?'register':'login');
    document.querySelector('#loginEmail').value=email;
    document.querySelector('#loginPass').value=password;
    document.querySelector('#emailForm button[type=submit]').click();
    if(source){
      await wait(()=>button('verify'),'registration');
      await report('VERIFY');
      for(let i=0;i<20&&!button('link');i++){
        await new Promise(resolve=>setTimeout(resolve,1200));
        button('verify')?.click();
      }
    }
    if(!source){
      await report('LOGIN-SUBMITTED');
      let retried=false;
      await wait(()=>{
        if(button('link'))return true;
        const message=document.querySelector('#accountMessage')?.textContent||'';
        const submit=document.querySelector('#emailForm button[type=submit]:not(:disabled)');
        if(submit&&message.includes('网络不稳定')&&!retried){retried=true;submit.click();}
        else if(submit&&message)throw Error('sign-in-rejected');
        if(button('verify'))throw Error('import-not-verified');
      },'verified-session');
      await report('LOGIN-VERIFIED');
    }
    await click('link');
    if(!source){
      const latest=await wait(()=>button('version0'),'versions');
      assert(latest.textContent.includes('晴豆'),'remote-name');
      assert(!button('keepLocal'),'unexpected-local-progress');
      latest.click();
    }
    await wait(()=>button('confirm'),'preview');
    assert(document.querySelector('#accountPage').textContent.includes('晴豆'),'wrong-preview');
    localStorage.setItem(tag,'restore');
    await click('confirm');
    await wait(()=>false,'reload');return;
  }
  assert(uid,'no-active-account');
  await wait(()=>button('sync'),'persisted-auth');
  assert(document.querySelector('#owner').textContent===email,'wrong-user');
  if(stage()==='delete'){
    assert(!source&&email.endsWith('@example.invalid')&&isSimulator,'refuse-non-demo-removal');
    await click('erase');
    const word=document.querySelector('#eraseWord'),field=document.querySelector('#erasePassword');
    word.value='注销';field.value=password+'-wrong';
    await click('eraseNow');
    await wait(()=>button('eraseNow')&&document.querySelector('#accountMessage').textContent.includes('邮箱或密码不正确'),'wrong-password');
    assert(localStorage.getItem(activeKey)===uid&&profile(localStorage,uid).getItem(key),'removed-with-wrong-password');
    field.value=password;localStorage.setItem(tag,'removed');await click('eraseNow');
    await wait(()=>false,'deletion');return;
  }
  const slot=profile(localStorage,uid),dog=JSON.parse(slot.getItem(key));
  assert(dog.life.pet.name==='晴豆'&&dog.life.pet.breed==='corgi'&&dog.life.pet.blaze,'dog');
  assert(JSON.stringify(dog.life.pet.colors)===JSON.stringify(colors),'coat');
  assert(dog.bones===47&&dog.life.birthday==='07-19','progress');
  const diary=journal({slot,get:()=>dog});
  await click('sync');
  const entry=await wait(()=>diary.list()[0],'diary');
  assert(entry.text===first&&entry.dog.name==='晴豆','entry');
  await wait(()=>!JSON.parse(slot.getItem('tail-town.letter.v1.'+entry.day)).dirty,'writeback');
  if(stage()==='restore'){
    localStorage.setItem(tag,'restart');
    await report('RESTORED');return;
  }
  assert(stage()==='restart','restart');
  // Use the ordinary deep link to show the full memoir, including yesterday
  // if midnight fell between the two runs.
  location.replace('./town.html?app=1&emulator=1&place=letters&review=1');
}
async function review(){
  assert(stage()==='restart'&&localStorage.getItem(activeKey),'review-before-restart');
  await import('./town.js');
  const book=await wait(()=>document.querySelector('[data-letters-action="memoir"]'),'book');
  book.click();
  await wait(()=>document.querySelector('dialog')?.textContent.includes(first),'memoir');
  if(!source)localStorage.setItem(tag,'delete');
  await report('PASS');
}
(new URLSearchParams(location.search).has('review')?review():run()).catch(async e=>{
  const label=String(e.message).replace(/[^a-z0-9-]/gi,'_').slice(0,55);
  // Keep the actual screen for diagnosis. This fixture contains synthetic data only.
  await report('FAIL-'+label);
});
