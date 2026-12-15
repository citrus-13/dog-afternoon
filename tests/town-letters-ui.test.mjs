import {test} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {drawDog} from '../town-dogs.js';
import {letterDay,letterCalendar,letterIllustration,letterMemoirHTML,lettersUI} from '../town-letters-ui.js';

const pet={name:'云朵',breed:'hana',scarf:'bear',colors:['#a57652','#54362d','#ead7ab'],blaze:true,crown:true};
const entry=(day,text='一起听了一会儿雨。',dog=pet)=>({day,text,dog:structuredClone(dog),weather:'小雨',createdAt:1,updatedAt:2});
const RealDate=Date;
async function fixedClock(run){
  let now=+new RealDate(2026,11,15,12);
  globalThis.Date=class extends RealDate{constructor(...args){super(...(args.length?args:[now]));}static now(){return now;}};
  try{return await run(value=>{now=value;});}finally{globalThis.Date=RealDate;}
}
const decode=s=>s.replace(/&(?:amp|lt|gt|quot|#39);/g,c=>({'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&#39;':"'"}[c]));

// Small DOM surface for the controller contract: popup calls leave before
// replacing #content, as the real host does. All data below is synthetic.
class Node{
  constructor(selector,attributes='',text=''){
    this.selector=selector;this.dataset={};this.textContent=decode(text);this.value=decode(text);this.disabled=/\bdisabled\b/.test(attributes);
    this.classes=new Set();this.classList={toggle:(name,on)=>on?this.classes.add(name):this.classes.delete(name)};
    this.attributes={};this.files=[];this.clicked=0;this.focused=0;
    for(const [,key,value] of attributes.matchAll(/data-([\w-]+)="([^"]*)"/g))this.dataset[key.replace(/-([a-z])/g,(_,c)=>c.toUpperCase())]=decode(value);
  }
  matches(selector){return selector===this.selector;}
  closest(selector){return selector==='[data-letters-action]'&&this.dataset.lettersAction?this:null;}
  setAttribute(name,value){this.attributes[name]=value;}
  click(){this.clicked++;}
  focus(){this.focused++;}
  remove(){this.removed=true;}
}
class Root{
  constructor(html){
    this.html=html;this.nodes=new Map();
    for(const [,attrs,text] of html.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/g)){
      const node=new Node('[data-letters-action]',attrs,text),key=node.dataset.lettersAction;
      if(key)this.nodes.set('[data-letters-action="'+key+'"]',node);
    }
    const textarea=html.match(/<textarea\b([^>]*)>([\s\S]*?)<\/textarea>/);
    if(textarea)this.nodes.set('[data-letters-text]',new Node('[data-letters-text]',textarea[1],textarea[2]));
    for(const selector of ['[data-letters-count]','[data-letters-status]','[data-letters-file]','.lettersLeaf'])this.nodes.set(selector,new Node(selector));
    for(const name of ['year','month','filter-year','filter-month'])this.nodes.set('[data-letters-'+name+']',new Node('[data-letters-'+name+']'));
  }
  querySelector(selector){return this.nodes.get(selector)||null;}
  contains(node){return Array.from(this.nodes.values()).includes(node);}
}
function harness(overrides={}){
  let api,saved=overrides.entries||[],conflictItems=overrides.conflictItems||[];
  const writes=[],signals=[],titles=[],elements=[],downloads=[],printCalls=[];
  const doc={createElement(tag){
    const node=new Node(tag);node.style={};node.contentWindow={focus(){printCalls.push('focus');},print(){printCalls.push('print');},addEventListener(type,fn){node.afterprint=fn;}};
    elements.push(node);if(tag==='a')node.click=()=>downloads.push({href:node.href,filename:node.download});return node;
  },body:{append(node){node.appended=true;}}};
  const body={root:null,ownerDocument:doc,querySelector(selector){return selector==='#lettersPage'?this.root:null;},contains(node){return this.root===node;}};
  api=lettersUI({get:()=>({life:{pet},scarf:'bear'}),body,popup(title,html){api?.leave();titles.push(title);body.root=new Root(html);},list:()=>saved,
    write:(text,day)=>{writes.push({text,day});const item=entry(day,text);saved=[item,...saved.filter(e=>e.day!==day)];return item;},
    download:async()=>{},restore:async()=>{},sync:async()=>'未登录，日记已保存在本机。',conflicts:()=>conflictItems,
    resolve:(day,choice)=>{const c=conflictItems.find(c=>c.day===day);saved=[c[choice],...saved.filter(e=>e.day!==day)];conflictItems=conflictItems.filter(c=>c.day!==day);},signal:s=>signals.push(s),...overrides});
  const click=action=>{const node=body.root.querySelector('[data-letters-action="'+action+'"]');assert.ok(node,'button exists: '+action);return body.root.onclick({target:node});};
  const input=text=>{const field=body.root.querySelector('[data-letters-text]');field.value=text;body.root.oninput({target:field});};
  const change=(name,value)=>{const target=body.root.querySelector('[data-letters-'+name+']');target.value=value;body.root.onchange({target});};
  return {api,body,writes,signals,titles,elements,downloads,printCalls,click,input,change,entries:()=>saved,replaceEntries:entries=>{saved=entries;},status:()=>body.root.querySelector('[data-letters-status]').textContent};
}

test('local dates are correct on both sides of UTC and calendars retain leap days',()=>{
  const moduleURL=new URL('../town-letters-ui.js',import.meta.url).href;
  const code='import {letterDay} from '+JSON.stringify(moduleURL)+';process.stdout.write(letterDay(new Date("2026-12-14T23:30:00Z")))';
  for(const [tz,expected] of [['Europe/Paris','2026-12-15'],['America/Los_Angeles','2026-12-14'],['Pacific/Kiritimati','2026-12-15']]){
    const actual=execFileSync(process.execPath,['--input-type=module','-e',code],{env:{...process.env,TZ:tz},encoding:'utf8'});assert.equal(actual,expected);
  }
  const leap=letterCalendar('2024-02',[entry('2024-02-29')],'2024-02-29');
  assert.equal(leap.filter(Boolean).length,29);assert.equal(leap[3].day,'2024-02-01');assert.equal(leap.find(c=>c?.n===29).saved,true);
  assert.equal(letterCalendar('2025-02').filter(Boolean).length,28);assert.deepEqual(letterCalendar('2026-13'),[]);
  const current=letterCalendar('2026-12',[entry('2026-12-15')],'2026-12-15');
  assert.equal(current[0],null);assert.equal(current[1].day,'2026-12-01');assert.equal(current.find(c=>c?.n===15).today,true);
  assert.equal(current.find(c=>c?.n===16).future,true);
});

function svgPixels(svg){
  const pixels=new Uint32Array(224*112);
  for(const [,color,path] of svg.matchAll(/<path fill="(#[\da-f]{6})" d="([^"]*)"\/>/g)){
    const value=parseInt(color.slice(1),16)+0xff000000;
    for(const [,sx,sy,sw,back] of path.matchAll(/M(\d+) (\d+)h(\d+)v1h-(\d+)z/g)){
      const x=+sx,y=+sy,w=+sw;assert.equal(w,+back);assert.ok(x+w<=224&&y<112);
      pixels.fill(value,y*224+x,y*224+x+w);
    }
  }
  return pixels;
}
test('illustrated snapshots preserve the actual pixel dog, coat, crown and scarf with correct paint order',()=>{
  for(const breed of ['hana','puff','corgi','bear']){
    const dog={...pet,breed},item=entry('2026-12-15','一页。',dog),before=structuredClone(item);
    const image=letterIllustration(item),pixels=svgPixels(image),expected=new Map();
    drawDog({fillStyle:'#000000',fillRect(x,y,w,h){for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)expected.set(j*224+i,parseInt(this.fillStyle.slice(1),16)+0xff000000);}},breed,112,96,{pet:dog,scarf:'bear',pose:'idle',time:.2,dir:'down'});
    assert.ok(pixels.every(Boolean),'complete opaque scene');assert.ok(expected.size>400);
    for(const [index,color] of expected)assert.equal(pixels[index],color,'the exported dog matches drawDog at every painted pixel');
    assert.ok(pixels.includes(0xff54362d));assert.ok(pixels.includes(0xffffca41));assert.deepEqual(item,before);
    assert.notEqual(image,letterIllustration({...item,dog:{...dog,scarf:'puff'}}));
  }
  assert.equal(new Set([12,13,14,15].map(d=>letterIllustration(entry('2026-12-'+d)))).size,4);
  const hostile={...pet,name:'"><img src=x onerror="alert(1)">',colors:['url(x)','#fff','red']};
  const safe=letterIllustration(entry('2026-12-15','',hostile));
  assert.doesNotMatch(safe,/<img|onerror="|fill="url|fill="red/);assert.match(safe,/&lt;img/);
});

