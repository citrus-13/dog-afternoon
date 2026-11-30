import * as THREE from 'three';
import { dogRig } from './motion-rig.js?v=grounded-care-30.1';

// Rana is the asset id; 哈娜 is the family name. This is a shallow photographic
// relief of this individual, not a reconstruction of her unseen back. Keep the
// camera within 12 degrees of +Z. Photo UVs use the image's top-left origin.
const RIG = dogRig.sheepdog;
const WIDTH = 1.72, HEIGHT = WIDTH / 2, FLOOR_V = .869;
const COLS = 320, ROWS = 160, ALPHA = .48;
const clamp = (x, a = 0, b = 1) => THREE.MathUtils.clamp(x, a, b);
const smooth = (a, b, x) => THREE.MathUtils.smoothstep(x, a, b);
const finite = p => p && [p.x, p.y, p.z].every(Number.isFinite);
const ellipse = (u, v, r) => ((u - r[0]) / r[2]) ** 2 + ((v - r[1]) / r[3]) ** 2;
const mound = (u, v, r) => Math.exp(-ellipse(u, v, r) * 1.65);
const inside = (u, v, r) => ellipse(u, v, r) <= 1;

function zoneAt(u, v) {
  if (inside(u, v, RIG.touch.nose)) return 'nose';
  if (RIG.paws.some(p => inside(u, v, p))) return 'paw';
  // The ellipse alone extends over the rump: retain the measured tail root.
  if (u > .785 && inside(u, v, RIG.touch.tail)) return 'tail';
  if (inside(u, v, RIG.ear) || inside(u, v, RIG.secondEar)) return 'ear';
  if (inside(u, v, RIG.touch.chest)) return 'chest';
  return u < .38 ? 'pet' : 'back';
}

function makeGroundShade(contacts) {
  const canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 256;
  const ctx = canvas.getContext('2d');
  function patch(x, z, rx, rz, opacity) {
    ctx.save(); ctx.translate((x / 2 + .5) * 512, (z / 1.6 + .5) * 256);
    ctx.scale(rx / 2 * 512, rz / 1.6 * 256);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, `rgba(27,24,20,${opacity})`);
    g.addColorStop(.4, `rgba(27,24,20,${opacity * .6})`); g.addColorStop(1, 'rgba(27,24,20,0)');
    ctx.fillStyle = g; ctx.fillRect(-1, -1, 2, 2); ctx.restore();
  }
  patch(-.10, -.16, .69, .29, .10);
  // Follow the measured lower contour, not an ellipse forward of the dog.
  // Closely spaced soft patches give each grounded fur edge its own occlusion.
  for (const point of contacts) patch(point.x, point.z, .047, .055, .23);
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 1.6), new THREE.MeshBasicMaterial({
    map: texture, transparent: true, depthWrite: false, toneMapped: false,
  }));
  mesh.name = 'HanaGroundContact'; mesh.rotation.x = -Math.PI / 2; mesh.position.y = .002;
  mesh.renderOrder = 1;
  return mesh;
}

