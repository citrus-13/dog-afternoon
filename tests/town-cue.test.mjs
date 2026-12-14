import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fresh,act,readTown} from '../town-state.js';
import {touchCue,heartMemories} from '../town-heart.js';
import {places,touchAnchor,touchRegion,roomPoint} from '../town-places.js';

const now=Date.UTC(2026,11,14,12),DAY=86400000;
function familiar(kind='earL',days=4,repeats=2){
  const start=now-days*DAY,s=fresh(start);
  s.life.birthday='';
  for(let day=0;day<days;day++)for(let n=0;n<repeats;n++){
    act(s,{type:'learn',gesture:kind},start+day*DAY+n*1000);
  }
  return readTown(s,now);
}
test('familiarity comes from this pet and completed days, not one-day repetition or absence',()=>{
  const first=familiar('earL',1,12),steady=familiar('earL',2),close=familiar();
  assert.equal(touchCue(first).level,1);assert.equal(touchCue(steady).level,2);assert.equal(touchCue(close).level,3);
  const before=JSON.stringify(close),cue=touchCue(close);
  assert.equal(cue.kind,'earL');assert.equal(cue.lean,-1);assert.equal(cue.days,4);assert.equal(cue.count,8);
  assert.equal(JSON.stringify(close),before);
  const away=readTown(close,now+90*DAY);
  assert.equal(touchCue(away).level,3);assert.equal(touchCue(away).count,8);
  const original=close.life.pet;close.life.pet={...original,scarf:'bear'};
  assert.equal(touchCue(close).key,cue.key);
  close.life.pet={name:'团团',breed:'puff',colors:null,blaze:false};assert.equal(touchCue(close),null);
  close.life.pet=original;assert.equal(touchCue(close).kind,'earL');
});
test('current left and right ear preferences keep their own history and the saved shape stays unchanged',()=>{
  const s=familiar();
  act(s,{type:'learn',gesture:'earR'},now);act(s,{type:'learn',gesture:'earR'},now+1000);
  const cue=touchCue(s);
  assert.equal(cue.kind,'earR');assert.equal(cue.lean,1);assert.equal(cue.count,2);assert.equal(cue.days,1);assert.equal(cue.level,1);
  assert.equal(cue.returning,false);assert.equal(heartMemories(s).find(m=>m.kind==='earL').count,8);
  assert.deepEqual(Object.keys(s.heart.dogs[0]).sort(),['id','memories']);
  assert.deepEqual(Object.keys(s.heart.dogs[0].memories[0]).sort(),['at','count','days','first','kind','last']);
});
test('invitation targets remain hittable at both room scales and with offset canvas coordinates',()=>{
  for(const scale of [1.35,2])for(const dir of ['down','left','right'])for(const kind of ['head','earL','earR','back','tail']){
    const dog={x:236,y:314,dir},point=touchAnchor(kind,dog,scale);
    const expected=kind.startsWith('ear')?'ear':kind;
    assert.equal(touchRegion(point,dog,scale),expected);
    for(const [width,height] of [[250,541],[771,356]]){
      const rect={left:19,top:31,width:844,height:390};
      const event={clientX:rect.left+(point.x+Math.round(width/2-240))*rect.width/width,
        clientY:rect.top+(point.y+Math.round(height/2-260))*rect.height/height};
      const actual=roomPoint(event,rect,width,height);
      assert.equal(touchRegion(actual,dog,scale),expected);
    }
  }
});

