import test from 'node:test';
import assert from 'node:assert/strict';
import {socialUI} from '../town-social.js';
import {newLink,nextLink,publicDog} from '../town-social-data.js';

const alice='alice',bob='bob',codeA='000000000001',codeB='000000000002',id=codeA+'_'+codeB;
const at={toMillis:()=>Date.now()-90000000};
const deferred=()=>{let resolve;const promise=new Promise(done=>resolve=done);return {promise,resolve};};
class Element{
  constructor(attrs){
    this.dataset={};this.disabled=/\bdisabled\b/.test(attrs);this.value='';
    for(const [,key,value] of attrs.matchAll(/data-([\w-]+)="([^"]*)"/g))this.dataset[key.replace(/-([a-z])/g,(_,c)=>c.toUpperCase())]=value;
  }
  closest(selector){return selector==='[data-social-action]'?this:null;}
}
class Root{
  constructor(html,dialog){
    this.html=html;this.dialog=dialog;this.nodes=[];
    for(const [,attrs] of html.matchAll(/<button\b([^>]*)>/g))this.nodes.push(new Element(attrs));
    if(html.includes('<input')){this.input=new Element('');this.nodes.push(this.input);}
    if(html.includes('<form'))this.form={querySelector:()=>this.input};
  }
  closest(selector){return selector==='dialog'?this.dialog:null;}
  contains(el){return this.nodes.includes(el);}
  querySelector(selector){
    if(selector==='form')return this.form||null;
    const action=selector.match(/^\[data-social-action="([^"]+)"\]$/)?.[1];
    return this.nodes.find(node=>node.dataset.socialAction===action)||null;
  }
  querySelectorAll(selector){return selector==='button,input'?this.nodes:[];}
}
function harness({joined=true,link=true,waitForSession}={}){
  const dog=publicDog({name:'小云',breed:'puff',colors:null,blaze:false,scarf:'puff'}),data=new Map(),writes=[],messages=[],popups=[];
  let pendingRead=null,won=null,login=0;const visits=[],dialog={open:true},db={};
  if(joined)data.set('townProfiles/alice',{v:1,code:codeA,createdAt:at});
  data.set('townProfiles/bob',{v:1,code:codeB,createdAt:at});
  if(joined)data.set('townCodes/'+codeA,{v:1,uid:alice,dog});
  data.set('townCodes/'+codeB,{v:1,uid:bob,dog:{...dog,name:'小麦'}});
  if(link&&joined)data.set('townLinks/'+id,nextLink(newLink(alice,{uid:alice,code:codeA},{uid:bob,code:codeB},at),bob,'accept','',at));
  const snap=(path,value=data.get(path))=>({exists:()=>value!==undefined,data:()=>value,ref:{path},id:path.split('/').at(-1)});
  const sdk={
    doc:(_db,...parts)=>({path:parts.join('/')}),collection:(_db,...parts)=>({path:parts.join('/')}),
    query:(ref,filter)=>({...ref,filter}),where:(field,op,value)=>({field,op,value}),serverTimestamp:()=>at,
    async getDoc(ref){if(pendingRead){const wait=pendingRead;pendingRead=null;return wait.promise;}return snap(ref.path);},
    async getDocs(ref){return {docs:[...data.entries()].filter(([path,value])=>path.startsWith(ref.path+'/')&&path.split('/').length===ref.path.split('/').length+1&&(!ref.filter||value[ref.filter.field]?.includes(ref.filter.value))).map(([path,value])=>snap(path,value))};},
    async runTransaction(_db,fn){
      const updates=[];const result=await fn({get:ref=>sdk.getDoc(ref),set:(ref,value)=>updates.push([ref.path,value]),delete:ref=>updates.push([ref.path,null])});
      for(const [path,value]of updates){writes.push([path,value]);if(value)data.set(path,value);else data.delete(path);}return result;
    },
    async setDoc(ref,value){writes.push([ref.path,value]);data.set(ref.path,value);},
    async deleteDoc(ref){writes.push([ref.path,null]);data.delete(ref.path);},
    writeBatch(){const updates=[];return {set:(ref,value)=>updates.push([ref.path,value]),delete:ref=>updates.push([ref.path,null]),async commit(){
      for(const [path,value] of updates){writes.push([path,value]);if(value)data.set(path,value);else data.delete(path);}
    }};}
  };
  let current={sdk,db,uid:alice};
  const body={root:null,scrollTop:0,contains(root){return this.root===root;},querySelector(selector){return selector==='#townSocial'?this.root:null;}};
  const api=socialUI({get:()=>({life:{pet:dog},scarf:'puff'}),body,session:()=>current,waitForSession,popup(title,html){popups.push({title,html});body.root=new Root(html,dialog);},
    toast:message=>messages.push(message),signal(){},account(){login++;},visit:dog=>visits.push(dog),play(_dog,callback){won=callback;}});
  const click=async action=>{
    const node=body.root.querySelector('[data-social-action="'+action+'"]');assert.ok(node,'button exists: '+action);
    const event={target:node,preventDefault(){},stopPropagation(){}};
    if(node.onclick)return await node.onclick(event);return await body.root.onclick(event);
  };
  return {api,data,writes,messages,popups,body,dialog,visits,click,login:()=>login,win:()=>won?.(),
    session(value){current=value===null?null:{sdk,db,uid:value};},
    defer(){const wait=deferred();pendingRead=wait;return {resolve:value=>wait.resolve(snap('deferred',value))};},
    async search(value){body.root.input.value=value;await body.root.form.onsubmit({preventDefault(){}});},
    replace(){body.root=new Root('<p>different sheet</p>',dialog);},html:()=>body.root.html};
}