export async function createRoomHana() {
  const texture = await new THREE.TextureLoader().loadAsync(new URL('./assets/rana.webp', import.meta.url).href);
  texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 8;
  const canvas = document.createElement('canvas');
  canvas.width = texture.image.width; canvas.height = texture.image.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(texture.image, 0, 0);
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  const iw = canvas.width, ih = canvas.height;
  function alphaAt(u, v) {
    if (u < 0 || u > 1 || v < 0 || v > 1) return 0;
    return pixels[(Math.min(ih - 1, Math.floor(v * ih)) * iw + Math.min(iw - 1, Math.floor(u * iw))) * 4 + 3] / 255;
  }
  // Keep only the connected animal, so alpha specks around the source cutout
  // cannot become floating fur or clickable islands. Every vertex is inside it.
  const stride = COLS + 1, count = stride * (ROWS + 1);
  const valid = new Uint8Array(count), connected = new Uint8Array(count);
  const distance = new Float32Array(count), ids = new Int32Array(count).fill(-1);
  for (let y = 0; y <= ROWS; y++) for (let x = 0; x <= COLS; x++) {
    const i = y * stride + x; valid[i] = alphaAt(x / COLS, y / ROWS) >= ALPHA ? 1 : 0;
  }
  const queue = new Int32Array(count);
  let start = Math.round(ROWS * .5) * stride + Math.round(COLS * .55), read = 0, end = 1;
  if (!valid[start]) throw new Error('Hana photograph has no opaque torso');
  queue[0] = start; connected[start] = 1;
  while (read < end) {
    const i = queue[read++], x = i % stride;
    for (const n of [x > 0 ? i - 1 : -1, x < COLS ? i + 1 : -1, i - stride, i + stride]) {
      if (n >= 0 && n < count && valid[n] && !connected[n]) { connected[n] = 1; queue[end++] = n; }
    }
  }
  const bottom = new Float32Array(stride);
  for (let x = 0; x <= COLS; x++) for (let y = ROWS; y >= 0; y--) {
    if (connected[y * stride + x]) { bottom[x] = y / ROWS; break; }
  }
  function bottomAt(u) {
    const x = clamp(u * COLS, 0, COLS - .001), i = Math.floor(x);
    return THREE.MathUtils.lerp(bottom[i], bottom[i + 1], x - i);
  }
  // Chamfer distance makes the volume taper to millimetres at the alpha edge.
  for (let i = 0; i < count; i++) distance[i] = connected[i] ? 1000 : 0;
  for (let y = 1; y < ROWS; y++) for (let x = 1; x < COLS; x++) {
    const i = y * stride + x;
    distance[i] = Math.min(distance[i], distance[i - 1] + 1, distance[i - stride] + 1);
  }
  for (let y = ROWS - 1; y > 0; y--) for (let x = COLS - 1; x > 0; x--) {
    const i = y * stride + x;
    distance[i] = Math.min(distance[i], distance[i + 1] + 1, distance[i + stride] + 1);
  }
  function relief(u, v) {
    const x = clamp(u * COLS, 0, COLS - .001), y = clamp(v * ROWS, 0, ROWS - .001);
    const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, i = iy * stride + ix;
    const d = THREE.MathUtils.lerp(THREE.MathUtils.lerp(distance[i], distance[i + 1], fx),
      THREE.MathUtils.lerp(distance[i + stride], distance[i + stride + 1], fx), fy);
    const edge = smooth(0, 5, d);
    // Skull, low muzzle, two front paws, rib cage and haunch have separate
    // rounded volumes. Never use texture brightness as anatomy/depth.
    const skull = .165 * mound(u, v, [.225, .48, .235, .31]);
    const muzzle = .185 * mound(u, v, [.270, .698, .105, .15]);
    const ribs = .135 * mound(u, v, [.54, .49, .24, .26]);
    const haunch = .15 * mound(u, v, [.70, .56, .18, .27]);
    const paws = Math.max(...RIG.paws.map(r => .15 * mound(u, v, [r[0], r[1], r[2] * 1.8, r[3] * 1.8])));
    const tail = .034 * mound(u, v, [.88, .445, .13, .065]);
    return .012 + edge * Math.max(skull + muzzle, ribs, haunch, paws, tail);
  }
  function basePoint(u, v, out = new THREE.Vector3()) {
    const edgeV = bottomAt(u), isBody = 1 - smooth(.80, .825, u);
    // Preserve the photographed paw/haunch contour in the prescribed frontal
    // view. Lower coat follows its viewing ray down to the physical floor,
    // rather than flattening the outline vertically in the image plane.
    const startV = THREE.MathUtils.lerp(.755, .58, smooth(.34, .48, u));
    const roll = smooth(startV, Math.max(startV + .01, edgeV), v) * isBody;
    const lower = Math.max(0, (FLOOR_V - edgeV) * HEIGHT - .005) * roll;
    const x = (u - .5) * WIDTH, y = Math.max(.005, (FLOOR_V - v) * HEIGHT), z = relief(u, v);
    const rayStep = lower / Math.max(.15, .83 - y);
    // Nominal camera (.06,.83,2.55): the front paws stay forward, while the
    // higher photographed abdomen/haunch edge naturally projects farther back.
    return out.set(x + (x - .06) * rayStep, Math.max(.005, y - lower), z + (z - 2.55) * rayStep);
  }
  function weightsAt(u, v) {
    const paw = Math.max(...RIG.paws.map(r => 1 - smooth(.6, 1.5, ellipse(u, v, r))));
    const anchored = (1 - smooth(.77, .845, v)) * (1 - paw);
    const head = (1 - smooth(.34, .475, u)) * anchored;
    const tail = smooth(.765, .855, u) * (1 - smooth(.51, .57, v));
    const ear = Math.max(mound(u, v, RIG.ear), mound(u, v, RIG.secondEar)) * anchored;
    const torso = smooth(.35, .48, u) * (1 - smooth(.72, .82, u)) * anchored;
    return [head, tail, ear, torso];
  }
  const position = [], uv = [], rest = [], weights = [], indices = [];
  const p = new THREE.Vector3();
  for (let y = 0; y <= ROWS; y++) for (let x = 0; x <= COLS; x++) {
    const i = y * stride + x;
    if (!connected[i]) continue;
    const u = x / COLS, v = y / ROWS; basePoint(u, v, p);
    ids[i] = position.length / 3; position.push(p.x, p.y, p.z); rest.push(p.x, p.y, p.z);
    uv.push(u, 1 - v); weights.push(...weightsAt(u, v));
  }
  function triangle(a, b, c) {
    if (ids[a] < 0 || ids[b] < 0 || ids[c] < 0) return;
    // Check edges and centre too: triangles cannot bridge an alpha notch.
    const samples = [[a, b], [a, c], [b, c], [a, b, c]];
    if (samples.some(s => alphaAt(s.reduce((n, i) => n + i % stride, 0) / s.length / COLS,
      s.reduce((n, i) => n + Math.floor(i / stride), 0) / s.length / ROWS) < ALPHA)) return;
    indices.push(ids[a], ids[b], ids[c]);
  }
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const i = y * stride + x; triangle(i, i + stride, i + 1); triangle(i + 1, i + stride, i + stride + 1);
  }
  const geometry = new THREE.BufferGeometry();
  const positions = new THREE.Float32BufferAttribute(position, 3); positions.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('position', positions); geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices); geometry.computeVertexNormals(); geometry.computeBoundingSphere();
  // The source already contains directional daylight and fine coat shading.
  // Re-lighting that photograph with HDR/ACES burns the white and gray fur.
  const material = new THREE.MeshBasicMaterial({ map: texture, alphaTest: ALPHA,
    side: THREE.DoubleSide, toneMapped: false });
  const surface = new THREE.Mesh(geometry, material); surface.name = 'HanaPhotographicRelief';
  surface.castShadow = true; surface.frustumCulled = false;
  const object = new THREE.Group(); object.name = 'RoomHana'; object.add(surface);
  const groundContacts = [];
  for (let x = 12; x <= COLS * .80; x += 5) {
    if (bottom[x] > .7) {
      const point = basePoint(x / COLS, bottom[x]);
      groundContacts.push(point);
    }
  }
  const groundShade = makeGroundShade(groundContacts);
  const nativeRaycast = surface.raycast.bind(surface), lastHit = new THREE.Vector3();
  let hitUV = null;
  surface.raycast = (raycaster, hits) => {
    const candidates = []; nativeRaycast(raycaster, candidates);
    for (const hit of candidates) {
      if (!hit.uv || alphaAt(hit.uv.x, 1 - hit.uv.y) < ALPHA) continue;
      hits.push(hit);
    }
    candidates.sort((a, b) => a.distance - b.distance);
    const first = candidates.find(hit => hit.uv && alphaAt(hit.uv.x, 1 - hit.uv.y) >= ALPHA);
    if (first) { lastHit.copy(first.point); object.worldToLocal(lastHit); hitUV = [first.uv.x, 1 - first.uv.y]; }
  };

  const pivot = basePoint(.355, .54), tailPivot = basePoint(.775, .443);
  const noseUV = RIG.touch.nose.slice(0, 2), faceUV = [.233, .514];
  const noseRest = basePoint(...noseUV), noseWeights = weightsAt(...noseUV);
  const offset = new THREE.Vector3(), rotated = new THREE.Vector3(), localTarget = new THREE.Vector3();
  const headMove = new THREE.Vector3(), headEuler = new THREE.Euler(), headRotation = new THREE.Quaternion();
  const playOffset = new THREE.Vector3();
  const contactPoint = new THREE.Vector3(0, -10, 0);
  const response = Object.fromEntries(['pet', 'ear', 'chest', 'back', 'nose', 'paw', 'tail', 'eat', 'play'].map(k => [k, 0]));
  let pressure = 0, wag = 0, wagDrive = 0, breath = 0, earTurn = 0, touchTime = 0;
  let gentleTime = 0, seekTime = -1, wasTouching = false, touchSide = 0;
  const pose = { time: 0, headYaw: 0, headRoll: 0, headPitch: 0, seeking: 0 };
  // Match yard-bowl's unraised food surface, so its rubber foot stays on floor.
  const bowlLocal = noseRest.clone().add(new THREE.Vector3(0, .052 - noseRest.y, .078));
  function deform(x, y, z, u, v, w, out) {
    out.set(x, y, z);
    offset.set(x, y, z).sub(pivot); rotated.copy(offset).applyQuaternion(headRotation).sub(offset).add(headMove);
    out.addScaledVector(rotated, w[0]);
    const tx = x - tailPivot.x;
    out.y += Math.sin(tx * 4) * wag * .026 * w[1];
    out.z += Math.sin(tx * 3.2) * wag * .036 * w[1];
    out.y += earTurn * w[2] * .008;
    out.z += breath * w[3];
    // Only the fingertip footprint compresses. Feet and the hard nose retain
    // their position; there is no travelling wave or whole-photo shear.
    if (pressure > .0001 && v < .79 && zoneAt(u, v) !== 'nose') {
      const d2 = out.distanceToSquared(contactPoint), radius = .034;
      if (d2 < radius * radius) out.z -= .0032 * pressure * (1 - d2 / (radius * radius)) ** 2;
    }
    return out;
  }
  function surfacePoint(u, v, world = false) {
    const out = basePoint(u, v); deform(out.x, out.y, out.z, u, v, weightsAt(u, v), out);
    if (world) { object.updateWorldMatrix(true, false); object.localToWorld(out); }
    return out;
  }
  const w = [0, 0, 0, 0];
  function update(dt, elapsed, action = 'idle', contact = null) {
    const step = clamp(Number.isFinite(dt) ? dt : 0, 0, .08), time = Number.isFinite(elapsed) ? elapsed : 0;
    const amount = contact?.strength == null ? .6 : clamp(Number(contact.strength) || 0);
    const speed = clamp(Number(contact?.speed) || 0, 0, 2);
    const touching = ['pet', 'ear', 'chest', 'back', 'nose', 'paw', 'tail'].includes(action) && finite(contact?.point) && contact.holding !== false;
    const blend = 1 - Math.exp(-step * 4.3);
    for (const k of Object.keys(response)) response[k] += ((k === action ? (k === 'eat' || k === 'play' ? 1 : amount) : 0) - response[k]) * blend;
    if (touching) {
      contactPoint.copy(contact.point); touchSide = clamp((contact.point.x - noseRest.x) / .2, -1, 1); touchTime += step;
      const soft = ['pet', 'ear', 'back', 'chest'].includes(action) && amount >= .12 && amount <= .75 && speed >= .02 && speed <= .24;
      gentleTime = soft ? gentleTime + step : 0; seekTime = -1;
    } else {
      if (wasTouching && gentleTime > 2 && action === 'idle') seekTime = 0;
      gentleTime = 0; touchTime = 0;
      if (seekTime >= 0) { seekTime += step; if (seekTime > 2 || action !== 'idle') seekTime = -1; }
    }
    wasTouching = touching;
    const seek = seekTime < 0 ? 0 : smooth(.25, .75, seekTime) * (1 - smooth(1.05, 1.9, seekTime));
    const quiet = (1 - response.eat) * (1 - response.play);
    const comfy = response.pet + response.ear + response.back + response.chest;
    const wary = response.nose + response.paw + response.tail;
    const phase = ((time % 14) + 14) % 14;
    const glance = smooth(9, 10.1, phase) * (1 - smooth(11.1, 12.8, phase)) * (Math.floor(time / 14) % 2 ? -1 : 1);
    pose.time = time; pose.seeking = seek;
    pose.headYaw = quiet * (.022 * glance * (1 - clamp(comfy + wary)) + touchSide * (.038 * response.ear + .028 * response.back - .035 * wary) + .038 * seek * touchSide);
    pose.headRoll = quiet * touchSide * (.025 * response.pet + .035 * response.ear);
    pose.headPitch = quiet * (-.018 * response.chest - .025 * response.nose - .025 * seek);
    headEuler.set(pose.headPitch, pose.headYaw, pose.headRoll); headRotation.setFromEuler(headEuler);
    headMove.set(0, .006 * seek, 0);
    if (response.eat > .0001) {
      // The exact nose point reaches the low dish, without moving front paws.
      headMove.addScaledVector(localTarget.copy(bowlLocal).sub(noseRest), response.eat / noseWeights[0]);
      headMove.y += Math.sin(time * 4.8) * .002 * response.eat;
    }
    if (action === 'play' && finite(contact?.target)) {
      object.updateWorldMatrix(true, false); localTarget.copy(contact.target); object.worldToLocal(localTarget);
      localTarget.sub(noseRest); localTarget.z -= .047;
      localTarget.set(clamp(localTarget.x, -.10, .10), clamp(localTarget.y, -.02, .085), clamp(localTarget.z, -.015, .11));
      // The toy centre remains one radius in front of the actual nose surface.
      playOffset.lerp(localTarget, 1 - Math.exp(-step * 3.2));
    }
    headMove.addScaledVector(playOffset, response.play / noseWeights[0]);
    const press = touching && !['nose', 'paw', 'tail'].includes(action) ? amount : 0;
    pressure += (press - pressure) * (1 - Math.exp(-step * (touching ? 20 : 13)));
    breath = Math.sin(time * 1.65) * .0014;
    earTurn = Math.sin(time * 1.4) * response.ear * quiet;
    const wagTarget = clamp(comfy) * quiet * (1 - clamp(wary * 3)) * smooth(.7, 1.8, touchTime) * (1 - smooth(.28, .65, speed));
    wagDrive += (wagTarget - wagDrive) * (1 - Math.exp(-step * (wagTarget > wagDrive ? 2 : 5)));
    const burst = time % 3.4;
    wag = Math.sin(time * 4.6) * wagDrive * smooth(0, .25, burst) * (1 - smooth(1.6, 2.5, burst));
    for (let i = 0; i < positions.count; i++) {
      const j = i * 3, k = i * 4; for (let n = 0; n < 4; n++) w[n] = weights[k + n];
      deform(rest[j], rest[j + 1], rest[j + 2], uv[i * 2], 1 - uv[i * 2 + 1], w, p);
      positions.setXYZ(i, p.x, p.y, p.z);
    }
    positions.needsUpdate = true;
    // Raycaster broad-phase bounds must follow the actual animated surface.
    geometry.computeBoundingSphere(); geometry.computeBoundingBox(); object.updateMatrixWorld(true);
  }
  update(0, 0);
  return {
    object, groundShade, surface, update, displayName: '哈娜',
    supportedActions: ['idle', 'pet', 'ear', 'chest', 'back', 'nose', 'paw', 'tail', 'eat', 'play'],
    get bowlPosition() { object.updateWorldMatrix(true, false); return object.localToWorld(bowlLocal.clone()); },
    getMuzzlePosition: () => surfacePoint(...noseUV, true),
    getFacePosition: () => surfacePoint(...faceUV, true),
    getPlayPivot: () => object.localToWorld(pivot.clone()),
    getPlayTarget(u = 0, v = 0) {
      const target = noseRest.clone().add(new THREE.Vector3(clamp(u, -1, 1) * .085, .04 - clamp(v, -1, 1) * .035, .075));
      object.updateWorldMatrix(true, false); return object.localToWorld(target);
    },
    classifyTouch(point) {
      if (hitUV && point.distanceToSquared(lastHit) < .000001) return zoneAt(...hitUV);
      // Non-pointer callers still classify on the current animated surface.
      let nearest = 0, best = Infinity;
      for (let i = 0; i < positions.count; i++) {
        p.fromBufferAttribute(positions, i); const d = p.distanceToSquared(point);
        if (d < best) { best = d; nearest = i; }
      }
      return zoneAt(uv[nearest * 2], 1 - uv[nearest * 2 + 1]);
    },
    getSurfacePosition: (u, v) => surfacePoint(u, v, true),
    metrics: { photo: 'assets/rana.webp', sourceWidth: iw, sourceHeight: ih, vertices: positions.count,
      triangles: indices.length / 3, alphaThreshold: ALPHA, width: WIDTH, noseUV, faceUV,
      pawsUV: RIG.paws.map(r => r.slice(0, 2)), tailUV: RIG.touch.tail.slice(0, 2), pose,
      groundContacts: groundContacts.map(p => p.toArray()),
      representation: 'individual photo-textured anatomical relief',
      camera: { fullTarget: [0, .29, .10], fullDirection: [.025, .22, 1], nearDirection: [.025, .15, 1],
        maxAzimuth: .20, minPolar: 1.29, maxPolar: Math.PI * .49, fullDistance: 2.55, nearDistance: 1.04 } },
    dispose() {
      geometry.dispose(); material.dispose(); texture.dispose();
      groundShade.geometry.dispose(); groundShade.material.map.dispose(); groundShade.material.dispose();
      object.removeFromParent(); groundShade.removeFromParent();
    },
  };
}
