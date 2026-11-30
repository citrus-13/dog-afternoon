import * as THREE from 'three';

const RADIUS = .043;
const UP = new THREE.Vector3(0, 1, 0);
const clamp = (x) => THREE.MathUtils.clamp(Number.isFinite(x) ? x : 0, -1, 1);

// A soft ball on a cord: the player holds the cord above the dog's nose.
// All simulation coordinates are dog-local; the public world position/ray API
// also supports a translated or rotated dog. Add object beside dog.object.
export function createRoomPlay(dog, onContact = () => {}) {
  const object = new THREE.Group(); object.name = 'RoomNoseTarget'; object.visible = false;
  const ball = new THREE.Group(); ball.name = 'SoftNoseTarget'; object.add(ball);
  const fabric = new THREE.MeshStandardMaterial({ color: 0xad6040, roughness: .99, metalness: 0 });
  const seamMaterial = new THREE.MeshStandardMaterial({ color: 0xc98d68, roughness: 1 });
  const cordMaterial = new THREE.MeshStandardMaterial({ color: 0xb9a68c, roughness: 1 });
  const core = new THREE.Mesh(new THREE.SphereGeometry(RADIUS, 28, 20), fabric);
  core.castShadow = true; core.receiveShadow = true; ball.add(core);
  // Subtle raised stitched seams distinguish a soft fabric toy from a light orb.
  const seamGeometry = new THREE.TorusGeometry(RADIUS * .997, .00065, 4, 56);
  for (const angle of [0, Math.PI / 2]) {
    const seam = new THREE.Mesh(seamGeometry, seamMaterial);
    seam.rotation.y = angle; ball.add(seam);
  }
  const knot = new THREE.Mesh(new THREE.SphereGeometry(.006, 10, 8), cordMaterial);
  knot.position.y = RADIUS; knot.scale.set(.8, 1.4, .8); ball.add(knot);
  const ropeGeometry = new THREE.CylinderGeometry(.0018, .0018, 1, 5);
  const rope = Array.from({ length: 10 }, () => {
    const segment = new THREE.Mesh(ropeGeometry, cordMaterial);
    segment.castShadow = true; object.add(segment); return segment;
  });
  const position = new THREE.Vector3(), velocity = new THREE.Vector3();
  const rest = new THREE.Vector3(), anchor = new THREE.Vector3(), lastOffer = new THREE.Vector3();
  const nose = new THREE.Vector3(), direction = new THREE.Vector3();
  const a = new THREE.Vector3(), b = new THREE.Vector3(), delta = new THREE.Vector3();
  const localHit = new THREE.Vector3(), plane = new THREE.Plane();
  let active = false, u = 0, v = 0, age = 0, cooldown = 0, hold = 0, contacts = 0;
  let armed = true, separated = false, squish = 0;

  function target(x = u, y = v) {
    if (typeof dog.getPlayTarget !== 'function') throw new Error('Dog play target geometry is unavailable');
    dog.object.updateWorldMatrix(true, false);
    return dog.object.worldToLocal(dog.getPlayTarget(x, y));
  }
  function syncTransform() {
    object.position.copy(dog.object.position);
    object.quaternion.copy(dog.object.quaternion);
    object.scale.copy(dog.object.scale);
    object.updateMatrixWorld(true);
  }
  function updateRope() {
    // The upper end follows the player's hand; the contact impulse briefly
    // displaces the lower end. A small sag keeps the cord visually soft.
    anchor.copy(rest); anchor.y += 1.3;
    a.copy(position); a.y += RADIUS;
    for (let i = 0; i < rope.length; i++) {
      const t = (i + 1) / rope.length;
      b.copy(position).lerp(anchor, t); b.y += RADIUS * (1 - t);
      b.z += Math.sin(t * Math.PI) * .007;
      delta.subVectors(b, a);
      rope[i].position.copy(a).add(b).multiplyScalar(.5);
      rope[i].scale.set(1, delta.length(), 1);
      rope[i].quaternion.setFromUnitVectors(UP, delta.normalize());
      a.copy(b);
    }
  }
  function nearestTarget(point) {
    // Search the actual rig's attainable arc, avoiding assumptions about the
    // camera azimuth or this source dog's asymmetric nose/pivot.
    let bestU = 0, bestV = 0, score = Infinity;
    for (let iy = 0; iy <= 8; iy++) for (let ix = 0; ix <= 8; ix++) {
      const x = ix / 4 - 1, y = iy / 4 - 1;
      const distance = target(x, y).distanceToSquared(point);
      if (distance < score) { score = distance; bestU = x; bestV = y; }
    }
    for (const span of [.125, .03125]) {
      const centerU = bestU, centerV = bestV;
      for (let iy = -2; iy <= 2; iy++) for (let ix = -2; ix <= 2; ix++) {
        const x = clamp(centerU + ix * span), y = clamp(centerV + iy * span);
        const distance = target(x, y).distanceToSquared(point);
        if (distance < score) { score = distance; bestU = x; bestV = y; }
      }
    }
    u = bestU; v = bestV;
  }
  const api = {
    object,
    action: 'play',
    get active() { return active; },
    get contacts() { return contacts; },
    get radius() { return RADIUS; },
    start() {
      u = v = age = cooldown = hold = contacts = squish = 0;
      armed = true; separated = false; velocity.set(0, 0, 0);
      rest.copy(target()); lastOffer.copy(rest); position.copy(rest); ball.position.copy(position);
      ball.rotation.set(0, 0, 0); ball.scale.set(1, 1, 1);
      active = object.visible = true; syncTransform(); updateRope();
      return api.getWorldPosition();
    },
    stop() {
      active = object.visible = false;
      velocity.set(0, 0, 0); hold = squish = 0; armed = true;
    },
    // x follows dog-local yaw; y positive lowers the nose. Keyboard controls can
    // call this directly. Pointer controls should prefer the camera-aware API.
    steer(x, y) {
      if (!active) return false;
      u = clamp(x); v = clamp(y); return true;
    },
    // ray is THREE.Ray, camera is THREE.Camera. The screen-facing drag plane
    // passes through the current ball, then projects to the attainable nose arc.
    steerWorld(ray, camera) {
      if (!active || typeof ray?.intersectPlane !== 'function' || !camera) return false;
      syncTransform();
      camera.getWorldDirection(direction);
      plane.setFromNormalAndCoplanarPoint(direction, api.getWorldPosition());
      if (!ray.intersectPlane(plane, localHit)) return false;
      dog.object.worldToLocal(localHit); nearestTarget(localHit); return true;
    },
    getWorldPosition() { syncTransform(); return object.localToWorld(position.clone()); },
    getTarget() { return active ? api.getWorldPosition() : null; },
    update(dt) {
      if (!active) return null;
      const step = THREE.MathUtils.clamp(Number.isFinite(dt) ? dt : 0, 0, .05);
      age += step; cooldown = Math.max(0, cooldown - step);
      rest.copy(target());
      // Damped, bounded motion remains recoverable after a missed swipe. The
      // dog gets time to look at the stationary toy when the player pauses.
      const substeps = Math.max(1, Math.ceil(step / .0125)), h = step / substeps;
      for (let i = 0; i < substeps; i++) {
        delta.subVectors(rest, position).multiplyScalar(52);
        velocity.addScaledVector(delta, h).multiplyScalar(Math.exp(-8.8 * h));
        position.addScaledVector(velocity, h);
      }
      syncTransform();
      nose.copy(dog.getMuzzlePosition()); dog.object.worldToLocal(nose);
      const distance = nose.distanceTo(position);
      if (distance > RADIUS + .023) separated = true;
      // A settled offer earns one nudge. A fresh offer requires the player to
      // move the resting target at least 3 cm, plus physical separation. The
      // spring returning by itself cannot create another scored interaction.
      if (contacts > 0) armed = separated && rest.distanceTo(lastOffer) >= .03;
      // The marker is the measured nose-front centroid; 10 mm covers the
      // physical nose surface, not a generous screen-space hit radius.
      const touching = distance <= RADIUS + .010;
      hold = touching && armed && cooldown === 0 && age > .3 ? hold + step : 0;
      if (hold >= .07) {
        hold = 0; armed = false; separated = false; cooldown = .75; contacts++; squish = 1;
        lastOffer.copy(rest);
        direction.subVectors(position, nose);
        if (direction.lengthSq() < 1e-8) direction.set(0, .1, 1);
        direction.normalize();
        velocity.addScaledVector(direction, .48);
        const event = { count: contacts, distance, radius: RADIUS, point: nose.clone(), target: position.clone() };
        onContact(event);
      }
      squish *= Math.exp(-step * 11);
      ball.position.copy(position);
      ball.scale.set(1 + squish * .06, 1 + squish * .035, 1 - squish * .09);
      ball.rotation.x += velocity.z * step * 6;
      ball.rotation.z -= velocity.x * step * 6;
      updateRope();
      return api.getWorldPosition();
    },
    dispose() {
      api.stop();
      core.geometry.dispose(); seamGeometry.dispose(); knot.geometry.dispose(); ropeGeometry.dispose();
      fabric.dispose(); seamMaterial.dispose(); cordMaterial.dispose();
      object.removeFromParent();
    },
  };
  return api;
}
