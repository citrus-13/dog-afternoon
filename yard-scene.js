import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createRoomHana } from './room-prone-hana.js?v=hana-face-2';
import { createHandOffer } from './room-hand.js?v=hana-rest-1';
import { createRoomPlay } from './room-play.js?v=living-room-1';
import { createRoomRoll } from './room-roll.js?v=hana-companion-1';
import { createYardBowl } from './yard-bowl.js?v=living-room-1';
import { createYardEnvironment } from './yard-environment.js?v=hana-companion-1';

export async function openYard(canvas, { pet, frame, onLost, onViewChange, onNudge, onCue, haptics }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const world = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 1, .045, 80);
  const controls = new OrbitControls(camera, canvas);
  // One gesture owner routes a finger to the coat, the toy or the camera.
  // OrbitControls still enforces the camera limits and maintains its target.
  controls.disconnect();
  canvas.style.touchAction='none';
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  controls.minPolarAngle = .57;
  controls.maxPolarAngle = Math.PI * .48;
  controls.minDistance = .48;
  // All furniture is outside this clear orbit around the rug.
  controls.maxDistance = 2.67;

  const resources = await Promise.allSettled([createYardEnvironment(world, renderer), createRoomHana()]);
  if (resources.some(item => item.status === 'rejected')) {
    for (const item of resources) if (item.status === 'fulfilled') item.value.dispose?.();
    renderer.dispose();
    controls.dispose();
    throw resources.find(item => item.status === 'rejected').reason;
  }
  const [environment, dog] = resources.map(item => item.value);
  const play = createRoomPlay(dog,onNudge);
  const roll = createRoomRoll(dog, () => onCue('returned'));
  let handPointer=null, handSource=null;
  const hand=createHandOffer(dog,cue=>{
    if (cue==='handTouch') haptics.play('sniff',handSource);
    onCue(cue);
  });
  const bowl = createYardBowl();
  bowl.setFoodHeight(dog.bowlPosition.y);
  bowl.object.position.set(dog.bowlPosition.x, 0, dog.bowlPosition.z);
  bowl.object.visible = false;
  const bowlParts = [];
  bowl.object.traverse(child => { if (child.isMesh && !child.isInstancedMesh) bowlParts.push(child); });
  world.add(dog.object,dog.groundShade,bowl.object,play.object,roll.object,hand.object);
  const bounds = new THREE.Box3().setFromObject(dog.object,true);
  const center = bounds.getCenter(new THREE.Vector3());
  const face = dog.getFacePosition().clone();
  const ray = new THREE.Raycaster(), cursor = new THREE.Vector2();
  const direction = new THREE.Vector3(), tweenTarget = new THREE.Vector3(), tweenPosition = new THREE.Vector3();
  const pivot = new THREE.Spherical();
  let action = 'idle', actionLeft = 0, grams = 0, running = false, close = false, transitioning = false;
  let raf = 0, last = 0, time = 0, contact = null;

  const size = bounds.getSize(new THREE.Vector3());
  const horizontalSpan = Math.hypot(size.x, size.z);
  function composeView() {
    const verticalTan = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
    const horizontalTan = verticalTan * camera.aspect;
    const detail = close || play.active || hand.active;
    tweenTarget.copy(center).lerp(face,.13);
    direction.set(.48, .29, 1).normalize();
    if (detail) {
      tweenTarget.copy(face);
      if (play.active) tweenTarget.lerp(play.getWorldPosition(), .28);
      direction.set(.32, .14, 1).normalize();
    }
    let width = detail ? (play.active ? .62 : .46) : horizontalSpan * (camera.aspect<1 ? .75 : 1);
    let height = detail ? (play.active ? .47 : .345) : size.y;
    if (hand.active) {
      tweenTarget.lerp(dog.getMuzzlePosition(),.56);
      direction.set(.45,.15,1).normalize();
      width=close ? .39 : .53; height=close ? .30 : .40;
    }
    if (roll.active) {
      tweenTarget.set(0, .15, close ? .40 : .25);
      direction.set(.27, close ? .86 : .72, 1).normalize();
      width = close ? .70 : .91; height = close ? .54 : .71;
    }
    const distance = Math.max(width / (2 * horizontalTan * .91), height / (2 * verticalTan * .66));
    const radius = THREE.MathUtils.clamp(distance + (detail ? .07 : .10), controls.minDistance, controls.maxDistance);
    tweenPosition.copy(tweenTarget).addScaledVector(direction, radius);
  }
  function homeView() {
    close=false;
    onViewChange(false);
    composeView();
    controls.target.copy(tweenTarget);
    camera.position.copy(tweenPosition);
    controls.update();
  }
  let layoutWidth=0,layoutHeight=0;
  function resize() {
    const w=Math.max(1,canvas.clientWidth),h=Math.max(1,canvas.clientHeight);
    if (layoutWidth===w && layoutHeight===h) return;
    if (layoutWidth) clearHands();
    layoutWidth=w; layoutHeight=h;
    const dpr = Math.min(devicePixelRatio || 1, 2, Math.sqrt(2300000 / (w*h)));
    renderer.setPixelRatio(dpr);
    renderer.setSize(w,h,false);
    camera.aspect = w/h;
    // Keep head, feet and tail in frame as a phone turns between orientations.
    const minHorizontal = THREE.MathUtils.degToRad(38);
    camera.fov = Math.max(36, THREE.MathUtils.radToDeg(2*Math.atan(Math.tan(minHorizontal/2)/camera.aspect)));
    camera.updateProjectionMatrix();
    composeView();
    controls.target.copy(tweenTarget);
    camera.position.copy(tweenPosition);
    controls.update();
  }
  resize();
  homeView();
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  const fingers = new Map();
  let orbitFinger = null;
  let pinch = null;
  let rugTap = null, ballTouch = null, gripNotified = false;
  const floorPlane = new THREE.Plane(new THREE.Vector3(0,1,0), 0);
  const floorPoint = new THREE.Vector3();
  let showBowl = false;
  function cameraGesture(yaw=0, tilt=0, zoom=1) {
    pivot.setFromVector3(direction.copy(camera.position).sub(controls.target));
    pivot.theta+=yaw;
    pivot.phi=THREE.MathUtils.clamp(pivot.phi+tilt,controls.minPolarAngle,controls.maxPolarAngle);
    pivot.radius=THREE.MathUtils.clamp(pivot.radius*zoom,controls.minDistance,controls.maxDistance);
    camera.position.copy(controls.target).add(direction.setFromSpherical(pivot));
    controls.update();
  }
  function fingerSpan(){
    const [a,b]=fingers.values();
    return {distance:Math.max(3,Math.hypot(a.x-b.x,a.y-b.y)),x:(a.x+b.x)/2,y:(a.y+b.y)/2};
  }
  let stroke = null;
  const hitPoint = new THREE.Vector3();
  let coatHit = null;
  let previousZone = null;
  const faceZones = new Set(['pet','ear','cheek','chin','nose']);
  const restSample = new THREE.Vector3();
  const restMotion = new THREE.Vector3();
  const groomingTip = new THREE.Vector3();
  let drowsyCue = false, asleepCue = false;

  function pointerRay(event) {
    const rect = canvas.getBoundingClientRect();
    cursor.set(2*(event.clientX-rect.left)/rect.width-1, 1-2*(event.clientY-rect.top)/rect.height);
    ray.setFromCamera(cursor,camera);
    return ray.ray;
  }
  function hitDog(event) {
    pointerRay(event);
    const hit = ray.intersectObject(dog.object,true)[0];
    if (!hit) return null;
    if (bowl.object.visible) {
      // A closer food dish or stand blocks the hand from touching the dog behind it.
      const blocked=ray.intersectObjects(bowlParts,false).some(part => part.object.visible && part.distance<hit.distance);
      if (blocked) return null;
    }
    coatHit = hit;
    return dog.object.worldToLocal(hitPoint.copy(hit.point));
  }

  let toyPointer = null;
  const strokeDirection = new THREE.Vector3();
  function tactileState() {
    return {contact:Boolean(stroke?.over),zone:action==='pet' ? 'head' : action};
  }
  function endStroke(completed=false) {
    if (stroke) {
      if (completed && stroke.over) dog.rest.release();
      else dog.rest.cancel();
    }
    if (stroke && action !== 'eat') { action='idle'; contact=null; actionLeft=0; }
    stroke=null;
    previousZone=null;
    delete canvas.dataset.touching;
    toyPointer=null;
    gripNotified=false;

  }
  function sampleStroke(now, initialPoint=null) {
    if (!stroke) return;
    // A front paw can leave the original pixel as it rises into a resting
    // hand. Hold the measured paw until the player lifts or slides away.
    const latched = stroke.paw && Math.hypot(stroke.clientX-stroke.paw.x, stroke.clientY-stroke.paw.y) < 18;
    if (!latched) stroke.paw=null;
    const point=initialPoint || (latched ? dog.object.worldToLocal(dog.getLandmarkPosition('paw',stroke.paw.index)) : hitDog(stroke));
    const elapsed=Math.max(.001,(now-stroke.sampled)/1000);
    stroke.sampled=now;
    if (!point) {
      if (stroke.over) {
        haptics.point(stroke.event,{contact:false});
        dog.rest.cancel();
      }
      stroke.over=false;
      stroke.speed=0;
      stroke.direction.set(0,0,0);
      stroke.face=null;
      action='idle'; contact=null; previousZone=null;
      delete canvas.dataset.touching;
      return;
    }
    const moved=stroke.x!==stroke.clientX || stroke.y!==stroke.clientY;
    strokeDirection.subVectors(point,stroke.lastPoint);
    if (latched) restSample.fromArray(dog.metrics.feetRest[stroke.paw.index]);
    else dog.restAt(coatHit,restSample);
    // Measure travel on the coat at rest so movement of the neck cannot
    // manufacture a swipe or swap the side being scratched.
    restMotion.subVectors(restSample,stroke.input.restPoint);
    const distance=moved && stroke.over ? restMotion.length() : 0;
    const speed=Math.min(2,distance/elapsed);
    stroke.speed=THREE.MathUtils.lerp(stroke.speed,speed,1-Math.exp(-elapsed*18));
    if (distance>.0004) {
      stroke.direction.copy(strokeDirection).normalize();
      stroke.rubDistance += distance;
    }
    if (stroke.speed<.015) stroke.direction.set(0,0,0);
    const age=(now-stroke.started)/1000;
    const pressure=stroke.pressure;
    const measured=pressure>0 && (stroke.pointerType==='pen' || (stroke.pointerType==='touch' && pressure!==.5));
    const strength=measured ? THREE.MathUtils.clamp(pressure,.06,1)
      : .25+.40*(1-Math.exp(-Math.max(0,age)*3));
    stroke.over=true;
    stroke.lastPoint.copy(point);
    stroke.x=stroke.clientX; stroke.y=stroke.clientY;
    stroke.input.strength=strength;
    stroke.input.speed=stroke.speed;
    stroke.input.holding=true;
    stroke.input.moved=moved && distance>.0004;
    stroke.input.restPoint.copy(restSample);
    stroke.input.mesh=coatHit.object;
    let zone=latched ? 'paw' : dog.classifyTouch(point,coatHit);
    if (faceZones.has(zone)) {
      // The boundary between adjacent locks can pass under a stationary pad.
      // Hysteresis applies to the reaction only; compression uses the real hit.
      const last=stroke.face;
      if (last && last.zone!==zone && Math.hypot(last.x-stroke.x,last.y-stroke.y)<6
          && restSample.distanceToSquared(last.rest)<.035**2) zone=last.zone;
      else {
        stroke.face ||= {rest:new THREE.Vector3()};
        Object.assign(stroke.face,{zone,x:stroke.x,y:stroke.y});
        stroke.face.rest.copy(restSample);
      }
    } else stroke.face=null;
    if (zone !== previousZone) {
      stroke.rubDistance=0; stroke.input.rubs=0; stroke.lastRub.set(0,0,0);
    } else if (zone==='ear' && distance>.0004 && stroke.rubDistance>.005) {
      if (stroke.lastRub.dot(stroke.direction)<-.32) stroke.input.rubs++;
      stroke.lastRub.copy(stroke.direction); stroke.rubDistance=0;
    }
    if (zone === 'paw' && point.z > .26 && !stroke.paw) {
      stroke.paw={x:stroke.clientX,y:stroke.clientY,index:restSample.x<0 ? 0 : 1};
    }
    canvas.dataset.touching=zone;
    dog.rest.sample(zone,stroke.input,restMotion,elapsed);
    pet(zone,stroke.input);
    if (moved) haptics.point(stroke.event,tactileState());
  }
  function beginCoatStroke(event,point) {
    previousZone=null;
    const now=performance.now(), lastPoint=point.clone(), direction=new THREE.Vector3();
    stroke={id:event.pointerId,event,pointerType:event.pointerType,pressure:event.pressure,
      x:event.clientX,y:event.clientY,clientX:event.clientX,clientY:event.clientY,
      started:now,sampled:now,speed:0,over:true,lastPoint,direction,lastRub:new THREE.Vector3(),rubDistance:0,
      input:{point:lastPoint,restPoint:new THREE.Vector3(),direction,strength:.25,speed:0,holding:true,rubs:0}};
    sampleStroke(now,point);
    haptics.press(event,tactileState());
  }
  function guideStroke() {
    if (stroke || fingers.size || action==='eat' || hand.active || play.active || roll.active) return;
    const rect=canvas.getBoundingClientRect();
    // Try the crown, then the visible back if the viewer is behind the dog.
    // Both endpoints and the middle must pick fur from this camera.
    for (const anchor of [dog.getFacePosition(),center.clone()]) {
      const pixels=rect.height/(2*Math.tan(THREE.MathUtils.degToRad(camera.fov)/2)*camera.position.distanceTo(anchor));
      anchor.project(camera);
      const x=rect.left+(.5+.5*anchor.x)*rect.width-.048*pixels;
      const y=rect.top+(.5-.5*anchor.y)*rect.height-.052*pixels;
      const width=.104*pixels, arch=.012*pixels;
      const event={pointerId:'assisted',pointerType:'guided',clientX:x,clientY:y,pressure:.52};
      const visible=[1,.5,0].every(t=>{
        event.clientX=x+width*t; event.clientY=y-Math.sin(Math.PI*t)*arch;
        if (event.clientX<rect.left || event.clientX>=rect.right || event.clientY<rect.top || event.clientY>=rect.bottom) return false;
        const point=hitDog(event);
        return point && !['nose','tail','paw'].includes(dog.classifyTouch(point,coatHit));
      });
      if (!visible) continue;
      transitioning=false;
      beginCoatStroke(event,hitPoint);
      stroke.path={x,y,width,arch,age:0};
      return;
    }
    pet('chest');
  }
  canvas.addEventListener('pointerdown', event => {
    transitioning=false;
    if (event.button!==0) return;
    if (stroke?.path) endStroke();
    if (!hand.active && event.pointerType!=='mouse') hand.stop();
    fingers.set(event.pointerId,{x:event.clientX,y:event.clientY});
    // Native touches retain their drag even when the pointer leaves the canvas.
    if (event.isTrusted && !canvas.hasPointerCapture(event.pointerId)) canvas.setPointerCapture(event.pointerId);
    if (fingers.size>1) {
      haptics.cancel();endStroke();clearOffer();orbitFinger=null;rugTap=null;ballTouch=null;pinch=fingerSpan();return;
    }
    if (hand.active) {
      if (hand.present(pointerRay(event))) {
        handPointer=event.pointerId; handSource=event.isTrusted ? event.pointerType : null;
      } else orbitFinger=event.pointerId;
      return;
    }
    if (roll.active) {
      const pointer = pointerRay(event);
      const worldPerPixel = 2*camera.position.distanceTo(roll.getWorldPosition())*
        Math.tan(THREE.MathUtils.degToRad(camera.fov)/2)/canvas.clientHeight;
      if (roll.phase === 'ready' && roll.hits(pointer, 12*worldPerPixel)) {
        ballTouch={id:event.pointerId,x:event.clientX,y:event.clientY,start:roll.rugPoint(pointer)};
      } else orbitFinger=event.pointerId;
      return;
    }
    if (play.active) {
      toyPointer=event.pointerId;
      play.steerWorld(pointerRay(event),camera);
      return;
    }
    const point=action==='eat' ? null : hitDog(event);
    if (!point) {
      dog.rest.cancel();
      orbitFinger=event.pointerId;
      if (action !== 'eat' && ray.ray.intersectPlane(floorPlane,floorPoint)
        && Math.abs(floorPoint.x)<1.26 && Math.abs(floorPoint.z)<1.48
        && (!bowl.object.visible || !ray.intersectObjects(bowlParts,false).length)) {
        rugTap={id:event.pointerId,x:event.clientX,y:event.clientY,point:floorPoint.clone()};
      }
      return;
    }
    beginCoatStroke(event,point);
  }, {capture:true});

  canvas.addEventListener('pointermove', event => {
    const finger=fingers.get(event.pointerId);
    if (!finger) return;
    const dx=event.clientX-finger.x,dy=event.clientY-finger.y;
    finger.x=event.clientX;finger.y=event.clientY;
    if (rugTap && Math.hypot(finger.x-rugTap.x,finger.y-rugTap.y)>6) rugTap=null;
    if (pinch && fingers.size>=2) {
      const now=fingerSpan();
      cameraGesture((pinch.x-now.x)*.007,(pinch.y-now.y)*.005,pinch.distance/now.distance);
      pinch=now;
    } else if (orbitFinger===event.pointerId) {
      if (!rugTap) cameraGesture(-dx*2*Math.PI/Math.max(340,canvas.clientWidth),-dy*Math.PI/Math.max(420,canvas.clientHeight));
    } else if (handPointer===event.pointerId) {
      hand.move(pointerRay(event));
    } else if (play.active && toyPointer===event.pointerId) {
      play.steerWorld(pointerRay(event),camera);
    } else if (stroke?.id===event.pointerId) {
      stroke.clientX=event.clientX; stroke.clientY=event.clientY;
      stroke.pressure=event.pressure; stroke.event=event;
    }
  });
  function release(event) {
    if (event.type==='pointerup' && stroke?.id===event.pointerId
        && (stroke.x!==event.clientX || stroke.y!==event.clientY)) {
      stroke.clientX=event.clientX; stroke.clientY=event.clientY; stroke.event=event;
      sampleStroke(performance.now());
    }
    haptics.end(event,tactileState());
    fingers.delete(event.pointerId);
    if (event.pointerId===handPointer) clearOffer();
    if (ballTouch?.id === event.pointerId) {
      if (event.type === 'pointerup') {
        const distance=Math.hypot(event.clientX-ballTouch.x,event.clientY-ballTouch.y);
        const end=distance>10 && ballTouch.start ? roll.rugPoint(pointerRay(event)) : null;
        const swipe=end ? end.sub(ballTouch.start) : null;
        if (roll.send(0,Math.min(1,.38+distance/130),swipe)) onCue('offered');
      }
      ballTouch=null;
    }
    if (rugTap?.id === event.pointerId) {
      if (event.type === 'pointerup') callTo(rugTap.point);
      rugTap=null;
    }
    if (pinch) {
      pinch=fingers.size>=2 ? fingerSpan() : null;
      if (!pinch && fingers.size===1) orbitFinger=fingers.keys().next().value;
    }
    if (orbitFinger===event.pointerId) orbitFinger=null;
    if (stroke?.id===event.pointerId || toyPointer===event.pointerId) endStroke(event.type==='pointerup');
  }
  canvas.addEventListener('pointerup',release,{capture:true});
  canvas.addEventListener('pointercancel',release,{capture:true});
  canvas.addEventListener('lostpointercapture',release);
  function clearOffer() {
    hand.release(); handPointer=handSource=null;
  }
  function clearHands() {
    fingers.clear();pinch=null;orbitFinger=null;rugTap=null;ballTouch=null;haptics.cancel();endStroke();clearOffer();
    dog.rest.cancel();
  }
  window.addEventListener('blur',clearHands);
  function callTo(worldPoint) {
    if (action==='eat' || roll.active || play.active || hand.active) return;
    action='idle'; contact=null; actionLeft=0; previousZone=null;
    dog.listenAt(dog.object.worldToLocal(worldPoint.clone()));
    onCue('call');
  }
  canvas.addEventListener('wheel',event=>{
    event.preventDefault();transitioning=false;
    dog.rest.cancel();
    const unit=event.deltaMode===1 ? 16 : event.deltaMode===2 ? canvas.clientHeight : 1;
    cameraGesture(0,0,Math.exp(THREE.MathUtils.clamp(event.deltaY*unit*.0015,-1,1)));
  },{passive:false});
  canvas.addEventListener('keydown', e => {
    if (!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','+','=','-','Home','Enter',' '].includes(e.key)) return;
    e.preventDefault();
    if (hand.active && ['Enter',' ','ArrowLeft','ArrowRight'].includes(e.key)) {
      if (!e.repeat) hand.guided(e.key==='ArrowLeft' ? -1 : e.key==='ArrowRight' ? 1 : 0);
      return;
    }
    if (roll.active && ['Enter',' ','ArrowLeft','ArrowRight'].includes(e.key)) {
      if (!e.repeat && roll.send(e.key==='ArrowLeft' ? -1 : e.key==='ArrowRight' ? 1 : 0)) onCue('offered');
      return;
    }
    if (play.active && ['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Enter',' '].includes(e.key)) {
      const poses={ArrowLeft:[-.68,0],ArrowRight:[.68,0],ArrowUp:[0,.65],ArrowDown:[0,-.65]};
      play.steer(...(poses[e.key] || [0,0]));
      return;
    }
    if (e.key === 'Enter') { pet('chest'); return; }
    if (e.key === ' ') { if (!e.repeat) guideStroke(); return; }
    transitioning = false;
    if (e.key === 'Home') { homeView(); return; }
    const yaw=e.key==='ArrowLeft' ? -Math.PI/12 : e.key==='ArrowRight' ? Math.PI/12 : 0;
    const tilt=e.key==='ArrowUp' ? -.1 : e.key==='ArrowDown' ? .1 : 0;
    const zoom=e.key==='-' ? 1.12 : e.key==='+' || e.key==='=' ? .89 : 1;
    cameraGesture(yaw,tilt,zoom);
  });
  const playContact={target:null};
  function tick(now) {
    if (!running || document.hidden) return;
    const dt = last ? Math.min((now-last)/1000,.09) : 0;
    last = now; time += dt;
    const path=stroke?.path;
    if (path) {
      path.age+=dt;
      const t=THREE.MathUtils.smoothstep(path.age,0,1.05);
      stroke.clientX=path.x+path.width*t; stroke.clientY=path.y-Math.sin(Math.PI*t)*path.arch;
    }
    if (stroke && (stroke.x!==stroke.clientX || stroke.y!==stroke.clientY || now-stroke.sampled>=30)) sampleStroke(now);
    if (path && path.age>=1.05) endStroke(true);
    if (!stroke?.over && action !== 'idle' && action !== 'eat' && (actionLeft-=dt) <= 0) { action='idle';contact=null; }
    if (transitioning) {
      const blend=reduceMotion?1:1-Math.exp(-dt*8);
      controls.target.lerp(tweenTarget,blend);
      camera.position.lerp(tweenPosition,blend);
      if (camera.position.distanceToSquared(tweenPosition)<.00001) transitioning=false;
    }
    if (roll.active) {
      const before=roll.phase;
      const returns=roll.contacts;
      roll.update(dt);
      if (before!=='ready' && roll.phase==='ready') {
        onCue('ready');
        if (before!=='back' && roll.contacts===returns) onCue('missed');
      }
      playContact.target=roll.getWorldPosition();
      dog.update(dt,time,'roll',playContact);
    } else if (hand.active) {
      dog.update(dt,time,'sniff',hand.update(dt,camera));
      hand.checkContact();
    } else if (play.active) {
      playContact.target=play.update(dt,time);
      dog.update(dt,time,'play',playContact);
    } else {
      dog.update(dt,time,action,contact);
    }
    const showHand=stroke?.over && (stroke.pointerType==='mouse' || stroke.path);
    const tip=showHand ? dog.object.localToWorld(groomingTip.copy(stroke.lastPoint)) : null;
    const handVisible=hand.groom(tip,camera,dt);
    canvas.toggleAttribute('data-mouse-hand',Boolean(tip && handVisible && stroke.pointerType==='mouse'));
    if (dog.rest.drowsy && !drowsyCue) onCue('drowsy');
    drowsyCue = dog.rest.drowsy;
    const asleep = dog.rest.asleep && dog.metrics.pose.restDepth > .72;
    if (asleep !== asleepCue) { asleepCue = asleep; onCue(asleep ? 'asleep' : 'awake'); }
    if (!gripNotified && stroke?.paw && dog.metrics.pose.grip>.52) {
      gripNotified=true; onCue('grip');
    }
    const atFood = action==='eat' && dog.getMuzzlePosition().distanceTo(dog.bowlPosition) <= .028;
    frame(dt,atFood);
    bowl.update(dt,time,grams);
    environment.update?.(dt,time);
    if (!stroke) controls.update();
    renderer.render(world,camera);
    raf=requestAnimationFrame(tick);
  }
  function resume() {
    cancelAnimationFrame(raf);last=0;
    if (running && !document.hidden) raf=requestAnimationFrame(tick);
  }
  document.addEventListener('visibilitychange', () => { if(document.hidden) clearHands(); resume(); });
  window.addEventListener('pageshow', resume);
  window.addEventListener('pagehide', e => {
    cancelAnimationFrame(raf);
    if (!e.persisted) {
      running=false;
      observer.disconnect();controls.dispose();hand.dispose();roll.dispose();play.dispose();bowl.dispose();environment.dispose();dog.dispose();renderer.dispose();
    }
  });
  canvas.addEventListener('webglcontextlost', e => {
    e.preventDefault();running=false;cancelAnimationFrame(raf);onLost();
  });
  return {
    displayName: dog.displayName,
    guideStroke, get drowsy() { return dog.rest.drowsy; },
    start() { running=true;resume(); },
    setGrams(value) { grams=value; if(value>0) showBowl=true; bowl.object.visible=showBowl && !roll.active && !hand.active; },
    callDog() { clearHands(); callTo(camera.position); },
    presentHand:()=>hand.guided(), releaseHands:clearHands,
    sendBall() { if (roll.send()) onCue('offered'); },
    setPlaying(mode) {
      clearHands(); action='idle';contact=null;
      if (mode) dog.rest.wake();
      if (mode === 'roll') roll.start(); else roll.stop();
      if (mode === 'rope') play.start(); else play.stop();
      if (mode === 'hand') hand.start(); else hand.stop();
      bowl.object.visible=showBowl && !roll.active && !hand.active;
      close=false; onViewChange(false);
      composeView();
      transitioning=true;
    },
    react(kind, input=null) {
      if (kind === 'eat') dog.rest.wake();
      const began = kind !== 'eat' && kind !== 'idle' && (!input || previousZone !== kind);
      if (began) {
        dog.beginTouch(kind,input);
        previousZone=kind;
      }
      action=kind;
      contact=input;
      actionLeft=input ? .6 : 1.05;
      return began;
    },
    toggleClose() {
      clearHands();
      close=!close;
      composeView();
      transitioning=true;
      onViewChange(close);
    }
  };
}
