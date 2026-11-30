import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createYardDog } from './yard-dog.js?v=living-room-1';
import { createRoomPlay } from './room-play.js?v=living-room-1';
import { createYardBowl } from './yard-bowl.js?v=living-room-1';
import { createYardEnvironment } from './yard-environment.js?v=living-room-1';

// The pick surface references vertices of the visible coat, including their
// current bone weights. This avoids skinning 112,000 triangles for each stroke.
async function loadTouchSurface(dog) {
  const coat=dog.object.getObjectByName('CompanionCoat');
  if (!coat?.isSkinnedMesh) return null;
  try {
    const response=await fetch(new URL('./assets/yard/coat-touch.bin',import.meta.url));
    if (!response.ok) return null;
    const ids=new Uint32Array(await response.arrayBuffer());
    if (ids[0]!==0x54414350 || ids[1]!==coat.geometry.attributes.position.count ||
        (ids.length-2)%3!==0) return null;
    const geometry=new THREE.BufferGeometry();
    for (const key of ['position','skinIndex','skinWeight']) geometry.setAttribute(key,coat.geometry.getAttribute(key));
    geometry.setIndex(new THREE.BufferAttribute(ids.subarray(2),1));
    const surface=new THREE.SkinnedMesh(geometry,coat.material);
    surface.bind(coat.skeleton,coat.bindMatrix);
    const restBounds=coat.geometry.boundingBox;
    surface.boundingSphere=restBounds.getBoundingSphere(new THREE.Sphere());
    surface.boundingSphere.radius+=.35;
    return {surface,coat};
  } catch {
    return null; // The full-resolution mesh is always available for touch.
  }
}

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
  controls.minPolarAngle = .85;
  controls.maxPolarAngle = Math.PI * .49;
  controls.minDistance = .98;
  controls.maxDistance = 3.15;
  controls.target.set(0, .43, .045);

  const resources = await Promise.allSettled([createYardEnvironment(world, renderer), createYardDog()]);
  if (resources.some(item => item.status === 'rejected')) {
    for (const item of resources) if (item.status === 'fulfilled') item.value.dispose?.();
    renderer.dispose();
    controls.dispose();
    throw resources.find(item => item.status === 'rejected').reason;
  }
  const [environment, dog] = resources.map(item => item.value);
  const picker = await loadTouchSurface(dog);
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

  function homeView() {
    const portrait = canvas.clientWidth < canvas.clientHeight;
    controls.target.copy(center);
    direction.set(.86, .21, .64).normalize();
    const distance = portrait ? 2.22 : 2.18;
    camera.position.copy(center).addScaledVector(direction,distance);
    close=false;
    onViewChange(false);
    controls.update();
  }
  function resize() {
    const w = Math.max(1, canvas.clientWidth), h = Math.max(1, canvas.clientHeight);
    const dpr = Math.min(devicePixelRatio || 1, 2, Math.sqrt(2300000 / (w*h)));
    renderer.setPixelRatio(dpr);
    renderer.setSize(w,h,false);
    camera.aspect = w/h;
    // Keep the dog, tail and raised dish inside a narrow phone frame.
    const minHorizontal = THREE.MathUtils.degToRad(25.5);
    camera.fov = Math.max(36, THREE.MathUtils.radToDeg(2*Math.atan(Math.tan(minHorizontal/2)/camera.aspect)));
    camera.updateProjectionMatrix();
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
    if (picker) picker.surface.matrixWorld.copy(picker.coat.matrixWorld);
    const hit = ray.intersectObject(picker?.surface || dog.object,!picker)[0];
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
    const atFood = action==='eat' && dog.getMuzzlePosition().distanceTo(dog.bowlPosition) <= .075;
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
      observer.disconnect();controls.dispose();picker?.surface.geometry.dispose();play.dispose();bowl.dispose();environment.dispose();dog.dispose();renderer.dispose();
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
      if (active) {
        play.start();
        // Keep the near-side toy, nose and shoulders together, even on a narrow phone.
        tweenTarget.copy(center).lerp(face,.48);
        direction.set(.50,.21,.87).normalize();
        tweenPosition.copy(tweenTarget).addScaledVector(direction,2.18);
        close=false; onViewChange(false);
        transitioning=true;
      } else {
        play.stop();
        tweenTarget.copy(center);
        direction.set(.86,.21,.64).normalize();
        tweenPosition.copy(center).addScaledVector(direction,canvas.clientWidth<canvas.clientHeight?2.22:2.18);
        close=false; onViewChange(false);
        transitioning=true;
      }
    },
    react(kind, input=null) { action=kind; contact=input; actionLeft=1.5; },
    toggleClose() {
      close=!close;
      if (close) {
        const portrait = canvas.clientWidth<canvas.clientHeight;
        tweenTarget.copy(face);
        if (play.active) tweenTarget.lerp(play.getWorldPosition(),.38);
        direction.set(camera.position.x < 0 ? -.38 : .38,.12,.92).normalize();
        tweenPosition.copy(tweenTarget).addScaledVector(direction,portrait?1.24:1.10);
      } else {
        tweenTarget.copy(center);
        if (play.active) tweenTarget.lerp(face,.48);
        direction.copy(camera.position).sub(controls.target).normalize();
        tweenPosition.copy(tweenTarget).addScaledVector(direction,canvas.clientWidth<canvas.clientHeight?2.22:2.18);
      }
      transitioning=true;
      onViewChange(close);
    }
  };
}
