// Distance is measured on the undeformed coat. A held finger, camera motion
// and the dog moving underneath the hand cannot build up a soothing stroke.
const softZones = new Set(['pet', 'ear', 'cheek', 'chin', 'back', 'chest']);
const approach = (value, target, rate, dt) => value + (target-value)*-Math.expm1(-rate*dt);

export function createHanaRest() {
  let distance = 0, movingTime = 0, sinceStroke = 0, afterRelease = -1;
  let asleep = false, onCoat = false, napTime = 0, sinceWake = Infinity, side = 1;
  let strideX = 0, strideY = 0, strideZ = 0, strideTime = 0;
  const pose = { depth:0, lids:0, side:1, waking:false };

  function warmth() {
    return Math.min(1, distance/.17, movingTime/1.35);
  }
  function endPass() {
    strideX = strideY = strideZ = strideTime = 0;
  }
  function cancel() {
    distance = movingTime = sinceStroke = 0;
    onCoat = false;
    afterRelease = -1;
    endPass();
  }
  function wake() {
    if (asleep) sinceWake = 0;
    asleep = false;
    napTime = 0;
    cancel();
  }
  function sample(zone, input, delta, seconds) {
    afterRelease = -1;
    const travel = input.moved ? Math.hypot(delta.x,delta.y,delta.z) : 0;
    if (!softZones.has(zone) || input.strength > .83 || (travel > .009 && input.speed > .65)) {
      wake();
      return;
    }
    onCoat = true;
    if (asleep || travel < .0004) return;
    if (travel > .050 || input.speed > .48) { endPass(); return; }
    strideX += delta.x; strideY += delta.y; strideZ += delta.z;
    strideTime += Math.min(seconds,.12,travel/.045);
    const span = Math.hypot(strideX,strideY,strideZ);
    if (span < .011) return;
    if (Math.abs(input.restPoint.x) > .025) side = Math.sign(input.restPoint.x);
    distance = Math.min(.25, distance + span);
    movingTime = Math.min(2, movingTime + Math.min(strideTime,span/.045));
    sinceStroke = 0;
    endPass();
  }
  function release() {
    onCoat = false;
    endPass();
    if (!asleep && warmth() === 1) afterRelease = 0;
  }
  function advance(dt) {
    sinceStroke += dt;
    sinceWake += dt;
    if (afterRelease >= 0) {
      afterRelease += dt;
      if (afterRelease >= .30) {
        asleep = true;
        pose.side = side;
        cancel();
      }
    }
    if (!onCoat && sinceStroke > 2.4) {
      distance = Math.max(0, distance-.06*dt);
      movingTime = Math.max(0, movingTime-.55*dt);
    }
    if (asleep) {
      napTime += dt;
      if (napTime > 34) wake();
    }
    // The eyelids lead in both directions. On waking the eyes open while
    // the chin is still low, before the weight comes off the forelegs.
    pose.lids = approach(pose.lids, asleep ? 1 : .58*warmth(), asleep ? 3.4 : 9, dt);
    pose.waking = sinceWake < .66;
    if (asleep || sinceWake > .13) pose.depth = approach(pose.depth, asleep ? 1 : 0, asleep ? 1.65 : 3.2, dt);
    return pose;
  }
  return {
    sample, release, cancel, wake, advance,
    get asleep() { return asleep; },
    get drowsy() { return !asleep && warmth() === 1; },
  };
}
