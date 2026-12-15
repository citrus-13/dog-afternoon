import {drawPark} from './town-park.js?v=release10';
import {drawDog} from './town-dogs.js?v=release10';
import {heart} from './town-art.js?v=paws39';
import {precipitation} from './town-weather.js?v=release10';
import {friends,random} from './town-world.js?v=release10';

const bushes=[{x:167,y:262},{x:240,y:240},{x:313,y:262}];
const start={x:240,y:333};
const clamp=n=>Math.min(1,Math.max(0,n));
const lerp=(a,b,k)=>Math.round(a+(b-a)*clamp(k));
const mix=(from,to,k)=>({x:lerp(from.x,to.x,k),y:lerp(from.y,to.y,k)});
const approach=i=>({x:bushes[i].x+Math.sign(1-i)*17,y:bushes[i].y+29});
const face=['left','up','right'];

// Each decision is made once. Rendering, resizing and repeated inputs during a
// run cannot award or reroll a round. A miss narrows the search without a timer.
export function seekRound(randomValue=Math.random){
  let target=-1,phase,age,hits=0,choice=-1,empty=[],hint=0;
  function reset(){
    const skip=target;
    const available=[0,1,2].filter(i=>i!==skip);
    target=available[Math.floor(randomValue()*available.length)]??available[0];
    empty=[];choice=-1;hint=0;phase='wait';age=0;
  }
  reset();
  return {
    state:()=>({target,phase,age,hits,choice,empty:[...empty],hint}),
    sniff(){
      if(phase!=='wait'||hint>1.3)return false;
      hint=3.1;return true;
    },
    choose(i){
      if(phase!=='wait'||![0,1,2].includes(i)||empty.includes(i))return false;
      choice=i;age=hint=0;phase='run';return true;
    },
    step(dt){
      if(phase==='done'||!Number.isFinite(dt)||dt<=0)return;
      age+=dt;hint=Math.max(0,hint-dt);
      if(phase==='run'&&age>=.85){
        age=0;
        if(choice===target){hits++;phase='found';return 'found';}
        empty.push(choice);phase='miss';return 'miss';
      }
      if(phase==='miss'&&age>=.9){age=0;phase='wait';hint=2.6;choice=-1;return 'retry';}
      if(phase==='found'&&age>=1.55){
        if(hits===3){phase='done';return 'won';}
        reset();return 'next';
      }
    }
  };
}

