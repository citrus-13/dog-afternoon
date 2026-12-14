import {pet,petName,breeds,postStamps,doorTag} from './town-life.js?v=hearth12';
import {parseInterior} from './town-furnish.js?v=hearth12';
import {drawDog} from './town-dogs.js?v=release10';
import {drawItem} from './town-items.js?v=release10';

import {readTeam,gardenStage} from './town-growing.js?v=garden13';
const marks=['碰个爪','小礼物','海边见','接球搭档'];
export const markName=stamp=>marks[postStamps.indexOf(stamp)]||'一起散步';
const limit=12;
function card(raw,decor){
  if(!petName(raw?.dog?.name)||!breeds.includes(raw.dog.breed))return null;
  const room=typeof raw.room==='string'&&raw.room.length<=90&&parseInterior(raw.room);
  return {dog:pet(raw.dog),tag:doorTag(raw.tag),room:room?raw.room:null,
    yard:Array.from({length:6},(_,i)=>{
      const v=raw.yard?.[i];return typeof v==='string'&&Object.hasOwn(decor,v)?v:null;
    }),stamp:postStamps.includes(raw.stamp)?raw.stamp:null,relay:raw.relay===true,team:readTeam(raw.team)};
}
export function friendKey(dog){
  const {name,breed,colors,blaze}=pet(dog);
  return JSON.stringify([name,breed,colors,blaze]);
}
export const sameHome=(a,b)=>a?.tag||b?.tag?!!a?.tag&&a.tag===b?.tag:friendKey(a?.dog)===friendKey(b?.dog);
export function readPost(raw,decor){
  const book=[],seen=new Set();
  for(const entry of Array.isArray(raw)?raw.slice(0,limit):[]){
    const c=card(entry,decor);
    if(!c||seen.has(c.tag||friendKey(c.dog)))continue;
    seen.add(c.tag||friendKey(c.dog));book.push(c);
  }
  return book;
}
// Keep only accepted, sanitized snapshots. Incoming links cannot mint rewards,
// complete a local relay or overwrite the player's actual room or wallet.
export function postAction(s,a,decor){
  const k=friendKey(a.entry?.dog);
  const old=s.post.find(p=>sameHome(p,a.entry));
  if(a.type==='filePost'){
    const c=card(a.entry,decor);if(!c)return;
    c.relay=!!old?.relay;c.team=readTeam(old?.team);
    if(a.entry.type==='guest'&&old)c.yard=old.yard;
    if(!c.stamp)c.stamp=old?.stamp||null;
    if(!c.room)c.room=old?.room||null;
    s.post=[c,...s.post.filter(p=>p!==old)].slice(0,limit);return true;
  }
  if(!old||!a.entry?.dog)return;
  if(a.type==='forgetPost'){
    s.post=s.post.filter(p=>p!==old);
    if(s.life.guest&&friendKey(s.life.guest)===k)s.life.guest=null;
    return true;
  }
  if(a.type==='relayWin'&&!old.relay&&a.hits===4){old.relay=true;return true;}
}

