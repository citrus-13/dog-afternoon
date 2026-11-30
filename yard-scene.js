import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createRoomHana } from './room-hana.js?v=hana-1';
import { createRoomPlay } from './room-play.js?v=living-room-1';
import { createYardBowl } from './yard-bowl.js?v=living-room-1';
import { createYardEnvironment } from './yard-environment.js?v=hana-1';

export async function openYard(canvas, { pet, frame, onLost, onViewChange, onNudge, haptics }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const world = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 1, .045, 80);
  const controls = new OrbitControls(camera, canvas);
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  controls.enablePan = false;
  controls.enableDamping = !reduceMotion;
  controls.dampingFactor = .12;
  controls.rotateSpeed = .57;
  controls.zoomSpeed = .75;
  // Stay within the photographed side of Hana while allowing gentle parallax.
  controls.minAzimuthAngle = -.19;
  controls.maxAzimuthAngle = .19;
  controls.minPolarAngle = 1.29;
  controls.maxPolarAngle = Math.PI * .49;
  controls.minDistance = .56;
  controls.maxDistance = 3.75;
  controls.target.set(0, .43, .045);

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

  const width = bounds.max.x-bounds.min.x;
  const height = bounds.max.y-bounds.min.y;
  function composeView() {
    const portrait=camera.aspect<1;
    const verticalTan=Math.tan(THREE.MathUtils.degToRad(camera.fov)*.5);
    const horizontalTan=verticalTan*camera.aspect;
    let span=width*(portrait ? 1.10 : 1.45);
    tweenTarget.copy(center);
    if (close || play.active) {
      tweenTarget.copy(face);
      if (play.active) tweenTarget.lerp(play.getWorldPosition(),.25);
      else tweenTarget.lerp(center,.10);
      span=width*(close ? .52 : .67);
    }
    const distance=Math.max(span/(2*horizontalTan), height*(close ? .94 : 1.36)/(2*verticalTan));
    const depthAllowance=Math.max(0,bounds.max.z-tweenTarget.z);
    const radius=THREE.MathUtils.clamp(distance+depthAllowance,controls.minDistance,controls.maxDistance);
    direction.set(.025,close ? .15 : .22,1).normalize();
    tweenPosition.copy(tweenTarget).addScaledVector(direction,radius);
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
    // Frame the full lying silhouette, from the front paws to the tip of the tail.
    const minHorizontal = THREE.MathUtils.degToRad(30);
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
  const fingers = new Set();
  let stroke = null;
  const hitPoint = new THREE.Vector3();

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
    toyPointer=null;
    controls.enableRotate=true;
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
      action='idle'; contact=null;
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
    pet(dog.classifyTouch(point),stroke.input);
    if (moved) haptics.point(stroke.event,tactileState());
  }
  canvas.addEventListener('pointerdown', event => {
    transitioning=false;
    fingers.add(event.pointerId);
    if (fingers.size>1) { haptics.cancel();endStroke(); return; }
    if (event.button!==0 || action==='eat') return;
    if (play.active) {
      toyPointer=event.pointerId;
      controls.enableRotate=false;
      canvas.setPointerCapture(event.pointerId);
      play.steerWorld(pointerRay(event),camera);
      return;
    }
    const point=hitDog(event);
    if (!point) return;
    const now=performance.now();
    const lastPoint=point.clone(), direction=new THREE.Vector3();
    stroke={id:event.pointerId, event, pointerType:event.pointerType, pressure:event.pressure,
      x:event.clientX,y:event.clientY, clientX:event.clientX,clientY:event.clientY,
      started:now,sampled:now,speed:0,over:true,lastPoint,direction,
      input:{point:lastPoint,direction,strength:.25,speed:0,holding:true}};
    controls.enableRotate=false;
    canvas.setPointerCapture(event.pointerId);
    sampleStroke(now);
    haptics.press(event,tactileState());
  }, {capture:true});

  canvas.addEventListener('pointermove', event => {
    if (play.active && toyPointer===event.pointerId) {
      play.steerWorld(pointerRay(event),camera);
    } else if (stroke?.id===event.pointerId) {
      stroke.clientX=event.clientX; stroke.clientY=event.clientY;
      stroke.pressure=event.pressure; stroke.event=event;
    }
  });
  function release(event) {
    haptics.end(event,tactileState());
    fingers.delete(event.pointerId);
    if (stroke?.id===event.pointerId || toyPointer===event.pointerId) endStroke();
  }
  canvas.addEventListener('pointerup',release,{capture:true});
  canvas.addEventListener('pointercancel',release,{capture:true});
  canvas.addEventListener('lostpointercapture',release);
  window.addEventListener('blur',()=>{ fingers.clear(); haptics.cancel(); endStroke(); });
  canvas.addEventListener('wheel',()=>{ transitioning=false; },{passive:true});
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
    pivot.setFromVector3(direction.copy(camera.position).sub(controls.target));
    if (e.key === 'ArrowLeft') pivot.theta -= .12;
    if (e.key === 'ArrowRight') pivot.theta += .12;
    if (e.key === 'ArrowUp') pivot.phi = Math.max(controls.minPolarAngle,pivot.phi-.1);
    if (e.key === 'ArrowDown') pivot.phi = Math.min(controls.maxPolarAngle,pivot.phi+.1);
    if (['+','=','-'].includes(e.key)) pivot.radius=THREE.MathUtils.clamp(pivot.radius*(e.key==='-'?1.12:.89),controls.minDistance,controls.maxDistance);
    camera.position.copy(controls.target).add(direction.setFromSpherical(pivot));
    controls.update();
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
  document.addEventListener('visibilitychange', () => { if(document.hidden) { fingers.clear();endStroke(); } resume(); });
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
    react(kind, input=null) { action=kind; contact=input; actionLeft=1.5; },
    toggleClose() {
      close=!close;
      composeView();
      transitioning=true;
      onViewChange(close);
    }
  };
}
