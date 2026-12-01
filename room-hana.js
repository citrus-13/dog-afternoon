import * as THREE from 'three';
import { buildHanaBody } from './hana-body.js?v=hana-volume-2';

const ZONES = ['pet', 'ear', 'nose', 'chest', 'back', 'paw', 'tail'];
const clamp = (x, a = 0, b = 1) => THREE.MathUtils.clamp(x, a, b);
const smooth = (a, b, x) => THREE.MathUtils.smoothstep(x, a, b);
const finite = p => p && [p.x, p.y, p.z].every(Number.isFinite);
const soften = (x, target, rate, dt) => x + (target - x) * (1 - Math.exp(-rate * dt));

function groundContact(paws) {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  function patch(x, z, rx, rz, opacity) {
    ctx.save(); ctx.translate((.5 + x / 1.6) * 256, (.5 + z / 1.6) * 256);
    ctx.scale(rx / 1.6 * 256, rz / 1.6 * 256);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, `rgba(20,18,16,${opacity})`); g.addColorStop(.4, `rgba(20,18,16,${opacity * .65})`);
    g.addColorStop(1, 'rgba(20,18,16,0)'); ctx.fillStyle = g; ctx.fillRect(-1, -1, 2, 2); ctx.restore();
  }
  patch(0, -.07, .27, .49, .19);
  for (const p of paws) patch(p.x, p.z, .095, .125, .52);
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.6), new THREE.MeshBasicMaterial({
    map: texture, transparent: true, depthWrite: false, toneMapped: false,
  }));
  mesh.name = 'HanaPlantedFootShadows'; mesh.rotation.x = -Math.PI / 2; mesh.position.y = .002;
  return mesh;
}

// A world-space fingertip footprint follows the articulated coat. It affects
// only soft-fur materials; the actual joints provide the primary visible reply.
function coatContact(meshes) {
  const uniforms = { hanaTouch: { value: new THREE.Vector3(0, -20, 0) }, hanaPressure: { value: 0 },
    hanaBrush: { value: new THREE.Vector3(0, 0, 0) }, hanaTravel: { value: 0 } };
  const replacements = new Map(), assigned = [];
  for (const mesh of meshes) {
    if (!mesh?.isMesh) continue;
    const original = mesh.material;
    const convert = source => {
      if (replacements.has(source)) return replacements.get(source);
      const material = source.clone(), previous = source.onBeforeCompile;
      material.onBeforeCompile = shader => {
        previous?.call(material, shader);
        Object.assign(shader.uniforms, uniforms);
        shader.vertexShader = `uniform vec3 hanaTouch; uniform float hanaPressure;
          uniform vec3 hanaBrush; uniform float hanaTravel; varying float vHanaPress;\n` + shader.vertexShader;
        shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `
          #include <begin_vertex>
          vec4 hanaLocal = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            hanaLocal = instanceMatrix * hanaLocal;
          #endif
          vec3 hanaWorld = (modelMatrix * hanaLocal).xyz;
          float hanaRadius = length(hanaWorld - hanaTouch) / 0.058;
          vHanaPress = pow(max(0.0, 1.0 - hanaRadius * hanaRadius), 2.0) * hanaPressure;
          transformed -= normalize(objectNormal) * (0.0045 * vHanaPress);
          vec3 hanaLocalBrush = mat3(transpose(modelMatrix)) * hanaBrush;
          hanaLocalBrush -= normalize(objectNormal) * dot(hanaLocalBrush, normalize(objectNormal));
          transformed += hanaLocalBrush * (0.003 * hanaTravel * vHanaPress);
        `);
        shader.fragmentShader = 'varying float vHanaPress;\n' + shader.fragmentShader;
        shader.fragmentShader = shader.fragmentShader.replace('#include <roughnessmap_fragment>', `
          #include <roughnessmap_fragment>
          roughnessFactor = clamp(roughnessFactor - 0.07 * vHanaPress, 0.65, 1.0);
        `);
      };
      material.customProgramCacheKey = () => 'hana-volumetric-local-fur-v2';
      replacements.set(source, material); return material;
    };
    mesh.material = Array.isArray(original) ? original.map(convert) : convert(original);
    assigned.push([mesh, original]);
  }
  return { uniforms, sync() {
    // The builder can finish loading a coat map after the rig is constructed.
    // Preserve those material updates in our independently owned shader copy.
    for (const [source, material] of replacements) for (const key of ['map', 'normalMap', 'bumpMap', 'roughnessMap']) {
      if (material[key] !== source[key]) { material[key] = source[key]; material.needsUpdate = true; }
    }
  }, dispose() {
    for (const [mesh, material] of assigned) mesh.material = material;
    for (const material of replacements.values()) material.dispose();
  } };
}

