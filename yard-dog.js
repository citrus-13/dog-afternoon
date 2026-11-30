import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const smooth = (a, b, x) => THREE.MathUtils.smoothstep(x, a, b);
// Local occlusion where the four stationary pads meet the photographed ground.
function makeGroundShade() {
  const size = 256, span = 1.24;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const context = canvas.getContext('2d');
  function shade(x, z, width, length, opacity) {
    context.save();
    context.translate(size * (.5 + x / span), size * (.5 + z / span));
    context.scale(width * size / span, length * size / span);
    const falloff = context.createRadialGradient(0, 0, 0, 0, 0, 1);
    falloff.addColorStop(0, `rgba(20,18,12,${opacity})`);
    falloff.addColorStop(.45, `rgba(20,18,12,${opacity * .67})`);
    falloff.addColorStop(1, 'rgba(20,18,12,0)');
    context.fillStyle = falloff;
    context.fillRect(-1, -1, 2, 2);
    context.restore();
  }
  shade(.02, -.07, .19, .45, .16);
  for (const [x, z] of [[.045,.237],[.223,.187],[.013,-.370],[-.210,-.301]]) {
    shade(x, z, .068, .083, .66);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const shadeMesh = new THREE.Mesh(new THREE.PlaneGeometry(span, span),
    new THREE.MeshBasicMaterial({ map, transparent:true, depthWrite:false, toneMapped:false }));
  shadeMesh.rotation.x = -Math.PI / 2;
  shadeMesh.position.y = .002;
  shadeMesh.renderOrder = 1;
  return shadeMesh;
}

// Grab3D's CC0 standing mixed dog; source is AI-assisted, not a scan of a pet.
// A narrow hand-weighted neck rig keeps the skull rigid and all paws anchored.
export async function createYardDog() {
  const gltf = await new GLTFLoader().loadAsync(new URL('./assets/yard/dog-companion.glb', import.meta.url).href);
  let original;
  gltf.scene.traverse(node => { if (node.isMesh) original = node; });
  if (!original) throw new Error('Companion dog geometry is missing');
  const geometry = original.geometry;
  geometry.computeBoundingBox();
  const bounds = geometry.boundingBox;
  const scale = .82 / (bounds.max.y - bounds.min.y);
  const floor = bounds.min.y;
  geometry.translate(0, -floor, 0); geometry.scale(scale, scale, scale);
  const point = (x, y, z) => new THREE.Vector3(x * scale, (y - floor) * scale, z * scale);
  const object = new THREE.Group(); object.name = 'YardCompanionDog';
  const root = new THREE.Bone(); root.name = 'GroundedRoot';
  const neck = new THREE.Bone(); neck.name = 'Neck'; neck.position.copy(point(.135, .47, .12));
  const chest = new THREE.Bone(); chest.name = 'Breath'; chest.position.copy(point(0, .40, -.05));
  const tail = new THREE.Bone(); tail.name = 'Tail'; tail.position.copy(point(-.13, .43, -.32));
  root.add(neck, chest, tail);
  const positions = geometry.attributes.position;
  const indices = new Uint16Array(positions.count * 4), weights = new Float32Array(positions.count * 4);
  for (let i = 0; i < positions.count; i++) {
    const y = positions.getY(i) / scale + floor, z = positions.getZ(i) / scale;
    // Entire head is rigid above .60m; deformation is restricted to the neck.
    const head = Math.max(smooth(.32, .60, y) * smooth(-.08, .23, z), smooth(.49, .55, y) * smooth(.28, .36, z));
    const wag = smooth(.35, .43, -z) * smooth(.22, .31, y) * (1 - head);
    const breath = smooth(.28, .40, y) * (1 - smooth(.50, .58, y)) *
      smooth(-.34, -.22, z) * (1 - smooth(.05, .16, z)) * (1 - head - wag);
    indices.set([0, 1, 2, 3], i * 4);
    weights.set([1 - head - breath - wag, head, breath, wag], i * 4);
  }
  geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(indices, 4));
  geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weights, 4));
  const material = original.material;
  material.metalness = 0;
  material.roughness = .92;
  material.normalScale.set(.65, .65);
  for (const texture of [material.map, material.normalMap, material.roughnessMap]) if (texture) texture.anisotropy = 4;
  const mesh = new THREE.SkinnedMesh(geometry, material);
  mesh.name = 'CompanionCoat'; mesh.add(root); object.add(mesh);
  mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false;
  const skeleton = new THREE.Skeleton([root, neck, chest, tail]);
  object.updateMatrixWorld(true); mesh.bind(skeleton);
  const muzzle = new THREE.Object3D(); muzzle.name = 'MuzzleContact';
  muzzle.position.copy(point(.1403523, .6193317, .4654194)).sub(neck.position); neck.add(muzzle);
  const face = new THREE.Object3D(); face.position.copy(point(.140, .680, .350)).sub(neck.position); neck.add(face);
  const dip = .55; // 31.5 degrees: moderate bow, with a raised food surface.
  neck.rotation.x = dip; object.updateMatrixWorld(true);
  const bowlPosition = muzzle.getWorldPosition(new THREE.Vector3()); bowlPosition.y -= .025;
  neck.rotation.set(0, 0, 0);
  const response = { pet: 0, ear: 0, chest: 0, back: 0, eat: 0 };
  let touchSide = 1, leanSide = 1, previousAction = 'idle', wagAge = 0, mealAge = 0;
  function update(dt, elapsed, action = 'idle', contact = null) {
    const seconds = THREE.MathUtils.clamp(Number.isFinite(dt) ? dt : 0, 0, .08);
    const time = Number.isFinite(elapsed) ? elapsed : 0;
    const amount = contact?.strength == null ? 1 : THREE.MathUtils.clamp(contact.strength, 0, 1);
    const blend = 1 - Math.exp(-seconds * 4.8);
    for (const key of Object.keys(response)) response[key] += ((action === key ? amount : 0) - response[key]) * blend;
    if (contact?.point && Math.abs(contact.point.x - .149) > .015) touchSide = Math.sign(contact.point.x - .149);
    leanSide += (touchSide - leanSide) * blend;
    const stroking = action !== 'idle' && action !== 'eat';
    if (stroking && (previousAction === 'idle' || previousAction === 'eat')) wagAge = 0;
    wagAge += seconds;
    mealAge = action === 'eat' ? mealAge + seconds : 0;
    previousAction = action;
    // A glance every 11 seconds, with a quiet hold and a slow return. The head
    // spends most of idle resting instead of continuously rocking like a toy.
    const phase = ((time % 11) + 11) % 11;
    const glance = smooth(6.7, 7.6, phase) * (1 - smooth(8.7, 10.1, phase));
    const side = Math.floor(time / 11) % 2 ? -1 : 1;
    const touch = response.pet + response.ear + response.chest + response.back;
    const quiet = 1 - response.eat;
    neck.rotation.set(
      (dip - .025 * smooth(.65, 1, mealAge) * (.5 + .5 * Math.cos(mealAge * 5.3))) * response.eat
        + .040 * response.pet - .105 * response.chest,
      (.065 * glance * side * (1 - Math.min(touch, 1)) + leanSide * (.10 * response.ear + .15 * response.back)) * quiet,
      (.075 * leanSide * response.pet + .145 * leanSide * response.ear + .025 * response.back) * quiet,
    );
    // Breathing only expands the rib cage; leg and paw vertices have zero weight.
    chest.scale.set(1 + Math.sin(time * 1.65) * .004, 1, 1);
    const burst = wagAge % 3.2;
    const wagEnvelope = Math.min(touch, 1) * quiet * smooth(0, .18, burst) * (1 - smooth(1.7, 2.45, burst));
    tail.rotation.set(0, Math.sin(wagAge * 7.1) * (.18 + .18 * response.back) * wagEnvelope,
      Math.sin(wagAge * 7.1 + .4) * .025 * wagEnvelope);
    object.updateMatrixWorld(true);
  }
  update(0, 0);
  const groundShade = makeGroundShade();
  return {
    object, groundShade, bowlPosition, update,
    displayName: '小狗',
    supportedActions: ['idle', 'pet', 'ear', 'chest', 'back', 'eat'],
    getMuzzlePosition: () => muzzle.getWorldPosition(new THREE.Vector3()),
    getFacePosition: () => face.getWorldPosition(new THREE.Vector3()),
    classifyTouch(p) {
      if (p.y > .60 && p.z > .20) return Math.abs(p.x - .149) > .085 && p.z < .46 ? 'ear' : 'pet';
      return p.z > .16 && p.y < .61 ? 'chest' : 'back';
    },
    dispose() {
      groundShade.geometry.dispose(); groundShade.material.map.dispose(); groundShade.material.dispose();
      skeleton.dispose(); geometry.dispose();
      const textures = new Set();
      for (const value of Object.values(material)) if (value?.isTexture) textures.add(value);
      textures.forEach(texture => texture.dispose()); material.dispose();
    },
  };
}
