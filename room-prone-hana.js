import * as THREE from 'three';
import { createHanaProneBody } from './hana-prone-body.js?v=hana-face-2';
import { createHanaRest } from './hana-rest.js?v=rest-1';

const ZONES = ['pet', 'ear', 'cheek', 'chin', 'nose', 'chest', 'back', 'paw', 'tail'];
const clamp = (x, a = 0, b = 1) => THREE.MathUtils.clamp(x, a, b);
const smooth = (a, b, x) => THREE.MathUtils.smoothstep(x, a, b);
const finite = p => p && [p.x, p.y, p.z].every(Number.isFinite);
const ease = (x, target, rate, dt) => x + (target - x) * (1 - Math.exp(-rate * dt));
function vector(value, fallback = [0, 0, 0]) {
  if (value?.isVector3) return value.clone();
  if (Array.isArray(value)) return new THREE.Vector3(...value);
  if (finite(value)) return new THREE.Vector3(value.x, value.y, value.z);
  return new THREE.Vector3(...fallback);
}
function radial(p, center, radii) {
  return ((p.x - center.x) / radii[0]) ** 2 + ((p.y - center.y) / radii[1]) ** 2 + ((p.z - center.z) / radii[2]) ** 2;
}
function shadeFor(bounds, rest) {
  // Project low fur onto the rug. This puts the darkest contact exactly beneath
  // the planted toes and belly, including the space between the two forepaws.
  const width = bounds.max.x - bounds.min.x + .26;
  const depth = bounds.max.z - bounds.min.z + .26;
  const center = bounds.getCenter(new THREE.Vector3());
  const size = 160, contact = new Float32Array(size * size);
  for (let i = 0; i < rest.count; i++) {
    const height = rest.getY(i) - bounds.min.y;
    if (height >= .09) continue;
    const x = Math.round(((rest.getX(i) - center.x) / width + .5) * (size - 1));
    const y = Math.round((.5 - (rest.getZ(i) - center.z) / depth) * (size - 1));
    const darkness = .64 * (1 - height / .09) ** 2;
    for (let row = y - 1; row <= y + 1; row++) {
      for (let col = x - 1; col <= x + 1; col++) {
        const cell = row * size + col;
        contact[cell] = Math.max(contact[cell], darkness);
      }
    }
  }
  function blur(source, stride) {
    const result = new Float32Array(source.length);
    for (let row = 4; row < size - 4; row++) {
      for (let col = 4; col < size - 4; col++) {
        const i = row * size + col;
        result[i] = (6 * source[i] + 4 * (source[i-stride] + source[i+stride])
          + source[i-2*stride] + source[i+2*stride]) / 16;
      }
    }
    return result;
  }
  const shade = blur(blur(contact, 2), 2 * size);
  const pixels = new Uint8Array(size * size * 4);
  for (let i = 0; i < shade.length; i++) {
    const j = i * 4;
    pixels[j] = 45; pixels[j+1] = 33; pixels[j+2] = 26;
    pixels[j+3] = Math.round(255 * shade[i]);
  }
  const map = new THREE.DataTexture(pixels, size, size);
  map.minFilter = map.magFilter = THREE.LinearFilter;
  map.colorSpace = THREE.SRGBColorSpace;
  map.needsUpdate = true;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, depth),
    new THREE.MeshBasicMaterial({ map, transparent:true, depthWrite:false, toneMapped:false }));
  const raised = { value:new THREE.Vector2() };
  mesh.material.onBeforeCompile = shader => {
    shader.uniforms.pawsRaised = raised;
    shader.fragmentShader = 'uniform vec2 pawsRaised;\n' + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
      vec2 uv = vMapUv;
      vec2 floorXZ = (uv - .5) * vec2(${width}, -${depth}) + vec2(${center.x}, ${center.z});
      float weight = smoothstep(.19,.35,floorXZ.y) * (1.-smoothstep(.046,.13,abs(abs(floorXZ.x)-.108)));
      float height = weight * (floorXZ.x < 0. ? pawsRaised.x : pawsRaised.y);
      vec2 radius = vec2(.021 / ${width}, .025 / ${depth}) * height;
      vec4 shade = texture2D(map, uv);
      float spill = .25 * (texture2D(map,uv+radius).a + texture2D(map,uv-radius).a
        + texture2D(map,uv+vec2(radius.x,-radius.y)).a + texture2D(map,uv-vec2(radius.x,-radius.y)).a);
      shade.a = mix(shade.a, spill*.44, height);
      diffuseColor *= shade;
    `);
  };
  mesh.userData.raised = raised.value;
  mesh.name = 'HanaProneGroundContact';
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(center.x, .0003, center.z);
  return mesh;
}

// The body shader projects the multi-view coat from immutable restPosition.
// This module owns only articulated geometry; the source photo and face remain
// attached to the same vertices as the head moves, with no animated UV warp.
export async function createRoomProneHana() {
  const body = await createHanaProneBody();
  const { object, surface } = body;
  if (!surface?.geometry?.attributes?.position) throw new Error('Prone Hana requires an editable unified surface');
  const geometry = surface.geometry, positions = geometry.attributes.position;
  const bind = geometry.getAttribute('restPosition') || positions.clone();
  if (!geometry.getAttribute('restPosition')) geometry.setAttribute('restPosition', bind);
  const normals = geometry.attributes.normal;
  const bindNormals = geometry.getAttribute('restNormal') || normals?.clone();
  if (bindNormals && !geometry.getAttribute('restNormal')) geometry.setAttribute('restNormal', bindNormals);
  positions.setUsage(THREE.DynamicDrawUsage); normals?.setUsage(THREE.DynamicDrawUsage);
  geometry.computeBoundingBox();
  const initialBounds = geometry.boundingBox.clone();
  const source = body.landmarks || {};
  const noseRest = vector(source.nose), pivot = vector(source.headPivot);
  const eyes = (Array.isArray(source.eyes) ? source.eyes : [source.leftEye, source.rightEye]).filter(Boolean).map(p => vector(p));
  const landmarkProbes = [];
  object.updateMatrixWorld(true);
  const landmarkRay = new THREE.Raycaster();
  function snapFrontalLandmark(p, name) {
    const supplied = p.clone();
    const origin = object.localToWorld(new THREE.Vector3(p.x, p.y, initialBounds.max.z + .15));
    const forward = new THREE.Vector3(0, 0, -1).transformDirection(object.matrixWorld);
    landmarkRay.set(origin, forward);
    const hit = landmarkRay.intersectObject(surface, false)[0];
    if (!hit) throw new Error(`Prone Hana ${name} has no corresponding surface`);
    const measured = object.worldToLocal(hit.point.clone());
    if (measured.distanceTo(supplied) > .065) throw new Error(`Prone Hana ${name} needs landmark recalibration`);
    p.copy(measured); landmarkProbes.push({ name, supplied: supplied.toArray(), measured: measured.toArray() });
  }
  snapFrontalLandmark(noseRest, 'nose');
  eyes.forEach((p, i) => snapFrontalLandmark(p, `eye${i}`));
  const ears = [vector(source.leftEar), vector(source.rightEar)];
  const feet = (source.paws || []).map(p => vector(p));
  const toes = feet.slice(0, 2).map(p => {
    const toe = new THREE.Vector3(p.x, .041, initialBounds.max.z);
    // Measure the toe at ball-centre height, on the same surface the ball hits.
    snapFrontalLandmark(toe, 'toe');
    return toe;
  });
  const tailBase = vector(source.tailBase), tailTip = vector(source.tailTip);
  const pawCeiling = Math.max(.055, ...feet.map(p => p.y + .045));
  const browHeight = eyes.length ? Math.min(...eyes.map(p => p.y))-.016 : noseRest.y+.064;
  const tailAxis = tailTip.clone().sub(tailBase), tailLength = Math.max(.1, tailAxis.length()); tailAxis.normalize();
  const line = new THREE.Line3(tailBase, tailTip), closest = new THREE.Vector3();
  const groundShade = shadeFor(initialBounds, bind);
  const attrWeights = geometry.getAttribute('hanaWeights');
  const weights = new Float32Array(positions.count * 5), vertexZones = new Array(positions.count);
  const torsoWeights = new Float32Array(positions.count), tailAxial = new Float32Array(positions.count), tailArch = new Float32Array(positions.count);
  const point = new THREE.Vector3(), normal = new THREE.Vector3(), delta = new THREE.Vector3(), turned = new THREE.Vector3();
  const headQ = new THREE.Quaternion(), earQ = [new THREE.Quaternion(), new THREE.Quaternion()];
  const wrists = feet.slice(0, 2).map(p => new THREE.Vector3(p.x, .064, .185));
  const pawAngles = [0, 0], pawReaches = [0, 0], pawSin = [0, 0], pawCos = [1, 1];
  const forelegWeights = new Float32Array(positions.count);
  function forelegAt(p) {
    const wrist = wrists[p.x < 0 ? 0 : 1];
    return smooth(.15, .32, p.z) * (1 - smooth(.068, .135, p.y))
      * (1 - smooth(.054, .112, Math.abs(p.x - wrist.x))) * smooth(.004, .052, Math.abs(p.x));
  }
  const euler = new THREE.Euler(0, 0, 0, 'YXZ'), headMove = new THREE.Vector3();
  const contactPoint = new THREE.Vector3(0, -20, 0), direction = new THREE.Vector3();
  let pressure = 0, travel = 0, breath = 0, breathPhase = 0, backWave = 0, tailAngle = 0, tailLag = 0;
  function zoneAt(p) {
    // The small leather patch ends where the white muzzle begins.
    if (p.z > noseRest.z-.042 && radial(p, noseRest, [.040, .028, .038]) < 1) return 'nose';
    if (feet.some(f => radial(p, f, [.085, .065, .135]) < 1)) return 'paw';
    line.closestPointToPoint(p, true, closest);
    if (p.clone().sub(tailBase).dot(tailAxis) > .035 && p.distanceToSquared(closest) < .085 ** 2) return 'tail';
    if (ears.some(e => radial(p, e, [.073, .095, .075]) < 1)) return 'ear';
    if (p.z > pivot.z-.025 && p.y > pawCeiling) {
      if (p.y >= browHeight) return 'pet';
      // The underside of the jaw leads into the chest ruff. Both sit
      // below the eyes, even when Hana lifts her head over the finger.
      if (p.y < noseRest.y-.037) {
        if (p.z <= pivot.z+.085 || p.y <= pawCeiling+.018) return 'chest';
        return Math.abs(p.x)<.083 ? 'chin' : 'cheek';
      }
      return p.z > pivot.z+.045 ? 'cheek' : 'chest';
    }
    return p.z > pivot.z - .15 ? 'chest' : 'back';
  }
  function weightsAt(p) {
    const paw = Math.max(0, ...feet.map(f => 1 - smooth(.50, 1.5, radial(p, f, [.087, .055, .14]))));
    // Skull and muzzle are rigid above the front-paw layer. The only blended
    // head deformation lies behind the skull at the neck and under the ruff.
    const head = smooth(pivot.z - .13, pivot.z + .005, p.z) * smooth(pawCeiling - .025, pawCeiling + .025, p.y) * (1 - paw);
    const left = (1 - smooth(.25, 1.5, radial(p, ears[0], [.068, .092, .074]))) * head;
    const right = (1 - smooth(.25, 1.5, radial(p, ears[1], [.068, .092, .074]))) * head;
    line.closestPointToPoint(p, true, closest);
    const along = p.clone().sub(tailBase).dot(tailAxis) / tailLength;
    const tail = smooth(0, .30, along) * (1 - smooth(.065, .12, p.distanceTo(closest)));
    return [head, left, right, tail, paw];
  }
  for (let i = 0; i < positions.count; i++) {
    point.fromBufferAttribute(bind, i); vertexZones[i] = zoneAt(point);
    const w = vertexZones[i] === 'paw' ? [0, 0, 0, 0, 1] : weightsAt(point);
    for (let j = 0; j < 5; j++) weights[i * 5 + j] = attrWeights && j < attrWeights.itemSize ? attrWeights.array[i * attrWeights.itemSize + j] : w[j];
    const at = i * 5;
    forelegWeights[i] = forelegAt(point);
    torsoWeights[i] = (1 - weights[at]) * (1 - weights[at + 3]) * (1 - weights[at + 4]) * smooth(.055, .14, point.y);
    tailAxial[i] = clamp(delta.copy(point).sub(tailBase).dot(tailAxis) / tailLength);
    tailArch[i] = Math.sin(tailAxial[i] * Math.PI);
  }
  const noseWeights = weightsAt(noseRest);
  // Refuse to quietly stretch the photographed face. The measured nose must
  // lie wholly within the rigid skull region for reach probes to be meaningful.
  if (noseWeights[0] < .98) throw new Error('Prone Hana nose falls outside the rigid-head region');
  function deform(restPoint, w, out, outNormal = null, restN = null, cachedZone = null, vertex = -1) {
    out.copy(restPoint);
    // Ear twitches operate in the head's bind space, then travel with the skull.
    for (let i = 0; i < 2; i++) if (w[i + 1] > .0001) {
      delta.copy(restPoint).sub(ears[i]); turned.copy(delta).applyQuaternion(earQ[i]).sub(delta);
      out.addScaledVector(turned, w[i + 1]);
    }
    if (w[0] > .0001) {
      delta.copy(out).sub(pivot); turned.copy(delta).applyQuaternion(headQ).sub(delta).add(headMove);
      out.addScaledVector(turned, w[0]);
    }
    if (w[3] > .0001 && (tailAngle !== 0 || tailLag !== 0)) {
      const axial = vertex >= 0 ? tailAxial[vertex] : clamp(delta.copy(restPoint).sub(tailBase).dot(tailAxis) / tailLength);
      const a = tailAngle + tailLag * axial;
      const sin = Math.sin(a), cos = Math.cos(a);
      delta.copy(restPoint).sub(tailBase); turned.set((cos - 1) * delta.x + sin * delta.z, 0, -sin * delta.x + (cos - 1) * delta.z);
      out.addScaledVector(turned, w[3]);
      out.y += .015 * (vertex >= 0 ? tailArch[vertex] : Math.sin(axial * Math.PI)) * Math.abs(tailAngle) * w[3];
    }
    const torso = vertex >= 0 ? torsoWeights[vertex] : (1 - w[0]) * (1 - w[3]) * (1 - w[4]) * smooth(.055, .14, restPoint.y);
    out.y += breath * torso;
    out.x += 3 * restPoint.x * breath * torso;
    if (backWave !== 0 && torso > 0) {
      const waveDistance = restPoint.z - contactPoint.z;
      out.y += backWave * Math.exp(-waveDistance * waveDistance / .025) * torso;
    }
    if (outNormal && restN) {
      outNormal.copy(restN);
      for (let i=0;i<2;i++) if (w[i+1]>.0001) {
        turned.copy(outNormal).applyQuaternion(earQ[i]); outNormal.lerp(turned,w[i+1]);
      }
      if (w[0] > .0001) { turned.copy(outNormal).applyQuaternion(headQ); outNormal.lerp(turned, w[0]).normalize(); }
    }
    const side = restPoint.x < 0 ? 0 : 1;
    if (pawAngles[side] > .00001 || pawReaches[side] > .00001) {
      const weight = vertex >= 0 ? forelegWeights[vertex] : forelegAt(restPoint);
      if (weight > 0) {
        const dy = restPoint.y - wrists[side].y, dz = restPoint.z - wrists[side].z;
        const sin = pawSin[side], cos = pawCos[side];
        out.y += weight * ((cos - 1) * dy + sin * dz);
        out.z += weight * ((cos - 1) * dz - sin * dy + pawReaches[side]);
        if (outNormal) {
          const ny = outNormal.y, nz = outNormal.z;
          outNormal.y += weight * ((cos - 1) * ny + sin * nz);
          outNormal.z += weight * ((cos - 1) * nz - sin * ny);
        }
      }
    }
    // On the skull the visible outer fibres take the pressure. Moving the
    // supporting surface here also dents the eye sockets and the muzzle.
    if (pressure > .0001 && w[4] < .1 && w[0] < .99) {
      const radius = .045, d2 = out.distanceToSquared(contactPoint);
      if (d2 < radius * radius && (cachedZone || zoneAt(restPoint)) !== 'nose') {
        const footprint = (1 - d2 / (radius * radius)) ** 2 * pressure * (1-smooth(.70,.99,w[0]));
        if (outNormal) out.addScaledVector(outNormal, -.0035 * footprint);
        else out.z -= .0035 * footprint;
        out.addScaledVector(direction, .002 * travel * footprint);
      }
    }
    return out;
  }
  const pose = { headPitch: 0, headYaw: 0, headRoll: 0, lift: 0, lean: 0, tail: 0, ear: [0, 0], seeking: 0, grip: 0, blink: 0, sniffReach:0 };
  const response = Object.fromEntries(ZONES.map(z => [z, 0]));
  const rest = createHanaRest();
  const gestures = Object.fromEntries(ZONES.map(z => [z, { age: -1, strength: .65, side: 1 }]));
  const springs = Object.create(null);
  function spring(key, target, dt, k = 95, damping = 19) {
    const s = springs[key] || (springs[key] = { x: 0, v: 0 });
    const steps = Math.max(1, Math.ceil(dt * 120)), h = dt / steps;
    for (let i = 0; i < steps; i++) { s.v += ((target - s.x) * k - s.v * damping) * h; s.x += s.v * h; }
    return s.x;
  }
  let clock = 0, holdAge = 0, previousAction = 'idle', wasTouching = false, begunInput = null, pending = false;
  let activeZone = null, activeSide = 1, gentleAge = 0, seekAge = -1, seekSide = 1, meal = 0, play = 0;
  let playYaw = 0, playPitch = 0, wagDrive = 0;
  let callAge = Infinity, callYaw = 0, blinkAt = 3.1, blinkNumber = 0;
  let patAge = Infinity, patPaw = 0;
  // Companion cues are opt-in. The original interaction pose stays identical
  // for rooms that do not supply care state.
  let companion = null, offeredPaw = -1, lastOfferSide = 1, handoffPaw = -1, handoffAmount = 0, greetingAge = Infinity, happyAge = Infinity;
  function setCompanion(state = {}) {
    const number = (value, fallback, max) => Number.isFinite(value) ? clamp(value, 0, max) : fallback;
    companion = {
      tier: Math.round(number(state.tier, 0, 3)),
      energy: number(state.energy, 100, 100), fullness: number(state.fullness, 100, 100),
      favorite: ['pet', 'ear', 'chin', 'cheek', 'back', 'chest'].includes(state.favorite) ? state.favorite : null,
    };
  }
  function offerPaw(index) {
    if (!companion || (index !== 0 && index !== 1)) return false;
    offeredPaw = index; lastOfferSide = index === 0 ? -1 : 1; handoffPaw = -1; greetingAge = happyAge = Infinity; rest.wake(); return true;
  }
  function cancelPaw() { offeredPaw = -1; handoffPaw = -1; }
  function greet() { if (companion) { rest.wake(); greetingAge = 0; happyAge = Infinity; } }
  function celebrate() { if (companion) { rest.wake(); happyAge = 0; } }

  // A challenge may ask once; re-rendering the same request must not make
  // Hana bob on a loop. The pose springs also soften cancellation and contact.
  let invitation = null, invitationAge = 0;
  function invite(kind) {
    if (kind !== null && kind !== 'stroke' && kind !== 'sniff') return false;
    if (kind === invitation) return true;
    invitation = kind; invitationAge = 0;
    if (kind) rest.wake();
    return true;
  }

  function listenAt(localPoint) {
    rest.wake();
    callYaw = clamp(Math.atan2(localPoint.x, Math.max(.12, localPoint.z - pivot.z)), -.55, .55);
    callAge = 0;
  }
  const mealPitch = .22, mealMove = new THREE.Vector3(0, -.035, .075);
  headQ.setFromEuler(euler.set(mealPitch, 0, 0)); headMove.copy(mealMove);
  const bowlLocal = deform(noseRest, noseWeights, new THREE.Vector3()); bowlLocal.y -= .006;
  if (bowlLocal.y < .052) { mealMove.y += .052 - bowlLocal.y; bowlLocal.y = .052; }
  headQ.identity(); headMove.set(0, 0, 0);
  const playRest = noseRest.clone().sub(pivot);
  const offeredHand = noseRest.clone(), lastReachAt = noseRest.clone(), reachOffset = new THREE.Vector3();
  const padRest=new THREE.Vector3(), padTarget=new THREE.Vector3(), padOffset=new THREE.Vector3();
  let padSupport=0;
  let handYaw=0, handPitch=0, sniffTime=0;
  function beginTouch(zone, input = null) {
    if (!ZONES.includes(zone)) return;
    if (zone === activeZone && input === begunInput && (pending || wasTouching && input?.holding)) return;
    const crossing = wasTouching && input?.holding && begunInput===input && zone!==activeZone;
    if (crossing && activeZone) gestures[activeZone].age=-1;
    const g = gestures[zone]; g.age = crossing ? -1 : 0;
    g.strength = Math.max(.58, clamp(Number(input?.strength) || .7));
    const sidePoint=input?.restPoint || input?.point;
    g.side = finite(sidePoint) ? (sidePoint.x < 0 ? -1 : 1) : activeSide;
    activeSide = g.side; activeZone = zone; begunInput = input; pending = true;
    holdAge = crossing && zone!=='paw' ? Math.min(holdAge,.25) : 0;
    if (finite(input?.point)) contactPoint.copy(input.point);
  }
  function update(dt, elapsed, action = 'idle', input = null) {
    const step = clamp(Number.isFinite(dt) ? dt : 0, 0, .08); clock += step;
    const touching = ZONES.includes(action) && finite(input?.point) && input.holding !== false;
    const supportedFace = touching && (action === 'chin' || action === 'cheek') && finite(input.restPoint);
    const nap = rest.advance(step);
    const speed = clamp(Number(input?.speed) || 0, 0, 2), strength = clamp(Number(input?.strength) || .65);
    if (ZONES.includes(action) && !pending && ((!wasTouching && touching) || previousAction !== action)) beginTouch(action, input);
    if (touching) {
      if (supportedFace && (!wasTouching || previousAction !== action || input.moved)) {
        padRest.copy(input.restPoint); padTarget.copy(input.point);
      }
      holdAge += step; activeSide = (input.restPoint || input.point).x < 0 ? -1 : 1; gestures[action].side = activeSide; contactPoint.copy(input.point);
      const soft = ['pet', 'ear', 'cheek', 'chin', 'chest', 'back'].includes(action) && strength <= .82;
      const gentle = soft && speed >= .014 && speed <= .56;
      gentleAge = gentle ? Math.min(3,gentleAge + step) : soft ? Math.max(0,gentleAge-.45*step) : 0;
      seekAge = -1;
    } else {
      if (wasTouching && gentleAge > .78 && action === 'idle') { seekAge = 0; seekSide = activeSide; }
      gentleAge = holdAge = 0;
      if (seekAge >= 0) { seekAge += step; if (seekAge > 2 || action !== 'idle') seekAge = -1; }
    }
    for (const z of ZONES) {
      const g = gestures[z]; if (g.age >= 0) { g.age += step; if (g.age > 1.65) g.age = -1; }
      const pulse = g.age < 0 ? 0 : smooth(.03, .18, g.age) * (1 - smooth(.55, 1.55, g.age)) * g.strength;
      response[z] = Math.max(pulse, touching && action === z ? Math.max(.5, strength) * smooth(.04, .28, holdAge) : 0);
    }
    pending = false; wasTouching = touching; previousAction = action;
    const seek = seekAge < 0 ? 0 : smooth(.18, .55, seekAge) * (1 - smooth(.95, 1.9, seekAge));
    meal = ease(meal, action === 'eat' ? 1 : 0, 3.8, step); play = ease(play, action === 'play' ? 1 : 0, 4.5, step);
    if (action === 'play' && finite(input?.target)) {
      object.updateWorldMatrix(true, false); delta.copy(input.target); object.worldToLocal(delta); delta.sub(pivot); delta.y -= .035;
      playYaw = clamp(Math.atan2(delta.x, delta.z) - Math.atan2(playRest.x, playRest.z + .047), -.30, .30);
      playPitch = clamp(Math.atan2(playRest.y, playRest.z + .047) - Math.atan2(delta.y, Math.hypot(delta.x, delta.z)), -.22, .20);
    }
    const rolling = action === 'roll';
    const sniffing = action === 'sniff' && input?.held && finite(input.target);
    if (sniffing) {
      object.worldToLocal(offeredHand.copy(input.target));
      delta.subVectors(offeredHand,pivot);
      handYaw=clamp(Math.atan2(delta.x,delta.z),-.50,.50);
      handPitch=clamp(Math.atan2(playRest.y,playRest.z)-Math.atan2(delta.y,Math.hypot(delta.x,delta.z)),-.32,.32);
    }
    const attention=spring('handAttention',sniffing ? 1 : 0,step);
    const reaching=sniffing && input.still && offeredHand.distanceTo(noseRest)<.175;
    if (reaching) lastReachAt.copy(offeredHand);
    sniffTime = reaching ? sniffTime+step : 0;
    // Two small exploratory sniffs precede the final approach to a steady hand.
    const inhale = Math.sin(sniffTime*21) * (1-smooth(.35,.76,sniffTime));
    const afterTouch=sniffing && Number.isFinite(input.sinceTouch) ? input.sinceTouch : -1;
    const settle=smooth(.20,.64,afterTouch);
    pose.sniffReach=spring('reachHand',reaching ? smooth(0,.72,sniffTime)*(1-.32*settle) : 0,step,78,18);
    const quiet = (1 - meal) * (1 - play), awake = quiet * (1 - nap.depth), r = response, side = z => gestures[z].side;
    if (action !== 'idle') callAge = Infinity;
    callAge += step; patAge += step;
    const listening = smooth(.07, .35, callAge) * (1 - smooth(1.35, 2.9, callAge));
    const earAlert = smooth(0, .13, callAge) * (1 - smooth(.42, .94, callAge));
    const wantsGrip = touching && action === 'paw' && input.point.z > .26 && speed < .4;
    const gripSide = activeSide < 0 ? 0 : 1;
    if (!wantsGrip || gripSide !== handoffPaw) handoffPaw = -1;
    if (wantsGrip && gripSide === offeredPaw && holdAge >= .12) {
      handoffPaw = offeredPaw; handoffAmount = springs.pawOffer?.x || 0; offeredPaw = -1;
    }
    greetingAge += step; happyAge += step;
    const companionIdle = companion && action === 'idle' && !touching;
    const cueRoom = companionIdle ? awake * (1 - listening) * (1 - attention) : 0;
    const offer = spring('pawOffer', offeredPaw >= 0 && (cueRoom || wantsGrip && gripSide === offeredPaw) ? 1 : 0, step);
    const offerSide = lastOfferSide;
    const greeting = cueRoom * smooth(0, .22, greetingAge) * (1 - smooth(1.3, 2.5, greetingAge));
    const happy = cueRoom * smooth(0, .14, happyAge) * (1 - smooth(.6, 1.65, happyAge));
    const tired = companion ? (1 - smooth(12, 45, companion.energy)) * cueRoom * (1 - offer) * (1 - greeting) * (1 - happy) : 0;
    const hungerPhase = clock % 17;
    const hungry = companion ? (1 - smooth(15, 42, companion.fullness)) * cueRoom * (1 - offer) * (1 - greeting) * (1 - happy)
      * smooth(2, 2.7, hungerPhase) * (1 - smooth(4.2, 5.2, hungerPhase)) : 0;
    // The ears lead the sniff; the crown dip leads the later happy side tilt.
    invitationAge += step;
    const inviteRoom = !touching && !input?.held && !input?.holding
      ? awake * (1 - listening) * (1 - attention) * (1 - offer) * (1 - greeting) * (1 - happy) : 0;
    const strokeRoom = invitation === 'stroke' && action === 'idle' ? inviteRoom : 0;
    const sniffRoom = invitation === 'sniff' && action === 'sniff' ? inviteRoom : 0;
    const dip = strokeRoom * smooth(.04, .30, invitationAge) * (1 - smooth(.62, 1.65, invitationAge));
    const tilt = strokeRoom * smooth(.24, .60, invitationAge) * (1 - smooth(1.05, 2.45, invitationAge));
    const noseUp = sniffRoom * smooth(.18, .60, invitationAge) * (1 - smooth(1.50, 2.85, invitationAge));
    const perk = sniffRoom * smooth(.02, .19, invitationAge) * (1 - smooth(.85, 2.35, invitationAge));
    // Familiar gentle contact earns a little extra lean, soft eyes and wag.
    const favorite = companion && touching && action === companion.favorite && strength <= .82 && speed <= .56
      ? response[action] * companion.tier / 3 * awake : 0;
    const warmth = spring('favoriteWarmth', favorite, step);

    pose.grip = spring('grip', wantsGrip ? smooth(.12, .48, holdAge) : 0, step);
    let followBall = 0, rollYaw = 0;
    if (rolling && finite(input?.target)) {
      followBall = 1;
      delta.copy(input.target); object.worldToLocal(delta);
      rollYaw = clamp(Math.atan2(delta.x, Math.max(.16, delta.z - pivot.z)), -.46, .46);
    }
    const rub = spring('earRub',touching && action==='ear' && input.rubs>=2 ? 1 : 0,step);
    const comfy = clamp(r.pet + r.ear + r.cheek + r.chin + r.chest + r.back), wary = clamp(r.nose + r.paw + r.tail);
    const phase = clock % 13, glance = smooth(8, 8.8, phase) * (1 - smooth(9.7, 11, phase)) * (Math.floor(clock / 13) % 2 ? -1 : 1);
    const chew = action === 'eat' ? .5 - .5 * Math.cos(clock * 10) : 0;
    const cheek=side('cheek')*r.cheek;
    const petPitch=-.065*r.pet-.08*r.chest-.035*r.nose-.24*r.chin-.055*seek;
    const petYaw=.12*side('pet')*r.pet+.16*side('ear')*r.ear+.19*side('back')*r.back-.10*side('nose')*r.nose+.15*cheek+.11*seekSide*seek;
    const petRoll=-.09*side('pet')*r.pet-side('ear')*(.13*r.ear+.14*rub)-.23*cheek;
    pose.headPitch = spring('pitch', awake*(petPitch-.10*listening+.11*followBall+.075*pose.grip+attention*handPitch+.16*offer+.09*tired+.14*hungry-.08*greeting-.035*happy-.035*warmth+.13*dip-.085*noseUp) + .25*nap.depth + (mealPitch-.018*chew)*meal+playPitch*play, step);
    pose.headYaw = spring('yaw', awake*(petYaw+.035*glance*(1-comfy)*(1-attention)+callYaw*listening+rollYaw*followBall+.16*activeSide*pose.grip+attention*handYaw+.20*offerSide*offer-.025*hungry+.055*(greeting ? Math.sin(greetingAge*2.7)*greeting : 0)+.035*activeSide*warmth+.035*tilt)+.075*nap.side*nap.depth+playYaw*play,step);
    pose.headRoll = spring('roll', awake*(petRoll-.14*Math.sign(callYaw)*listening-.12*greeting-.045*offerSide*offer-.04*activeSide*warmth-.11*tilt)+.025*nap.side*nap.depth,step);
    pose.lift = spring('lift', awake*(.040*r.pet+.032*r.ear+.050*r.chin+.045*r.chest+.025*r.back+.022*seek+.014*r.paw+.038*listening+.026*greeting+.009*happy+.008*warmth-.009*tired-.007*dip+.016*noseUp)-.028*nap.depth+.003*chew*meal+.035*play,step);
    pose.lean = spring('lean', awake*(.015*side('pet')*r.pet+.014*side('ear')*r.ear+.032*cheek+.010*seekSide*seek+.006*activeSide*warmth+.003*tilt)+.006*nap.side*nap.depth,step);
    headQ.setFromEuler(euler.set(pose.headPitch, pose.headYaw, pose.headRoll));
    headMove.copy(mealMove).multiplyScalar(meal); headMove.x += pose.lean; headMove.y += pose.lift;
    headMove.z += spring('recoil', -.018*r.nose*quiet + .008*nap.depth, step, 120, 21);
    const support = supportedFace ? (action === 'chin' ? 1 : .83) * (1-nap.depth) : 0;
    padSupport = ease(padSupport,support,supportedFace ? 48 : 12,step);
    if (padSupport > .001) {
      // The chin rests over the pad. The cheek can roll slightly against it
      // without bringing the black nose under a finger held at the white fur.
      if (supportedFace) {
        turned.copy(padRest).sub(pivot).applyQuaternion(headQ).add(pivot).add(headMove);
        padOffset.subVectors(padTarget,turned).clampLength(0,.082);
      }
      headMove.addScaledVector(padOffset,padSupport);
    }
    if (pose.sniffReach>.0001 || sniffTime>0) {
      turned.copy(playRest).applyQuaternion(headQ).add(pivot).add(headMove);
      reachOffset.subVectors(lastReachAt,turned);
      const length=reachOffset.length();
      // Stop just short of the fingertip. Rotation is at the neck and only
      // the neck adds reach; the spacing of eyes, nose and jaw stays fixed.
      if (length>.005) headMove.addScaledVector(reachOffset,Math.min(.083,length-.005)*pose.sniffReach/length);
      headMove.z+=.004*inhale*smooth(0,.09,sniffTime);
    }
    const earAge = gestures.ear.age, twitch = earAge < 0 ? 0 : Math.sin(earAge * 19) * Math.exp(-earAge * 3.8) * smooth(.025, .09, earAge);
    for (let i = 0; i < 2; i++) {
      const s = ears[i].x < 0 ? -1 : 1, favored = s === side('ear') ? 1 : .25;
      pose.ear[i] = spring(`ear${i}`, quiet * s * (favored * (.18 * twitch + .11 * r.ear) + earAlert * (s * callYaw >= 0 ? .25 : .08) + (.16 + .035*s)*greeting + .08*happy + .055*warmth + (.18 + .025*s)*perk + .025*tilt), step, 145, 20);
      earQ[i].setFromEuler(euler.set(.35 * pose.ear[i], 0, pose.ear[i]));
      const batting = rolling && i === patPaw ? smooth(0, .14, patAge) * (1 - smooth(.23, .62, patAge)) : 0;
      const supporting = wantsGrip && i === gripSide ? smooth(.13, .52, holdAge) : 0;
      const handoff = i === handoffPaw ? handoffAmount * (1 - smooth(.12, .52, holdAge)) : 0;
      const presentation = i === offeredPaw ? offer : 0;
      pawAngles[i] = spring(`pawAngle${i}`, (.27 * supporting + .34 * handoff) + .105 * batting + .34 * presentation, step, 125, 22);
      pawReaches[i] = spring(`pawReach${i}`, (.014 * supporting + .022 * handoff) + .048 * batting + .022 * presentation, step, 165, 21);
      pawSin[i] = Math.sin(pawAngles[i]); pawCos[i] = Math.cos(pawAngles[i]);
    }
    groundShade.userData.raised.set(clamp(pawAngles[0]/.27),clamp(pawAngles[1]/.27));
    const drive = comfy * (1 - wary * .8) * awake + .3 * play + .25 * seek*(1-nap.depth) + .78 * listening + .45 * pose.grip + .48 * followBall + .50*pose.sniffReach + .65*greeting + .48*happy + .32*warmth + .16*offer + .24*tilt + .13*noseUp;
    wagDrive = ease(wagDrive, drive, drive > wagDrive ? 3 : 2.8, step);
    tailAngle = spring('tailBase', Math.sin(clock * 5.2) * .28 * wagDrive - .075 * side('tail') * r.tail * quiet, step, 70, 10);
    tailLag = spring('tailTip', Math.sin(clock * 5.2 - .7) * .18 * wagDrive, step, 50, 9); pose.tail = tailAngle + tailLag;
    breathPhase += step * (1.55-.48*nap.depth);
    breath = Math.sin(breathPhase) * (.0018+.0022*nap.depth);
    const backAge = gestures.back.age;
    backWave = backAge < 0 ? 0 : Math.sin(backAge * 8) * Math.exp(-backAge * 1.8) * .0035 * r.back * quiet;
    pressure = ease(pressure, touching && !['nose', 'paw', 'tail'].includes(action) ? strength : 0, touching ? 20 : 13, step);
    travel = clamp(speed / .30); if (finite(input?.direction)) direction.copy(input.direction).normalize();
    pose.seeking = seek;
    if (clock - blinkAt > .26) {
      blinkNumber++; blinkAt = clock + 2.4 + (Math.sin(blinkNumber * 7.13) * .5 + .5) * 3.6;
    }
    const blinkAge = clock - blinkAt;
    const blink = nap.waking ? 0 : smooth(0, .088, blinkAge) * (1 - smooth(.115, .25, blinkAge));
    const sniffBlink=.52*smooth(.11,.23,afterTouch)*(1-smooth(.26,.51,afterTouch));
    pose.blink = Math.max(blink,sniffBlink,nap.lids,.32*tired,.22*warmth,Math.min(.9,.46*r.ear+.35*rub+.31*r.pet+.56*r.cheek+.64*r.chin)*quiet);
    pose.restDepth = nap.depth;
    const coatContact=touching && !['nose','paw','tail'].includes(action);
    body.setCoatPose(pose.blink,contactPoint,pressure,direction,travel,step,coatContact ? input.restPoint : null,coatContact && input.moved);
    const w = [0, 0, 0, 0, 0], out = new THREE.Vector3();
    let minX = Infinity, minY = Infinity, minZ = Infinity, maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
    const values = positions.array;
    for (let i = 0; i < positions.count; i++) {
      point.fromBufferAttribute(bind, i); for (let j = 0; j < 5; j++) w[j] = weights[i * 5 + j];
      if (bindNormals) normal.fromBufferAttribute(bindNormals, i);
      deform(point, w, out, bindNormals ? normal : null, bindNormals ? normal : null, vertexZones[i], i);
      positions.setXYZ(i, out.x, out.y, out.z); if (normals && bindNormals) normals.setXYZ(i, normal.x, normal.y, normal.z);
      // Reuse the deformation traversal. Bounds read the rounded Float32 data
      // actually drawn/picked, so no additional full-mesh scan is necessary.
      const at = i * 3, x = values[at], y = values[at + 1], z = values[at + 2];
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
      if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
    }
    positions.needsUpdate = true; if (normals) normals.needsUpdate = true;
    geometry.boundingBox.min.set(minX, minY, minZ); geometry.boundingBox.max.set(maxX, maxY, maxZ);
    // The box's circumsphere contains every animated vertex, including all
    // concurrent tap poses; it does not depend on sampled animation extremes.
    geometry.boundingBox.getBoundingSphere(geometry.boundingSphere || (geometry.boundingSphere = new THREE.Sphere()));
    object.updateMatrixWorld(true);
  }
  function worldPoint(restPoint) {
    const p = deform(restPoint, weightsAt(restPoint), new THREE.Vector3()); object.updateWorldMatrix(true, false); return object.localToWorld(p);
  }
  function restAt(hit,out) {
    const {a,b,c}=hit.face, w=hit.barycoord;
    return out.fromBufferAttribute(bind,a).multiplyScalar(w.x)
      .addScaledVector(turned.fromBufferAttribute(bind,b),w.y).addScaledVector(turned.fromBufferAttribute(bind,c),w.z);
  }
  function classifyTouch(p, intersectionOrObject = null) {
    const node = intersectionOrObject?.object || intersectionOrObject;
    if (node && node !== surface && ZONES.includes(node.userData?.zone)) return node.userData.zone;
    if (!finite(p)) return 'pet';
    const face = intersectionOrObject?.face;
    if (node === surface && face) {
      if (intersectionOrObject.barycoord) return zoneAt(restAt(intersectionOrObject,point));
      let nearest = face.a, score = Infinity;
      for (const i of [face.a, face.b, face.c]) {
        point.fromBufferAttribute(positions, i); const d = p.distanceToSquared(point);
        if (d < score) { score = d; nearest = i; }
      }
      return vertexZones[nearest];
    }
    let nearest = 0, score = Infinity;
    for (let i = 0; i < positions.count; i++) { point.fromBufferAttribute(positions, i); const d = p.distanceToSquared(point); if (d < score) { score = d; nearest = i; } }
    return vertexZones[nearest];
  }
  const faceRest = eyes.length ? eyes.reduce((p, e) => p.add(e), new THREE.Vector3()).multiplyScalar(1 / eyes.length) : noseRest.clone().add(new THREE.Vector3(0, .06, -.06));
  update(0, 0);
  return {
    object, surface, groundShade, rest, displayName: '哈娜', update, beginTouch, classifyTouch, restAt, listenAt, setCompanion, offerPaw, cancelPaw, greet, celebrate, invite,
    batBall(index) { patPaw = index; patAge = 0; },
    getPawToe(index) { return worldPoint(toes[index]); },
    supportedActions: ['idle', ...ZONES, 'eat', 'play', 'roll','sniff'],
    get bowlPosition() { object.updateWorldMatrix(true, false); return object.localToWorld(bowlLocal.clone()); },
    getMuzzlePosition: () => worldPoint(noseRest), getFacePosition: () => worldPoint(faceRest), getFocusPosition: () => worldPoint(faceRest),
    get focus() { return worldPoint(faceRest); },
    getPlayPivot() { object.updateWorldMatrix(true, false); return object.localToWorld(pivot.clone()); },
    getPlayTarget(u = 0, v = 0) {
      const p = playRest.clone(); p.z += .047;
      p.applyEuler(new THREE.Euler(clamp(v, -1, 1) * .18 - .035, clamp(u, -1, 1) * .27, 0, 'YXZ'));
      p.add(pivot); p.y += .035; object.updateWorldMatrix(true, false); return object.localToWorld(p);
    },
    getLandmarkPosition(name, index = 0) {
      const p = name === 'paw' ? feet[index] : name === 'eye' ? eyes[index] : name === 'ear' ? ears[index] : name === 'nose' ? noseRest : name === 'tailTip' ? tailTip : pivot;
      return worldPoint(p);
    },
    metrics: { representation: 'full-volume prone photographic reconstruction', vertices: positions.count, pose, response, gestures,
      restNose: noseRest.toArray(), bowlLocal: bowlLocal.toArray(), headWeights: noseWeights, feetRest: feet.map(p => p.toArray()), landmarkProbes,
      camera: { fullDirection: [.44, .25, 1], nearDirection: [.18, .13, 1], maxAzimuth: Math.PI } },
    dispose() { body.dispose(); groundShade.geometry.dispose(); groundShade.material.map.dispose(); groundShade.material.dispose(); object.removeFromParent(); groundShade.removeFromParent(); },
  };
}

export { createRoomProneHana as createRoomHana };
