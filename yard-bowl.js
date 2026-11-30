import * as THREE from 'three';

// A 27 cm domestic steel bowl. Distances are metres, matching the dog rig.
export function createYardBowl() {
  const object = new THREE.Group();
  object.name = 'demo-dog-dish';
  const dish = new THREE.Group();
  dish.name = 'steel-bowl';
  object.add(dish);
  const geometries = new Set(), materials = new Set();
  const geometry = g => (geometries.add(g), g);
  const material = m => (materials.add(m), m);
  // Restrained concentric brushing breaks up the reflected sky without making
  // the steel look chrome-plated. A data texture also works without a canvas.
  const brushing = new Uint8Array(128 * 128 * 4);
  for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) {
    const v = Math.round(219 + 15 * Math.sin(y * 2.71) + 4 * Math.sin(x * .23 + y));
    const i = (y * 128 + x) * 4;
    brushing[i] = brushing[i+1] = brushing[i+2] = v;
    brushing[i+3] = 255;
  }
  const brushMap = new THREE.DataTexture(brushing,128,128);
  brushMap.wrapS = brushMap.wrapT = THREE.RepeatWrapping;
  brushMap.needsUpdate = true;
  const steel = material(new THREE.MeshStandardMaterial({ color:0xb8bcbb,
    roughness:.49, roughnessMap:brushMap, metalness:.9, envMapIntensity:.8 }));
  const rimSteel = material(new THREE.MeshStandardMaterial({ color:0xc2c5c3,
    roughness:.34, metalness:.92, envMapIntensity:.8 }));
  const rubber = material(new THREE.MeshStandardMaterial({ color:0x292a27, roughness:.94 }));
  const frameSteel = material(new THREE.MeshStandardMaterial({ color:0x303431, roughness:.76, metalness:.45 }));
  function mesh(g, m, parent = dish) {
    const result = new THREE.Mesh(geometry(g), m);
    result.castShadow = true;
    result.receiveShadow = true;
    parent.add(result);
    return result;
  }
  const profile = [
    [0,.006],[.081,.006],[.090,.010],[.103,.026],[.119,.049],
    [.130,.061],[.132,.064],[.128,.065],[.123,.059],
    [.114,.047],[.098,.025],[.085,.016],[0,.016]
  ].map(([x,y]) => new THREE.Vector2(x,y));
  mesh(new THREE.LatheGeometry(profile,80),steel);
  const lip = mesh(new THREE.TorusGeometry(.130,.0035,10,80),rimSteel);
  lip.rotation.x = Math.PI / 2;
  lip.position.y = .064;
  const foot = mesh(new THREE.TorusGeometry(.083,.003,8,64),rubber);
  foot.rotation.x = Math.PI / 2;
  foot.position.y = .003;

  // Two slender bent steel side frames hold a snug ring beneath the rubber
  // foot. Open space stays visible below the bowl; splayed feet touch ground.
  // Merge the three local primitives to keep the holder to one draw call.
  const stand = mesh(new THREE.BufferGeometry(),frameSteel,object);
  stand.name = 'steel-bowl-holder';
  let lastLift = -1;
  const foodSurface = .052;
  function setFoodHeight(y = foodSurface) {
    const lift = Math.max(0,Number.isFinite(y) ? y - foodSurface : 0);
    dish.position.y = lift;
    stand.visible = lift > .018;
    if (!stand.visible || Math.abs(lift-lastLift) < .0001) return;
    lastLift = lift;
    const rod=.004, top=lift-rod, bend=Math.min(.019,lift*.2);
    const ring = new THREE.TorusGeometry(.083,rod,8,64);
    ring.rotateX(Math.PI/2);
    ring.translate(0,top,0);
    const parts=[ring];
    for (const x of [-.083,.083]) {
      const p = (height,z) => new THREE.Vector3(x,height,z);
      const path = new THREE.CurvePath();
      path.add(new THREE.LineCurve3(p(rod,-.14),p(rod,-.12)));
      path.add(new THREE.LineCurve3(p(rod,-.12),p(top-bend,-.073)));
      path.add(new THREE.QuadraticBezierCurve3(p(top-bend,-.073),p(top,-.073),p(top,-.073+bend)));
      path.add(new THREE.LineCurve3(p(top,-.073+bend),p(top,.073-bend)));
      path.add(new THREE.QuadraticBezierCurve3(p(top,.073-bend),p(top,.073),p(top-bend,.073)));
      path.add(new THREE.LineCurve3(p(top-bend,.073),p(rod,.12)));
      path.add(new THREE.LineCurve3(p(rod,.12),p(rod,.14)));
      parts.push(new THREE.TubeGeometry(path,64,rod,8,false));
    }
    const next = new THREE.BufferGeometry();
    // Non-indexed attributes can be concatenated without another dependency.
    const flat = parts.map(part => { const result=part.toNonIndexed(); part.dispose(); return result; });
    for (const name of ['position','normal','uv']) {
      const length=flat.reduce((n,part)=>n+part.attributes[name].array.length,0);
      const values=new Float32Array(length);
      let offset=0;
      for (const part of flat) { values.set(part.attributes[name].array,offset); offset+=part.attributes[name].array.length; }
      next.setAttribute(name,new THREE.BufferAttribute(values,flat[0].attributes[name].itemSize));
    }
    for (const part of flat) part.dispose();
    next.computeBoundingSphere();
    geometries.delete(stand.geometry);
    stand.geometry.dispose();
    stand.geometry = geometry(next);
  }
  setFoodHeight();

  let seed = 39281;
  const random = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  const slots = [];
  // Offset, rotated layers pack the sloping bowl from its actual inner floor.
  // The top layer narrows into an uneven mound; pellets are about 10-14 mm.
  for (let layer=0;layer<5;layer++) {
    const radius = [.072,.080,.088,.101,.092][layer];
    const row = [];
    const angle = layer * 2.399;
    const c = Math.cos(angle), s = Math.sin(angle);
    for (let z=-10;z<=10;z++) for (let x=-10;x<=10;x++) {
      const px = (x + (z & 1)*.5)*.014;
      const pz = z*.0123;
      if (Math.hypot(px,pz) > radius) continue;
      const jitterX = px + (random()-.5)*.004, jitterZ = pz + (random()-.5)*.004;
      const crown = layer === 4 ? .004*(1-Math.hypot(px,pz)/radius) : 0;
      row.push({ x:jitterX*c-jitterZ*s, y:.023+layer*.0085+crown+(random()-.5)*.003,
        z:jitterX*s+jitterZ*c, rotation:[(random()-.5)*.7,random()*Math.PI*2,(random()-.5)*.7],
        scale:[.0058+random()*.0012,.0038+random()*.0007,.0048+random()*.001], rank:random() });
    }
    row.sort((a,b) => a.rank-b.rank);
    slots.push(...row);
  }
  const kibbleMaterial = material(new THREE.MeshStandardMaterial({color:0xffffff,roughness:.97,metalness:0}));
  const kibbleGeometry = geometry(new THREE.IcosahedronGeometry(1,1));
  // Thick, irregular pellets with rough facets rather than thin flakes.
  const vertices = kibbleGeometry.attributes.position;
  for (let i=0;i<vertices.count;i++) {
    const irregular = .88 + Math.sin(vertices.getX(i)*31+vertices.getY(i)*17+vertices.getZ(i)*23)*.12;
    vertices.setXYZ(i,vertices.getX(i)*irregular,vertices.getY(i)*irregular,vertices.getZ(i)*irregular);
  }
  kibbleGeometry.computeVertexNormals();
  const kibble = new THREE.InstancedMesh(kibbleGeometry,kibbleMaterial,slots.length);
  kibble.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  kibble.castShadow = kibble.receiveShadow = true;
  kibble.frustumCulled = false;
  dish.add(kibble);
  const transform = new THREE.Object3D();
  const color = new THREE.Color();
  const chestnuts = [0x542b15,0x63361b,0x704021,0x492714,0x5d3017,0x774523];
  for(let i=0;i<slots.length;i++) kibble.setColorAt(i,color.setHex(chestnuts[Math.floor(random()*chestnuts.length)]));
  let initialized = false, settled = false, target = 0, previous = 0, age = 0, activeCount = 0;
  function update(dt, elapsed, grams) {
    const next = Math.round(THREE.MathUtils.clamp(Number(grams)||0,0,30)/30*slots.length);
    if (initialized && next === target && settled) return;
    if (!initialized) {
      initialized = true;
      target = previous = activeCount = next;
      age = 10; // A refreshed bowl is already filled, never re-dispensed.
    } else if (next !== target) {
      previous = activeCount;
      target = next;
      settled = false;
      age = 0;
    }
    age += Math.max(0,Math.min(Number(dt)||0,.1));
    const filling = target > previous;
    const difference = Math.abs(target - previous);
    activeCount = filling ? Math.min(target,previous+Math.ceil(Math.min(1,age/1.35)*difference))
      : Math.max(target,previous-Math.floor(Math.min(1,age/2.8)*difference));
    for(let i=0;i<slots.length;i++) {
      const slot = slots[i];
      transform.position.set(slot.x,slot.y,slot.z);
      transform.rotation.set(...slot.rotation);
      transform.scale.set(...slot.scale);
      if (i >= activeCount) transform.scale.setScalar(0);
      else if (filling && i >= previous) {
        const start = (i-previous)/Math.max(1,difference)*1.35;
        const fall = Math.max(0,Math.min(1,(age-start)/.38));
        const remaining = 1-fall*fall;
        // A short pour originates directly over this dish; no device is shown.
        transform.position.set(slot.x*fall,slot.y+.24*remaining,slot.z*fall);
        transform.rotation.x += remaining*4;
        transform.rotation.z += remaining*2;
      }
      transform.updateMatrix();
      kibble.setMatrixAt(i,transform.matrix);
    }
    kibble.instanceMatrix.needsUpdate = true;
    settled = difference === 0 || age >= (filling ? 1.73 : 2.8);
  }
  update(0,0,0);
  initialized = false; // Parent's first update establishes the persisted state.
  return { object, update, setFoodHeight, dispose() {
    kibble.dispose();
    brushMap.dispose();
    for(const g of geometries) g.dispose();
    for(const m of materials) m.dispose();
    object.removeFromParent();
  }};
}
