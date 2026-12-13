import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createRoomHana } from './room-prone-hana.js?v=match-1';
import { softZones } from './hana-life.js?v=match-1';
import { createHandOffer } from './room-hand.js?v=match-1';
import { createRoomPlay } from './room-play.js?v=living-room-1';
import { createRoomRoll } from './room-roll.js?v=match-1';
import { createYardBowl } from './yard-bowl.js?v=living-room-1';
import { createYardEnvironment } from './yard-environment.js?v=hana-companion-1';

export async function openYard(canvas, { pet, frame, onLost, onViewChange, onNudge, onCue, onCare, onPawTarget, haptics }) {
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
  let steered=false, pawGame=null, companion=null, nextPaw=1, portrait=null;
  let drill=null, accepting=false;
  const play = createRoomPlay(dog, () => {
    onNudge();
    if (steered) onCare('rope');
    steered=false;
  });
  const roll = createRoomRoll(dog, ({rally}) => onCue('returned',{rally}));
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
  const toolBar=canvas.parentElement.querySelector('.tools');
  // Fit the near edge of a returned ball above the controls. Safe areas
  // and landscape toolbars can take very different fractions of a screen.
  function rollDistance(verticalTan) {
    const rect=canvas.getBoundingClientRect();
    const bottom=(toolBar?.getBoundingClientRect().top ?? rect.bottom)-rect.top-10;
    const slope=verticalTan*Math.max(.2,2*bottom/rect.height-1);
    const right=new THREE.Vector3(direction.z,0,-direction.x).normalize();
    const up=new THREE.Vector3().crossVectors(direction,right);
    const farEdge=roll.getWorldPosition();
    farEdge.set(Math.max(.18,farEdge.x),0,Math.max(.885,farEdge.z+.04)).sub(tweenTarget);
    return farEdge.dot(direction)-farEdge.dot(up)/slope;
  }
  function composeView() {
    const verticalTan = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
    const horizontalTan = verticalTan * camera.aspect;
    const detail = close || play.active || hand.active;
    tweenTarget.copy(center).lerp(face,.13);
    if (camera.aspect>=1) tweenTarget.y-=.055;
    direction.set(.48, .29, 1).normalize();
    if (detail) {
      tweenTarget.copy(face);
      if (play.active) tweenTarget.lerp(play.getWorldPosition(), .28);
      direction.set(.32, .14, 1).normalize();
    }
    let width = detail ? (play.active ? .62 : .46) : horizontalSpan * (camera.aspect<1 ? .73 : 1);
    let height = detail ? (play.active ? .47 : .345) : size.y*1.35;
    if (hand.active) {
      tweenTarget.lerp(dog.getMuzzlePosition(),.56);
      direction.set(.45,.15,1).normalize();
      width=close ? .39 : .53; height=close ? .30 : .40;
    }
    if (roll.active) {
      const wide=THREE.MathUtils.smoothstep(camera.aspect,.48,.92);
      tweenTarget.set(0,.09,(close ? .47 : .345)+wide*.14);
      direction.set(.10, close ? .87 : .76, 1).normalize();
      width = close ? .81 : .95; height = close ? .71 : .81;
    }
    if (pawGame) {
      tweenTarget.set(0,.175,.365);
      direction.set(.07,.53,1).normalize();
      width=.64; height=.55;
    }
    if (drill && !roll.active) {
      tweenTarget.set(0,.175,.365);
      direction.set(.07,.53,1).normalize();
      width=.65; height=.57;
    }
    const distance = Math.max(width / (2 * horizontalTan * .91), height / (2 * verticalTan * .66));
    const fit=roll.active ? rollDistance(verticalTan) : 0;
    const radius = THREE.MathUtils.clamp(Math.max(fit,distance + (detail ? .07 : .10)), controls.minDistance, controls.maxDistance);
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
    if (layoutWidth) {
      clearHands();
      if (drill?.kind==='paw') offerPaw(drill.side,1);
    }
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

  function project(point) {
    const ndc=point.project(camera);
    return {x:(1+ndc.x)*canvas.clientWidth/2,y:(1-ndc.y)*canvas.clientHeight/2};
  }
  function stopPaws() {
    if (!pawGame) return;
    dog.cancelPaw();
    pawGame=null;
    updateBowl();
    onPawTarget(null);
    composeView();
    transitioning=true;
  }
  function askPaw(practice=false) {
    if (pawGame) { stopPaws(); return; }
    clearHands();
    if (!companion?.tier || (dog.rest.asleep && !practice)) { callTo(camera.position); return; }
    offerPaw(nextPaw,companion.tier);
    nextPaw=1-nextPaw;
    onCue('offeringPaw');
  }
  function offerPaw(side,total) {
    action='idle'; contact=null; actionLeft=0;
    pawGame={side,total,held:0,age:0,caught:false};
    updateBowl();
    dog.offerPaw(pawGame.side);
    composeView();
    transitioning=true;
  }
  function updatePaws(dt) {
    if (!pawGame) return;
    pawGame.age+=dt;
    if (drill) return;
    if (pawGame.age>10 && !stroke) { stopPaws(); return; }
    if (pawGame.caught) {
      if (stroke) return;
      if (pawGame.held>=pawGame.total) {
        const rounds=pawGame.held;
        stopPaws();
        dog.celebrate(); onCare('paw',{rounds});
      } else if (pawGame.age>.55) {
        pawGame.caught=false; pawGame.age=0;
        pawGame.side=1-pawGame.side;
        dog.offerPaw(pawGame.side);
        onCue('offeringPaw');
      }
      return;
    }
    if (pawGame.age<.42) return;
    const point=project(dog.getLandmarkPosition('paw',pawGame.side));
    const progress=stroke?.paw?.index===pawGame.side ? Math.min(1,dog.metrics.pose.grip/.52) : 0;
    onPawTarget({...point, progress, round:pawGame.held+1, total:pawGame.total});
  }

  // Keyboard activation passes through the same contact latch and grip
  // timing as a held fingertip. A short tap cannot complete a round.
  function holdOfferedPaw() {
    if (!pawGame || pawGame.caught || stroke || pawGame.age<.42) return;
    const {x,y}=project(dog.getLandmarkPosition('paw',pawGame.side));
    const rect=canvas.getBoundingClientRect();
    const event={pointerId:'assisted-paw',pointerType:'guided',clientX:x+rect.left,clientY:y+rect.top,pressure:.52};
    const point=hitDog(event);
    if (!point) return;
    beginCoatStroke(event,point);
    stroke.assistedHold=.75;
  }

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
      // Short strokes on a phone still count. Require motion both on the
      // screen and along the resting coat, never pressure or jitter alone.
      if (drill?.kind==='stroke' && completed && stroke.over) {
        // A phone can coalesce a quick swipe into only two samples. Verify
        // the change in both screen and coat coordinates against the guide.
        const path=stroke.crown;
        if (path && !path.lost && softZones.includes(previousZone)) {
          const dx=Math.abs(stroke.clientX-path.x),dy=Math.abs(stroke.clientY-path.y);
          const travel=Math.abs(stroke.input.restPoint.x-path.origin.x);
          if (dx>=Math.max(12,path.width*.42) && dy<=dx && travel>=.029) onCare('stroke',{zone:'pet'});
        }
      } else if (!drill && completed && stroke.over && stroke.swept>=.035 && stroke.moving>=.085 && stroke.pixels>=12) {
        const favorite=softZones.reduce((a,b)=>(stroke.travel[b]||0)>(stroke.travel[a]||0) ? b : a);
        onCare('stroke',{zone:favorite});
      }
      if (completed && stroke.over && !drill) dog.rest.release();
      else dog.rest.cancel();
      if (pawGame && !pawGame.caught) dog.offerPaw(pawGame.side);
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
      if (stroke.crown) stroke.crown.lost=true;
      if (stroke.over) {
        haptics.point(stroke.event,{contact:false});
        dog.rest.cancel();
      }
      stroke.over=false;
      stroke.speed=0;
      stroke.direction.set(0,0,0);
      stroke.face=null;
      stroke.span.set(0,0,0);
      action='idle'; contact=null; previousZone=null;
      delete canvas.dataset.touching;
      return;
    }
    const pixels=Math.hypot(stroke.x-stroke.clientX,stroke.y-stroke.clientY);
    const moved=pixels>0;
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
    if (distance>.0004 && distance<.055 && strength<=.83 && stroke.speed<.83 && softZones.includes(zone)) {
      stroke.pixels+=pixels;
      stroke.span.add(restMotion);
      stroke.moving+=Math.min(.10,elapsed,distance/.045);
      const span=stroke.span.length();
      if (span>.009) {
        stroke.swept+=span;
        stroke.travel[zone]=(stroke.travel[zone] || 0)+span;
        stroke.span.set(0,0,0);
      }
    }
    dog.rest.sample(zone,stroke.input,restMotion,elapsed);
    pet(zone,stroke.input);
    if (moved) haptics.point(stroke.event,tactileState());
  }
  function beginCoatStroke(event,point) {
    previousZone=null;
    const now=performance.now(), lastPoint=point.clone(), direction=new THREE.Vector3();
    stroke={id:event.pointerId,event,pointerType:event.pointerType,pressure:event.pressure,
      swept:0,moving:0,pixels:0,span:new THREE.Vector3(),travel:{},
      x:event.clientX,y:event.clientY,clientX:event.clientX,clientY:event.clientY,
      started:now,sampled:now,speed:0,over:true,lastPoint,direction,lastRub:new THREE.Vector3(),rubDistance:0,
      input:{point:lastPoint,restPoint:new THREE.Vector3(),direction,strength:.25,speed:0,holding:true,rubs:0}};
    sampleStroke(now,point);
    if (drill?.kind==='stroke' && softZones.includes(previousZone)) {
      const {x,y,to}=cueTarget(),rect=canvas.getBoundingClientRect();
      const width=Math.abs(to.x-x);
      if (Math.abs(event.clientY-rect.top-y)<Math.max(26,.55*width) &&
          Math.abs(event.clientX-rect.left-(x+to.x)/2)<width*.65+16) {
        stroke.crown={x:event.clientX,y:event.clientY,width,origin:stroke.input.restPoint.clone()};
      }
    }
    haptics.press(event,tactileState());
  }
  function guideStroke() {
    if (stroke || fingers.size || action==='eat' || hand.active || play.active || roll.active) return;
    stopPaws();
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
  function sniffRay(event) {
    if (drill?.kind==='sniff') {
      const {x,y}=project(hand.invitation(drill.side));
      const rect=canvas.getBoundingClientRect();
      const clientX=x+rect.left,clientY=y+rect.top;
      if (Math.hypot(event.clientX-clientX,event.clientY-clientY)<30) return pointerRay({clientX,clientY});
    }
    return pointerRay(event);
  }
  canvas.addEventListener('pointerdown', event => {
    if (drill && (!accepting || fingers.size || stroke?.assistedHold)) return;
    transitioning=false;
    if (event.button!==0) return;
    if (stroke?.path) endStroke();
    if (!hand.active && event.pointerType!=='mouse') hand.stop();
    fingers.set(event.pointerId,{x:event.clientX,y:event.clientY});
    // Native touches retain their drag even when the pointer leaves the canvas.
    if (event.isTrusted && !canvas.hasPointerCapture(event.pointerId)) canvas.setPointerCapture(event.pointerId);
    if (fingers.size>1) {
      haptics.cancel();stopPaws();endStroke();clearOffer();orbitFinger=null;rugTap=null;ballTouch=null;pinch=fingerSpan();return;
    }
    if (hand.active) {
      if (hand.present(sniffRay(event))) {
        handPointer=event.pointerId; handSource=event.isTrusted ? event.pointerType : null;
      } else if (!drill) orbitFinger=event.pointerId;
      return;
    }
    if (roll.active) {
      const pointer = pointerRay(event);
      const worldPerPixel = 2*camera.position.distanceTo(roll.getWorldPosition())*
        Math.tan(THREE.MathUtils.degToRad(camera.fov)/2)/canvas.clientHeight;
      if (roll.phase === 'ready' && roll.hits(pointer, (drill ? 21 : 12)*worldPerPixel)) {
        ballTouch={id:event.pointerId,x:event.clientX,y:event.clientY,start:roll.rugPoint(pointer)};
      } else if (!drill) orbitFinger=event.pointerId;
      return;
    }
    if (play.active) {
      toyPointer=event.pointerId;
      steered=play.steerWorld(pointerRay(event),camera);
      return;
    }
    let point=action==='eat' ? null : hitDog(event);
    // Let the whole visible paw ring catch a fingertip on small screens.
    // Sample the raised paw itself, so unrelated body parts keep their hits.
    if (pawGame && !pawGame.caught && pawGame.age>=.42) {
      const {x,y}=project(dog.getLandmarkPosition('paw',pawGame.side));
      const rect=canvas.getBoundingClientRect();
      const clientX=x+rect.left,clientY=y+rect.top;
      if (Math.hypot(event.clientX-clientX,event.clientY-clientY)<=(drill ? 33 : 25)) point=hitDog({clientX,clientY});
    }
    if (!point) {
      if (drill) return;
      stopPaws();
      transitioning=false;
      dog.rest.cancel();
      orbitFinger=event.pointerId;
      if (action !== 'eat' && ray.ray.intersectPlane(floorPlane,floorPoint)
        && Math.abs(floorPoint.x)<1.26 && Math.abs(floorPoint.z)<1.48
        && (!bowl.object.visible || !ray.intersectObjects(bowlParts,false).length)) {
        rugTap={id:event.pointerId,x:event.clientX,y:event.clientY,point:floorPoint.clone()};
      }
      return;
    }
    if (!drill && pawGame && dog.classifyTouch(point,coatHit)!=='paw') stopPaws();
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
      hand.move(sniffRay(event));
    } else if (play.active && toyPointer===event.pointerId) {
      steered=play.steerWorld(pointerRay(event),camera);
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
        if (drill) {
          // A quick flick towards either paw has a small aim assist. The
          // actual rolling ball must still intersect a forepaw to score.
          const to=project(dog.getPawToe(drill.side));
          const rect=canvas.getBoundingClientRect();
          const dx=to.x+rect.left-ballTouch.x,dy=to.y+rect.top-ballTouch.y;
          const alignment=(dx*(event.clientX-ballTouch.x)+dy*(event.clientY-ballTouch.y))/Math.max(1,distance*Math.hypot(dx,dy));
          if (distance>=15 && alignment>.65) {
            if (roll.send(drill.side ? 1 : -1,Math.min(1,.36+distance/180))) onCue('offered');
          } else onCue('retry');
        } else if (roll.send(0,Math.min(1,.38+distance/130),swipe)) onCue('offered');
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
    if (drill && accepting && event.type==='pointerup' && !roll.active) onCue('retry');
  }
  canvas.addEventListener('pointerup',release,{capture:true});
  canvas.addEventListener('pointercancel',release,{capture:true});
  canvas.addEventListener('lostpointercapture',release);
  function clearOffer() {
    hand.release(); handPointer=handSource=null;
  }
  function clearHands() {
    stopPaws();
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
    if (drill) {event.preventDefault();return;}
    stopPaws();
    event.preventDefault();transitioning=false;
    dog.rest.cancel();
    const unit=event.deltaMode===1 ? 16 : event.deltaMode===2 ? canvas.clientHeight : 1;
    cameraGesture(0,0,Math.exp(THREE.MathUtils.clamp(event.deltaY*unit*.0015,-1,1)));
  },{passive:false});
  canvas.addEventListener('keydown', e => {
    if (drill) {
      if (!['ArrowLeft','ArrowRight','ArrowUp','Enter',' '].includes(e.key)) return;
      e.preventDefault();
      if (e.repeat || !accepting || fingers.size) return;
      if (pawGame && e.key===(drill.side ? 'ArrowRight' : 'ArrowLeft')) holdOfferedPaw();
      if (hand.active && e.key==='Enter') hand.guided(drill.side ? 1 : -1);
      if (roll.active && e.key==='ArrowUp' && roll.send(drill.side ? 1 : -1)) onCue('offered');
      if (drill.kind==='stroke' && e.key===' ') guideStroke();
      return;
    }
    if (pawGame && e.key==='Escape') { clearHands(); return; }
    if (!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','+','=','-','Home','Enter',' '].includes(e.key)) return;
    e.preventDefault();
    if (pawGame && e.key==='Enter') { if (!e.repeat) holdOfferedPaw(); return; }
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
      steered=play.steer(...(poses[e.key] || [0,0]));
      return;
    }
    if (e.key === 'Enter') { pet('chest'); return; }
    if (e.key === ' ') { if (!e.repeat) guideStroke(); return; }
    stopPaws();
    transitioning = false;
    if (e.key === 'Home') { homeView(); return; }
    const yaw=e.key==='ArrowLeft' ? -Math.PI/12 : e.key==='ArrowRight' ? Math.PI/12 : 0;
    const tilt=e.key==='ArrowUp' ? -.1 : e.key==='ArrowDown' ? .1 : 0;
    const zoom=e.key==='-' ? 1.12 : e.key==='+' || e.key==='=' ? .89 : 1;
    cameraGesture(yaw,tilt,zoom);
  });
  const playContact={target:null};
  function capturePortrait() {
    const picture=document.createElement('canvas');
    picture.width=448; picture.height=336;
    const focus=project(dog.getFacePosition().lerp(center,.28));
    const width=Math.min(canvas.width,canvas.height*4/3), height=width*.75;
    const x=THREE.MathUtils.clamp(canvas.width*focus.x/canvas.clientWidth-width*.5,0,canvas.width-width);
    const y=THREE.MathUtils.clamp(canvas.height*focus.y/canvas.clientHeight-height*.43,0,canvas.height-height);
    picture.getContext('2d').drawImage(canvas,x,y,width,height,0,0,picture.width,picture.height);
    return picture.toDataURL('image/jpeg',.87);
  }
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
    if (stroke?.assistedHold && (stroke.assistedHold-=dt)<=0) endStroke(true);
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
        if (before!=='back' && roll.contacts===returns) {
          onCue('missed');
          const ball=project(roll.getWorldPosition());
          if (ball.y+30>(toolBar?.getBoundingClientRect().top ?? canvas.clientHeight)) {
            composeView(); transitioning=true;
          }
        }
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
    if (!gripNotified && stroke?.paw && dog.metrics.pose.grip>.52 && (!pawGame || pawGame.age>=.42)) {
      gripNotified=true;
      if (pawGame && !pawGame.caught && pawGame.age>=.42 && stroke.paw.index===pawGame.side) {
        pawGame.caught=true; pawGame.age=0; pawGame.held++;
        onPawTarget(null); onCue('pawCaught');
        haptics.play('catch',stroke.event.isTrusted ? stroke.pointerType : null);
      } else if (!pawGame) onCue('grip');
    }
    updatePaws(dt);
    const atFood = action==='eat' && dog.getMuzzlePosition().distanceTo(dog.bowlPosition) <= .028;
    frame(dt,atFood);
    bowl.update(dt,time,grams);
    environment.update?.(dt,time);
    if (!stroke) controls.update();
    renderer.render(world,camera);
    if (portrait) {
      const done=portrait;
      portrait=null;
      try { done(capturePortrait()); } catch { done(null); }
    }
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
  function updateBowl() {
    bowl.object.visible=showBowl && !roll.active && !hand.active && !pawGame && !drill;
  }
  function beginCue(cue) {
    accepting=false;
    clearHands();
    drill=cue;
    action='idle'; contact=null; actionLeft=0;
    hand.stop(); roll.stop(); play.stop();
    dog.rest.wake();
    dog.invite(cue?.kind==='stroke' || cue?.kind==='sniff' ? cue.kind : null);
    if (cue?.kind==='paw') offerPaw(cue.side,1);
    if (cue?.kind==='sniff') hand.start();
    if (cue?.kind==='roll') roll.start(companion?.tier,cue.side);
    close=false; onViewChange(false); updateBowl();
    composeView(); transitioning=true;
  }
  function cueTarget() {
    if (!drill) return null;
    const {side,kind}=drill;
    if (kind==='paw') {
      const grip=stroke?.paw?.index===side ? Math.min(1,.16+dog.metrics.pose.grip/.62) : 0;
      return {...project(dog.getLandmarkPosition('paw',side)),progress:grip};
    }
    if (kind==='sniff') {
      return {...project(hand.invitation(side)),progress:Math.min(1,(handPointer!==null ? .14 : 0)+.82*dog.metrics.pose.sniffReach)};
    }
    if (kind==='roll') {
      return {...project(roll.getWorldPosition()),to:project(dog.getPawToe(side)),moving:roll.phase!=='ready'};
    }
    if (kind==='stroke') {
      const face=dog.getFacePosition();
      face.y+=.072;
      const from=project(face.clone().add(new THREE.Vector3(-.055,0,0)));
      const to=project(face.clone().add(new THREE.Vector3(.055,0,0)));
      return {...from,to,progress:Math.min(1,(stroke?.swept || 0)/.035)};
    }
    return null;
  }
  return {
    displayName: dog.displayName,
    beginCue, cueTarget, acceptCue(value) { accepting=value; },
    get attempting() { return !!(stroke?.over || handPointer!==null || ballTouch || (roll.active && roll.phase==='towards')); },
    rewardCue() { dog.invite(null); dog.celebrate(); },
    setCompanion(state) { companion=state; dog.setCompanion(state); },
    greet:dog.greet,
    takePhoto(done) { portrait=done; },
    get pawActive() { return !!pawGame; },
    get headPoint() { return project(dog.getFacePosition()); },
    holdOfferedPaw,
    guideStroke, get drowsy() { return dog.rest.drowsy; },
    start() { running=true;resume(); },
    setGrams(value) { grams=value; if(value>0) showBowl=true; updateBowl(); },
    callDog:askPaw,
    presentHand:()=>hand.guided(), releaseHands:clearHands,
    sendBall() { if (roll.send()) onCue('offered'); },
    setPlaying(mode) {
      clearHands(); action='idle';contact=null;
      steered=false;
      if (mode) dog.rest.wake();
      if (mode === 'roll') roll.start(companion?.tier); else roll.stop();
      if (mode === 'rope') play.start(); else play.stop();
      if (mode === 'hand') hand.start(); else hand.stop();
      updateBowl();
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