function dot(g,x,y,w,h,c){g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),w,h);}
function oval(g,x,y,w,h,c){
  for(let i=-h;i<=h;i++){
    const dx=Math.round(w*Math.sqrt(1-i*i/((h+.32)**2)));
    dot(g,x-dx,y+i,2*dx+1,1,c);
  }
}
function bushArt(i,season,dark){
  const c=document.createElement('canvas');c.width=68;c.height=52;
  const g=c.getContext('2d'),rand=random(210+i);
  const c1=['#428256','#478447','#b1623d','#457970'][season];
  const c2=['#76b055','#7ab649','#ec973f','#87afb0'][season];
  const c3=['#c2df79','#b9d963','#ffd466','#ecfbff'][season];
  const flowers=['#ff9b96','#ffe15c','#cdb0ff'];
  oval(g,34,41,31,7,'#26442448');
  for(const [x,y,w,h] of [[34,24,21,16],[18,30,15,12],[50,29,14,13],[34,33,23,11]]){
    oval(g,x,y,w,h,season===2?'#805133':'#2f6144');
    oval(g,x,y-2,w-1,h-1,c1);oval(g,x-1,y-5,w-2,h-4,c2);
    for(let n=0;n<16;n++){
      const u=x-w+5+Math.floor(rand()*(w*2-10)),v=y-h+Math.floor(rand()*h);
      dot(g,u,v,3,2,n%2?c2:c1);dot(g,u-1,v-1,3,2,c3);
    }
    const u=x-3+Math.floor(rand()*6),v=y-7;
    dot(g,u-3,v-1,7,3,'#fff0c7');dot(g,u-1,v-3,3,7,'#fff0c7');
    dot(g,u-2,v-1,5,3,flowers[i]);dot(g,u-1,v-2,3,5,flowers[i]);dot(g,u,v,1,1,'#926034');
  }
  if(dark){g.globalCompositeOperation='source-atop';dot(g,0,0,68,52,'#172a5166');}
  return c;
}
function dog(g,pt,pet,dir,pose,t,scale){
  g.save();g.translate(pt.x,pt.y);g.scale(scale,scale);
  oval(g,0,0,12,3,'#274f4344');drawDog(g,pet.breed,0,0,{time:t,pet,dir,pose,scarf:pet.scarf});g.restore();
}
export function hiding({get,change,signal,toast}){
  const root=document.querySelector('#hunt'),canvas=root.querySelector('canvas'),g=canvas.getContext('2d',{alpha:false});
  const targets=Array.from(root.querySelectorAll('[data-bush]'));
  const status=root.querySelector('#huntStatus'),button=root.querySelector('#scent');
  let session,friend,wins,t=0,w,h,season=-1,art;
  function resize(){
    const k=Math.min(innerWidth/245,innerHeight/310);
    w=canvas.width=Math.ceil(innerWidth/k);h=canvas.height=Math.ceil(innerHeight/k);
    g.imageSmoothingEnabled=false;
    targets.forEach((node,i)=>{
      const p=bushes[i];
      node.style.cssText='left:'+(50+(p.x-240)*100/w)+'%;top:'+(50+(p.y-278)*100/h)+'%;width:'+6800/w+'%;height:'+6200/h+'%';
    });
  }
  function reflect(){
    const {hits,phase,empty,target,hint}=session.state(),done=phase==='done';
    status.textContent=done?'找到啦！':'找'+friend.name+'  '+hits+' / 3';
    const direction=hint>0?'，气味在'+['左边','中间','右边'][target]:'';
    status.setAttribute('aria-label',status.textContent+direction);
    button.textContent=done?'再玩一次':phase==='wait'?'闻一闻':'找找看…';
    button.disabled=phase!=='wait'&&!done;
    targets.forEach((b,i)=>b.disabled=empty.includes(i)||phase!=='wait');
  }
  function enter(i){
    friend=friends[i]||friends[get().day%friends.length];wins=get().life.seekWins;
    session=seekRound();root.hidden=false;document.body.classList.add('hunting');
    resize();reflect();toast('点小狗闻一闻，再点花丛',2800);
  }
  function exit(){session=null;root.hidden=true;document.body.classList.remove('hunting');}
  function sniff(){
    if(!session)return;
    if(session.state().phase==='done'){enter(friends.indexOf(friend));return;}
    if(session.sniff()){reflect();signal('sniff');}
  }
  targets.forEach((b,i)=>b.onclick=()=>{if(session?.choose(i))reflect();});
  canvas.onclick=e=>{
    const x=(e.clientX/innerWidth-.5)*w+240,y=(e.clientY/innerHeight-.5)*h+260;
    if(Math.abs(x-start.x)<35&&Math.abs(y-start.y+25)<40)sniff();
  };
  function frame(dt,night,climate){
    if(!session)return;
    t+=dt;
    const event=session.step(dt);
    if(event){
      // The board already says 3 / 3 when the friend comes out. Leaving
      // during the celebration must not lose the completed game.
      if(event==='found'&&session.state().hits===3){
        const full=get().bonds[friend.id]>=10;
        const earned=change('found',{hits:3,id:friend.id,wins});
        if(earned===5)toast('饼干 +5'+(full?'':' · '+friend.name+' 好感 +1'));
        else if(earned)toast('找到了，'+friend.name+'！');
      }else if(event==='found')signal('paw');
      else if(event==='retry')signal('sniff');
      reflect();
    }
    const {phase,target,age,hint,empty,choice,hits}=session.state();
    const found=phase==='found'||phase==='done',waiting=phase==='wait';
    const prompt=phase==='done'?'再玩一次':!waiting?'找找看…':hint>0?'点摇动的花丛':'闻一闻';
    if(button.textContent!==prompt)button.textContent=prompt;
    const pal={...friend,breed:friend.id,scarf:friend.id};
    const pet={...get().life.pet,crown:get().life.crown,scarf:get().scarf};
    const palette=climate.season+(night>.45?4:0);
    if(season!==palette){season=palette;art=bushes.map((_,i)=>bushArt(i,climate.season,night>.45));}
    g.fillStyle=night>.5?'#5c8054':'#92bf62';g.fillRect(0,0,w,h);
    g.save();g.translate(Math.round(w/2)-240,Math.round(h/2)-260);
    drawPark(g,{time:t,night,season:climate.season});
    const left=Math.round(w/2)-240,top=Math.round(h/2)-260;
    if(left>0){
      g.drawImage(canvas,left,0,24,h,-left,-top,left,h);
      g.drawImage(canvas,left+456,0,24,h,480,-top,left,h);
    }
    if(top>0){
      g.drawImage(canvas,0,top,w,24,-left,-top,w,top);
      g.drawImage(canvas,0,top+496,w,24,-left,520,w,top);
    }
    const peeking=waiting&&hint>0&&hint<2.1;
    for(const [i,p] of bushes.entries()){
      const wiggle=i===target&&waiting&&(peeking||age%4.5>3.8)||i===choice&&phase==='miss'&&age<.4;
      if(peeking&&i===target)dog(g,{x:p.x,y:p.y-14},pal,'down','idle',t,1.35);
      g.drawImage(art[i],p.x-34+(wiggle?Math.round(1.7*Math.sin(t*21)):0),p.y-43);
      if(empty.includes(i))for(let k=-4;k<=4;k++)for(const s of [-1,1])dot(g,p.x+k,p.y-16+s*k,3,3,'#fff1c4');
    }
    let actor=start,dir='down',pose='idle';
    if(waiting&&hint>0){
      dir=face[target];pose=hint>2.3?'sniff':'pet-tail';
      const end=approach(target),nose={x:start.x+[-23,0,23][target],y:start.y-(target===1?40:19)};
      for(let j=1;j<=6;j++){
        const a=(j+t*1.6)%6/6,pt=mix(nose,{x:end.x,y:end.y-28},a);
        dot(g,pt.x-1,pt.y-1,4,4,'#876438');
        dot(g,pt.x,pt.y,2,2,'#fff4ad');
      }
    }else if(!waiting){
      const end=approach(choice);
      if(phase==='run'){actor=mix(start,end,age/.59);pose=age<.59?'walk':'sniff';dir=face[choice];}
      if(phase==='miss'){actor=mix(end,start,(age-.18)/.72);pose=age<.18?'sniff':'walk';dir='down';}
      if(found){
        const a=clamp((age-.16)/.72);
        const final=hits===3;
        const turn=final?0:clamp((age-1.11)/.44);
        actor=mix(mix(end,{x:219,y:331},a),start,turn);
        const palPos=mix(mix(bushes[choice],{x:264,y:331},a),bushes[choice],turn);
        palPos.y-=Math.round(Math.sin(Math.PI*a)*14);
        pose=a>=1&&!turn?'happy':'walk';
        dog(g,palPos,pal,turn?'up':'down',pose,t,1.5);
        if(pose==='happy')heart(g,242,276+Math.round(Math.sin(t*4)*2));
      }
    }
    dog(g,actor,pet,dir,pose,t,1.5);
    g.restore();precipitation(g,w,h,t,climate.weather);
  }
  return {enter,exit,resize,sniff,frame,live:()=>!!session};
}
