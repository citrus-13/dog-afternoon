import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createRoomHana } from './room-prone-hana.js?v=hana-rest-1';
import { createRoomPlay } from './room-play.js?v=living-room-1';
import { createYardBowl } from './yard-bowl.js?v=living-room-1';
import { createYardEnvironment } from './yard-environment.js?v=hana-rest-1';

export async function openYard(canvas, { pet, frame, onLost, onViewChange, onNudge, haptics }) {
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
  const bowl = createYardBowl();
  bowl.setFoodHeight(dog.bowlPosition.y);
  bowl.object.position.set(dog.bowlPosition.x, 0, dog.bowlPosition.z);
  bowl.object.visible = false;
  const bowlParts = [];
  bowl.object.traverse(child => { if (child.isMesh && !child.isInstancedMesh) bowlParts.push(child); });
  world.add(dog.object, dog.groundShade, bowl.object, play.object);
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
    const detail = close || play.active;
    tweenTarget.copy(center).lerp(face,.13);
    direction.set(.48, .29, 1).normalize();
    if (detail) {
      tweenTarget.copy(face);
      if (play.active) tweenTarget.lerp(play.getWorldPosition(), .28);
      direction.set(.32, .14, 1).normalize();
    }
    const width = detail ? (play.active ? .62 : .46) : horizontalSpan * (camera.aspect<1 ? .75 : 1);
    const height = detail ? (play.active ? .47 : .345) : size.y;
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
  function endStroke() {
    if (stroke && action !== 'eat') { action='idle'; contact=null; actionLeft=0; }
    stroke=null;
    previousZone=null;
    delete canvas.dataset.touching;
    toyPointer=null;

  }
  function sampleStroke(now) {
    if (!stroke) return;
    const point=hitDog(stroke);
    const elapsed=Math.max(.001,(now-stroke.sampled)/1000);
    stroke.sampled=now;
    if (!point) {
      if (stroke.over) haptics.point(stroke.event,{contact:false});
      stroke.over=false;
      stroke.speed=0;
      stroke.direction.set(0,0,0);
      action='idle'; contact=null; previousZone=null;
      delete canvas.dataset.touching;
      return;
    }
    const moved=stroke.x!==stroke.clientX || stroke.y!==stroke.clientY;
    strokeDirection.subVectors(point,stroke.lastPoint);
    // Head motion under a resting finger is not a swipe.
    const distance=moved && stroke.over ? strokeDirection.length() : 0;
    const speed=Math.min(2,distance/elapsed);
    stroke.speed=THREE.MathUtils.lerp(stroke.speed,speed,1-Math.exp(-elapsed*18));
    if (distance>.0004) stroke.direction.copy(strokeDirection).multiplyScalar(1/distance);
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
    stroke.input.mesh=coatHit.object;
    const zone=dog.classifyTouch(point,coatHit);
    canvas.dataset.touching=zone;
    pet(zone,stroke.input);
    if (moved) haptics.point(stroke.event,tactileState());
  }
  canvas.addEventListener('pointerdown', event => {
    transitioning=false;
    if (event.button!==0) return;
    fingers.set(event.pointerId,{x:event.clientX,y:event.clientY});
    // Native touches retain their drag even when the pointer leaves the canvas.
    if (event.isTrusted && !canvas.hasPointerCapture(event.pointerId)) canvas.setPointerCapture(event.pointerId);
    if (fingers.size>1) {
      haptics.cancel();endStroke();orbitFinger=null;pinch=fingerSpan();return;
    }
    if (play.active) {
      toyPointer=event.pointerId;
      play.steerWorld(pointerRay(event),camera);
      return;
    }
    const point=action==='eat' ? null : hitDog(event);
    if (!point) { orbitFinger=event.pointerId; return; }
    previousZone=null;
    const now=performance.now();
    const lastPoint=point.clone(), direction=new THREE.Vector3();
    stroke={id:event.pointerId, event, pointerType:event.pointerType, pressure:event.pressure,
      x:event.clientX,y:event.clientY, clientX:event.clientX,clientY:event.clientY,
      started:now,sampled:now,speed:0,over:true,lastPoint,direction,
      input:{point:lastPoint,direction,strength:.25,speed:0,holding:true}};
    sampleStroke(now);
    haptics.press(event,tactileState());
  }, {capture:true});

  canvas.addEventListener('pointermove', event => {
    const finger=fingers.get(event.pointerId);
    if (!finger) return;
    const dx=event.clientX-finger.x,dy=event.clientY-finger.y;
    finger.x=event.clientX;finger.y=event.clientY;
    if (pinch && fingers.size>=2) {
      const now=fingerSpan();
      cameraGesture((pinch.x-now.x)*.007,(pinch.y-now.y)*.005,pinch.distance/now.distance);
      pinch=now;
    } else if (orbitFinger===event.pointerId) {
      cameraGesture(-dx*2*Math.PI/Math.max(340,canvas.clientWidth),-dy*Math.PI/Math.max(420,canvas.clientHeight));
    } else if (play.active && toyPointer===event.pointerId) {
      play.steerWorld(pointerRay(event),camera);
    } else if (stroke?.id===event.pointerId) {
      stroke.clientX=event.clientX; stroke.clientY=event.clientY;
      stroke.pressure=event.pressure; stroke.event=event;
    }
  });
  function release(event) {
    haptics.end(event,tactileState());
    fingers.delete(event.pointerId);
    if (pinch) {
      pinch=fingers.size>=2 ? fingerSpan() : null;
      if (!pinch && fingers.size===1) orbitFinger=fingers.keys().next().value;
    }
    if (orbitFinger===event.pointerId) orbitFinger=null;
    if (stroke?.id===event.pointerId || toyPointer===event.pointerId) endStroke();
  }
  canvas.addEventListener('pointerup',release,{capture:true});
  canvas.addEventListener('pointercancel',release,{capture:true});
  canvas.addEventListener('lostpointercapture',release);
  window.addEventListener('blur',()=>{ fingers.clear();pinch=null;orbitFinger=null; haptics.cancel(); endStroke(); });
  canvas.addEventListener('wheel',event=>{
    event.preventDefault();transitioning=false;
    const unit=event.deltaMode===1 ? 16 : event.deltaMode===2 ? canvas.clientHeight : 1;
    cameraGesture(0,0,Math.exp(THREE.MathUtils.clamp(event.deltaY*unit*.0015,-1,1)));
  },{passive:false});
  canvas.addEventListener('keydown', e => {
    if (!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','+','=','-','Home','Enter',' '].includes(e.key)) return;
    e.preventDefault();
    if (play.active && ['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Enter',' '].includes(e.key)) {
      const poses={ArrowLeft:[-.68,0],ArrowRight:[.68,0],ArrowUp:[0,.65],ArrowDown:[0,-.65]};
      play.steer(...(poses[e.key] || [0,0]));
      return;
    }
    if (e.key === 'Enter' || e.key === ' ') { pet('chest'); return; }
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
    if (stroke && now-stroke.sampled>=25) sampleStroke(now);
    if (!stroke?.over && action !== 'idle' && action !== 'eat' && (actionLeft-=dt) <= 0) { action='idle';contact=null; }
    if (transitioning) {
      const blend=reduceMotion?1:1-Math.exp(-dt*8);
      controls.target.lerp(tweenTarget,blend);
      camera.position.lerp(tweenPosition,blend);
      if (camera.position.distanceToSquared(tweenPosition)<.00001) transitioning=false;
    }
    if (play.active) {
      playContact.target=play.update(dt,time);
      dog.update(dt,time,'play',playContact);
    } else {
      dog.update(dt,time,action,contact);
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
  document.addEventListener('visibilitychange', () => { if(document.hidden) { fingers.clear();pinch=null;orbitFinger=null;endStroke(); } resume(); });
  window.addEventListener('pageshow', resume);
  window.addEventListener('pagehide', e => {
    cancelAnimationFrame(raf);
    if (!e.persisted) {
      running=false;
      observer.disconnect();controls.dispose();play.dispose();bowl.dispose();environment.dispose();dog.dispose();renderer.dispose();
    }
  });
  canvas.addEventListener('webglcontextlost', e => {
    e.preventDefault();running=false;cancelAnimationFrame(raf);onLost();
  });
  return {
    displayName: dog.displayName,
    start() { running=true;resume(); },
    setGrams(value) { grams=value; if(value>0) bowl.object.visible=true; },
    setPlaying(active) {
      haptics.cancel(); endStroke(); action='idle';contact=null;
      if (active) play.start(); else play.stop();
      close=false; onViewChange(false);
      composeView();
      transitioning=true;
    },
    react(kind, input=null) {
      if (kind !== 'eat' && kind !== 'idle' && (!input || previousZone !== kind)) {
        dog.beginTouch(kind,input);
        previousZone=kind;
      }
      action=kind;
      contact=input;
      actionLeft=input ? .6 : 1.05;
    },
    toggleClose() {
      close=!close;
      composeView();
      transitioning=true;
      onViewChange(close);
    }
  };
}
