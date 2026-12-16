import {echoPage,echoEnding} from './town-echo.js?v=wind41';
import {sites,echoReady,echoTicket} from './town-scent-path.js?v=wind41';
import {drawToken} from './town-lead-art.js?v=wind41';
import {drawDog} from './town-dogs.js?v=release10';
import {keeper} from './town-homecoming-art.js?v=tide33';
const esc=t=>t.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const button=(a,text,style='')=>'<button class="row '+style+'" data-action="trail:'+a+'">'+esc(text)+'</button>';
const picture='<canvas class="echoPicture" width="184" height="70" aria-label="小狗捡回了线索"></canvas>';
const unlock=['','拆开瓶里的纸条，选一位领路的朋友','跟小狗在花丛里找到那位朋友','把信送到岬角','点亮灯塔，等船靠岸','读完小满的回信，写下它家的地址'];
const kinds=['纸船','铁铃','丝带','提灯','海螺','信'];
export function trailPage(s,goal,which='book'){
  const p=s.story,e=p.echo,n=e.path.length,available=echoReady(p);
  const ending=n===6?echoEnding(s,e.path):null,completed=e.step===4;
  const row=Array.from({length:6},(_,i)=>{
    const seen=i<n,found=seen||i===n&&e.step===3;
    const token=found?'<canvas width="26" height="26" data-token="'+echoPage(s,e.path.slice(0,i)).kind+'"></canvas>':(i===n&&available?'✦':'·');
    return '<button aria-label="'+sites[i].name+(seen?' · '+kinds[i]:'')+'" '+(seen?'data-action="trail:'+i+'"':'disabled')+'>'+token+'</button>';
  }).join('');
  const shelf='<div class="echoShelf">'+row+'</div>';
  const main=button('main','跟它去 · '+goal.text,'primary');
  const next=button('start',e.step>=3?'接着看它的发现':e.step?'回到'+sites[n]?.name+'继续找':'跟它去'+sites[n]?.name,'primary');
  const wrap=(title,html,options={})=>({title,body:'<div class="letterPaper echoBook">'+html+'</div>',...options});
  const journal=button('book','回声小径 · '+n+'/6','bookLink');
  if(which==='show'&&e.step>=3||/^[0-5]$/.test(which)&&Number(which)<n){
    const viewing=which!=='show';
    const i=viewing?Number(which):completed?n-1:n;
    const scene=echoPage(s,e.path.slice(0,i)),pick=scene.options[Number(e.path[i])];
    let html=picture+'<div class="postmark">'+sites[i].name+'　·　'+(i+1)+' / 6</div>';
    if(!pick||viewing)html+='<p>'+esc(scene.body)+'</p>';
    if(!pick)html+=scene.options.map((o,k)=>button('pick'+k,o.label,k?'':'primary')).join('');
    else{
      html+='<p><b>'+esc(pick.label)+'</b><br>'+esc(pick.reply)+'</p>'+shelf;
      if(!viewing)html+=button('keep',n===6?'拆开最后一封信':'收进绘本','primary');
      else{
        if(i+1<n)html+=button(i+1,'下一页');
        html+=button('again'+i,'再玩一次 · '+sites[i].task);
      }
    }
    return wrap(scene.title,html+journal,{kind:scene.kind,answer:e.path[i],receipt:echoTicket(s)});
  }
  let html=shelf;
  if(ending&&!completed)html=picture+'<p>'+esc(ending.body)+'</p>'+shelf+main;
  else if(available){
    const i=completed?n-1:n,scene=echoPage(s,e.path.slice(0,i));
    html+='<p>'+esc(e.step>=3?'它还在等你回应。':scene.invite)+'</p>'+next+button('direct',goal.text);
  }else html+='<p>下一处气味<br><b>'+esc(unlock[n])+'</b></p>'+main;
  if(!available)html+='<button class="row" data-action="wind:book">去风信邮局 · '+p.wind.path.length+'/4</button>';
  return wrap(ending&&!completed?ending.title:'回声小径 · '+n+' / 6',html,{kind:ending?'letter':null,ending:!!ending});
}

export function paintTrail(root,card,s,t){
  for(const canvas of root.querySelectorAll('[data-token]')){
    const g=canvas.getContext('2d');g.clearRect(0,0,26,26);drawToken(g,canvas.dataset.token,13,13,t);
  }
  const canvas=root.querySelector('.echoPicture');
  if(!canvas)return;
  const g=canvas.getContext('2d'),r=(x,y,w,h,color)=>{g.fillStyle=color;g.fillRect(Math.round(x),Math.round(y),w,h);};
  const night=card.ending||card.kind==='lamp',wave=Math.sin(t*2);
  r(0,0,184,70,night?'#44577d':'#94d4d7');r(0,23,184,15,night?'#bb8582':'#ffe6ad');
  for(let i=0;i<11;i++){const w=7-Math.floor((i-5)**2/6);r(143-w,8+i,2*w,1,'#fff6bf');}
  for(let i=0;i<20;i++)r(i*10,33-(i*33%7),12,8,night?'#656075':'#80ac92');
  r(0,33,184,19,night?'#577d98':'#6db7c2');
  for(let i=0;i<40;i++)r((i*37+3*wave)%184,34+i%16,3+i%8,1,i%4?'#ffffff49':'#ffedaa');
  for(const x of [19,164]){
    r(x,16,6,36,'#654437');r(x,18,3,33,'#bb7b55');
    r(x-2,14,10,6,'#4e3e39');r(x-1,15,8,2,'#fccb82');
  }
  for(let i=0;i<4;i++){
    r(0,47+i*6,184,6,'#77503d');r(0,47+i*6,184,5,i%2?'#c48055':'#d39262');r(0,47+i*6,184,1,'#f3bf80');
    for(let x=i%2?7:40;x<184;x+=62)r(x,48+i*6,2,4,'#80533d');
  }
  const chosen=card.answer!==undefined,h=card.ending?66:76;
  r(h-12,57,24,4,'#66352888');
  drawDog(g,'hana',h,59,{pet:{...s.life.pet,crown:s.life.crown},scarf:s.scarf,pose:card.ending?'happy':chosen?card.answer==='1'?'bow':'paw':'sniff',dir:chosen?'down':'right',time:t});
  if(card.ending){r(107,57,24,4,'#66352888');drawDog(g,'puff',119,59,{pet:keeper,scarf:keeper.scarf,pose:'happy',dir:'left',time:t});}
  drawToken(g,card.kind,card.ending?93:108,chosen?37+wave*2:46,t);
}
