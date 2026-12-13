import * as THREE from 'three';

const RADIUS = .041, DRAG = .62;
const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), -RADIUS);
const up = new THREE.Vector3(0, 1, 0);

// A ground ball rolls at its surface speed. A pass returns only when the ball
// reaches the moving front paw on Hana's actual rendered mesh.
export function createRoomRoll(dog, onReturn = () => {}) {
  const object = new THREE.Group();
  object.name = 'CarpetBall'; object.visible = false;
  const material = new THREE.MeshStandardMaterial({ color:0xffffff, roughness:.88 });
  material.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 ballPoint;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nballPoint = normalize(position);');
    shader.fragmentShader = 'varying vec3 ballPoint;\n' + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      vec3 p = normalize(ballPoint);
      float seam = abs(abs(p.y + .34 * (p.x*p.x - p.z*p.z)) - .39);
      float band = 1. - smoothstep(.028, .060, seam);
      float nap = .5 + .5*sin(195.*p.x + 113.*p.z)*sin(182.*p.y - 71.*p.z);
      diffuseColor.rgb *= mix(vec3(.12,.29,.26), vec3(.79,.70,.47), band) * (.91 + .12*nap);
    `);
  };
  const ball = new THREE.Mesh(new THREE.SphereGeometry(RADIUS, 32, 24), material);
  ball.name = 'FeltBall'; ball.castShadow = ball.receiveShadow = true;
  const shadeMaterial = new THREE.ShaderMaterial({
    transparent:true, depthWrite:false,
    vertexShader:`varying vec2 rugUV;
      void main(){ rugUV=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader:`varying vec2 rugUV;
      void main(){ float d=2.*length(rugUV-.5); gl_FragColor=vec4(.11,.086,.055,.34*(1.-smoothstep(.06,1.,d)));
      #include <colorspace_fragment>
      }`,
  });
  const shade = new THREE.Mesh(new THREE.PlaneGeometry(RADIUS*2.9,RADIUS*2.9), shadeMaterial);
  shade.rotation.x = -Math.PI/2;
  object.add(ball,shade);
  const position = ball.position, velocity = new THREE.Vector3(), delta = new THREE.Vector3();
  const axis = new THREE.Vector3(), toe = new THREE.Vector3(), rack = new THREE.Vector3();
  const heading = new THREE.Vector3(), forwardRay = new THREE.Raycaster();
  const ray = new THREE.Raycaster(), point = new THREE.Vector3();
  let active = false, phase = 'ready', offers = 0, contacts = 0, elapsed = 0, paw = 0, reaching = false, freeAim = false;
  let tier=0, rally=0, returnLine=0;
  function show(bond=0,side=1) {
    tier=bond; rally=0;
    active = object.visible = true; phase = 'ready'; offers = contacts = 0;
    velocity.set(0, 0, 0); ball.rotation.set(.37, .1, -.28);
    // Keep the offer within a foreleg's reach and in view on a narrow phone.
    rack.copy(dog.getPawToe(side)); rack.y = RADIUS; rack.z += .32;
    rack.x += side ? .048 : -.048; position.copy(rack);
    returnLine=rack.z;
    shade.position.set(position.x,.0008,position.z);
  }
  function send(side = 0, strength = .55, swipe = null) {
    if (!active || phase !== 'ready') return false;
    rack.copy(position);
    freeAim = Boolean(swipe && swipe.lengthSq() > .0001);
    paw = side === 0 ? (offers % 2 === 0 ? 1 : 0) : (side < 0 ? 0 : 1);
    toe.copy(dog.getPawToe(paw)); toe.y = RADIUS;
    const distance = position.distanceTo(toe);
    const power = THREE.MathUtils.clamp(strength,0,1);
    if (freeAim) {
      // The finger sets the bearing on the rug. Limit the impulse near the
      // edge of arm's reach so an errant pass still stops in the play area.
      velocity.copy(swipe).setY(0).normalize();
      const spanX = velocity.x > 0 ? .37-position.x : -.37-position.x;
      const spanZ = velocity.z > 0 ? .98-position.z : .16-position.z;
      const travel = Math.max(0,Math.min(.32+.45*power,
        Math.abs(velocity.x)>.001 ? spanX/velocity.x : Infinity,
        Math.abs(velocity.z)>.001 ? spanZ/velocity.z : Infinity));
      velocity.multiplyScalar(Math.sqrt(2*DRAG*travel));
    } else {
      velocity.subVectors(toe, position).normalize().multiplyScalar(Math.sqrt(2*DRAG*distance + (.20+.36*power)**2));
    }
    offers++; phase = 'towards'; elapsed = 0; reaching = false;
    return true;
  }
  function stepMotion(dt) {
    const speed = velocity.length();
    if (speed < .001) return;
    const next = Math.max(0, speed - DRAG * dt);
    const travel = (speed + next) * .5 * Math.min(dt, speed / DRAG);
    delta.copy(velocity).multiplyScalar(1 / speed);
    position.addScaledVector(delta, travel);
    axis.crossVectors(up, delta);
    ball.rotateOnWorldAxis(axis, travel / RADIUS);
    velocity.multiplyScalar(next / speed);
  }
  function tapBack(index, hit) {
    if (!reaching || paw !== index) dog.batBall(index);
    paw = index; phase = 'back'; contacts++; rally++;
    // At first the player gets the same pass back. A familiar dog plays
    // across the rug. Vary the outbound impulse at contact, never teleport.
    if (tier>=2) {
      const lane=tier===2 ? [-.10,.10] : [-.135,.045,.13,-.055,.11];
      rack.x=lane[(rally-1)%lane.length];
      rack.z=returnLine+(tier===3 && rally%2 ? -.055 : 0);
    }
    const returnDistance = rack.distanceTo(position);
    velocity.subVectors(rack, position).normalize().multiplyScalar(Math.sqrt(2 * DRAG * returnDistance));
    onReturn({ paw, distance:hit.distance, radius:RADIUS, contacts, rally });
  }
  function tryReturn() {
    if (freeAim && !reaching) {
      paw = position.distanceToSquared(dog.getPawToe(0)) < position.distanceToSquared(dog.getPawToe(1)) ? 0 : 1;
    }
    toe.copy(dog.getPawToe(paw));
    const distance = toe.distanceTo(position);
    if (!reaching && distance < .118) { reaching = true; dog.batBall(paw); }
    if (distance <= RADIUS + .018) {
      ray.set(position, delta.subVectors(toe, position).normalize());
      ray.far = RADIUS + .002;
      const hit = ray.intersectObject(dog.surface, false)[0];
      if (hit && dog.classifyTouch(dog.object.worldToLocal(point.copy(hit.point)), hit) === 'paw') {
        tapBack(paw,hit); return;
      }
    }
    if (!freeAim || position.z>.56 || Math.abs(position.x)>.31 || velocity.lengthSq()<.00004) return;
    // Glancing passes may meet the side of a forepaw. A ball reaching the
    // chest instead loses momentum against the coat and drops back on the rug.
    forwardRay.set(position,heading.copy(velocity).normalize()); forwardRay.far=RADIUS+.002;
    const surfaceHit=forwardRay.intersectObject(dog.surface,false)[0];
    if (!surfaceHit) return;
    const local=dog.object.worldToLocal(point.copy(surfaceHit.point));
    if (local.z>.26 && dog.classifyTouch(local,surfaceHit)==='paw') tapBack(local.x<0 ? 0 : 1,surfaceHit);
    else { phase='loose'; velocity.multiplyScalar(-.22); }
  }
  function update(dt) {
    if (!active) return;
    elapsed += dt;
    const steps = Math.max(1, Math.ceil(dt * 90)), h = dt / steps;
    for (let i = 0; i < steps && phase !== 'ready'; i++) {
      stepMotion(h);
      if (phase === 'towards') tryReturn();
      if (velocity.lengthSq() < .00004 || elapsed > 4) {
        if (phase!=='back') rally=0;
        phase = 'ready';
      }
    }
    shade.position.set(position.x,.0008,position.z);
  }
  return {
    object, start:show, send, update,
    stop() { active = object.visible = false; phase = 'ready'; velocity.set(0, 0, 0); },
    get active() { return active; }, get phase() { return phase; }, get contacts() { return contacts; },
    getWorldPosition() { return object.localToWorld(point.copy(position)).clone(); },
    hits(pointerRay, tolerance) {
      return pointerRay.distanceSqToPoint(position) <= (RADIUS + tolerance) ** 2
        && delta.subVectors(position, pointerRay.origin).dot(pointerRay.direction) > 0;
    },
    rugPoint(pointerRay) { return pointerRay.intersectPlane(ground,point) ? point.clone() : null; },
    dispose() { ball.geometry.dispose(); material.dispose(); shade.geometry.dispose(); shadeMaterial.dispose(); object.removeFromParent(); },
  };
}
