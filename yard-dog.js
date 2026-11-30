import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const smooth = (a, b, x) => THREE.MathUtils.smoothstep(x, a, b);
const finiteVector = p => p && [p.x, p.y, p.z].every(Number.isFinite);

// Short coat compresses into its surface. Evaluate the footprint AFTER skinning
// so the contact stays on the moving dog, never on a floating overlay sphere.
function addCoatContact(material) {
  const uniforms = {
    coatPoint: { value: new THREE.Vector3(0, -10, 0) },
    coatDirection: { value: new THREE.Vector3(0, 0, -1) },
    coatPressure: { value: 0 }, coatTravel: { value: 0 },
  };
  const declarations = `
    uniform vec3 coatPoint;
    uniform vec3 coatDirection;
    uniform float coatPressure;
    uniform float coatTravel;
    varying vec3 vCoatPosition;
    varying vec3 vCoatNormal;
    varying float vCoatSoftness;
    float coatFootprint(vec3 p) {
      vec3 offset = p - coatPoint;
      float along = dot(offset, coatDirection);
      // The tip of a stroke settles over 9mm; there is no travelling wave.
      float end = 1.0 - smoothstep(0.026, 0.035, along);
      float edge = 1.0 - smoothstep(0.0, 0.038, length(offset));
      return edge * edge * end;
    }
  `;
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = `attribute float coatSoftness;\n${declarations}\n` + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace('#include <skinning_vertex>', `
      #include <skinning_vertex>
      vCoatPosition = transformed;
      vCoatNormal = normalize(objectNormal);
      vCoatSoftness = coatSoftness;
      transformed -= vCoatNormal * (0.0022 * coatPressure * coatSoftness * coatFootprint(transformed));
    `);
    shader.fragmentShader = declarations + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace('#include <roughnessmap_fragment>', `
      #include <roughnessmap_fragment>
      vec3 coatN = normalize(vCoatNormal);
      vec3 coatStroke = coatDirection - coatN * dot(coatDirection, coatN);
      vec3 coatGrain = vec3(0.0, -0.25, -1.0);
      coatGrain -= coatN * dot(coatGrain, coatN);
      float coatAlignment = dot(coatStroke, coatGrain) / max(length(coatGrain), 0.001);
      float coatLay = coatFootprint(vCoatPosition) * coatPressure * vCoatSoftness * coatTravel;
      roughnessFactor = clamp(roughnessFactor - 0.035 * coatLay * coatAlignment, 0.45, 1.0);
    `);
  };
  material.customProgramCacheKey = () => 'short-coat-contact-v1';
  return uniforms;
}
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
  const softness = new Float32Array(positions.count);
  for (let i = 0; i < positions.count; i++) {
    const y = positions.getY(i) / scale + floor, z = positions.getZ(i) / scale;
    // Entire head is rigid above .60m; deformation is restricted to the neck.
    const head = Math.max(smooth(.32, .60, y) * smooth(-.08, .23, z), smooth(.49, .55, y) * smooth(.28, .36, z));
    const wag = smooth(.35, .43, -z) * smooth(.22, .31, y) * (1 - head);
    const breath = smooth(.28, .40, y) * (1 - smooth(.50, .58, y)) *
      smooth(-.34, -.22, z) * (1 - smooth(.05, .16, z)) * (1 - head - wag);
    indices.set([0, 1, 2, 3], i * 4);
    weights.set([1 - head - breath - wag, head, breath, wag], i * 4);
    // Pads, nose and eye-facing muzzle are not soft fur. Never displace feet.
    softness[i] = smooth(.25, .36, y) * (1 - smooth(.36, .44, z) * smooth(.53, .59, y));
  }
  geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(indices, 4));
  geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weights, 4));
  geometry.setAttribute('coatSoftness', new THREE.Float32BufferAttribute(softness, 1));
  const material = original.material;
  material.metalness = 0;
  material.roughness = .92;
  material.normalScale.set(.65, .65);
  for (const texture of [material.map, material.normalMap, material.roughnessMap]) if (texture) texture.anisotropy = 4;
  const coat = addCoatContact(material);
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
  const response = { pet: 0, ear: 0, chest: 0, back: 0, nose: 0, paw: 0, tail: 0, eat: 0, play: 0 };
  const playRest = muzzle.position.clone();
  const targetOffset = new THREE.Vector3();
  const coatAnchor = new THREE.Vector3();
  const regionPoint = new THREE.Vector3();
  // Distal tail centerline measured from this mesh. The pelvis and ambiguous
  // tail root deliberately retain the ordinary back response.
  const tailSegments = [
    [-.16, .344, -.42], [-.18, .315, -.44], [-.20, .294, -.46],
    [-.22, .280, -.48], [-.25, .280, -.50], [-.27, .282, -.52],
  ].map(p => new THREE.Vector3(...p));
  const tailLine = new THREE.Line3(), tailClosest = new THREE.Vector3();
  let coatBone = root, touchSide = 0, leanSide = 0, wagAge = 0, mealAge = 0, contactAge = 0;
  let playPitch = 0, playYaw = 0, wagDrive = 0, contactSettle = 0;
  let wasTouching = false, gentleAge = 0, stillAge = 0, seekAge = -1, seekSide = 0, seekWeight = 0;
  function getPlayTarget(u = 0, v = 0) {
    const yaw = THREE.MathUtils.clamp(u, -1, 1) * .22;
    const pitch = (THREE.MathUtils.clamp(v, -1, 1) + 1) * .18 - .08;
    const offset = playRest.clone().applyEuler(new THREE.Euler(pitch, yaw, 0));
    offset.addScaledVector(offset.clone().normalize(), .047).add(neck.position);
    return object.localToWorld(offset);
  }
  function update(dt, elapsed, action = 'idle', contact = null) {
    const seconds = THREE.MathUtils.clamp(Number.isFinite(dt) ? dt : 0, 0, .08);
    const time = Number.isFinite(elapsed) ? elapsed : 0;
    const amount = contact?.strength == null ? 1 : THREE.MathUtils.clamp(Number.isFinite(contact.strength) ? contact.strength : 0, 0, 1);
    const speed = THREE.MathUtils.clamp(Number.isFinite(contact?.speed) ? contact.speed : 0, 0, 1.5);
    const stroking = ['pet', 'ear', 'chest', 'back', 'nose', 'paw', 'tail'].includes(action);
    const touching = stroking && finiteVector(contact?.point) && contact?.holding !== false;
    contactAge = touching ? contactAge + seconds : 0;
    const blend = 1 - Math.exp(-seconds * (touching ? 3.8 + speed * 5 : 4.8));
    for (const key of Object.keys(response)) response[key] += ((action === key ? amount : 0) - response[key]) * blend;
    if (touching) touchSide = THREE.MathUtils.clamp((contact.point.x - neck.position.x) / .12, -1, 1);
    // One voluntary glance after an eligible stroke, never while the finger is
    // on the dog. A stationary press, hard rub or sensitive area cannot arm it.
    if (touching) {
      seekAge = -1;
      const softRegion = ['ear', 'chest', 'back'].includes(action) && contact.point.y > .34 && contact.point.z > -.35;
      const gentlePressure = amount >= .12 && amount <= .75;
      const movingGently = speed >= .02 && speed <= .24 && finiteVector(contact.direction) && contact.direction.lengthSq() > .0001;
      stillAge = movingGently ? 0 : stillAge + seconds;
      if (!softRegion || !gentlePressure || speed > .24 || stillAge > .16) gentleAge = 0;
      else if (movingGently) gentleAge += seconds;
    } else {
      if (wasTouching && action === 'idle' && contact == null && gentleAge >= 1.5 && stillAge <= .16) {
        seekAge = 0;
        seekSide = touchSide;
      }
      gentleAge = 0;
      stillAge = 0;
      if (action !== 'idle' || contact != null) seekAge = -1;
    }
    wasTouching = touching;
    if (seekAge >= 0) {
      seekAge += seconds;
      if (seekAge > 1.7) seekAge = -1;
    }
    const seekTarget = seekAge < 0 ? 0 : smooth(.25, .70, seekAge) * (1 - smooth(.92, 1.65, seekAge));
    seekWeight += (seekTarget - seekWeight) * (1 - Math.exp(-seconds * 10));
    leanSide += (touchSide - leanSide) * blend;
    // Stroke speed never accelerates wagging. Fast strokes inhibit the small
    // comfortable-touch response; both engagement and release ease over time.
    wagAge += seconds;
    contactSettle += (smooth(.2, 1.4, contactAge) - contactSettle) * (1 - Math.exp(-seconds * 4));
    mealAge = action === 'eat' ? mealAge + seconds : 0;
    if (touching) {
      coatBone = ['pet', 'ear', 'nose'].includes(action) ? neck : action === 'tail' ? tail : root;
      coatAnchor.copy(contact.point); object.localToWorld(coatAnchor); coatBone.worldToLocal(coatAnchor);
      if (finiteVector(contact.direction) && contact.direction.lengthSq() > .00001) coat.coatDirection.value.copy(contact.direction).normalize();
    }
    const surfaceAmount = touching && !['nose', 'paw', 'tail'].includes(action) ? amount : 0;
    coat.coatPressure.value += (surfaceAmount - coat.coatPressure.value) * (1 - Math.exp(-seconds * (touching ? 20 : 13)));
    coat.coatTravel.value += (Math.min(speed / .30, 1) - coat.coatTravel.value) * (1 - Math.exp(-seconds * 10));
    if (action === 'play' && finiteVector(contact?.target)) {
      targetOffset.copy(contact.target); object.worldToLocal(targetOffset); targetOffset.sub(neck.position);
      // Orient from the actual neck pivot; clamping protects the neck and feet
      // even when a caller supplies a toy behind the dog or below the floor.
      targetOffset.normalize().multiplyScalar(playRest.length());
      const yaw = Math.asin(THREE.MathUtils.clamp(targetOffset.x / Math.hypot(playRest.x, playRest.z), -1, 1)) - Math.atan2(playRest.x, playRest.z);
      const boundedYaw = THREE.MathUtils.clamp(yaw, -.22, .22);
      const turnedZ = playRest.z * Math.cos(boundedYaw) - playRest.x * Math.sin(boundedYaw);
      const pitch = Math.atan2(playRest.y, turnedZ) - Math.atan2(targetOffset.y, targetOffset.z);
      playYaw += (THREE.MathUtils.clamp(yaw, -.22, .22) - playYaw) * blend;
      playPitch += (THREE.MathUtils.clamp(pitch, -.08, .28) - playPitch) * blend;
    }
    // A glance every 11 seconds, with a quiet hold and a slow return. The head
    // spends most of idle resting instead of continuously rocking like a toy.
    const phase = ((time % 11) + 11) % 11;
    const glance = smooth(6.7, 7.6, phase) * (1 - smooth(8.7, 10.1, phase));
    const side = Math.floor(time / 11) % 2 ? -1 : 1;
    const touch = response.pet + response.ear + response.chest + response.back;
    const quiet = (1 - response.eat) * (1 - response.play);
    const wary = response.nose + response.paw + response.tail;
    const settle = .65 + .35 * contactSettle;
    neck.rotation.set(
      (dip - .025 * smooth(.65, 1, mealAge) * (.5 + .5 * Math.cos(mealAge * 5.3))) * response.eat
        + (.032 * response.pet - .070 * response.chest - .075 * response.nose + .08 * response.paw) * quiet
        + playPitch * response.play - .038 * seekWeight,
      (.065 * glance * side * (1 - Math.min(touch + wary, 1)) + leanSide * settle * (.075 * response.ear + .11 * response.back)
        - leanSide * (.09 * response.nose + .08 * response.tail)) * quiet + playYaw * response.play
        + .080 * seekSide * seekWeight,
      (.055 * leanSide * response.pet + .10 * leanSide * response.ear + .015 * response.back) * quiet,
    );
    // Breathing only expands the rib cage; leg and paw vertices have zero weight.
    chest.scale.set(1 + Math.sin(time * 1.65) * .004, 1, 1);
    const burst = wagAge % 3.2;
    const gentle = 1 - smooth(.28, .65, speed);
    const wagTarget = Math.min(touch, 1) * quiet * (1 - Math.min(wary * 3, 1))
      * smooth(.8, 2.1, contactAge) * gentle;
    wagDrive += (wagTarget - wagDrive) * (1 - Math.exp(-seconds * (wagTarget > wagDrive ? 2.4 : 4.5)));
    const wagEnvelope = wagDrive * smooth(0, .18, burst) * (1 - smooth(1.7, 2.45, burst));
    tail.rotation.set(-.07 * response.tail, Math.sin(wagAge * 5.4) * .14 * wagEnvelope,
      Math.sin(wagAge * 5.4 + .4) * .015 * wagEnvelope);
    object.updateMatrixWorld(true);
    coat.coatPoint.value.copy(coatAnchor); coatBone.localToWorld(coat.coatPoint.value); object.worldToLocal(coat.coatPoint.value);
  }
  update(0, 0);
  const groundShade = makeGroundShade();
  return {
    object, groundShade, bowlPosition, update,
    displayName: '小狗',
    supportedActions: ['idle', 'pet', 'ear', 'chest', 'back', 'nose', 'paw', 'tail', 'eat', 'play'],
    getPlayTarget,
    getPlayPivot: () => neck.getWorldPosition(new THREE.Vector3()),
    getMuzzlePosition: () => muzzle.getWorldPosition(new THREE.Vector3()),
    getFacePosition: () => face.getWorldPosition(new THREE.Vector3()),
    classifyTouch(p) {
      if (p.y < .23) return 'paw';
      regionPoint.copy(p); object.localToWorld(regionPoint); neck.worldToLocal(regionPoint);
      regionPoint.sub(muzzle.position);
      if ((regionPoint.x / .026) ** 2 + (regionPoint.y / .019) ** 2 + (regionPoint.z / .022) ** 2 < 1) return 'nose';
      regionPoint.copy(p); object.localToWorld(regionPoint); tail.worldToLocal(regionPoint); regionPoint.add(tail.position);
      if (regionPoint.z < -.405 && regionPoint.y < .42 && regionPoint.x < -.115) {
        for (let i = 1; i < tailSegments.length; i++) {
          tailLine.set(tailSegments[i - 1], tailSegments[i]);
          tailLine.closestPointToPoint(regionPoint, true, tailClosest);
          if (regionPoint.distanceToSquared(tailClosest) < .043 ** 2) return 'tail';
        }
      }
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