test('a direct mail link waits for saved sign-in and reads the correct friends',async t=>{
  const auth=deferred(),h=harness({waitForSession:()=>auth.promise});t.after(()=>h.api.leave());
  h.session(null);const opening=h.api.open();assert.match(h.html(),/正在取来/);assert.doesNotMatch(h.html(),/登录或注册/);
  h.session(alice);auth.resolve();await opening;assert.match(h.html(),/小麦/);assert.equal(h.writes.length,0);
});
test('a late initial identity cannot reopen mail, and a missing identity still offers login',async t=>{
  for(const action of ['close','replace','missing']){
    const auth=deferred(),h=harness({waitForSession:()=>auth.promise});t.after(()=>h.api.leave());
    h.session(null);const opening=h.api.open();
    if(action==='close')h.api.leave();
    if(action==='replace')h.replace();
    if(action!=='missing')h.session(alice);
    auth.resolve();await opening;
    assert.doesNotMatch(h.html(),/小麦/);
    if(action==='missing')assert.match(h.html(),/登录或注册/);
    else assert.equal(h.popups.length,1);
  }
});
test('social sheet invites explicit opt-in and does not create data just by opening',async t=>{
  const h=harness({joined:false});t.after(()=>h.api.leave());await h.api.open();
  assert.match(h.html(),/开启好友来信/);assert.match(h.html(),/私人日记、照片、邮箱与云存档不会公开/);assert.equal(h.writes.length,0);
  await h.click('join');assert.ok(h.data.get('townProfiles/alice').code);assert.match(h.html(),/凭小镇号找朋友/);
});
test('signed-out account link remains actionable and reveals no prior friends',async t=>{
  const h=harness();t.after(()=>h.api.leave());h.session(null);await h.api.open();
  assert.match(h.html(),/登录或注册/);assert.equal(h.html().includes('小麦'),false);await h.click('account');assert.equal(h.login(),1);
});
test('a late read cannot repaint a closed or replaced sheet',async()=>{
  const h=harness(),wait=h.defer(),opening=h.api.open();assert.equal(h.popups.length,1);
  h.replace();wait.resolve({v:1,code:codeA});await opening;assert.equal(h.popups.length,1);assert.equal(h.html(),'<p>different sheet</p>');h.api.leave();
});
test('a late read cannot reveal the old account after account switch',async()=>{
  const h=harness(),wait=h.defer(),opening=h.api.open();h.session(bob);wait.resolve({v:1,code:codeA});await opening;
  assert.equal(h.popups.length,1);assert.equal(h.html().includes('小麦'),false);assert.equal(h.writes.length,0);h.api.leave();
});
test('existing friend number opens the pair instead of offering a duplicate request',async t=>{
  const h=harness();t.after(()=>h.api.leave());await h.api.open();await h.search(codeB);
  assert.match(h.html(),/打开我们的来信/);assert.equal(h.html().includes('data-social-action="request-found"'),false);assert.equal(h.writes.length,0);
});
test('shared task only contributes after the actual game callback, once',async t=>{
  const h=harness();t.after(()=>h.api.leave());await h.api.open();await h.click('detail:'+id);
  assert.match(h.html(),/共同进度 0 \/ 2/);await h.click('play');assert.equal(h.writes.length,0);
  await h.win();assert.equal(h.data.get('townLinks/'+id).task.a,true);assert.equal(h.data.get('townLinks/'+id).task.b,false);
  const writes=h.writes.length;await h.win();assert.equal(h.writes.length,writes);assert.match(h.messages.at(-1),/接球爪印已寄到/);
});
test('game completion after sign-out or another social session cannot write progress',async t=>{
  const h=harness();t.after(()=>h.api.leave());await h.api.open();await h.click('detail:'+id);await h.click('play');h.session(bob);await h.win();assert.equal(h.writes.length,0);
  h.session(alice);await h.api.open();await h.click('detail:'+id);await h.click('play');await h.api.open();await h.win();assert.equal(h.writes.length,0);
});
test('gift inbox and return controls appear only for the corresponding states',async t=>{
  const h=harness();t.after(()=>h.api.leave());
  let link=h.data.get('townLinks/'+id);link=nextLink(link,bob,'gift','shell',at);h.data.set('townLinks/'+id,link);
  await h.api.open();await h.click('tab:inbox');assert.match(h.html(),/1 件来信/);await h.click('detail:'+id);assert.match(h.html(),/拆开礼物/);
  await h.click('do:open');assert.match(h.html(),/选一张回信/);await h.click('reply:paw');assert.equal(h.data.get('townLinks/'+id).giftB.reply,'paw');
});
test('visit callback receives only the approved dog, never room or save payload',async t=>{
  const h=harness();t.after(()=>h.api.leave());let link=h.data.get('townLinks/'+id);
  link=nextLink(link,alice,'invite','',at);link=nextLink(link,bob,'approve','',at);h.data.set('townLinks/'+id,link);
  await h.api.open();await h.click('detail:'+id);await h.click('arrive');assert.equal(h.visits.length,1);assert.equal(h.visits[0].name,'小麦');
  assert.deepEqual(Object.keys(h.visits[0]).sort(),['blaze','breed','colors','name','scarf']);assert.equal(h.data.get('townLinks/'+id).visitA.state,'arrived');
});
test('pending visit cannot show an arrival action and removal requires a separate confirmation',async t=>{
  const h=harness();t.after(()=>h.api.leave());await h.api.open();await h.click('detail:'+id);await h.click('do:invite');
  assert.equal(h.html().includes('data-social-action="arrive"'),false);await h.click('remove-confirm');
  assert.equal(h.data.get('townLinks/'+id).status,'accepted');await h.click('do:remove');assert.equal(h.data.get('townLinks/'+id).status,'removed');assert.equal(h.data.get('townLinks/'+id).visitA.state,'none');
});
test('a pending operation cannot deliver a guest into a different sheet',async()=>{
  const h=harness();let link=h.data.get('townLinks/'+id);link=nextLink(nextLink(link,alice,'invite','',at),bob,'approve','',at);h.data.set('townLinks/'+id,link);
  await h.api.open();await h.click('detail:'+id);const wait=h.defer(),arrival=h.click('arrive');h.replace();wait.resolve(link);await arrival;
  assert.equal(h.visits.length,0);assert.equal(h.writes.length,0);assert.equal(h.html(),'<p>different sheet</p>');h.api.leave();
});
test('closing social first requires explicit confirmation, then removes all social data',async t=>{
  const h=harness();t.after(()=>h.api.leave());await h.api.open();await h.click('tab:code');await h.click('erase-confirm');
  assert.ok(h.data.has('townProfiles/alice'));assert.match(h.html(),/自己的养成存档和私人日记会保留/);
  await h.click('erase');assert.equal(h.data.has('townProfiles/alice'),false);assert.equal(h.data.has('townCodes/'+codeA),false);assert.equal(h.data.has('townLinks/'+id),false);assert.match(h.html(),/开启好友来信/);
});
test('opening after interrupted deletion offers cleanup before a new town number',async t=>{
  const h=harness();t.after(()=>h.api.leave());h.data.delete('townProfiles/alice');h.data.delete('townCodes/'+codeA);
  await h.api.open();assert.match(h.html(),/完成上次的来信清理/);assert.equal(h.html().includes('data-social-action="join"'),false);
  await h.click('erase');assert.equal(h.data.has('townLinks/'+id),false);assert.match(h.html(),/开启好友来信/);
});
