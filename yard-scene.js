import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createYardDog } from './yard-dog.js';
import { createYardBowl } from './yard-bowl.js';
import { createYardEnvironment } from './yard-environment.js';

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
  controls.minDistance = 1.24;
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
  const bowl = createYardBowl();
  bowl.setFoodHeight(dog.bowlPosition.y);
  bowl.object.position.set(dog.bowlPosition.x, 0, dog.bowlPosition.z);
  world.add(dog.object, bowl.object);
  const ray = new THREE.Raycaster(), cursor = new THREE.Vector2();
  const direction = new THREE.Vector3(), tweenTarget = new THREE.Vector3(), tweenPosition = new THREE.Vector3();
  const pivot = new THREE.Spherical();
  let action = 'idle', actionLeft = 0, grams = 0, running = false, close = false, transitioning = false;
  let raf = 0, last = 0, time = 0;

  function homeView() {
    const portrait = canvas.clientWidth < canvas.clientHeight;
    controls.target.set(0,.43,.045);
    camera.position.set(portrait ? 1.13 : 1.12, portrait ? .96 : .91, portrait ? 2.25 : 1.99);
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
  let tap = null;
  canvas.addEventListener('pointerdown', event => {
    fingers.add(event.pointerId);
    if (fingers.size === 1 && event.button === 0) tap = {id:event.pointerId, x:event.clientX, y:event.clientY};
    else tap = null;
    transitioning = false;
  });
  canvas.addEventListener('pointermove', event => {
    if (tap && tap.id === event.pointerId && Math.hypot(event.clientX-tap.x,event.clientY-tap.y) > 7) tap = null;
  });
  function release(event) {
    fingers.delete(event.pointerId);
    if (!tap || tap.id !== event.pointerId) return;
    tap = null;
    if (event.type !== 'pointerup' || action === 'eat') return;
    const area = canvas.getBoundingClientRect();
    cursor.set((event.clientX-area.left)/area.width*2-1,1-(event.clientY-area.top)/area.height*2);
    ray.setFromCamera(cursor,camera);
    if (ray.intersectObject(dog.object,true).length) pet();
  }
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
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
    if (action === 'pet' && (actionLeft-=dt) <= 0) action='idle';
    frame(dt);
    if (transitioning) {
      const blend=reduceMotion?1:1-Math.exp(-dt*8);
      controls.target.lerp(tweenTarget,blend);
      camera.position.lerp(tweenPosition,blend);
      if (camera.position.distanceToSquared(tweenPosition)<.00001) transitioning=false;
    }
    dog.update(dt,time,action);
    bowl.update(dt,time,grams);
    environment.update?.(dt,time);
    controls.update();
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
      observer.disconnect();controls.dispose();bowl.dispose();environment.dispose();dog.dispose();renderer.dispose();
    }
  });
  canvas.addEventListener('webglcontextlost', e => {
    e.preventDefault();running=false;cancelAnimationFrame(raf);onLost();
  });
  return {
    start() { running=true;resume(); },
    setGrams(value) { grams=value; },
    react(kind) { action=kind;actionLeft=kind==='pet'?2.4:0; },
    toggleClose() {
      close=!close;
      if (close) {
        const portrait = canvas.clientWidth<canvas.clientHeight;
        tweenTarget.set(0,.56,.33);
        direction.copy(camera.position).sub(controls.target).normalize();
        tweenPosition.copy(tweenTarget).addScaledVector(direction,portrait?1.42:1.28);
      } else {
        tweenTarget.set(0,.43,.045);
        direction.copy(camera.position).sub(controls.target).normalize();
        tweenPosition.copy(tweenTarget).addScaledVector(direction,canvas.clientWidth<canvas.clientHeight?2.43:2.25);
      }
      transitioning=true;
      onViewChange(close);
    }
  };
}
