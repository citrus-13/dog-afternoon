import {hills,windPage,windEnding,windTicket} from './town-wind.js?v=wind41';
import {drawDog} from './town-dogs.js?v=release10';
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const button=(id,label,primary=false)=>'<button class="row'+(primary?' primary':'')+'" data-action="wind:'+id+'">'+esc(label)+'</button>';
const picture='<canvas class="windMap" width="216" height="85" aria-label="风信邮路图"></canvas>';
export function postPage(s,target='book'){
  const w=s.story.wind,n=w.path.length,end=windEnding(s);
  const choose=target==='show'&&w.step===3;
  const i=choose?n:/^[0-3]$/.test(target)&&Number(target)<n?Number(target):n;
  const entry=windPage(s,i),past=i<n,view=past||choose;
  const name=s.life.pet.name;
  let html=picture;
  if(view){
    const option=entry.options[Number(w.path[i])];
    html+='<p>'+esc(entry.text)+'</p>';
    if(choose)html+=entry.options.map((o,k)=>button('pick'+k,o.label,k===0)).join('');
    else{
      html+='<p><b>'+esc(option.label)+'</b><br>'+esc(option.reply)+'</p>';
      if(i+1===n)html+=end?button('book','读豆包的回信',true):button('start','跟它去'+hills[n].name,true);
      else html+=button(i+1,'下一封 · '+hills[i+1].name,true);
      html+=button('again'+i,'再玩一次 · '+entry.task);
    }
    html+=button('book','风信邮局 · '+n+'/4');
  }else{
    if(end)html+='<p>'+esc(end.text)+'</p><div class="postmark">'+end.note+'</div>';
    else{
      const clue=[name+'叼来半截红线。风车坡上，有只风筝挂住了。','邮袋上有一个湿漉漉的小爪印。','从池塘边，一路跟到松树下。','今天，和豆包一起送信。'][n];
      html+='<p>'+esc(w.step===3?'它还在等你回应。':clue)+'</p>'+
        button('start',w.step===3?'看看它的发现':(w.step?'继续 · ':'跟它去')+entry.name,true);
    }
    html+='<div class="windPins">'+hills.map((p,j)=>'<button '+(j<=n?'data-action="wind:'+(j===n?'start':j)+'"':'disabled')+'><span>'+(j<n?'✓':j===n?'✦':'·')+'</span>'+p.name+'</button>').join('')+'</div>';
    if(end)html+='<button class="row primary" data-action="trail:main">跟它回小镇，继续故事</button>';
  }
  return {title:view?entry.title:end?.title||'风信邮局 · '+n+'/4',
    body:'<div class="letterPaper echoBook">'+html+'</div>',index:i,receipt:choose?windTicket(s):null};
}

