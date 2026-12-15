import {drawDog} from './town-dogs.js?v=release10';

const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad=n=>String(n).padStart(2,'0');
const breeds=['hana','puff','corgi','bear'];
const count=text=>Array.from(text).length;
const weekdays=['一','二','三','四','五','六','日'];

// Calendar keys always describe the device's local day, including at midnight.
export function letterDay(date=new Date()){
  return date.getFullYear()+'-'+pad(date.getMonth()+1)+'-'+pad(date.getDate());
}
function parseDay(day){
  if(typeof day!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(day))return null;
  const [y,m,d]=day.split('-').map(Number),date=new Date(0);
  date.setFullYear(y,m-1,d);date.setHours(12,0,0,0);
  return letterDay(date)===day?date:null;
}
function dateLabel(day,year=true){
  const d=parseDay(day);return d?(year?d.getFullYear()+'年':'')+(d.getMonth()+1)+'月'+d.getDate()+'日':'';
}
function monthLabel(month){const [y,m]=month.split('-');return y+'年 '+Number(m)+'月';}
function sorted(entries){return (Array.isArray(entries)?entries:[]).filter(e=>e&&parseDay(e.day)&&typeof e.text==='string').slice().sort((a,b)=>a.day.localeCompare(b.day));}
function snapshot(value={}){
  const pet={breed:breeds.includes(value?.breed)?value.breed:'hana',name:String(value?.name||'小狗'),blaze:!!value?.blaze,crown:!!value?.crown};
  if(Array.isArray(value?.colors)&&value.colors.length===3&&value.colors.every(c=>/^#[\da-f]{6}$/i.test(c)))pet.colors=value.colors.slice();
  pet.scarf=breeds.includes(value?.scarf)?value.scarf:pet.breed;return pet;
}
const weatherLabel=value=>typeof value==='string'?value:typeof value?.weather==='string'?value.weather:'';

export function letterCalendar(month,entries=[],today=letterDay()){
  const start=parseDay(month+'-01');if(!start)return [];
  const y=start.getFullYear(),m=start.getMonth(),offset=(start.getDay()+6)%7;
  const next=new Date(start);next.setMonth(m+1,0);
  const days=next.getDate(),saved=new Set(entries.map(e=>e.day));
  return Array.from({length:Math.ceil((offset+days)/7)*7},(_,i)=>{
    const n=i-offset+1;if(n<1||n>days)return null;
    const day=y+'-'+pad(m+1)+'-'+pad(n);
    return {day,n,saved:saved.has(day),today:day===today,future:day>today};
  });
}

// drawDog writes only integer rectangles. Recording those marks as SVG paths
// keeps the exact in-game dog in the exported book without a canvas, photo,
// external asset, executable code, or a connection to the original website.
export function letterIllustration(entry={},fallback={}){
  const dog=snapshot(entry.dog||fallback),day=parseDay(entry.day)?entry.day:letterDay();
  const W=224,H=112,pixels=new Uint32Array(W*H),paths=new Map();
  const g={fillStyle:'#000000',fillRect(x,y,w,h){
    if(!/^#[\da-f]{6}$/i.test(this.fillStyle)||![x,y,w,h].every(Number.isFinite)||w<=0||h<=0)return;
    const color=parseInt(this.fillStyle.slice(1),16)+0xff000000,left=Math.max(0,Math.round(x)),right=Math.min(W,Math.round(x+w));
    if(right<=left)return;
    for(let row=Math.max(0,Math.round(y));row<Math.min(H,Math.round(y+h));row++)pixels.fill(color,row*W+left,row*W+right);
  }};
  const rect=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h);};
  const oval=(x,y,rx,ry,c)=>{for(let j=-ry;j<=ry;j++){const r=Math.round(rx*Math.sqrt(Math.max(0,1-j*j/((ry+.4)**2))));rect(x-r,y+j,r*2+1,1,c);}};
  const flower=(x,y,c)=>{rect(x,y,1,5,'#79936d');rect(x-2,y-2,5,3,c);rect(x,y-2,1,2,'#e1ac68');};
  const seed=Number(day.replaceAll('-','')),scene=seed%4,month=Number(day.slice(5,7));
  const winter=month===12||month<3,autumn=month>8&&month<12,rain=/雨/.test(weatherLabel(entry.weather));
  const grass=winter?'#c9d8cd':autumn?'#baa376':'#a8bd87';
  rect(0,0,W,H,'#f1dfbf');
  if(scene===0){
    // A window seat, an open notebook, and a sunny patch on the rug.
    rect(0,0,W,77,'#efddbd');rect(0,77,W,35,'#c89e77');
    for(let y=81;y<H;y+=10)rect(0,y,W,1,'#b88d6c');
    rect(18,12,76,57,'#ad8d72');rect(21,15,70,50,'#c3d6c9');
    oval(74,29,8,8,'#fff0bd');rect(21,45,70,20,grass);rect(53,15,3,50,'#fff0cf');rect(21,39,70,3,'#fff0cf');
    rect(15,9,83,4,'#a58164');rect(17,14,9,48,'#d7b6a2');rect(84,14,9,48,'#d7b6a2');rect(14,65,84,5,'#a58164');
    rect(157,66,35,3,'#98785e');rect(160,69,3,20,'#98785e');rect(186,69,3,20,'#98785e');
    rect(163,61,23,4,'#ab756c');rect(165,57,20,4,'#8ba08b');
    rect(185,30,3,27,'#79936d');oval(181,37,6,3,'#8ca27b');oval(191,31,6,3,'#8ca27b');
    rect(181,49,11,11,'#c28e6c');rect(179,49,15,3,'#e0ad85');
    oval(111,94,58,11,'#bd8071');oval(111,92,55,9,'#ddb69b');oval(112,91,36,6,'#efcfaa');
    rect(44,91,19,10,'#fff0d0');rect(63,91,19,10,'#fff6df');rect(62,91,1,10,'#bd9b7a');
    for(let y=94;y<100;y+=3){rect(47,y,12,1,'#ceb68e');rect(67,y,11,1,'#ceb68e');}
  }else if(scene===1){
    // A small meadow through the seasons.
    rect(0,0,W,64,winter?'#d9e3df':'#d3dfcc');oval(173,24,12,12,'#fff0c4');
    oval(43,68,70,30,'#b1c2a0');oval(177,70,88,26,'#95ae8b');rect(0,72,W,40,grass);
    for(let i=0;i<38;i++){const x=(i*47+12)%W,y=77+(i*19)%34;rect(x,y,2,1,winter?'#eef0df':'#8fa677');}
    for(let i=0;i<13;i++)flower((i*43+17)%W,80+(i*11)%26,winter?'#f7f1df':autumn?'#ecc58d':['#f3d9b8','#dcaeb2','#f4e3ba'][i%3]);
    rect(27,39,5,36,'#9b8065');oval(29,35,18,18,autumn?'#c49b67':'#99b08a');oval(25,28,13,12,autumn?'#dfb67c':'#afc296');
    rect(153,89,25,11,'#e2b9a2');rect(153,89,25,2,'#f5d6b8');rect(164,91,2,9,'#c79480');
    oval(110,99,29,4,'#879c73');
  }else if(scene===2){
    // Evening on the porch, a lamp keeping the last page warm.
    rect(0,0,W,73,'#96a5a4');rect(0,49,W,26,'#859887');oval(176,23,9,9,'#fff0c7');
    for(const [x,y] of [[121,18],[199,32],[149,36],[204,13]]){rect(x-1,y,3,1,'#ecdfba');rect(x,y-1,1,3,'#ecdfba');}
    rect(0,14,83,72,'#b68c76');rect(0,12,87,5,'#876858');rect(14,29,48,38,'#775f57');rect(18,33,40,30,'#f3cf96');
    rect(36,33,3,30,'#b28b6b');rect(18,46,40,3,'#b28b6b');rect(11,66,54,4,'#876858');
    rect(0,84,W,28,'#ba957b');for(let y=91;y<H;y+=9)rect(0,y,W,1,'#a4806b');
    rect(175,45,3,40,'#6e7466');rect(169,50,15,18,'#806d58');rect(171,53,11,11,'#f6d79d');rect(173,55,7,7,'#fff0c8');
    oval(111,99,29,4,'#a37f68');rect(42,91,23,11,'#d8b393');rect(44,92,19,2,'#f1d8b4');
  }else{
    // A quiet shoreline and a pair of footprints in the sand.
    rect(0,0,W,44,'#e5d7bd');oval(170,21,11,11,'#fbeac4');rect(0,44,W,40,'#96bbb4');
    for(let i=0;i<21;i++)rect((i*41)%W,49+(i*13)%31,9+i%9,1,i%3?'#c6d8c4':'#81aaa7');
    rect(0,81,W,31,'#dfc6a1');rect(0,81,W,3,'#f2e7cb');
    for(let i=0;i<31;i++)rect((i*53+7)%W,88+(i*17)%23,2,1,i%2?'#c8af8b':'#f1dcba');
    for(const [x,y] of [[53,98],[64,104],[74,94],[86,100]]){rect(x,y,3,2,'#baa486');rect(x-1,y-2,1,1,'#baa486');rect(x+2,y-2,1,1,'#baa486');}
    flower(185,96,'#f1d7b8');oval(158,99,5,2,'#bd9982');rect(155,96,7,3,'#e8c1a6');oval(111,100,26,3,'#c4ac8c');
  }
  if(rain&&scene!==0)for(let i=0;i<16;i++)rect((i*43+19)%W,7+(i*13)%59,1,3,'#cfdfd8');
  if(winter&&scene===1)for(let i=0;i<19;i++)rect((i*37+9)%W,6+(i*17)%65,2,2,'#f5f2df');
  drawDog(g,dog.breed,112,96,{pet:dog,scarf:dog.scarf,pose:scene===2?'paw':'idle',time:.2,dir:'down'});
  // Flatten the final pixels before grouping colours: grouping paint operations
  // themselves would reorder layers and erase little facial details.
  for(let y=0;y<H;y++)for(let x=0;x<W;){
    const pixel=pixels[y*W+x],color='#'+(pixel&0xffffff).toString(16).padStart(6,'0');
    let end=x+1;while(end<W&&pixels[y*W+end]===pixel)end++;
    paths.set(color,(paths.get(color)||'')+'M'+x+' '+y+'h'+(end-x)+'v1h-'+(end-x)+'z');x=end;
  }
  const label=dog.name+' · '+dateLabel(day);
  return '<svg class="lettersIllustration" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+escape(label)+'" shape-rendering="crispEdges"><title>'+escape(label)+'</title>'+Array.from(paths,([fill,d])=>'<path fill="'+fill+'" d="'+d+'"/>').join('')+'</svg>';
}

const printStyle=`
*{box-sizing:border-box}html{background:#e8dfd0;color:#574838;font:16px/1.7 "PingFang SC","Microsoft Yahei",system-ui,sans-serif}body{margin:0;padding:36px 16px}a{color:inherit;text-underline-offset:4px}main{max-width:680px;margin:auto}.cover,.leaf{position:relative;background:#fff9e9;border:1px solid #d5c6ad;border-radius:4px;box-shadow:0 10px 38px #65503414;margin:0 0 24px;padding:38px;overflow:hidden}.cover:before,.leaf:before{content:"";position:absolute;inset:0 auto 0 11px;width:2px;background:#d9bd9566}.cover{text-align:center;padding-top:56px;padding-bottom:48px}.eyebrow{font-size:12px;letter-spacing:4px;color:#8b7b62;margin:0 0 16px}h1{font-size:32px;line-height:1.55;letter-spacing:2px;margin:0 0 26px;overflow-wrap:anywhere}h2{font-size:17px;font-weight:500;letter-spacing:3px;margin:34px 0 14px}.cover svg{border-radius:90px 90px 5px 5px;margin-bottom:24px}.lettersIllustration{display:block;width:100%;height:auto;image-rendering:pixelated}.subtitle{font-size:14px;color:#8b7b62}.range{font-size:13px;font-variant-numeric:tabular-nums}.index{display:flex;gap:12px 20px;flex-wrap:wrap;margin:25px 0 36px;font-size:13px}.index a{text-decoration-color:#cdbb9e}.date{display:block;font-size:13px;letter-spacing:2px;color:#8b7b62;margin:0 0 18px}.leaf svg{border:6px solid #fffdf6;outline:1px solid #dfcfb4}.leaf blockquote{margin:30px 0;white-space:pre-wrap;overflow-wrap:anywhere;line-height:2;font-size:20px;font-family:"Songti SC","STSong",serif;min-height:110px}.leaf footer{display:flex;justify-content:space-between;gap:14px;border-top:1px solid #decfb8;padding-top:15px;font-size:12px;color:#8b7b62}.leaf footer span:first-child{overflow-wrap:anywhere}.bookEnd{text-align:center;font-size:13px;margin:48px 0;color:#8b7b62}.printHint{font-size:12px;color:#8b7b62;text-align:center;margin:28px 0}.empty{text-align:center;padding:35px 0;color:#8b7b62}@media(max-width:480px){body{padding:18px 10px}.cover,.leaf{padding:28px 24px}.cover{padding-top:40px}h1{font-size:27px}.leaf blockquote{font-size:18px}}@page{size:A5 portrait;margin:13mm}@media print{html,body{background:#fff;color:#433b30;font-size:11pt}body{padding:0}main{max-width:none}.cover,.leaf{box-shadow:none;border:0;border-radius:0;margin:0;padding:12mm 5mm;break-after:page;page-break-after:always;break-inside:avoid;page-break-inside:avoid}.cover{padding-top:20mm}.cover:before,.leaf:before{display:none}.cover svg{margin:10mm 0}.leaf blockquote{font-size:14pt;min-height:35mm;margin:9mm 0}.date{font-size:10pt}.leaf footer{font-size:9pt}.index,.chapter>h2,.printHint,.bookEnd{display:none}svg{print-color-adjust:exact;-webkit-print-color-adjust:exact}a{text-decoration:none}}
`;

export function letterMemoirHTML(entries,{dog={}}={}){
  const all=sorted(entries),pet=snapshot(dog),first=all[0],last=all.at(-1),months=[...new Set(all.map(e=>e.day.slice(0,7)))];
  const title='和'+pet.name+'的小日子';
  let previous='',pages='';
  all.forEach((entry,i)=>{
    const month=entry.day.slice(0,7);
    if(month!==previous){if(previous)pages+='</section>';pages+='<section class="chapter" id="month-'+month+'"><h2>'+monthLabel(month)+'</h2>';previous=month;}
    const name=entry.dog?.name||pet.name,weather=weatherLabel(entry.weather);
    pages+='<article class="leaf"><time class="date" datetime="'+entry.day+'">'+dateLabel(entry.day)+'</time>'+letterIllustration(entry,pet)+'<blockquote>'+escape(entry.text)+'</blockquote><footer><span>'+escape(name)+(weather?' · '+escape(weather):'')+'</span><span>'+String(i+1).padStart(2,'0')+' / '+all.length+'</span></footer></article>';
  });
  if(previous)pages+='</section>';
  return '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer"><meta http-equiv="Content-Security-Policy" content="default-src &#39;none&#39;; style-src &#39;unsafe-inline&#39;; img-src data:; base-uri &#39;none&#39;; form-action &#39;none&#39;"><title>'+escape(title)+'</title><style>'+printStyle+'</style></head><body><main><section class="cover"><p class="eyebrow">尾 巴 镇 · 回 忆 册</p><h1>'+escape(title)+'</h1>'+letterIllustration(last||{dog:pet},pet)+'<p class="subtitle">把平常的一天，好好收起来。</p><p class="range">'+(first?dateLabel(first.day)+' — '+dateLabel(last.day)+'<br>'+all.length+' 个写下来的日子':'第一页，留给下一次相伴。')+'</p></section>'+(months.length?'<nav class="index" aria-label="月份目录">'+months.map(month=>'<a href="#month-'+month+'">'+monthLabel(month)+'</a>').join('')+'</nav>':'')+pages+(!all.length?'<p class="empty">还没有写下的日子。</p>':'')+'<p class="bookEnd">日子慢慢过，故事慢慢长。</p><p class="printHint">这本书可以离线阅读 · 用浏览器菜单打印或存为 PDF</p></main></body></html>';
}

const button=(action,label,kind='',extra='')=>'<button type="button" class="lettersButton '+kind+'" data-letters-action="'+action+'" '+extra+'>'+label+'</button>';
const option=(value,label,current,disabled=false)=>'<option value="'+escape(value)+'"'+(String(value)===String(current)?' selected':'')+(disabled?' disabled':'')+'>'+escape(label)+'</option>';
function explain(error,fallback){
  const text=error?.message;
  return typeof text==='string'&&/[\u3400-\u9fff]/.test(text)?text:fallback;
}

export function lettersUI({get,popup,body,toast=()=>{},list,write,download,restore,sync,conflicts=()=>[],resolve,signal=()=>{}}){
  let root=null,view='today',calendarMonth=letterDay().slice(0,7),selectedDay=letterDay(),yearFilter='',monthFilter='',draft=null,epoch=0;
  let printFrame=null,printTimer=null;
  const pending=new Set();
  const all=()=>sorted(list());
  const dog=()=>snapshot({...get()?.life?.pet,scarf:get()?.scarf});
  const current=ticket=>root&&ticket===epoch&&body.contains(root);
  function remember(){
    const field=root?.querySelector('[data-letters-text]');
    if(field?.dataset.touched==='true')draft={day:field.dataset.day,text:field.value,touched:true};
    else if(field&&draft?.day===field.dataset.day)draft=null;
  }
  function cleanupPrint(){clearTimeout(printTimer);printTimer=null;printFrame?.remove();printFrame=null;}
  function leave(){
    remember();epoch++;
    if(root){root.onclick=null;root.onchange=null;root.oninput=null;root.onkeydown=null;root=null;}
    cleanupPrint();
  }
  function status(text,error=false){
    const node=root?.querySelector('[data-letters-status]');
    if(node){node.textContent=text;node.classList.toggle('isError',error);}
  }
  function toolsMarkup(total){
    return '<details class="lettersTools"><summary>备份与同步</summary><p>先存在这台设备，想搬家时再带走。</p><div class="lettersToolGrid">'+button('backup','导出日记 JSON','',total?'':'disabled')+button('restore','导入日记 JSON')+button('sync',pending.has('sync')?'同步中…':'同步云端','',pending.has('sync')?'disabled':'')+'</div><input type="file" accept=".json,application/json" data-letters-file hidden></details>';
  }
  function conflictMarkup(){
    const waiting=conflicts().filter(c=>parseDay(c?.day)&&c.local&&c.remote);
    if(!waiting.length)return '';
    return '<details class="lettersConflicts"><summary>'+waiting.length+' 页有两个版本，选一页留下</summary>'+waiting.map(c=>'<section class="lettersConflict"><time datetime="'+c.day+'">'+dateLabel(c.day)+'</time><div class="lettersConflictChoices">'+[['local','本机这一页'],['remote','云端这一页']].map(([choice,label])=>'<div><p>'+escape(c[choice].text)+'</p>'+button('resolve-'+choice+':'+c.day,'保留'+label)+'</div>').join('')+'</div></section>').join('')+'</details>';
  }
  function tabs(){return '<nav class="lettersTabs" aria-label="日记页面">'+[['today','今天'],['calendar','日历'],['memoir','回忆册']].map(([id,label])=>button(id,label,view===id?'isActive':'',view===id?'aria-current="page"':'')).join('')+'</nav>';}
  function todayMarkup(entries,pet){
    const today=letterDay(),entry=entries.find(e=>e.day===today),touched=draft?.day===today&&draft.touched,text=touched?draft.text:entry?.text||'';
    const day=parseDay(today);
    return '<section class="lettersToday"><div class="lettersDate"><time datetime="'+today+'">'+dateLabel(today)+'</time><span>星期'+weekdays[(day.getDay()+6)%7]+'</span></div>'+letterIllustration({day:today,dog:pet,weather:entry?.weather},pet)+'<div class="lettersWriting"><label for="lettersText">今天的小事</label><textarea id="lettersText" data-letters-text data-day="'+today+'" data-touched="'+Boolean(touched)+'" rows="4" aria-describedby="lettersCount lettersWritingHint" placeholder="今天，和它一起……">'+escape(text)+'</textarea><div class="lettersWritingFoot"><span id="lettersWritingHint">'+(entry?'今天这页，还可以改写':'一句话，也值得留下')+'</span><output id="lettersCount" data-letters-count>'+count(text)+' / 120</output></div></div>'+button('save',entry?'保存修改':'收好这一页','lettersPrimary',!text.trim()||count(text)>120?'disabled':'')+'</section>';
  }
  function calendarMarkup(entries){
    const today=letterDay(),min=(entries[0]?.day.slice(0,4)||today.slice(0,4))+'-01',max=today.slice(0,7),requested=calendarMonth;
    calendarMonth=calendarMonth<min?min:calendarMonth>max?max:calendarMonth;
    if(calendarMonth!==requested)selectedDay=calendarMonth===max?today:calendarMonth+'-01';
    const years=[];for(let y=Number(max.slice(0,4));y>=Number(min.slice(0,4));y--)years.push(y);
    const [year,month]=calendarMonth.split('-'),entry=entries.find(e=>e.day===selectedDay);
    const cells=letterCalendar(calendarMonth,entries,today).map(cell=>cell?button('date:'+cell.day,String(cell.n)+(cell.saved?'<i aria-hidden="true"></i>':''),'lettersDay'+(cell.today?' isToday':'')+(cell.saved?' hasLetter':'')+(cell.day===selectedDay?' isSelected':''),'aria-label="'+dateLabel(cell.day)+(cell.saved?'，有日记':'，没有日记')+'" '+(cell.day===selectedDay?'aria-pressed="true" ':'aria-pressed="false" ')+(cell.today?'aria-current="date" ':'')+(cell.future?'disabled':'')):'<span class="lettersBlank" aria-hidden="true"></span>').join('');
    const selected=selectedDay.startsWith(calendarMonth)?'<section class="lettersPeek"><time datetime="'+selectedDay+'">'+dateLabel(selectedDay,false)+'</time>'+(entry?'<p>'+escape(entry.text)+'</p>'+button('read:'+entry.day,'翻到这一页 <span aria-hidden="true">↗</span>','lettersLink'):selectedDay===today?'<p>今天，想记住什么？</p>'+button('today','写今天','lettersLink'):'<p class="lettersQuiet">这一天，没有写下文字。</p>')+'</section>':'';
    return '<section class="lettersCalendar"><div class="lettersCalendarBar">'+button('previous-month','‹','lettersArrow','aria-label="上个月" '+(calendarMonth<=min?'disabled':''))+'<div class="lettersCalendarSelect"><label><span class="lettersSr">年份</span><select data-letters-year>'+years.map(y=>option(y,y+'年',year)).join('')+'</select></label><label><span class="lettersSr">月份</span><select data-letters-month>'+Array.from({length:12},(_,i)=>option(pad(i+1),(i+1)+'月',month,year+'-'+pad(i+1)>max)).join('')+'</select></label></div>'+button('next-month','›','lettersArrow','aria-label="下个月" '+(calendarMonth>=max?'disabled':''))+'</div><div class="lettersWeek" aria-hidden="true">'+weekdays.map(d=>'<span>'+d+'</span>').join('')+'</div><div class="lettersCalendarGrid">'+cells+'</div><p class="lettersCalendarKey"><i aria-hidden="true"></i>写下来的日子 · '+entries.length+' 页</p>'+selected+'</section>';
  }
  function memoirMarkup(entries,pet){
    const years=[...new Set(entries.map(e=>e.day.slice(0,4)))].reverse();
    const chosen=entries.filter(e=>(!yearFilter||e.day.startsWith(yearFilter+'-'))&&(!monthFilter||e.day.slice(5,7)===monthFilter));
    const index=Math.max(0,chosen.findIndex(e=>e.day===selectedDay)),entry=chosen[index];
    if(entry)selectedDay=entry.day;
    const filters='<div class="lettersFilters"><label><span class="lettersSr">回忆册年份</span><select data-letters-filter-year>'+option('','全部年份',yearFilter)+years.map(y=>option(y,y+'年',yearFilter)).join('')+'</select></label><label><span class="lettersSr">回忆册月份</span><select data-letters-filter-month>'+option('','全部月份',monthFilter)+Array.from({length:12},(_,i)=>option(pad(i+1),(i+1)+'月',monthFilter)).join('')+'</select></label></div>';
    let book;
    if(entry){
      const weather=weatherLabel(entry.weather),name=entry.dog?.name||pet.name;
      book='<article class="lettersLeaf" tabindex="0" aria-label="'+escape(dateLabel(entry.day)+'的日记')+'"><div class="lettersLeafDate"><time datetime="'+entry.day+'">'+dateLabel(entry.day)+'</time><span aria-hidden="true">✦</span></div>'+letterIllustration(entry,pet)+'<p class="lettersEntry">'+escape(entry.text)+'</p><div class="lettersLeafFoot"><span>'+escape(name)+(weather?' · '+escape(weather):'')+'</span><span>'+String(index+1).padStart(2,'0')+'</span></div></article><div class="lettersPagination">'+button('previous-page','‹ <span>上一页</span>','','aria-label="上一页" '+(index?'':'disabled'))+'<span aria-live="polite">'+(index+1)+' / '+chosen.length+'</span>'+button('next-page','<span>下一页</span> ›','','aria-label="下一页" '+(index<chosen.length-1?'':'disabled'))+'</div>';
    }else book='<div class="lettersEmpty">'+letterIllustration({dog:pet},pet)+'<p>'+(entries.length?'这个月份，还没有写下的日子。':'第一页，留给今天。')+'</p>'+button(entries.length?'clear-filter':'today',entries.length?'看看全部日子':'写下第一句','lettersLink')+'</div>';
    return '<section class="lettersMemoir">'+filters+book+'<div class="lettersBookActions">'+button('html','下载完整回忆册','lettersPrimary',entries.length?'':'disabled')+button('print','打印','',entries.length?'':'disabled')+'</div></section>';
  }
  function render(next=view,resetDraft=false){
    if(resetDraft)draft=null;else remember();
    const retainedDraft=draft;
    view=['today','calendar','memoir'].includes(next)?next:'today';
    const entries=all(),pet=dog(),html=view==='today'?todayMarkup(entries,pet):view==='calendar'?calendarMarkup(entries):memoirMarkup(entries,pet);
    popup('和'+pet.name+'的小日子','<div id="lettersPage" class="lettersPage" data-view="'+view+'">'+tabs()+html+conflictMarkup()+'<p class="lettersStatus" data-letters-status role="status" aria-live="polite" aria-atomic="true"></p>'+toolsMarkup(entries.length)+'</div>');
    // popup invokes leave on the old page; keep the draft chosen for this render.
    draft=retainedDraft;
    root=body.querySelector('#lettersPage');epoch++;
    if(!root)return;
    root.onclick=onClick;root.oninput=onInput;root.onchange=onChange;root.onkeydown=onKey;
  }
  function onInput(event){
    if(!event.target.matches('[data-letters-text]'))return;
    const field=event.target,n=count(field.value),output=root.querySelector('[data-letters-count]');
    field.dataset.touched=String(field.value!==(list().find(e=>e.day===field.dataset.day)?.text||''));
    output.textContent=n+' / 120';output.classList.toggle('isOver',n>120);
    field.setAttribute('aria-invalid',String(n>120));
    root.querySelector('[data-letters-action="save"]').disabled=!field.value.trim()||n>120;
    remember();status(n>120?'再短一点，最多 120 个字。':'',n>120);
  }
  async function run(kind,action,success){
    if(pending.has(kind))return;
    const ticket=epoch;pending.add(kind);
    const control=root?.querySelector('[data-letters-action="'+kind+'"]');if(control)control.disabled=true;
    status(kind==='sync'?'正在同步…':kind==='restore'?'正在收好这些日子…':'');
    try{
      const result=await action();
      if(!current(ticket))return;
      if(kind==='restore'||kind==='sync')render(view);
      if(kind==='restore')signal('paw');
      status(typeof result==='string'?result:success);
    }catch(error){if(current(ticket))status(explain(error,kind==='restore'?'没能读入，请选尾巴镇导出的日记 JSON。':'这次没有完成，请稍后再试。'),true);}
    finally{
      pending.delete(kind);
      const active=root?.querySelector('[data-letters-action="'+kind+'"]');if(active)active.disabled=false;
    }
  }
  function save(){
    const field=root?.querySelector('[data-letters-text]');if(!field)return;
    const text=field.value.trim();if(!text||count(field.value)>120)return;
    const today=letterDay();
    if(field.dataset.day!==today){
      draft={day:today,text:field.value,touched:true};field.dataset.day=today;field.dataset.touched='true';render('today');
      status('新的一天啦。文字还在，确认后再收好。');return;
    }
    try{write(text,today);signal('paw');render('today',true);status('今天这页，已经收好。');}
    catch(error){status(explain(error,'没能保存，文字还在。请检查设备空间后重试。'),true);}
  }
  function moveMonth(amount){const d=parseDay(calendarMonth+'-01');d.setMonth(d.getMonth()+amount);calendarMonth=letterDay(d).slice(0,7);selectedDay=calendarMonth+'-01';render('calendar');}
  function turnPage(amount){
    const entries=all().filter(e=>(!yearFilter||e.day.startsWith(yearFilter+'-'))&&(!monthFilter||e.day.slice(5,7)===monthFilter));
    const index=entries.findIndex(e=>e.day===selectedDay),entry=entries[index+amount];
    if(entry){selectedDay=entry.day;signal('paw');render('memoir');root?.querySelector('.lettersLeaf')?.focus({preventScroll:true});}
  }
  async function exportHTML(){
    const text=letterMemoirHTML(all(),{dog:dog()}),filename='尾巴镇-回忆册-'+letterDay()+'.html';
    if(globalThis.__TAIL_TOWN_NATIVE__===true){
      const {shareNativeFile}=await import('./town-native-auth.js?v=ink15');
      const result=await shareNativeFile({filename,text});
      return result?.cancelled?'已取消导出，日记仍在这里。':'回忆册已交给系统，可以保存到文件。';
    }
    const doc=body.ownerDocument||document,blob=new Blob([text],{type:'text/html;charset=utf-8'}),url=URL.createObjectURL(blob);
    const a=doc.createElement('a');a.href=url;a.download=filename;a.hidden=true;doc.body.append(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),60000);
    return '回忆册已生成，可离线打开和打印。';
  }
  function printBook(){
    cleanupPrint();
    const doc=body.ownerDocument||document,frame=doc.createElement('iframe'),ticket=epoch;
    frame.title='回忆册打印预览';frame.setAttribute('sandbox','allow-same-origin allow-modals');frame.setAttribute('aria-hidden','true');
    frame.style.cssText='position:fixed;left:-10000px;top:0;width:800px;height:1100px;border:0;';
    frame.onload=()=>{
      if(!current(ticket)||printFrame!==frame)return;
      try{
        const page=frame.contentWindow;if(typeof page?.print!=='function')throw Error();
        page.addEventListener('afterprint',cleanupPrint,{once:true});page.focus();page.print();
        status('可在打印预览中保存为 PDF。');
      }catch{cleanupPrint();status('这台设备未打开打印。可以先下载回忆册，再从浏览器打印。',true);}
    };
    frame.srcdoc=letterMemoirHTML(all(),{dog:dog()});printFrame=frame;doc.body.append(frame);
    printTimer=setTimeout(cleanupPrint,120000);
  }
  function onClick(event){
    const node=event.target.closest('[data-letters-action]');if(!node||!root?.contains(node)||node.disabled)return;
    const [action,value]=node.dataset.lettersAction.split(':');
    if(['today','calendar','memoir'].includes(action)){
      if(action==='calendar')calendarMonth=selectedDay.slice(0,7);
      signal('paw');render(action);return;
    }
    if(action==='save')return save();
    if(action==='date'){selectedDay=value;render('calendar');return;}
    if(action==='read'){selectedDay=value;yearFilter='';monthFilter='';signal('paw');render('memoir');return;}
    if(action==='clear-filter'){yearFilter='';monthFilter='';render('memoir');return;}
    if(action==='previous-month'||action==='next-month')return moveMonth(action==='previous-month'?-1:1);
    if(action==='previous-page'||action==='next-page')return turnPage(action==='previous-page'?-1:1);
    if(action==='backup')return run('backup',()=>download(),'日记备份已生成。');
    if(action==='restore')return root.querySelector('[data-letters-file]').click();
    if(action==='sync')return run('sync',()=>sync(),'同步已完成。');
    if(action==='resolve-local'||action==='resolve-remote'){
      try{resolve(value,action==='resolve-local'?'local':'remote');render(view,true);signal('paw');return run('sync',()=>sync(),'选择已保存。');}
      catch(error){status(explain(error,'这一页暂时没能收好，请重试。'),true);return;}
    }
    if(action==='html')return run('html',exportHTML,'回忆册已生成，可离线打开和打印。');
    if(action==='print'){
      if(globalThis.__TAIL_TOWN_NATIVE__===true)return run('print',async()=>{
        const message=await exportHTML();return message.includes('取消')?message:'回忆册已交给系统，可选择打印或先存到文件。';
      },'');
      try{printBook();}catch{cleanupPrint();status('这台设备未打开打印。可以先下载回忆册，再从浏览器打印。',true);}
    }
  }
  function onChange(event){
    const target=event.target;
    if(target.matches('[data-letters-file]')){const file=target.files?.[0];target.value='';if(file)run('restore',()=>restore(file),'这些日子，已经收进来了。');return;}
    if(target.matches('[data-letters-year]')){calendarMonth=target.value+'-'+calendarMonth.slice(5,7);selectedDay=calendarMonth+'-01';render('calendar');}
    else if(target.matches('[data-letters-month]')){calendarMonth=calendarMonth.slice(0,4)+'-'+target.value;selectedDay=calendarMonth+'-01';render('calendar');}
    else if(target.matches('[data-letters-filter-year]')){yearFilter=target.value;render('memoir');}
    else if(target.matches('[data-letters-filter-month]')){monthFilter=target.value;render('memoir');}
  }
  function onKey(event){
    if(view!=='memoir'||!event.target.matches('.lettersLeaf')||!['ArrowLeft','ArrowRight'].includes(event.key))return;
    event.preventDefault();turnPage(event.key==='ArrowLeft'?-1:1);
  }
  function refresh(){
    if(!root||root.querySelector('[data-letters-text]')?.dataset.touched==='true')return false;
    render(view);return true;
  }
  return {open:(next='today')=>render(next),leave,refresh};
}