function inRoom(s,run,{reduced=false}={}){
  const saved=new Map(['document','innerWidth','innerHeight','matchMedia'].map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]));
  const frames=[],log=[],signals=[],storageData=new Map();let frame={},elapsed=0,visiting=false;
  const media={matches:reduced};
  const context=new Proxy({fillStyle:'#000',translate(x,y){frame.dog=[x,y];},scale(x,y){frame.scale=[x,y];},
    fillRect(x,y,w,h){
      assert.ok([x,y,w,h].every(Number.isFinite));
      if(this.fillStyle==='#ffecac')(frame.targets??=[]).push([x,y,w,h]);
      if(this.fillStyle==='#f3c79c')frame.hand=true;
      if(this.fillStyle==='#d58072')frame.paw=true;
      if(y<0)(frame.dogPixels??=[]).push([this.fillStyle,x,y,w,h]);
    },fillText(text){(frame.text??=[]).push(text);}}, {get:(o,k)=>k in o?o[k]:()=>{}});
  const rect={left:13,top:7,width:390,height:844};
  const scene={dataset:{},getContext:()=>context,getBoundingClientRect:()=>rect,setPointerCapture(){},releasePointerCapture(){}};
  const nodes={'#place':scene,'#inside':{},'#placeNav':{querySelectorAll:()=>[]},'#placeLabel':{}};
  try{
    globalThis.document={querySelector:q=>nodes[q],createElement:()=>({getContext:()=>context}),body:{classList:{toggle(){}}},addEventListener(){}};
    globalThis.innerWidth=390;globalThis.innerHeight=844;globalThis.matchMedia=()=>media;
    const room=places({get:()=>s,storage:{getItem:k=>storageData.get(k)??null,setItem:(k,v)=>storageData.set(k,v)},
      change:(type,details)=>{log.push([type,details?.gesture]);return act(s,{type,...details},now+elapsed*1000);},
      signal:(...v)=>signals.push(v),toast(){},popup(){},homeGift(){},close(){},visiting:()=>visiting});
    const tick=(n=1,paused=false)=>{for(let i=0;i<n;i++){
      if(!paused)elapsed+=.04;
      frame={};room.frame(.04,0,{weather:'clear'},paused);frames.push(frame);
    }};
    const pointer=(type,x,y,extra={})=>scene[type==='lostpointercapture'?'onlostpointercapture':'onpointer'+type]({button:0,pointerId:1,isPrimary:true,pointerType:'touch',pressure:.5,
      clientX:rect.left+(x+Math.round(scene.width/2-240))*rect.width/scene.width,
      clientY:rect.top+(y+Math.round(scene.height/2-260))*rect.height/scene.height,...extra});
    const touch=(kind,action='up',hold=12)=>{
      const [x,y]=frames.at(-1).dog,dir=['back','tail'].includes(kind)?'right':'down';
      const point=touchAnchor(kind,{x,y,dir},2);
      pointer('down',point.x,point.y);tick(hold);pointer(action,point.x,point.y);
      return point;
    };
    room.enter('home');
    run({s,room,tick,pointer,touch,frames,log,signals,media,visit:()=>{visiting=true;room.enter('home');}});
  }finally{for(const [k,v] of saved){if(v)Object.defineProperty(globalThis,k,v);else delete globalThis[k];}}
}