export async function createRoomHana() {
  const body = await buildHanaBody();
  const { object, head, neck, torso, ears, eyelids, tail, paws, nose } = body;
  object.name = 'RoomHana'; object.updateMatrixWorld(true);
  const nodes = [...new Set([head, neck, torso, ...ears, ...eyelids, ...tail, ...paws].filter(Boolean))];
  const rest = new Map(nodes.map(node => [node, { position: node.position.clone(), quaternion: node.quaternion.clone(), scale: node.scale.clone() }]));
  const reset = () => { for (const [node, r] of rest) { node.position.copy(r.position); node.quaternion.copy(r.quaternion); node.scale.copy(r.scale); } };
  const quaternion = new THREE.Quaternion(), euler = new THREE.Euler(0, 0, 0, 'YXZ');
  function rotate(node, x = 0, y = 0, z = 0) {
    if (!node) return;
    quaternion.setFromEuler(euler.set(x, y, z, 'YXZ')); node.quaternion.copy(rest.get(node).quaternion).multiply(quaternion);
  }
  function localPosition(node) { object.updateWorldMatrix(true, true); return object.worldToLocal(node.getWorldPosition(new THREE.Vector3())); }
  const noseRest = localPosition(nose), headPivot = localPosition(head), noseOffset = noseRest.clone().sub(headPivot);
  const feetRest = paws.map(localPosition);
  const groundShade = groundContact(feetRest);
  const softMeshes = body.coatMeshes || [];
  if (!softMeshes.length) object.traverse(node => { if (node.isMesh && node.userData.softFur) softMeshes.push(node); });
  const coat = coatContact(softMeshes);
  // The standing anatomy reaches a supported raised bowl by splitting the bow
  // between the neck and skull; this fixed position comes from the actual nose.
  rotate(neck, .48); neck.position.y -= .018; rotate(head, .24);
  const bowlLocal = localPosition(nose); bowlLocal.y -= .006;
  reset(); object.updateMatrixWorld(true);

  const gestures = Object.fromEntries(ZONES.map(zone => [zone, { age: -1, strength: .7, side: 1, paw: 0 }]));
  const spring = Object.create(null);
  function stepSpring(key, target, dt, stiffness = 90, damping = 19) {
    const s = spring[key] || (spring[key] = { x: 0, v: 0 });
    const steps = Math.max(1, Math.ceil(dt * 120)), h = dt / steps;
    for (let i = 0; i < steps; i++) { s.v += ((target - s.x) * stiffness - s.v * damping) * h; s.x += s.v * h; }
    return s.x;
  }
  let wasTouching = false, previousAction = 'idle', activeZone = null, activeSide = 1, activePaw = 0;
  let pendingBegin = false, begunInput = null, holdAge = 0, gentleAge = 0, seekAge = -1, seekSide = 1;
  let meal = 0, play = 0, playYaw = 0, playPitch = 0, tailDrive = 0, pressure = 0;
  let clock = 0, wagPhase = 0, lastPoint = null;
  const localTarget = new THREE.Vector3(), worldPoint = new THREE.Vector3();
  const response = Object.fromEntries(ZONES.map(k => [k, 0]));
  const pose = { headPitch: 0, headYaw: 0, headRoll: 0, chestLift: 0, pawLift: 0, eyelid: 0, tailAngles: [0, 0, 0], seeking: 0 };
  function choosePaw(point) {
    if (!finite(point)) return 0;
    let best = Infinity, at = 0;
    feetRest.forEach((p, i) => { const d = p.distanceToSquared(point); if (d < best) { best = d; at = i; } });
    return at;
  }
  function beginTouch(zone, input = null) {
    if (!ZONES.includes(zone)) return;
    const g = gestures[zone];
    const side = finite(input?.point) ? (input.point.x < 0 ? -1 : 1) : activeSide;
    const amount = input?.strength == null ? .75 : clamp(Number(input.strength) || 0, .12, 1);
    // Pointerdown is delivered synchronously, including taps shorter than one
    // animation frame. A continued hold on the same region must not retrigger.
    if (activeZone === zone && input === begunInput && (pendingBegin || (wasTouching && input?.holding))) return;
    g.age = 0; g.strength = Math.max(.58, amount); g.side = side; g.paw = choosePaw(input?.point);
    activeZone = zone; activeSide = side; activePaw = g.paw; holdAge = 0; pendingBegin = true; begunInput = input;
    if (finite(input?.point)) lastPoint = input.point.clone();
  }
  function getPlayTarget(u = 0, v = 0) {
    const pitch = clamp(v, -1, 1) * .23 - .04, yaw = clamp(u, -1, 1) * .30;
    const offset = noseOffset.clone(); offset.z += .047;
    offset.applyEuler(new THREE.Euler(pitch, yaw, 0, 'YXZ')).add(headPivot);
    object.updateWorldMatrix(true, false); return object.localToWorld(offset);
  }
  function update(dt, elapsed, action = 'idle', input = null) {
    const step = clamp(Number.isFinite(dt) ? dt : 0, 0, .08); clock += step; wagPhase += step * 6.1;
    const touching = ZONES.includes(action) && finite(input?.point) && input.holding !== false;
    const amount = input?.strength == null ? .75 : clamp(Number(input.strength) || 0);
    const speed = clamp(Number(input?.speed) || 0, 0, 2);
    if (ZONES.includes(action) && !pendingBegin && ((!wasTouching && touching) || previousAction !== action)) beginTouch(action, input);
    if (touching) {
      activeZone = action; activeSide = input.point.x < 0 ? -1 : 1; activePaw = choosePaw(input.point);
      gestures[action].side = activeSide;
      lastPoint = input.point.clone(); holdAge += step;
      const gentle = ['pet', 'ear', 'back', 'chest'].includes(action) && speed >= .015 && speed <= .28 && amount <= .78;
      gentleAge = gentle ? gentleAge + step : 0; seekAge = -1;
    } else {
      if (wasTouching && gentleAge >= 1.3 && action === 'idle') { seekAge = 0; seekSide = activeSide; }
      gentleAge = 0; holdAge = 0;
      if (seekAge >= 0) { seekAge += step; if (seekAge > 2.1 || action !== 'idle') seekAge = -1; }
    }
    const seek = seekAge < 0 ? 0 : smooth(.15, .55, seekAge) * (1 - smooth(1.0, 2.0, seekAge));
    for (const zone of ZONES) {
      const g = gestures[zone];
      if (g.age >= 0) { g.age += step; if (g.age > 1.65) g.age = -1; }
      const pulse = g.age < 0 ? 0 : smooth(.035, .18, g.age) * (1 - smooth(.50, 1.55, g.age)) * g.strength;
      const sustain = touching && zone === action ? Math.max(.52, amount) * smooth(.06, .30, holdAge) : 0;
      response[zone] = Math.max(pulse, sustain);
    }
    pendingBegin = false; wasTouching = touching; previousAction = action;
    meal = soften(meal, action === 'eat' ? 1 : 0, action === 'eat' ? 3.4 : 4.8, step);
    play = soften(play, action === 'play' ? 1 : 0, 4.5, step);
    if (action === 'play' && finite(input?.target)) {
      object.updateWorldMatrix(true, false); localTarget.copy(input.target); object.worldToLocal(localTarget); localTarget.sub(headPivot);
      playYaw = clamp(Math.atan2(localTarget.x, localTarget.z), -.34, .34);
      playPitch = clamp(Math.atan2(noseOffset.y, noseOffset.z + .047) - Math.atan2(localTarget.y, Math.hypot(localTarget.x, localTarget.z)), -.29, .25);
    }
    const quiet = (1 - meal) * (1 - play), r = response;
    const side = zone => gestures[zone].side;
    const comfortable = clamp(r.pet + r.ear + r.chest + r.back);
    const alert = clamp(r.nose + r.paw + r.tail);
    const phase = clock % 12, glance = smooth(7, 7.7, phase) * (1 - smooth(8.7, 10.1, phase)) * (Math.floor(clock / 12) % 2 ? -1 : 1);
    const earAge = gestures.ear.age;
    const flick = earAge < 0 ? 0 : Math.sin(earAge * 20) * Math.exp(-earAge * 4.2) * smooth(.03, .12, earAge);
    const noseAge = gestures.nose.age;
    const sniff = noseAge >= .35 && noseAge < 1.5 ? Math.sin((noseAge - .35) * 14) * (1 - smooth(.9, 1.5, noseAge)) : 0;
    const backAge = gestures.back.age;
    const backWave = backAge < 0 ? 0 : Math.sin(backAge * 9) * Math.exp(-backAge * 1.6);
    const anticipation = touching ? (1 - smooth(.08, .20, holdAge)) * smooth(0, .045, holdAge) : 0;
    const yawTarget = quiet * (.09 * glance * (1 - comfortable) - .045 * activeSide * anticipation
      + .24 * side('pet') * r.pet + .16 * side('ear') * r.ear + .33 * side('back') * r.back
      - .15 * side('nose') * r.nose + .22 * seekSide * seek);
    const pitchTarget = quiet * (-.10 * r.pet - .13 * r.ear - .21 * r.chest - .12 * r.nose + .10 * r.paw - .10 * seek) + .24 * meal + playPitch * play;
    const rollTarget = quiet * (-.15 * side('pet') * r.pet - .25 * side('ear') * r.ear - .10 * side('back') * r.back);
    pose.headPitch = stepSpring('headPitch', pitchTarget, step);
    pose.headYaw = stepSpring('headYaw', yawTarget + playYaw * play, step, 84, 18);
    pose.headRoll = stepSpring('headRoll', rollTarget, step);
    const neckPitch = stepSpring('neckPitch', .48 * meal - .06 * r.chest * quiet, step);
    const neckYaw = stepSpring('neckYaw', .075 * side('back') * r.back * quiet, step, 60, 16);
    const neckLean = stepSpring('neckLean', quiet * (.025 * side('pet') * r.pet + .028 * side('ear') * r.ear + .021 * seekSide * seek), step);
    const recoil = stepSpring('recoil', (-.033 * r.nose + .0045 * sniff) * quiet, step, 115, 21);
    pose.chestLift = stepSpring('chestLift', .027 * r.chest * quiet, step, 70, 17);
    const torsoRoll = stepSpring('torsoRoll', .045 * side('back') * r.back * quiet, step, 65, 16);
    const torsoRipple = stepSpring('torsoRipple', .012 * backWave * r.back * quiet, step, 120, 21);
    const pawAge = gestures.paw.age;
    const pawPulse = pawAge < 0 ? 0 : smooth(.12, .32, pawAge) * (1 - smooth(.67, 1.30, pawAge));
    pose.pawLift = stepSpring('pawLift', .038 * pawPulse * quiet, step, 100, 19);
    const blinkPhase = clock % 5.7;
    const blink = smooth(4.9, 4.98, blinkPhase) * (1 - smooth(5.04, 5.17, blinkPhase));
    pose.eyelid = stepSpring('eyelid', clamp(.58 * comfortable * quiet + .28 * seek + .95 * blink + .30 * r.nose * quiet), step, 200, 28);
    pose.seeking = seek;

    reset(); rotate(neck, neckPitch, neckYaw); neck.position.x += neckLean;
    neck.position.y += pose.chestLift - .018 * meal; neck.position.z += recoil;
    rotate(head, pose.headPitch, pose.headYaw, pose.headRoll);
    // Small local rib-cage movement leaves the separately rooted legs planted.
    rotate(torso, -.035 * r.chest * quiet + torsoRipple, 0, torsoRoll);
    torso.position.y += pose.chestLift * .45 + Math.sin(clock * 1.6) * .002;
    const earTilt = stepSpring('earTilt', .14 * r.ear * quiet, step, 100, 18);
    ears.forEach((ear, i) => {
      const s = rest.get(ear).position.x < 0 ? -1 : 1;
      const favored = s === side('ear') ? 1 : .35;
      rotate(ear, -.08 * r.pet * quiet + flick * .25 * favored * quiet, 0,
        s * (earTilt * favored + .20 * flick * favored * quiet));
    });
    eyelids.forEach(lid => { lid.scale.y = clamp(pose.eyelid); lid.visible = pose.eyelid > .008; });
    if (paws[gestures.paw.paw]) {
      const paw = paws[gestures.paw.paw]; paw.position.y += pose.pawLift;
      rotate(paw, -.20 * pawPulse * quiet);
    }
    const wagTarget = comfortable * (1 - alert * .8) * quiet + .38 * play + .25 * seek;
    tailDrive = soften(tailDrive, wagTarget, wagTarget > tailDrive ? 3.2 : 2.5, step);
    for (let i = 0; i < tail.length; i++) {
      const target = Math.sin(wagPhase - i * .58) * (.32 + i * .07) * tailDrive - side('tail') * .12 * r.tail * quiet;
      const angle = stepSpring(`tail${i}`, target, step, 80 - i * 12, 11 - i);
      pose.tailAngles[i] = angle; rotate(tail[i], -.055 * tailDrive, angle, 0);
    }
    object.updateMatrixWorld(true);
    const touchSoft = touching && !['nose', 'paw', 'tail'].includes(action);
    pressure = soften(pressure, touchSoft ? amount : 0, touchSoft ? 22 : 14, step);
    coat.uniforms.hanaPressure.value = pressure;
    coat.sync();
    coat.uniforms.hanaTravel.value = clamp(speed / .30);
    if (finite(input?.point)) { worldPoint.copy(input.point); object.localToWorld(worldPoint); coat.uniforms.hanaTouch.value.copy(worldPoint); }
    if (finite(input?.direction)) coat.uniforms.hanaBrush.value.copy(input.direction).transformDirection(object.matrixWorld);
    groundShade.position.copy(object.position); groundShade.position.y += .002;
    groundShade.quaternion.copy(object.quaternion).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0)));
    groundShade.scale.copy(object.scale);
  }
  function classifyTouch(point, intersectionOrObject = null) {
    let node = intersectionOrObject?.object || intersectionOrObject;
    while (node && node !== object.parent) {
      if (ZONES.includes(node.userData?.zone)) return node.userData.zone;
      node = node.parent;
    }
    // Compatibility for keyboard/older callers. Pointer interaction uses the
    // hit object's anatomical tag, including all moving ears, paws and tail.
    if (!finite(point)) return 'pet';
    if (point.distanceTo(localPosition(nose)) < .07) return 'nose';
    if (feetRest.some(p => point.distanceTo(p) < .14)) return 'paw';
    if (point.z < -.44) return 'tail';
    const h = localPosition(head);
    if (point.y > h.y - .16 && point.z > h.z - .08) return Math.abs(point.x - h.x) > .14 ? 'ear' : 'pet';
    return point.z > .16 ? 'chest' : 'back';
  }
  function facePosition() {
    object.updateWorldMatrix(true, true);
    if (eyelids.length) return eyelids.reduce((sum, lid) => sum.add(lid.getWorldPosition(new THREE.Vector3())), new THREE.Vector3()).multiplyScalar(1 / eyelids.length);
    return head.getWorldPosition(new THREE.Vector3());
  }
  update(0, 0);
  return {
    object, groundShade, displayName: '哈娜', update, beginTouch, classifyTouch,
    supportedActions: ['idle', ...ZONES, 'eat', 'play'],
    get bowlPosition() { object.updateWorldMatrix(true, false); return object.localToWorld(bowlLocal.clone()); },
    getMuzzlePosition() { object.updateWorldMatrix(true, true); return nose.getWorldPosition(new THREE.Vector3()); },
    getFacePosition: facePosition, getFocusPosition: facePosition,
    get focus() { return facePosition(); },
    getPlayTarget,
    getPlayPivot() { object.updateWorldMatrix(true, false); return object.localToWorld(headPivot.clone()); },
    metrics: { representation: 'fully volumetric articulated sheepdog', pose, response, gestures,
      restNose: noseRest.toArray(), bowlLocal: bowlLocal.toArray(), feetRest: feetRest.map(p => p.toArray()),
      rig: { head, neck, torso, ears, eyelids, tail, paws, nose },
      camera: { fullDirection: [.58, .25, 1], nearDirection: [.32, .14, 1], maxAzimuth: Math.PI } },
    dispose() {
      coat.dispose(); body.dispose(); groundShade.geometry.dispose(); groundShade.material.map.dispose(); groundShade.material.dispose();
      object.removeFromParent(); groundShade.removeFromParent();
    },
  };
}
