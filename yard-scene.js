import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createYardDog } from './yard-dog.js?v=studio-garden-2';
import { createYardBowl } from './yard-bowl.js?v=studio-garden-2';
import { createYardEnvironment } from './yard-environment.js?v=studio-garden-2';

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

export async function openYard(canvas, { pet, frame, onLost, onViewChange }) {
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
  controls.minPolarAngle = .65;
  controls.maxPolarAngle = Math.PI * .49;
  controls.minDistance = .98;
  controls.maxDistance = 3.85;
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
  const bowl = createYardBowl();
  bowl.setFoodHeight(dog.bowlPosition.y);
  bowl.object.position.set(dog.bowlPosition.x, 0, dog.bowlPosition.z);
  bowl.object.visible = false;
  world.add(dog.object, dog.groundShade, bowl.object);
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

  function hitDog(event) {
    const rect = canvas.getBoundingClientRect();
    cursor.set(2*(event.clientX-rect.left)/rect.width-1, 1-2*(event.clientY-rect.top)/rect.height);
    ray.setFromCamera(cursor,camera);
    if (picker) picker.surface.matrixWorld.copy(picker.coat.matrixWorld);
    const hit = ray.intersectObject(picker?.surface || dog.object,!picker)[0];
    if (!hit) return null;
    return dog.object.worldToLocal(hitPoint.copy(hit.point));
  }

  function touch(zone, point, strength) {
    pet(zone,{point:point.clone(), strength});
  }

  canvas.addEventListener('pointerdown', event => {
    transitioning = false;
    fingers.add(event.pointerId);
    if (fingers.size > 1) {
      stroke=null;
      controls.enableRotate=true;
      return;
    }
    if (event.button !== 0 || action === 'eat') return;
    const point=hitDog(event);
    if (!point) return;
    const zone=dog.classifyTouch?.(point) || 'pet';
    stroke={id:event.pointerId, x:event.clientX, y:event.clientY, sampled:performance.now(), over:true};
    controls.enableRotate=false;
    touch(zone,point,.42);
  }, {capture:true});

  canvas.addEventListener('pointermove', event => {
    if (!stroke || stroke.id!==event.pointerId || action==='eat') return;
    const now=performance.now();
    const distance=Math.hypot(event.clientX-stroke.x,event.clientY-stroke.y);
    // Test the actual coat again as the finger moves between body parts.
    // Avoid re-running triangle intersections for every high-rate pen sample.
    if (distance<3 || now-stroke.sampled<80) return;
    const point=hitDog(event);
    stroke.over=Boolean(point);
    if (point) {
      const strength=event.pointerType==='pen' && event.pressure>0
        ? event.pressure : Math.min(.95,.44+distance/90);
      touch(dog.classifyTouch?.(point) || 'pet',point,strength);
    }
    stroke.x=event.clientX;stroke.y=event.clientY;stroke.sampled=now;
  });

  function release(event) {
    fingers.delete(event.pointerId);
    if (stroke?.id===event.pointerId) stroke=null;
    if (!stroke) controls.enableRotate=true;
  }
  canvas.addEventListener('pointerup',release,{capture:true});
  canvas.addEventListener('pointercancel',release,{capture:true});
  canvas.addEventListener('lostpointercapture',release);
  window.addEventListener('blur',()=>{stroke=null;fingers.clear();controls.enableRotate=true;});
  canvas.addEventListener('wheel',()=>{ transitioning=false; },{passive:true});
  canvas.addEventListener('keydown', e => {
    if (!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','+','=','-','Home','Enter',' '].includes(e.key)) return;
    e.preventDefault();
    if (e.key === 'Enter' || e.key === ' ') { pet(); return; }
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
  function tick(now) {
    if (!running || document.hidden) return;
    const dt = last ? Math.min((now-last)/1000,.09) : 0;
    last = now; time += dt;
    if (!stroke?.over && action !== 'idle' && action !== 'eat' && (actionLeft-=dt) <= 0) { action='idle';contact=null; }
    if (transitioning) {
      const blend=reduceMotion?1:1-Math.exp(-dt*8);
      controls.target.lerp(tweenTarget,blend);
      camera.position.lerp(tweenPosition,blend);
      if (camera.position.distanceToSquared(tweenPosition)<.00001) transitioning=false;
    }
    dog.update(dt,time,action,contact);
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
  document.addEventListener('visibilitychange', resume);
  window.addEventListener('pageshow', resume);
  window.addEventListener('pagehide', e => {
    cancelAnimationFrame(raf);
    if (!e.persisted) {
      running=false;
      observer.disconnect();controls.dispose();picker?.surface.geometry.dispose();bowl.dispose();environment.dispose();dog.dispose();renderer.dispose();
    }
  });
  canvas.addEventListener('webglcontextlost', e => {
    e.preventDefault();running=false;cancelAnimationFrame(raf);onLost();
  });
  return {
    displayName: dog.displayName,
    start() { running=true;resume(); },
    setGrams(value) { grams=value; if(value>0) bowl.object.visible=true; },
    react(kind, input=null) { action=kind; contact=input; actionLeft=1.5; },
    toggleClose() {
      close=!close;
      if (close) {
        const portrait = canvas.clientWidth<canvas.clientHeight;
        tweenTarget.copy(face);
        direction.set(camera.position.x < 0 ? -.38 : .38,.12,.92).normalize();
        tweenPosition.copy(tweenTarget).addScaledVector(direction,portrait?1.24:1.10);
      } else {
        tweenTarget.copy(center);
        direction.copy(camera.position).sub(controls.target).normalize();
        tweenPosition.copy(tweenTarget).addScaledVector(direction,canvas.clientWidth<canvas.clientHeight?2.22:2.18);
      }
      transitioning=true;
      onViewChange(close);
    }
  };
}
