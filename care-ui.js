import {DogCare} from './care.js?v=rana-bichon-5';

import {bindHandPlay} from './hand-play.js?v=meal-expression-31';
import {bindCupGame} from './cup-game.js?v=close-coat-27';

const saveHint='本机自动存档';
const saveUnavailable='当前浏览器暂时无法存档。';

export function bindCare({scene,isSelecting=()=>false,feedback=()=>{},onMealTaken=()=>{}}){
  const model=new DogCare();
  const status=document.querySelector('#care-status');
  const saveStatus=document.querySelector('#save-status');
  const growthStatus=document.querySelector('#growth-status');
  const meters=['affection','fullness'].map(key=>({
    key,
    bar:document.getElementById(key),
    text:document.getElementById(`${key}-value`)
  }));
  let dog=null;
  let nextUpdate=0;
  let appliedGrowth=null,wasWaiting=false,statusUntil=0;
  const ball=document.getElementById('roll-ball');
  let passes=0,impact=false,input='';
  const play=bindHandPlay({scene,finish:act,feedback:(beat,source)=>{input=source;feedback(beat,input);}});

  const cups=bindCupGame({scene,feedback,onWin(count){
    model.play(dog);render();showStatus('你和它一起找到了 '+count+' 次球。');
  }});
  function stopPlay(){cups.stop();play.stop();play.clearResult();scene.cancelFood?.();document.getElementById('put-away').hidden=true;}
  // A food action owns one receipt. Scene emits it only after mouth contact;
  // a canceled action or a dog selection can never credit a later companion.
  scene.onFoodTaken=action=>{
    if(action.dog!==dog||isSelecting())return;
    if(model.feed(dog,action.kind)){
      render();showStatus(action.kind==='meal'?'吃到了，慢慢吃。':'吃到了');
      feedback('bite',input);
      if(action.kind==='meal')onMealTaken(dog);
    }else{
      scene.cancelFood();render();showStatus('它已经吃饱了。');
    }
  };
  document.getElementById('put-away').addEventListener('click',stopPlay);
  scene.stage.addEventListener('keydown',e=>{if(e.key==='Escape'&&scene.action?.kind!=='ball'){stopPlay();}});
  window.addEventListener('blur',()=>{if(scene.action?.kind!=='ball')stopPlay();});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stopPlay();});

  function showStatus(message=''){
    statusUntil=message?performance.now()+4000:0;
    status.textContent=message||(model.canSave?'':saveUnavailable);
    saveStatus.textContent=model.canSave?saveHint:saveUnavailable;
  }

  function render(current=model.get(dog)){
    for(const {key,bar,text} of meters){
      const value=Math.round(current[key]);
      if(bar.value!==value)bar.value=value;
      const label=`${value}%`;
      if(text.textContent!==label)text.textContent=label;
      if(bar.textContent!==label){bar.textContent=label;bar.setAttribute('aria-valuetext',label);}
    }
    scene.setBond(current.affection);
    const growth=model.growth(dog);
    if(!appliedGrowth||Math.abs(growth.size-appliedGrowth.size)>=.025||Math.abs(growth.width-appliedGrowth.width)>=.025){
      scene.setProportions(growth.size,growth.width);
      appliedGrowth={size:growth.size,width:growth.width};
    }
    if(growthStatus&&growthStatus.textContent!==growth.label)growthStatus.textContent=growth.label;
  }

  function act(kind,origin=null){
    if(!dog||!scene?.ready||isSelecting())return;
    if(!scene.canPerformCare){
      showStatus('等它做完这个动作。');
      return;
    }
    if(kind==='ball')model.play(dog);
    if(kind!=='ball'&&model.get(dog).fullness>(kind==='meal'?64:83)){
      showStatus(kind==='meal'?'它还不饿，先留着狗粮吧。':'它肚子挺饱，待会儿再给零食吧。');
      return;
    }
    scene.performCare(kind,origin);impact=false;
    if(scene.action&&kind!=='ball'){scene.action.dog=dog;document.getElementById('put-away').hidden=false;}
    if(kind==='ball')passes++;
    wasWaiting=false;ball.textContent='滚球';
    showStatus();
    render();
  }

  for(const [id,kind] of [['feed-treat','treat'],['feed-meal','meal'],['roll-ball','ball'],['find-ball','cups']]){
    document.getElementById(id).addEventListener('click',()=>{
      if(!dog||!scene.ready||isSelecting())return;
      if(scene.action&&scene.action.kind!=='ball')stopPlay();
      if(!scene.canPerformCare){showStatus('等它做完这个动作。');return;}
      stopPlay();
      if(kind==='cups'){
        if(cups.start())scene.stage.scrollIntoView({block:'nearest'});
        return;
      }
      if(kind==='meal'&&model.get(dog).fullness>64){showStatus('它还不饿，先留着狗粮吧。');return;}
      if(kind==='treat'&&model.get(dog).fullness>83){
        showStatus('它肚子挺饱，待会儿再给零食吧。');return;
      }
      input='';
      if(play.start(kind)){
        scene.stage.scrollIntoView({block:'nearest'});
        const grip=scene.stage.querySelector('#play-grip');
        (grip.hidden?scene.stage:grip).focus({preventScroll:true});
      }
    });
  }

  function flushPet(){
    if(!dog)return;
    const seconds=scene.takeCareTime();
    if(seconds>0)model.pet(dog,seconds);
  }

  return {
    flushPet,stopPlay,get playing(){return cups.blocksTouch||play.active||Boolean(scene.action&&scene.action.kind!=='ball');},
    selectDog(id){
      stopPlay();dog=id;passes=0;impact=false;wasWaiting=false;ball.textContent='滚球';
      showStatus();
      render();
    },
    update(now){
      if(cups.active)cups.update(now);else play.update(now);
      if(!scene.action&&!play.active&&!cups.active)document.getElementById('put-away').hidden=true;
      if(scene.action?.kind==='ball'&&!scene.action.invitation&&!impact&&scene.action.time>=1.06){
        impact=true;
        play.result('接住了第 '+passes+' 个球',now);
        feedback('catch',input);
      }
      if(!dog||now<nextUpdate)return;
      nextUpdate=now+240;
      if(scene.ballWaiting&&!wasWaiting&&!play.active&&!cups.active){
        ball.textContent='再滚球';
      }else if(statusUntil&&now>=statusUntil)showStatus();
      wasWaiting=Boolean(scene.ballWaiting);
      const previous=model.get(dog).affection;
      flushPet();
      const current=model.get(dog);
      if(previous<25&&current.affection>=25)showStatus('它已经熟悉你的手了。');
      if(previous<65&&current.affection>=65)showStatus('它现在更容易摇尾巴了。');
      if(!model.canSave&&saveStatus.textContent!==saveUnavailable)showStatus();
      render(current);
    }
  };
}