test('standalone memoir preserves every year and snapshot, escapes text, and has no external or executable content',()=>{
  const entries=[entry('2026-12-15','末页。'),entry('2021-01-02','<script>alert("x")</script>\n& 今天。',{...pet,name:'旧名字'}),entry('2025-08-03','中间一页。')];
  const before=structuredClone(entries),html=letterMemoirHTML(entries,{dog:{...pet,name:'云朵 <3'}});
  assert.match(html,/^<!doctype html>/);assert.match(html,/<html lang="zh-CN">/);assert.match(html,/Content-Security-Policy/);
  assert.match(html,/和云朵 &lt;3的小日子/);assert.match(html,/&lt;script&gt;alert\(&quot;x&quot;\)&lt;\/script&gt;\n&amp; 今天。/);
  assert.ok(html.indexOf('2021年1月2日')<html.indexOf('2025年8月3日'));
  assert.equal((html.match(/class="leaf"/g)||[]).length,3);assert.match(html,/旧名字 · 小雨/);
  assert.match(html,/href="#month-2021-01"/);assert.match(html,/@media print/);assert.match(html,/break-after:page/);
  assert.doesNotMatch(html,/<(?:script|link|iframe|img|object|embed)\b/i);
  assert.doesNotMatch(html,/(?:src|href)=["'](?:https?:|\/\/|javascript:)|@import|url\(/i);
  assert.deepEqual(entries,before);
});

test('memoir export is not capped to recent entries and an empty book is still valid',()=>{
  const entries=Array.from({length:210},(_,i)=>{const date=new Date(2025,0,1+i,12);return entry(letterDay(date),'第 '+i+' 个合成日子。');});
  const html=letterMemoirHTML(entries.reverse(),{dog:pet});
  assert.equal((html.match(/class="leaf"/g)||[]).length,210);
  assert.match(html,/第 0 个合成日子。/);assert.match(html,/第 209 个合成日子。/);
  assert.match(letterMemoirHTML([],{dog:pet}),/还没有写下的日子/);
});

test('today works without login, counts Unicode characters and overwrites just today',()=>fixedClock(async()=>{
  const yesterday=entry('2026-12-14','昨天的一页。'),h=harness({entries:[yesterday]});h.api.open();
  assert.equal(h.body.root.querySelector('[data-letters-action="save"]').disabled,true);
  h.input('🐾'.repeat(120));assert.equal(h.body.root.querySelector('[data-letters-count]').textContent,'120 / 120');
  assert.equal(h.body.root.querySelector('[data-letters-action="save"]').disabled,false);
  h.input('🐾'.repeat(121));assert.equal(h.body.root.querySelector('[data-letters-action="save"]').disabled,true);await h.click('save');assert.equal(h.writes.length,0);
  h.input('今天的第一句。');await h.click('save');assert.deepEqual(h.writes,[{text:'今天的第一句。',day:'2026-12-15'}]);assert.match(h.status(),/已经收好/);
  h.input('改写今天。');await h.click('save');assert.equal(h.entries().length,2);assert.equal(h.entries()[0].text,'改写今天。');assert.deepEqual(h.entries()[1],yesterday);
  assert.deepEqual(h.signals,['paw','paw']);await h.click('sync');assert.match(h.status(),/未登录.*本机/);
}));

test('draft survives tab changes and a failed write; midnight requires a fresh deliberate save',()=>fixedClock(async setNow=>{
  const h=harness();h.api.open();h.input('没有收好的小事。');await h.click('calendar');await h.click('today');
  assert.equal(h.body.root.querySelector('[data-letters-text]').value,'没有收好的小事。');
  setNow(+new RealDate(2026,11,16,0,1));await h.click('save');assert.equal(h.writes.length,0);assert.match(h.status(),/新的一天/);
  assert.equal(h.body.root.querySelector('[data-letters-text]').value,'没有收好的小事。');
  await h.click('save');assert.equal(h.writes[0].day,'2026-12-16');
  const failed=harness({write(){throw Error('设备空间不足，文字还在。');}});failed.api.open();failed.input('重要的小事。');await failed.click('save');
  assert.equal(failed.body.root.querySelector('[data-letters-text]').value,'重要的小事。');assert.match(failed.status(),/设备空间不足/);
}));

test('calendar reads past dates without editing, memoir filters and keyboard turns preserve snapshots',()=>fixedClock(async()=>{
  const h=harness({entries:[entry('2026-12-15'),entry('2025-08-03','八月的日子。'),entry('2021-01-02','旧日子。',{...pet,name:'旧名字'})]});h.api.open('calendar');
  h.change('year','2021');h.change('month','01');await h.click('date:2021-01-02');
  assert.match(h.body.root.html,/旧日子。/);assert.equal(h.body.root.querySelector('[data-letters-text]'),null);
  await h.click('read:2021-01-02');assert.match(h.body.root.html,/旧名字 · 小雨/);
  h.body.root.onkeydown({target:h.body.root.querySelector('.lettersLeaf'),key:'ArrowRight',preventDefault(){}});
  assert.match(h.body.root.html,/八月的日子。/);assert.equal(h.body.root.querySelector('.lettersLeaf').focused,1);
  h.change('filter-year','2026');h.change('filter-month','01');assert.match(h.body.root.html,/这个月份，还没有写下的日子/);
  await h.click('clear-filter');assert.match(h.body.root.html,/lettersEntry/);assert.equal(h.writes.length,0);
}));

test('late async results cannot alter a new dialog and sync is explicit, never automatic',()=>fixedClock(async()=>{
  let finish,calls=0;const h=harness({sync:()=>{calls++;return new Promise(resolve=>{finish=resolve;});}});h.api.open();
  assert.equal(calls,0);const promise=h.click('sync');assert.equal(calls,1);await h.click('sync');assert.equal(calls,1);
  const old=h.body.root;h.api.leave();h.body.root=new Root('<p>另一个页面</p>');finish('不该出现在新页面');await promise;
  assert.equal(h.status(),'');assert.equal(old.onclick,null);assert.equal(old.oninput,null);assert.equal(old.onchange,null);
}));

test('clean pages reflect manual sync and background pulls, while actual typed drafts survive refresh and revisits',()=>fixedClock(async()=>{
  const h=harness({entries:[entry('2026-12-15','原来的文字。')],sync:async()=>{h.replaceEntries([entry('2026-12-15','云端刚写的一页。')]);return '云端已同步。';}});h.api.open();
  assert.equal(h.body.root.querySelector('[data-letters-text]').dataset.touched,'false');
  await h.click('sync');assert.equal(h.body.root.querySelector('[data-letters-text]').value,'云端刚写的一页。');assert.equal(h.status(),'云端已同步。');
  h.replaceEntries([entry('2026-12-15','后台读到了新文字。')]);assert.equal(h.api.refresh(),true);
  assert.equal(h.body.root.querySelector('[data-letters-text]').value,'后台读到了新文字。');
  h.input('正在写，还没保存。');h.replaceEntries([entry('2026-12-15','另一个更新。')]);assert.equal(h.api.refresh(),false);
  await h.click('calendar');await h.click('today');assert.equal(h.body.root.querySelector('[data-letters-text]').value,'正在写，还没保存。');
  await h.click('sync');assert.equal(h.body.root.querySelector('[data-letters-text]').value,'正在写，还没保存。');
  h.input('云端刚写的一页。');assert.equal(h.body.root.querySelector('[data-letters-text]').dataset.touched,'false');
  h.api.leave();h.replaceEntries([entry('2026-12-15','重新打开时的新页。')]);h.api.open();assert.equal(h.body.root.querySelector('[data-letters-text]').value,'重新打开时的新页。');
}));

test('validated imports refresh history and return the actual status; JSON backup may be asynchronous',()=>fixedClock(async()=>{
  let backedUp=0,imported;
  const h=harness({download:async()=>{backedUp++;},restore:async file=>{imported=file;return '合并了 2 页日记。';}});h.api.open();
  const file={name:'合成日记.json'},input=h.body.root.querySelector('[data-letters-file]');input.files=[file];
  h.body.root.onchange({target:input});await new Promise(resolve=>setImmediate(resolve));
  assert.equal(imported,file);assert.equal(input.value,'');assert.equal(h.status(),'合并了 2 页日记。');
  const withData=harness({entries:[entry('2026-12-15')],download:async()=>{backedUp++;return '备份已生成。';}});withData.api.open();await withData.click('backup');
  assert.equal(backedUp,1);assert.equal(withData.status(),'备份已生成。');
}));

test('conflicts display both escaped texts and resolve only the explicitly chosen version before syncing',()=>fixedClock(async()=>{
  let syncs=0;
  const local=entry('2026-12-15','本机 <b>文字</b>'),remote=entry('2026-12-15','另一台设备的一页。');
  const h=harness({entries:[local],conflictItems:[{day:local.day,local,remote}],sync:async()=>{syncs++;return '已同步选择。';}});h.api.open();
  assert.match(h.body.root.html,/1 页有两个版本/);assert.match(h.body.root.html,/本机 &lt;b&gt;文字&lt;\/b&gt;/);assert.match(h.body.root.html,/另一台设备的一页。/);
  assert.equal(syncs,0);await h.click('resolve-remote:2026-12-15');
  assert.equal(h.entries()[0].text,remote.text);assert.equal(h.body.root.querySelector('[data-letters-text]').value,remote.text);
  assert.doesNotMatch(h.body.root.html,/1 页有两个版本/);assert.equal(syncs,1);assert.equal(h.status(),'已同步选择。');
}));

test('HTML download includes the complete history even with an active month filter and revokes its object URL',()=>fixedClock(async()=>{
  const originalCreate=URL.createObjectURL,originalRevoke=URL.revokeObjectURL,originalTimer=globalThis.setTimeout;
  const blobs=[],revoked=[],timers=[];
  URL.createObjectURL=blob=>{blobs.push(blob);return 'blob:synthetic-book';};URL.revokeObjectURL=url=>revoked.push(url);globalThis.setTimeout=(fn,ms)=>{timers.push({fn,ms});return 1;};
  try{
    const h=harness({entries:[entry('2026-12-15','新的一页。'),entry('2021-01-02','五年前的日子。')]});h.api.open('memoir');h.change('filter-year','2026');await h.click('html');
    assert.equal(h.downloads.length,1);assert.equal(h.downloads[0].filename,'尾巴镇-回忆册-2026-12-15.html');assert.equal(blobs[0].type,'text/html;charset=utf-8');
    const html=await blobs[0].text();assert.match(html,/五年前的日子/);assert.match(html,/新的一页/);assert.equal((html.match(/class="leaf"/g)||[]).length,2);
    assert.equal(timers[0].ms,60000);timers[0].fn();assert.deepEqual(revoked,['blob:synthetic-book']);
  }finally{URL.createObjectURL=originalCreate;URL.revokeObjectURL=originalRevoke;globalThis.setTimeout=originalTimer;}
}));

test('print uses a script-free sandboxed standalone book and removes the frame after printing or leaving',()=>fixedClock(async()=>{
  const originalTimer=globalThis.setTimeout,originalClear=globalThis.clearTimeout;globalThis.setTimeout=()=>1;globalThis.clearTimeout=()=>{};
  try{
    const h=harness({entries:[entry('2026-12-15')]});h.api.open('memoir');await h.click('print');const frame=h.elements.find(e=>e.selector==='iframe');
    assert.equal(frame.attributes.sandbox,'allow-same-origin allow-modals');assert.doesNotMatch(frame.srcdoc,/<script\b|<link\b/);assert.equal(frame.appended,true);
    frame.onload();assert.deepEqual(h.printCalls,['focus','print']);frame.afterprint();assert.equal(frame.removed,true);
    await h.click('print');const second=h.elements.at(-1);h.api.leave();assert.equal(second.removed,true);
  }finally{globalThis.setTimeout=originalTimer;globalThis.clearTimeout=originalClear;}
}));

test('native export is deliberately routed through the native file share bridge',()=>{
  const source=readFileSync(new URL('../town-letters-ui.js',import.meta.url),'utf8');
  assert.match(source,/globalThis\.__TAIL_TOWN_NATIVE__===true/);
  assert.match(source,/import\('\.\/town-native-auth\.js\?v=ink15'\)/);
  assert.match(source,/await shareNativeFile\(\{filename,text\}\)/);
  assert.doesNotMatch(source,/navigator\.share|fetch\(|localStorage|indexedDB|document\.cookie/);
});