export function relay(){
  let phase='ready',age=0,hits=0;
  const duration=()=>1.68-hits*.14;
  function read(){
    const x=phase==='miss'?1:Math.min(1,age/duration());
    return {hits,phase,x,side:hits%2,canCatch:phase==='fly'&&x>=.62};
  }
  function tap(){
    if(phase==='done')return;
    if(phase==='ready'||phase==='miss'){phase='fly';age=0;return 'throw';}
    if(!read().canCatch)return;
    hits++;age=0;phase=hits===4?'done':'bounce';
    return phase;
  }
  function step(dt){
    if(phase==='fly'&&(age+=dt)>duration()+.36)phase='miss';
    if(phase==='bounce'&&(age+=dt)>.54){age=0;phase='fly';}
    return read();
  }
  return {tap,step,read};
}
// A two-dog postcard. Both dogs use their real coat, ears and scarf sprites.
export function paintPost(c,a,b,t,r,stamp,rounds=0,partner=null,day=0){
  const g=c.getContext('2d');
  const box=(x,y,w,h,color)=>{g.fillStyle=color;g.fillRect(Math.round(x),Math.round(y),w,h);};
  box(0,0,180,102,'#98d4dd');box(0,34,180,20,'#bde6d9');
  for(const [x,y] of [[12,11],[116,19],[60,26],[166,6]]){
    box(x,y,21,5,'#fff6d8');box(x+6,y-4,9,5,'#fff6d8');
  }
  for(let i=0;i<19;i++){
    const x=i*10,y=27+Math.round(11*Math.sin(i*.7));
    box(x,y+5,10,26,'#6fa583');box(x+2,y,6,6,'#82b88c');
  }
  box(0,50,180,52,'#93bb62');box(0,54,180,3,'#bdd577');
  for(let i=0;i<17;i++){box(i*11,46,3,14,'#da9f60');box(i*11,46,3,2,'#ffe093');}
  box(0,51,180,2,'#fedb90');box(0,54,180,1,'#bd794f');
  for(let i=0;i<50;i++){
    const x=(i*89)%177,y=61+(i*53)%41;
    box(x,y,3,1,'#789e51');if(i%4===0)box(x,y-2,2,2,i%8?'#fff5b9':'#fff9e3');
  }
  if(partner?.team?.pairs){
    const flowers=gardenStage(partner,day,0),tree=gardenStage(partner,day,1),ball=gardenStage(partner,day,2);
    if(flowers)for(const x of [13,26,38]){
      box(x,81,2,9,'#4e844f');box(x-3,85,4,2,'#b3d565');
      if(flowers===2)drawItem(g,'daisy',x,80);
      else box(x-1,79,4,4,'#e4da85');
    }
    if(tree){
      box(155,57,4,18,'#8b613d');
      if(tree===1){box(150,57,7,5,'#4e844f');box(159,52,6,6,'#639849');}
      else{
        box(144,44,26,17,'#528458');box(148,39,19,18,'#74ad52');box(150,41,9,3,'#9cc65b');
        drawItem(g,'acorn',160,55);
      }
    }
    if(ball)drawItem(g,'ball',144,ball===1?89:87-Math.round(10*Math.abs(Math.sin(t*3))));
  }
  const done=!r||r.phase==='done',flying=r?.phase==='fly';
  for(let i=0;i<2;i++){
    const dog=i?b:a,you=r?.side===i;
    const phase=t%6,dancing=done&&rounds>=4&&phase>=2&&phase<5;
    const nose=done&&rounds>=2&&phase<2;
    const shift=nose?Math.min(1,phase*2,(2-phase)*2):0;
    const angle=dancing?(phase-2)*Math.PI*2/3:0;
    const x=done?90+(i?1:-1)*Math.round((26-10*shift)*Math.cos(angle)):(i?143:37);
    const jump=dancing?(i?-1:1)*10*Math.sin(angle):!done&&you&&r.phase==='bounce'?Math.sin(r.x*6)*10:done?Math.max(0,Math.sin(t*4+i))*3:0;
    box(x-14,dancing?81-jump:81,28,3,'#678f4e');
    drawDog(g,dog.breed,x,81-Math.round(jump),{pet:dog,scarf:dog.scarf,time:t,
      dir:nose?(i?'left':'right'):dancing?(i===(angle<Math.PI?1:0)?'left':'right'):done?'down':i?'left':'right',pose:dancing?'walk':nose?'sniff':done?'happy':you?'idle':r.canCatch?'paw':r.phase==='miss'?'sniff':'bow'});
    if(done){
      const cx=x+(i?15:-15),cy=34+Math.round(2*Math.sin(t*3+i));
      ['01100110','11111111','11111111','01111110','00111100','00011000'].forEach((line,j)=>{
        for(let k=0;k<8;k++)if(line[k]==='1')box(cx+k-4,cy+j,1,1,'#e7564f');
      });
    }
  }
  if(done){
    if(rounds>=8)for(let k=0;k<8;k++){
      const a=k*Math.PI/4+t;box(89+46*Math.cos(a),40+19*Math.sin(a),3,3,k%2?'#ffeb79':'#fff9b7');
    }
    if(stamp==='paw'){
      box(86,35,9,5,'#885538');box(88,33,5,3,'#885538');
      for(const [x,y] of [[83,31],[87,28],[91,28],[95,31]])box(x,y,3,3,'#885538');
    }else drawItem(g,stamp||'bow',90,35);
    return;
  }
  const u=r.x,from=r.side?129:51;
  const x=from+(r.side?-78:78)*u,y=r.phase==='miss'?79:59-4*u-Math.sin(u*Math.PI)*39;
  if(r.canCatch){
    const target=r.side?51:129;
    for(const [dx,dy] of [[-12,0],[10,0],[0,-12],[0,10]])box(target+dx,55+dy,3,3,'#fff4a6');
  }
  if(flying)box(x-3,81,7,2,'#749548');
  drawItem(g,'ball',Math.round(x),Math.round(y));
}