test('returning familiar pets approach, invite the exact ear, then nuzzle only after the completed matching hold',()=>{
  for(const kind of ['earL','earR'])inRoom(familiar(kind),({s,tick,touch,frames,log})=>{
    const before=JSON.stringify(s.heart);
    tick();assert.ok(frames.at(-1).text.includes('你来啦'));assert.notDeepEqual(frames.at(-1).dog,[240,288]);
    tick(20);const invited=frames.at(-1);
    assert.ok(invited.text.includes(kind==='earL'?'左耳给你':'右耳给你'));assert.ok(invited.targets.length>0);
    assert.equal(JSON.stringify(s.heart),before);assert.deepEqual(log,[]);
    const position=invited.dog;touch(kind);assert.deepEqual(log,[['learn',kind]]);
    assert.ok(!frames.at(-1).hand);tick(25);
    assert.ok(frames.at(-1).hand);assert.ok(frames.at(-1).text.includes('蹭蹭你的手'));
    assert.notDeepEqual(frames.at(-1).dog,position);assert.deepEqual(frames.at(-1).scale,[2,2]);
    assert.equal(heartMemories(s).find(m=>m.kind===kind).count,9);
    tick(150);assert.deepEqual(log,[['learn',kind]]);assert.equal(heartMemories(s).find(m=>m.kind===kind).count,9);
  });
});
test('back and tail recall produce distinct settled and offered-paw responses without earning extra events',()=>{
  for(const [kind,text] of [['back','靠着你歇会儿'],['tail','碰一下手']])inRoom(familiar(kind),({s,tick,touch,frames,log})=>{
    tick(21);const invite=frames.at(-1).dogPixels,point=touch(kind);tick(25);
    const reply=frames.at(-1);assert.ok(reply.text.includes(text));assert.ok(reply.hand);
    assert.notDeepEqual(reply.dogPixels,invite);assert.equal(!!reply.paw,kind==='tail');
    if(kind==='tail')assert.deepEqual([reply.dog[0]-21,reply.dog[1]-21],[point.x,point.y]);
    assert.deepEqual(reply.scale,[2,2]);assert.equal(heartMemories(s).find(m=>m.kind===kind).count,9);
    tick(100);assert.deepEqual(log,[['learn',kind]]);
  });
});
test('wrong ear, quick tap, cancelled touch and pointer loss never trigger the remembered reply',()=>{
  for(const scenario of ['wrong','quick','cancel','lostpointercapture'])inRoom(familiar(),({tick,touch,frames,log})=>{
    tick(21);touch(scenario==='wrong'?'earR':'earL',scenario==='cancel'||scenario==='lostpointercapture'?scenario:'up',scenario==='quick'?0:12);
    tick(40);assert.ok(!frames.some(f=>f.hand));
    assert.equal(log.length,scenario==='cancel'||scenario==='lostpointercapture'?0:1);
  });
});
test('toy, birthday, meal, nap, guest and blur interrupt a queued reply; pause cannot advance it',()=>{
  for(const action of ['toy','party','meal','nap','guest','blur'])inRoom(familiar(),({room,tick,touch,frames,log})=>{
    tick(21);touch('earL');
    if(action==='guest')room.setGuest({id:'puff',name:'团团'});
    else if(action==='blur')room.clearContact();
    else room.perform(action);
    tick(25);assert.ok(!frames.some(f=>f.hand));assert.deepEqual(log,[['learn','earL']]);
  });
  inRoom(familiar(),({tick,touch,frames})=>{
    tick(21);touch('earL');const before=frames.at(-1).dog;tick(50,true);
    assert.deepEqual(frames.at(-1).dog,before);assert.ok(!frames.some(f=>f.hand));
    tick(25);assert.ok(frames.at(-1).hand);
  });
});
test('reduced motion keeps cues and their responses still and does not add sound or haptic events',()=>inRoom(familiar(),({tick,touch,frames,signals,room,visit})=>{
  tick(2);assert.deepEqual(frames.at(-1).dog,[240,288]);assert.ok(frames.at(-1).text.includes('左耳给你'));
  const invite=frames.at(-1).dogPixels;tick(12);assert.deepEqual(frames.at(-1).dogPixels,invite);
  touch('earL');tick(14);const reply=frames.at(-1);assert.ok(reply.hand);assert.deepEqual(reply.dog,[240,288]);
  tick(12);assert.deepEqual(frames.at(-1).dog,reply.dog);assert.deepEqual(frames.at(-1).dogPixels,reply.dogPixels);
  assert.deepEqual(signals,[['stroke',true]]);
  room.enter('home',{id:'puff',name:'团团'});tick(20);assert.ok(!frames.at(-1).targets&&!frames.at(-1).hand);
  visit();tick(20);assert.ok(!frames.at(-1).targets&&!frames.at(-1).hand);
},{reduced:true}));
test('enabling reduced motion during a welcome stops its travel at the current position',()=>inRoom(familiar(),({tick,frames,media})=>{
  tick(2);const position=frames.at(-1).dog;media.matches=true;tick(8);
  assert.deepEqual(frames.at(-1).dog,position);assert.ok(frames.at(-1).text.includes('左耳给你'));
}));
