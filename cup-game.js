// The player hides the ball. The dog's search order is independent of that choice.
const cupNames=['左边','中间','右边'];
const clamp=n=>Math.max(0,Math.min(1,n));
const ease=n=>{const t=clamp(n);return t*t*(3-2*t);};

export function bindCupGame({scene,onWin,feedback}){
  const stage=scene.stage,board=stage.querySelector('#cup-board');
  const cups=[...board.querySelectorAll('.cup')],action=board.querySelector('#cup-action');
  const prompt=stage.querySelector('#play-prompt'),exit=stage.querySelector('#put-away');
  const launch=document.querySelector('#find-ball');
  let phase='',hidden=-1,rounds=0,elapsed=0,last=0,route=[],from=0;
  let restoreBall=false,input='keyboard',hold=0;
  const stance=()=>scene.searchStance;
  function slots(){
    const nx=scene.rig.touch.nose[0];
    // Keep the body in the frame even when a custom photo faces right.
    const first=Math.max(.12,(nx-scene.coatLeft)*.53+.02);
    return [first,first+.205,first+.41];
  }
  function floor(){
    return Math.min(.78, .95-(1-scene.rig.touch.nose[1])*.48);
  }
  function phaseTo(next,text){
    phase=next;elapsed=0;board.dataset.phase=next;prompt.textContent=text;
    cups.forEach(c=>{c.disabled=next!=='hide';});
    action.hidden=next!=='ready'&&next!=='won';
    if(!action.hidden)action.textContent=next==='ready'?'去找！':'再藏一次';
    stage.dataset.praise=String(next==='praise'||next==='won');
  }
  function start(){
    if(!scene.ready||!scene.canPerformCare||!scene.pose||stage.hasAttribute('aria-busy'))return false;
    if(!phase){restoreBall=scene.ballWaiting;rounds=0;}
    if(scene.closeView||scene.viewProgress)scene.setCloseView(false,false);
    scene.leave();hidden=-1;hold=0;scene.cupJoy=0;scene.playSniff=0;
    scene.prop.dataset.visible='false';scene.catchBall.hidden=true;stage.dataset.play='cups';
    board.hidden=false;exit.hidden=false;prompt.hidden=false;
    scene.searchStance={x:slots()[1],y:floor()-.19,step:0,nudge:0,greet:0,toward:0};
    scene.layout();
    cups.forEach((cup,i)=>{
      cup.style.left=slots()[i]*100+'%';cup.style.top=floor()*100+'%';
      cup.dataset.ball='false';cup.dataset.lift='false';
      cup.setAttribute('aria-label','把球藏在'+cupNames[i]+'杯子下面');
    });
    phaseTo('hide','选个杯子，把球藏好');last=performance.now();
    cups[0].focus({preventScroll:true});return true;
  }
  function stop(){
    if(!phase)return;
    phase='';board.hidden=true;prompt.hidden=true;exit.hidden=true;action.hidden=true;
    delete stage.dataset.play;delete stage.dataset.praise;delete board.dataset.phase;
    scene.playTarget=null;scene.playSniff=0;scene.cupDirection=0;scene.cupJoy=0;scene.searchStance=null;
    scene.leave();scene.layout();
    if(restoreBall&&scene.ballWaiting){
      scene.prop.dataset.kind='ball';scene.prop.dataset.visible='true';scene.renderProp(2.55,'ball');scene.catchBall.hidden=false;
    }
  }
  function approach(){
    from=stance().x;
    phaseTo('approach','它在找球…');
    scene.playTarget=scene.textureCoords(slots()[route[0]],floor());
  }
  cups.forEach((cup,i)=>cup.addEventListener('click',e=>{
    if(phase!=='hide')return;
    input=e.pointerType||'keyboard';hidden=i;cup.dataset.ball='true';cup.dataset.lift='true';
    phaseTo('cover','把球藏好…');feedback('pickup',input);
  }));
  action.addEventListener('click',()=>{
    if(phase==='won'){start();return;}
    if(phase!=='ready')return;
    // Begin at either end, or with the cup nearest the resting nose.
    const first=Math.floor(Math.random()*3);
    const others=[0,1,2].filter(i=>i!==first);
    if(Math.random()<.5)others.reverse();
    route=[first,...others];approach();stage.focus({preventScroll:true});
  });
  function update(now){
    if(!phase)return;
    const dt=Math.max(0,Math.min(now-last,80));elapsed+=dt;last=now;
    const pose=stance(),y=floor();
    if(phase==='cover'&&elapsed>=460){
      cups[hidden].dataset.lift='false';phaseTo('ready','叫它来闻闻');action.focus({preventScroll:true});
    }else if(phase==='approach'){
      const dest=slots()[route[0]],t=clamp(elapsed/(500+Math.abs(dest-from)*1800));
      const mix=scene.reduce.matches?Number(t>=1):ease(t);
      pose.x=from+(dest-from)*mix;
      pose.y=y-.19+.10*mix;pose.step=scene.reduce.matches?0:Math.sin(t*Math.PI*4)*Math.sin(t*Math.PI);
      scene.cupDirection=Math.sign(dest-from)*(1-mix)*.60;
      if(t>=1){pose.step=0;phaseTo('sniff','它在闻…');}
    }else if(phase==='sniff'){
      const pulse=Math.sin(Math.PI*clamp(elapsed/1050)*2)**2;
      scene.playSniff=.25+.75*pulse;pose.nudge=pulse*.45;
      if(elapsed>=1050){
        scene.playSniff=0;
        if(route[0]===hidden){
          cups[hidden].dataset.lift='true';pose.nudge=1;scene.cupJoy=1;
          feedback('catch',input);phaseTo('found','找到啦！');
        }else{
          pose.nudge=0;route.shift();phaseTo('withdraw','它抬起鼻子，换一只闻');
        }
      }
    }else if(phase==='withdraw'){
      pose.y=y-.09-.10*ease(elapsed/360);
      if(elapsed>=360)approach();
    }else if(phase==='found'){
      pose.nudge=1-ease(elapsed/530);
      pose.y=y-.09-.11*ease(elapsed/530);
      if(elapsed>=530){
        scene.playTarget=null;phaseTo('praise','摸摸它，夸它找得好');
        stage.focus({preventScroll:true});
      }
    }else if(phase==='praise'){
      scene.cupJoy=.62;
      hold=scene.contact&&scene.pressed?hold+dt:0;
      if(hold>=170){
        rounds++;scene.cupJoy=1;
        pose.toward=Math.tanh((scene.target.x-pose.x)*12);
        onWin(rounds);
        phaseTo('won','它蹭了蹭你的手');
      }
    }else if(phase==='won'){
      scene.cupJoy=Math.max(0,1-elapsed/1800);
      pose.greet=Math.sin(Math.PI*clamp(elapsed/1100))**2;
    }
    if(['approach','sniff','withdraw','found'].includes(phase))scene.layout();
  }
  exit.addEventListener('click',()=>{if(phase){stop();launch.focus({preventScroll:true});}});
  stage.addEventListener('keydown',e=>{if(phase&&e.key==='Escape'){e.preventDefault();stop();launch.focus({preventScroll:true});}});
  window.addEventListener('blur',stop);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
  return {start,stop,update,get active(){return Boolean(phase);},get blocksTouch(){return Boolean(phase)&&phase!=='praise'&&phase!=='won';}};
}
