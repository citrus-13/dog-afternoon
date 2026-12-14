import {drawDen} from './town-den.js?v=hearth12';
// Only these public appearance identifiers may be included in an invitation.
export const furnishCategories=[['wall','墙纸'],['rug','地毯'],['sofa','沙发'],['bed','小窝'],['shelf','书架']];
export const furnishings=[
 ['wall-cream','wall','奶油小花',0,'#efdcba'],['wall-sage','wall','鼠尾草条纹',0,'#c7d2b2'],['wall-rose','wall','玫瑰藤格',7,'#e1b9b1'],
 ['rug-oat','rug','燕麦编织',0,'#e6c397'],['rug-sea','rug','潮汐圆毯',0,'#91b9ae'],['rug-patch','rug','花田拼布',9,'#b58797'],['rug-honey','rug','蜂蜜格毯',0,'#e4b85c','bear'],
 ['sofa-sage','sofa','苔绿绒沙发',0,'#86a287'],['sofa-rust','sofa','杏桃沙发',0,'#d3977e'],['sofa-blue','sofa','雨蓝沙发',12,'#86a8b8'],
 ['bed-woven','bed','软软藤窝',0,'#edc695'],['bed-moss','bed','森林睡垫',0,'#9dac84'],['bed-rose','bed','花瓣睡窝',6,'#cf8d91'],['bed-cloud','bed','云朵小窝',0,'#d6e8df','puff'],
 ['shelf-books','shelf','旧书与绿叶',0,'#c58b54'],['shelf-tea','shelf','午后茶架',0,'#96b8b2'],['shelf-lamp','shelf','星光小灯',8,'#e4bd70'],['shelf-garden','shelf','花园书架',0,'#91ae6b','corgi']
].map(([id,category,name,cost,color,neighbor])=>({id,category,name,cost,color,neighbor}));
const byId=Object.fromEntries(furnishings.map(item=>[item.id,item]));
const defaults={wall:'wall-cream',rug:'rug-oat',sofa:'sofa-sage',bed:'bed-woven',shelf:'shelf-books'};
const free=furnishings.filter(i=>!i.cost&&!i.neighbor).map(i=>i.id);
const friendNames={puff:'福宝',corgi:'麦麦',bear:'阿松'};
const itemAt=(id,cat)=>typeof id==='string'&&Object.hasOwn(byId,id)&&byId[id].category===cat?byId[id]:null;
const canUse=(s,item)=>!item.neighbor||s.neighbors?.[item.neighbor]?.done===true;
export function readInterior(raw){
 const owned=Array.isArray(raw?.owned)?furnishings.filter(i=>raw.owned.includes(i.id)).map(i=>i.id):[];
 const equipped={...defaults};
 for(const [cat] of furnishCategories){const item=itemAt(raw?.equipped?.[cat],cat);if(item&&(free.includes(item.id)||owned.includes(item.id)))equipped[cat]=item.id;}
 return {version:1,owned:[...new Set([...free,...owned])],equipped};
}
function draftOf(s,raw){
 const interior=readInterior(s.interior),equipped={...interior.equipped};
 for(const [cat] of furnishCategories){const item=itemAt(raw?.equipped?.[cat],cat);if(item)equipped[cat]=item.id;}
 return {equipped,category:furnishCategories.some(([cat])=>cat===raw?.category)?raw.category:'wall'};
}
function quote(s,draft){
 const current=readInterior(s.interior),items=furnishCategories.map(([cat])=>itemAt(draft?.equipped?.[cat],cat));
 if(items.some(i=>!i))return {ok:false,msg:'请重新打开布置面板。'};
 if(items.some(i=>!canUse(s,i)))return {ok:false,msg:'先完成这位邻居的小故事，再收下礼物吧。'};
 return {ok:true,cost:items.reduce((sum,i)=>sum+(current.owned.includes(i.id)?0:i.cost),0),items};
}
export function furnishAction(s,a){
 if(a?.type!=='furnish')return undefined;
 if(a.id==='open')return {ok:true,draft:draftOf(s)};
 if(a.id==='cancel')return {ok:true,closed:true,msg:'保留原来的布置。'};
 if(a.id==='save'){
  const q=quote(s,a.draft);if(!q.ok)return q;
  if(!Number.isSafeInteger(s.bones)||s.bones<q.cost)return {ok:false,msg:'饼干还不够，先试试免费的款式。'};
  const current=readInterior(s.interior);
  s.bones-=q.cost;s.interior={version:1,owned:[...new Set([...current.owned,...q.items.map(i=>i.id)])],equipped:Object.fromEntries(q.items.map(i=>[i.category,i.id]))};
  return {ok:true,saved:true,closed:true,changed:true,cost:q.cost,msg:q.cost?'花了 '+q.cost+' 块饼干，小家焕然一新。':'新布置已经保存。'};
 }
 const draft=draftOf(s,a.draft);
 if(typeof a.id==='string'&&a.id.startsWith('category-')){const cat=a.id.slice(9);if(!furnishCategories.some(([id])=>id===cat))return {ok:false};draft.category=cat;return {ok:true,draft};}
 if(typeof a.id==='string'&&a.id.startsWith('choose-')){const item=byId[a.id.slice(7)];if(!item||!Object.hasOwn(byId,a.id.slice(7)))return {ok:false};if(!canUse(s,item))return {ok:false,msg:'完成'+friendNames[item.neighbor]+'的小故事后解锁。'};draft.equipped[item.category]=item.id;draft.category=item.category;return {ok:true,draft};}
 return {ok:false};
}
export function shareInterior(raw){
 const equipped={...defaults};
 for(const [cat] of furnishCategories){const item=itemAt(raw?.equipped?.[cat],cat);if(item)equipped[cat]=item.id;}
 return '1.'+furnishCategories.map(([cat])=>furnishings.findIndex(i=>i.id===equipped[cat]).toString(36)).join('.');
}
export function parseInterior(str){
 if(typeof str!=='string'||str.length>32||!/^1(?:\.[0-9a-z]){5}$/.test(str))return null;
 const ids=str.split('.').slice(1),equipped={};
 for(let n=0;n<furnishCategories.length;n++){const item=furnishings[parseInt(ids[n],36)],cat=furnishCategories[n][0];if(!item||item.category!==cat)return null;equipped[cat]=item.id;}
 return {equipped};
}
export function furnishPanel(s,raw){
 const draft=draftOf(s,raw),current=readInterior(s.interior),q=quote(s,draft),cost=q.cost||0;
 return ['把喜欢的日子搬进家', '<div class="furnish"><figure class="furnish-preview"><canvas data-furnish-preview width="288" height="240" role="img" aria-label="当前选择的客厅预览"></canvas><figcaption>先试一试，保存后才会扣饼干</figcaption></figure><div class="furnish-tabs" aria-label="家具类别">'+furnishCategories.map(([cat,label])=>'<button data-action="furnish:category-'+cat+'" aria-pressed="'+(draft.category===cat)+'">'+label+'</button>').join('')+'</div><div class="furnish-options">'+furnishings.filter(i=>i.category===draft.category).map(i=>{
 const ready=canUse(s,i),selected=draft.equipped[i.category]===i.id,owned=current.owned.includes(i.id);
 const label=!ready?'完成'+friendNames[i.neighbor]+'的故事':i.neighbor?'邻居的礼物':owned?(i.cost?'已拥有':'免费'):i.cost+' 块饼干';
 return '<button class="furnish-option" data-action="furnish:choose-'+i.id+'" aria-pressed="'+selected+'"'+(!ready?' disabled':'')+'><canvas data-furnish-item="'+i.id+'" width="64" height="42" aria-hidden="true"></canvas><b>'+i.name+'</b><small>'+label+'</small></button>';
 }).join('')+'</div><p class="furnish-total" role="status">'+(q.ok?'本次 '+cost+' 块 · 口袋里 '+s.bones+' 块':q.msg)+'</p><div class="furnish-actions"><button class="row" data-action="furnish:cancel">取消</button><button class="row primary" data-action="furnish:save"'+(!q.ok||cost>s.bones?' disabled':'')+'>保存布置'+(cost?' · '+cost+' 块':'')+'</button></div></div>'];
}
export function paintFurnishPreview(root,s,raw){
 const draft=draftOf(s,raw),canvas=root.querySelector('[data-furnish-preview]');
 if(canvas){const g=canvas.getContext('2d');g.save();g.clearRect(0,0,canvas.width,canvas.height);g.scale(canvas.width/288,canvas.height/240);g.translate(-96,-126);drawDen(g,{interior:{equipped:draft.equipped},showBall:true});g.restore();}
 for(const c of root.querySelectorAll('[data-furnish-item]')){const item=byId[c.dataset.furnishItem];if(!item)continue;const g=c.getContext('2d');g.clearRect(0,0,64,42);g.imageSmoothingEnabled=false;drawSwatch(g,item);}
}
function drawSwatch(g,item){
 const r=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h);}, ink='#70513d',light='#fff0ce',c=item.color;
 if(item.category==='wall'){r(10,4,44,33,ink);r(12,6,40,29,c);for(let x=14;x<52;x+=8){r(x,7,1,26,light);for(let y=10;y<33;y+=9)r(x+3,y,2,2,ink);}r(9,35,46,3,'#c79764');}
 if(item.category==='rug'){for(let y=10;y<33;y++){const d=Math.round(24*Math.sqrt(Math.max(0,1-((y-21)/12)**2)));r(32-d,y,d*2,1,ink);r(34-d,y,d*2-4,1,c);}for(let x=14;x<51;x+=6){r(x,18,3,2,light);r(x+2,25,3,2,light);}}
 if(item.category==='sofa'){r(12,9,40,22,ink);r(14,8,36,21,c);r(9,20,7,13,ink);r(48,20,7,13,ink);r(10,19,6,11,c);r(48,19,6,11,c);r(16,23,31,2,light);r(17,14,9,8,light);r(38,15,7,8,'#dca473');r(14,32,4,4,ink);r(47,32,4,4,ink);}
 if(item.category==='bed'){r(10,21,44,10,ink);r(13,16,38,16,c);r(18,14,28,15,c);r(18,21,28,6,light);r(15,29,34,4,c);r(27,30,10,2,ink);if(item.id==='bed-cloud'){r(9,20,7,8,light);r(48,20,7,8,light);r(23,12,16,4,light);}}
 if(item.category==='shelf'){r(14,7,36,29,ink);r(16,9,32,25,'#d3a773');for(let y=18;y<35;y+=11)r(15,y,34,2,light);for(let x=19;x<44;x+=7){r(x,11,5,7,c);r(x+1,23,5,8,x%2?c:'#a4b18b');}if(item.id==='shelf-garden'){r(25,4,3,11,'#627e4d');r(19,5,9,4,'#94b36d');r(28,1,8,5,'#94b36d');}}
}
export const paintInteriorScene=(ctx,interior)=>drawDen(ctx,{interior});
