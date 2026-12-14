import {learn,readHabits,memoryKey} from './town-bond.js?v=snout14';
// Only small, public appearance fields can travel with a guest. The full save,
// birthday, food history, home device identifiers and photos never travel.
export const breeds=['hana','puff','corgi','bear'];
export const defaultDog={name:'哈娜',breed:'hana',colors:null,blaze:false};
export const shells=['starfish','conch','pearl','bottle','crab','coral'];
export const shellName=['海星','海螺','珍珠','漂流瓶','小螃蟹','红珊瑚'];
export const seasons=['春','夏','秋','冬'];
const climate=[['花雨','晴','小雨','花雨'],['晴','阵雨','晴','晴'],['落叶','晴','落叶','小雨'],['飘雪','晴','飘雪','飘雪']];
export function forecast(date,preview=-1){
  const month=date.getMonth();
  const season=preview<0?Math.floor(((month+10)%12)/3):preview;
  const slot=Math.floor(date.getHours()/3);
  const weather=climate[season][preview<0?(date.getDate()*3+month+slot)%4:0];
  return {season,weather,rain:weather.includes('雨')&&weather!=='花雨'};
}
export function petName(name){
  return typeof name==='string'?[...name.replace(/[^\p{L}\p{M}\p{N} ·_-]/gu,'').trim()].slice(0,10).join(''):'';
}
export function pet(raw){
  const colors=Array.isArray(raw?.colors)&&raw.colors.length===3&&
    raw.colors.every(c=>typeof c==='string'&&/^#[a-fA-F0-9]{6}$/.test(c))?raw.colors.slice():null;
  return {name:petName(raw?.name)||'哈娜',breed:breeds.includes(raw?.breed)?raw.breed:'hana',
    colors,blaze:!!raw?.blaze,scarf:breeds.includes(raw?.scarf)?raw.scarf:'hana'};
}
export function birthday(value){
  if(typeof value!=='string'||!/^\d\d-\d\d$/.test(value))return '';
  const d=new Date('2000-'+value+'T12:00Z');
  return Number.isFinite(+d)&&d.toISOString().slice(5,10)===value?value:'';
}
export function birthdayToday(s,date){
  const day=[date.getMonth()+1,date.getDate()].map(n=>String(n).padStart(2,'0')).join('-');
  return s.life.birthday===day;
}
const safe=v=>Number.isSafeInteger(v)&&v>0?Math.min(v,9999999):0;
export const stamps={room:['第一次陪伴','room','回家摸摸我'],shore:['海边的小脚印','coast','去沙滩挖宝'],celebrate:['烛光下的愿望','birthday','和我吹蜡烛'],
  host:['客人来啦','callGuest','请朋友到家里'],race:['第一次完赛','park','陪我跑完跨栏'],gift:['送给好朋友','friends','送邻居一份礼物']};
export const dailyWish=s=>Object.keys(stamps)[safe(s.day)%Object.keys(stamps).length];
export const keepsakes=[['leaf','小叶子'],['boat','纸帆船'],['bell','晴天铃'],['stone','圆石头'],['windmill','小风车'],['cup','暖暖杯'],['portrait','合照框']];
const requests={room:['陪我坐一会儿','回家摸摸头'],shore:['海边有亮闪闪的！','一起挖一处沙堆'],celebrate:['我们吹个小愿望吧','点蛋糕吹蜡烛'],host:['想请朋友来坐坐','请一位邻居到家里'],race:['陪我跑一小圈吧','跑完一场就好'],gift:['给朋友带点好吃的？','送邻居一份喜欢的礼物']};
export function dailyAdventure(s){
  const type=dailyWish(s),[ask,hint]=requests[type];
  return {type,action:stamps[type][1],ask,hint,done:s.life.wishDay===s.day,next:keepsakes[safe(s.life.wishes)%keepsakes.length]};
}
export function keepsakeCollection(wishes=0){
  const n=safe(wishes);
  return keepsakes.map(([id,name],i)=>({id,name,count:n>i?Math.floor((n-1-i)/keepsakes.length)+1:0}));
}
const souvenirPixels={
  leaf:['....g....','...ggg...','..gglgg..','.ggllggg.','..gllgg..','...lgg...','...l.....','..o......'],
  boat:['....o....','...co....','..cco....','.ccco....','....o....','ooooooooo','.bbbbbbb.','..bbbbb..'],
  bell:['...ooo...','..oyyyo..','..oylyo..','.oyylyyo.','.oyyyyyo.','oyyyyyyyo','ooooooooo','....o....'],
  stone:['.........','...ooo...','.oossso..','osllssso.','osllsssso','ossssssoo','.ooooooo.','.........'],
  windmill:['.bb...g..','..bb.gg..','...bgg...','.ccoyyy..','..ccoy...','...co....','....o....','....o....'],
  cup:['.oooooo..','.ollllooo','.ollllo.o','.ollclooo','.ollllo..','..oooo...','oooooooo.','.........'],
  portrait:['ooooooooo','oyyyyyyyo','oylllllyo','oylbbblyo','oyblbbbyo','oyllbllyo','oyyyyyyyo','ooooooooo'],
};
// Shared hand-pixelled keepsakes: the diary and the actual room show the same objects.
export function drawKeepsake(ctx,id,x=8,y=8){
  const rows=souvenirPixels[id];if(!rows)return;
  const palette={o:'#70513f',g:'#8aa26a',l:'#fff0c8',c:'#8eb7b6',b:'#ce8b77',y:'#e9be68',s:'#a1a7aa'},previous=ctx.fillStyle;
  rows.forEach((row,j)=>[...row].forEach((v,i)=>{if(v!=='.'){ctx.fillStyle=palette[v];ctx.fillRect(Math.round(x)-4+i,Math.round(y)-4+j,1,1);}}));
  ctx.fillStyle=previous;
}

export function remember(s,type,params){
  if(!Object.hasOwn(stamps,type))return;
  const l=s.life;
  if(!l.cards[type])l.cards[type]={pet:pet({...l.pet,scarf:s.scarf}),day:s.day,
    pal:params.pal?pet(params.pal):null};
  if(dailyWish(s)===type&&l.wishDay!==s.day){
    l.wishDay=s.day;l.wishes++;s.bones+=3;
  }
}
export function restoreLife(raw){
  const cards={};
  for(const k of Object.keys(stamps)){
    const item=raw?.cards?.[k];
    if(item&&safe(item.day))cards[k]={day:safe(item.day),pet:pet(item.pet),pal:item.pal?pet(item.pal):null};
  }
  const memoryId=typeof raw?.memoryId==='string'&&/^[a-f0-9]{8}$/.test(raw.memoryId)?raw.memoryId:null;
  return {pet:pet(raw?.pet),memoryId,habits:readHabits(raw?.habits),cards,wishes:safe(raw?.wishes),wishDay:safe(raw?.wishDay),
    crown:raw?.crown===true&&Object.keys(cards).length>=3,birthday:birthday(raw?.birthday),guest:raw?.guest?.name?pet(raw.guest):null,
    shells:shells.filter(id=>raw?.shells?.includes?.(id)),excavated:safe(raw?.excavated),
    best:Math.min(6,safe(raw?.best)),ribbons:safe(raw?.ribbons),parties:safe(raw?.parties),
    seekDay:safe(raw?.seekDay),seekWins:safe(raw?.seekWins),
    partyDay:safe(raw?.partyDay),raceDay:safe(raw?.raceDay),visitDay:safe(raw?.visitDay)};
}
export function livingAction(s,a,date){
  const l=s.life;
  switch(a.type){
    case 'learn':return learn(l,a.gesture);
    case 'found':{
      if(a.wins!==l.seekWins||a.hits!==3||!['puff','corgi','bear'].includes(a.id))return;
      const first=l.seekDay!==s.day;
      l.seekDay=s.day;l.seekWins++;
      if(first){s.bones+=5;s.bonds[a.id]=Math.min(10,s.bonds[a.id]+1);}
      return first?5:true;
    }
    case 'crown':
      if(Object.keys(l.cards).length<3)return;
      l.crown=!l.crown;return true;
    case 'editPet':{
      if(a.away||a.owner!==memoryKey(l)||!petName(a.pet?.name)||!breeds.includes(a.pet.breed))return;
      l.memoryId=memoryKey(l);
      l.pet=pet(a.pet);l.birthday=birthday(a.birthday);return true;
    }
    case 'avatar':
      l.memoryId=null;l.pet=pet(a.pet);l.birthday=birthday(a.birthday);return true;
    case 'visitor':
      l.guest=a.pet?pet(a.pet):null;return true;
    case 'celebrate':{
      if(l.partyDay===s.day)return;
      l.partyDay=s.day;l.parties++;
      const amount=birthdayToday(s,date)?20:5;
      s.bones+=amount;return amount;
    }
    case 'host':
      if(l.visitDay===s.day)return;
      l.visitDay=s.day;s.bones+=2;return 2;
    case 'shore':{
      if(l.excavated!==a.turn||!Number.isInteger(a.i)||a.i<0||a.i>4)return;
      // Complete a set in at most six successful digs, even for one-tap play.
      const missing=shells.filter(id=>!l.shells.includes(id));
      const pool=missing.length?missing:shells;
      const letter=!a.away&&s.story?.chapter===0&&!s.story.ready;
      const id=letter&&pool.includes('bottle')?'bottle':pool[(s.day+l.excavated+a.i*2)%pool.length];
      l.excavated++;
      if(!l.shells.includes(id)){
        l.shells.push(id);if(l.shells.length===6)s.bones+=15;
      }
      s.bones+=2;return id;
    }
    case 'race':{
      if(!Number.isInteger(a.hits)||a.hits<0||a.hits>6)return;
      l.best=Math.max(l.best,a.hits);
      if(a.hits>=4&&l.raceDay!==s.day){
        l.raceDay=s.day;l.ribbons++;s.bones+=8;return 8;
      }
      return true;
    }
  }
}
export const postStamps=['paw','bow','shell','ball'];
export const doorTag=v=>typeof v==='string'&&/^[a-f0-9]{16}$/.test(v)?v:null;
const postMark=raw=>postStamps.includes(raw)?raw:null;
const roomCode=raw=>typeof raw==='string'&&/^[a-zA-Z0-9._,~-]{1,90}$/.test(raw)?raw:null;
export function invitation(s,reply=false,extras={}){
  const dog=pet({...s.life.pet,scarf:s.scarf});
  const data=reply?{dog}:{dog,yard:s.yard};
  if(doorTag(extras.tag))data.tag=extras.tag;
  if(roomCode(extras.room))data.room=extras.room;
  if(reply&&postMark(extras.stamp))data.stamp=extras.stamp;
  const utf=new TextEncoder().encode(JSON.stringify(data));
  return '#'+(reply?'guest':'visit')+'='+btoa(String.fromCharCode(...utf)).replaceAll('+','-').replaceAll('/','_').replaceAll('=','');
}
export function parseInvitation(hash,decor){
  const match=typeof hash==='string'&&hash.match(/^#(visit|guest)=([A-Za-z0-9_-]{1,1200})$/);
  if(!match)return null;
  try{
    const raw=atob(match[2].replaceAll('-','+').replaceAll('_','/'));
    const o=JSON.parse(new TextDecoder().decode(Uint8Array.from(raw,c=>c.charCodeAt(0))));
    if(!petName(o?.dog?.name)||!breeds.includes(o.dog.breed))return null;
    const yard=Array.from({length:6},(_,i)=>{
      const v=o.yard?.[i];return typeof v==='string'&&Object.hasOwn(decor,v)?v:null;
    });
    return {type:match[1],dog:pet(o.dog),tag:doorTag(o.tag),yard,room:roomCode(o.room),stamp:match[1]==='guest'?postMark(o.stamp):null};
  }catch{return null;}
}

// The hue comes from the actual coat, not an average of the entire photo.
// A median over several small patches makes single eyes and highlights less dominant.
export function sampleCoat(data,size=144){
  function area(cx,cy,rad=.075){
    const rgb=[[],[],[]];
    for(let y=Math.floor((cy-rad)*size);y<(cy+rad)*size;y++)
      for(let x=Math.floor((cx-rad)*size);x<(cx+rad)*size;x++){
        const i=(y*size+x)*4;
        if(data[i+3]<120)continue;
        for(let c=0;c<3;c++)rgb[c].push(data[i+c]);
      }
    return rgb.map(ns=>ns.sort((a,b)=>a-b)[Math.floor(ns.length*.5)]??210);
  }
  const combine=(a,b)=>a.map((v,i)=>Math.round((v+b[i])/2));
  const dist=(a,b)=>a.reduce((sum,n,i)=>sum+Math.abs(n-b[i]),0)/3;
  const light=c=>c[0]*.3+c[1]*.6+c[2]*.1;
  const hex=c=>'#'+c.map(n=>Math.max(28,Math.min(247,n)).toString(16).padStart(2,'0')).join('');
  const head=combine(area(.35,.34),area(.65,.34)),ear=combine(area(.19,.46),area(.81,.46));
  const center=area(.5,.32,.052),chest=area(.5,.86),muzzle=combine(area(.395,.66,.055),area(.605,.66,.055));
  const tip=combine(area(.24,.18,.052),area(.76,.18,.052)),corner=combine(area(.075,.085,.05),area(.925,.085,.05));
  const pointed=dist(tip,corner)>29&&dist(tip,ear)<dist(tip,corner);
  const breed=pointed?'corgi':light(ear)<72&&light(head)<112&&light(muzzle)>122?'bear':
    light(head)>155&&dist(head,ear)>40?'hana':'puff';
  const blaze=light(center)>light(head)+19||light(muzzle)>light(head)+50;
  return {breed,blaze,colors:[hex(head),hex(ear),hex(light(muzzle)>light(chest)-25?muzzle:chest)]};
}
