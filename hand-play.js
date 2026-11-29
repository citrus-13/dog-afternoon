// All stage coordinates are fractions so a grip survives rotation and resize.
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
export function bindHandPlay({scene,finish,feedback}){
  const stage=scene.stage,grip=stage.querySelector('#play-grip'),aim=stage.querySelector('#play-aim');
  const hint=stage.querySelector('#play-prompt'),exit=stage.querySelector('#put-away');
  const returned=stage.querySelector('#return-ball');
  let kind=null,point=null,destination=null,drag=null,offered=false,heldAt=null,hadBall=false;
  let rolling=null,spin=0,returnTo=null,placing=null;
  let inviting=false;
  let lastText='',resultUntil=0;
  const setText=text=>{if(text!==lastText){hint.textContent=text;lastText=text;}};
  const place=(el,p)=>{el.style.left=p.x*100+'%';el.style.top=p.y*100+'%';};
  const screen=e=>{
    const r=stage.getBoundingClientRect();
    return {x:clamp((e.clientX-r.left)/r.width,.025,.975),y:clamp((e.clientY-r.top)/r.height,.04,.96)};
  };
  const distance=(a,b)=>Math.hypot((a.x-b.x)*scene.width,(a.y-b.y)*scene.height);
  const dogWidth=()=>scene.bounds?.w??scene.width;
  function meetPaw(from,to=from){
    const [,,rx,ry]=scene.rig.paws[scene.playPaw];
    const ball=clamp(dogWidth()*.027,8.5,15.5);
    const reachX=rx*dogWidth()+ball+clamp(dogWidth()*.012,3,8);
    const reachY=ry*scene.bounds.h+ball+clamp(dogWidth()*.012,3,8);
    const x=(from.x-destination.x)*scene.width/reachX,y=(from.y-destination.y)*scene.height/reachY;
    const outside=x*x+y*y-1;
    if(outside<=0)return from;
    // First contact with the photographed paw, including the ball's radius.
    // Sweep the whole path so a fast roll cannot skip over a small foot.
    const dx=(to.x-from.x)*scene.width/reachX,dy=(to.y-from.y)*scene.height/reachY;
    const speed=dx*dx+dy*dy,along=x*dx+y*dy;
    const disc=along*along-speed*outside;
    if(!speed||disc<0)return null;
    const t=(-along-Math.sqrt(disc))/speed;
    return t>=0&&t<=1?{x:from.x+(to.x-from.x)*t,y:from.y+(to.y-from.y)*t}:null;
  }
  function homeBall(){
    const p=scene.stageCoords(scene.ballHome.u,scene.ballHome.v);
    return {x:p.x,y:Math.max(p.y,scene.ballFloor(p.x))};
  }
  function turnBall(p){
    spin+=Math.sign(p.x-point.x||p.y-point.y)*distance(point,p)*4;
    scene.prop.style.setProperty('--prop-turn',spin+'deg');
  }
  function move(p){
    point=p;place(grip,p);place(scene.prop,p);
    scene.playTarget=scene.textureCoords(p.x,p.y);
  }
  function dropCapture(){
    const id=drag?.id;drag=null;
    if(id!=null&&stage.hasPointerCapture?.(id))stage.releasePointerCapture(id);
  }
  function stop(restore=true){
    if(!kind)return;
    if(kind==='meal')scene.placeBowlRest?.(null);
    if(inviting&&scene.action?.invitation)scene.action=null;
    if(kind==='ball'&&!hadBall){scene.ballWaiting=false;returned.hidden=true;}
    inviting=false;kind=null;dropCapture();offered=false;heldAt=null;rolling=null;placing=null;spin=0;returnTo=null;lastText='';
    scene.playTarget=null;scene.playSniff=0;delete stage.dataset.play;
    delete stage.dataset.offering;
    for(const el of [grip,aim,hint,exit])el.hidden=true;
    scene.prop.dataset.visible='false';
    if(restore&&hadBall&&scene.ballWaiting){scene.prop.dataset.kind='ball';scene.prop.dataset.visible='true';scene.renderProp(2.55,'ball');returned.hidden=false;}
  }
  function target(){
    if(kind==='meal'){
      const spot=scene.mealSpot();scene.placeBowlRest?.(spot);
      return scene.stageCoords(spot.u,spot.v);
    }
    const region=kind==='treat'?scene.rig.touch.nose:scene.rig.paws[scene.playPaw];
    const p=scene.deform(region[0],region[1],scene.pose);
    return {x:p.x/scene.width,y:p.y/scene.height};
  }
  function clearResult(){
    resultUntil=0;
    delete hint.dataset.result;
    if(!kind){hint.hidden=true;lastText='';}
  }
  function result(text,now){
    if(kind)return;
    setText(text);hint.dataset.result='true';hint.hidden=false;resultUntil=now+1300;
  }
  function start(type){
    if(!scene.canPerformCare||!scene.pose||stage.hasAttribute('aria-busy'))return false;
    stop();clearResult();scene.leave(false);kind=type;hadBall=scene.ballWaiting;
    if(scene.closeView||scene.viewProgress)scene.setCloseView(false,false);
    const home=kind==='ball'?homeBall():kind==='meal'?{x:.73,y:.78}:{x:.78,y:.64};
    stage.dataset.play=kind;returned.hidden=true;
    for(const el of [grip,aim,hint,exit])el.hidden=false;
    const treat=kind==='treat';
    grip.setAttribute('aria-label',treat?'拿起零食':kind==='meal'?'拿起饭碗，按回车放到嘴边':'拿起球');
    aim.setAttribute('aria-label',treat?'把零食送到鼻尖':kind==='meal'?'把饭碗放在嘴边':'把球推向前爪');
    setText(treat?'递到鼻子旁，等它闻闻':kind==='meal'?'把饭碗拖到圆圈里再松手，也可点圆圈':'把球滚到它爪边');
    scene.prop.dataset.kind=kind;scene.prop.dataset.visible='true';
    scene.prop.style.setProperty('--portion','1');scene.prop.style.opacity='1';scene.prop.style.setProperty('--prop-scale','1');scene.prop.style.setProperty('--prop-turn','0deg');
    move(home);destination=target();place(aim,destination);
    if(kind==='ball'&&!hadBall){
      inviting=true;grip.hidden=true;aim.hidden=true;scene.playTarget=null;
      scene.performCare('ball');
      scene.action.time=1.06;scene.action.invitation=true;
      scene.renderProp(1.06,'ball');
      setText('接球');
    }
    return true;
  }
  function deliver(){
    const mode=kind,origin=scene.textureCoords(point.x,point.y);
    if(mode==='ball'){origin.spin=spin;origin.returnTo=returnTo;}
    stop(false);finish(mode,origin);
  }
  function roll(vx,vy,now){
    if(meetPaw(point)){deliver();return;}
    const speed=Math.hypot(vx,vy*scene.height/scene.width);
    if(speed<.08)return;
    const limit=Math.min(1,2.3/speed);
    rolling={vx:vx*limit,vy:vy*limit,last:now};
    setText('');
  }
  function advanceBall(now){
    const dt=clamp((now-rolling.last)/1000,0,.1);
    rolling.last=now;
    if(rolling.from){
      // A tap or keyboard pass rolls along the front of the dog to its paw.
      // A finger flick below keeps its own direction and can miss.
      rolling.age+=dt;
      const t=scene.reduce?.matches?1:clamp(rolling.age/rolling.duration,0,1),along=t*(2-t);
      const from=rolling.from;
      const x=from.x+(destination.x-from.x)*along;
      const y=Math.max(scene.ballFloor(x),from.y+(destination.y-from.y)*along);
      const next=t===1?destination:{x,y};
      const contact=meetPaw(point,next);
      turnBall(contact??next);move(contact??next);
      if(contact)deliver();
      return;
    }
    // Viscous drag on the rug. Positions use stage fractions; hit testing
    // uses pixels so diagonal rolls behave the same in portrait and landscape.
    const decay=scene.reduce?.matches?0:Math.exp(-2.9*dt);
    const step=(1-decay)/2.9;
    const next={x:clamp(point.x+rolling.vx*step,.035,.965),y:clamp(point.y+rolling.vy*step,.06,.95)};
    const floor=scene.ballFloor(next.x);
    if(next.y<floor){next.y=floor;if(rolling.vy<0)rolling.vy*=-.18;}
    const contact=meetPaw(point,next);
    if(contact){turnBall(contact);move(contact);deliver();return;}
    turnBall(next);
    if(next.x===.035||next.x===.965)rolling.vx*=-.18;
    if(next.y===.06||next.y===.95)rolling.vy*=-.18;
    rolling.vx*=decay;rolling.vy*=decay;move(next);
    if(Math.hypot(rolling.vx,rolling.vy*scene.height/scene.width)<.025){
      rolling=null;setText('再推一下');
    }
  }
  function take(e){
    if(e.isPrimary===false||e.button!==0||drag)return;
    if(!kind&&e.currentTarget===returned&&!start('ball'))return;
    if(!kind)return;
    e.preventDefault();e.stopPropagation();
    rolling=null;placing=null;heldAt=null;offered=true;
    if(kind==='ball')returnTo=scene.textureCoords(point.x,point.y);
    drag={id:e.pointerId,trail:[{...point,t:e.timeStamp}],offset:{x:point.x-screen(e).x,y:point.y-screen(e).y}};
    stage.setPointerCapture(e.pointerId);
    feedback('pickup',e.pointerType);
  }
  function slide(e){
    if(e.pointerId!==drag?.id)return;
    const previous=point,p=screen(e);
    const next={x:clamp(p.x+drag.offset.x,.025,.975),y:clamp(p.y+drag.offset.y,.04,.96)};
    if(kind==='ball'){next.y=Math.max(next.y,scene.ballFloor(next.x));turnBall(next);}
    move(next);
    if(kind==='ball'&&distance(previous,point)>.25){
      const trail=drag.trail,t=e.timeStamp;
      if(t-trail.at(-1).t>130)trail.splice(0,trail.length,{...previous,t:t-40});
      trail.push({...point,t});
      while(trail.length>2&&trail[1].t<t-115)trail.shift();
    }
  }
  function release(e){
    if(e.pointerId!==drag?.id)return;
    slide(e);
    if(kind==='ball'){
      const first=drag.trail[0],last=drag.trail.at(-1);
      const dt=Math.max(12,last.t-first.t)/1000;
      const moving=e.timeStamp-last.t<130;
      roll(moving?(last.x-first.x)/dt:0,moving?(last.y-first.y)/dt:0,e.timeStamp);
    }
    dropCapture();
    if(kind==='meal'){
      if(distance(point,destination)<clamp(dogWidth()*.035,12,24)){
        const remaining=distance(point,destination);
        if(remaining<2)deliver();
        else placing={from:{...point},time:e.timeStamp,duration:120};
      }
      else setText('离嘴边有点远，把饭碗放进圆圈');
    }
  }
  function update(now){
    if(resultUntil&&now>=resultUntil)clearResult();
    if(!kind||!scene.pose)return;
    if(inviting){
      if(scene.action)return;
      inviting=false;returned.hidden=true;grip.hidden=false;aim.hidden=false;
      move(homeBall());
      setText('把球滚到它爪边');grip.focus({preventScroll:true});
    }
    destination=target();place(aim,destination);
    scene.playTarget=scene.textureCoords(point.x,point.y);
    if(kind==='ball'){if(rolling)advanceBall(now);return;}
    if(kind==='meal'){
      if(placing){
        const t=scene.reduce?.matches?1:clamp((now-placing.time)/(placing.duration??420),0,1),along=t*t*(3-2*t);
        move({x:placing.from.x+(destination.x-placing.from.x)*along,y:placing.from.y+(destination.y-placing.from.y)*along});
        if(t===1)deliver();
      }
      return;
    }
    const near=offered&&distance(point,destination)<clamp(dogWidth()*.044,12,28);
    if(!near){
      if(heldAt){heldAt=null;scene.playSniff=0;stage.dataset.offering='away';setText('递到鼻子旁，等它闻闻');}
      return;
    }
    if(!heldAt||distance(point,heldAt)>clamp(dogWidth()*.017,4,10)){
      heldAt={...point,time:now};stage.dataset.offering='sniff';setText('');
    }
    const amount=clamp((now-heldAt.time)/560,0,1);
    scene.playSniff=Math.sin(amount*Math.PI*2)**2;
    if(amount===1)deliver();
  }
  grip.addEventListener('pointerdown',take);returned.addEventListener('pointerdown',take);
  stage.addEventListener('pointermove',slide);stage.addEventListener('pointerup',release);
  const cancel=e=>{if(e.pointerId===drag?.id)stop();};
  stage.addEventListener('pointercancel',cancel);stage.addEventListener('lostpointercapture',cancel);
  function assist(e){
    if(!kind||drag||inviting)return;
    feedback('pickup',e?.pointerType||'keyboard');
    if(kind==='ball'){
      returnTo=scene.textureCoords(point.x,point.y);
      rolling={from:{...point},age:0,last:performance.now(),duration:clamp(distance(point,destination)/scene.width*1.35,.28,1.1)};
      setText('');return;
    }
    if(kind==='meal'){
      placing={from:{...point},time:performance.now()};setText('把饭碗轻轻放下…');return;
    }
    offered=true;heldAt=null;move({...destination});
  }
  aim.addEventListener('click',assist);
  grip.addEventListener('click',e=>{if(!e.detail)assist(e);});
  returned.addEventListener('click',()=>{if(!kind&&scene.ballWaiting&&start('ball'))grip.focus({preventScroll:true});});
  exit.addEventListener('click',()=>stop());
  stage.addEventListener('keydown',e=>{if(kind&&e.key==='Escape'){e.preventDefault();stop();}});
  window.addEventListener('blur',()=>stop());
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
  return {start,stop,update,result,clearResult,get active(){return kind;}};
}