const pup={breed:'bear',colors:['#403f4c','#2c293a','#a49a9d'],name:'豆包'};
function puppy(g,x,y,t,pose='happy',dir='left'){
  g.save();g.translate(x,y);g.scale(.74,.74);
  drawDog(g,'bear',0,0,{pet:pup,scarf:'bear',pose,dir,time:t});g.restore();
}
function tools(g){
  const r=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),w,h);};
  const line=(x,y,a,b,c,k=1)=>{
    const d=Math.max(1,Math.ceil(Math.hypot(a-x,b-y)));
    for(let i=0;i<=d;i++)r(x+(a-x)*i/d,y+(b-y)*i/d,k,k,c);
  };
  return [r,line];
}
const pine=(r,x,y)=>{
  r(x-1,y-6,3,7,'#744135');
  for(let i=0;i<13;i++){
    const d=Math.ceil(i*.48);
    r(x-d,y-19+i,2*d+1,3,'#346957');r(x-d,y-19+i,d+1,2,i%5?'#569064':'#83ae6d');
  }
};
// Landmark silhouettes are shared between the itinerary and the four actual
// entrances in town. All marks use native world pixels.
function landmark(g,i,x,y,t){
  const [r,line]=tools(g),ink='#693e33',paper='#fff2c0',red='#bc4431';
  r(x-13,y-1,27,3,'#3a463955');
  if(i===0){
    r(x-6,y-19,13,19,ink);r(x-5,y-16,11,15,paper);r(x-4,y-8,9,7,'#e2af6c');r(x-1,y-6,4,6,ink);
    for(let j=0;j<9;j++){r(x-j,y-26+j,j*2+1,2,ink);r(x-j+1,y-26+j,2*j,1,j<5?'#f68956':red);}
    for(let j=0;j<4;j++){
      const a=t*.8+j*Math.PI/2,dx=Math.cos(a),dy=Math.sin(a);
      line(x,y-18,x+dx*14,y-18+dy*14,ink,2);
      for(let k=4;k<=14;k++)line(x+dx*k-dy,y-18+dy*k+dx,x+dx*k-dy*4,y-18+dy*k+dx*4,k%5?paper:'#b17c42');
    }
    r(x-1,y-19,4,4,ink);r(x,y-18,2,2,'#ffd57c');
  }else if(i===1){
    for(let j=-8;j<=8;j++){const d=15-Math.floor(j*j/6);r(x-d,y-6+j,d*2,1,j===8?'#436467':'#59a6aa');}
    for(let k=0;k<4;k++){
      const a=x-9+k*6,b=y-8+(k%2?3:-2);r(a-4,b,10,3,'#366d55');r(a-3,b-1,7,3,'#87bf65');r(a-1,b-2,4,1,'#c7e891');
      if(k===1||k===2){r(a-2,b-5,6,4,'#e68582');r(a,b-7,2,6,'#ffdccc');r(a-1,b-4,3,2,paper);}
    }
  }else if(i===2){
    pine(r,x-8,y);pine(r,x+6,y-6);pine(r,x+11,y);
    r(x-11,y-6,22,4,ink);r(x-10,y-5,20,2,'#d09955');r(x-1,y-9,3,9,ink);
  }else{
    r(x-11,y-18,23,19,ink);r(x-10,y-17,21,16,'#e8ac63');
    r(x+5,y-28,4,10,ink);r(x+8,y-28,7,5,red);
    for(let k=0;k<7;k++){r(x-8-k,y-24+k,17+2*k,2,ink);r(x-7-k,y-24+k,15+2*k,1,k%3?red:'#f77b47');}
    r(x-3,y-9,7,9,ink);r(x-1,y-8,4,8,'#975334');
    for(let a of [-8,5]){r(x+a,y-12,5,7,ink);r(x+a+1,y-11,3,5,'#ffec89');}
    r(x-5,y-19,11,7,paper);line(x-5,y-18,x,y-15,ink);line(x,y-15,x+5,y-18,ink);
  }
}
export function waymark(g,w,t,partner){
  const j=Math.min(w.path.length,3),site=hills[j];
  g.save();
  landmark(g,j,site.x,site.y-26,t);
  if(partner)puppy(g,Math.round(partner.x),Math.round(partner.y),t,partner.pose,partner.dir);
  if(w.path.length===4)puppy(g,site.x+23,site.y-18,t);
  else{
    const x=site.x,y=site.y-62+Math.sin(t*3)*1.6;
    const [r]=tools(g);for(let n=-4;n<=4;n++){const h=4-Math.abs(n);r(x-h,y+n,1+h*2,1,'#fff8b6');}
    r(x-1,y-1,3,3,'#ffc056');
  }
  g.restore();
}
export function paintPost(root,s,index,t){
  const el=root.querySelector('.windMap');if(!el)return;
  const g=el.getContext('2d'),[r,line]=tools(g);
  r(0,0,216,85,'#91cfd1');r(0,14,216,18,'#ffdd9b');
  for(let j=0;j<20;j++){const d=Math.floor(Math.sqrt(100-(10-j)**2));r(148-d,6+j,d*2,1,'#fff4c0');}
  for(let j=0;j<6;j++){const x=((j*74+t*1.6)%248)-18,y=3+j%3*5;r(x,y+3,19,3,'#fff6d8');r(x+4,y,9,4,'#fff6d8');}
  for(let j=0;j<216;j++){
    const y=25+Math.round(5*Math.sin(j/11));
    r(j,y,1,55,'#699577');r(j,33+Math.round(4*Math.sin(j/19)),1,54,'#a0bc6c');
  }
  for(let j=0;j<76;j++)r(j*67%216,38+j*23%48,2,1,j%3?'#719151':'#e7d77c');
  const pins=[[27,49],[81,65],[132,49],[186,53]];
  for(let i=0;i<3;i++){
    const [x,y]=pins[i],[a,b]=pins[i+1];
    line(x-4,y+3,a-4,b+3,'#c19055',8);line(x-4,y+2,a-4,b+2,'#ffe0a2',7);
    for(let j=0;j<7;j++)r(x+(a-x)*j/7,y+6+(b-y)*j/7,2,2,i<s.story.wind.path.length?'#a65036':'#d6a86a');
  }
  pins.forEach(([x,y],j)=>landmark(g,j,x,y,t));
  const [x,y]=pins[Math.min(index,3)];
  drawDog(g,'hana',x-11,Math.min(83,y+26),{pet:{...s.life.pet,crown:s.life.crown},scarf:s.scarf,pose:'paw',dir:'right',time:t});
  if(index>=2&&s.story.wind.path.length>=3)puppy(g,x+14,y+26,t);
  for(const a of [1,9,206,214])pine(r,a,a%3?83:79);
}
