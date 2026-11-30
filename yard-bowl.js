import * as THREE from 'three';

// All geometry is local: a glazed ceramic dish and individual kibble pieces.
export function createYardBowl() {
  const object = new THREE.Group();
  object.name = 'demo-dog-dish';
  const dish = new THREE.Group();
  object.add(dish);
  const geometries = new Set(), materials = new Set();
  const geometry = g => (geometries.add(g), g);
  const material = m => (materials.add(m), m);
  const glaze = material(new THREE.MeshPhysicalMaterial({ color: 0xc2d3bf, roughness: .25,
    metalness: 0, clearcoat: .8, clearcoatRoughness: .15 }));
  const rimGlaze = material(new THREE.MeshPhysicalMaterial({ color: 0x658d7c, roughness: .23,
    clearcoat: .9, clearcoatRoughness: .14 }));
  const unglazed = material(new THREE.MeshStandardMaterial({ color: 0xbbb1a0, roughness: .95 }));
  const wood = material(new THREE.MeshStandardMaterial({ color: 0x927052, roughness: .78 }));
  function mesh(g, m, parent = dish) {
    const result = new THREE.Mesh(geometry(g), m);
    result.castShadow = true;
    result.receiveShadow = true;
    parent.add(result);
    return result;
  }
  const profile = [
    [0,.008],[.111,.008],[.126,.012],[.143,.023],[.163,.046],
    [.183,.074],[.19,.087],[.189,.094],[.183,.098],[.176,.094],
    [.17,.081],[.153,.058],[.131,.035],[.109,.027],[0,.027]
  ].map(([x,y]) => new THREE.Vector2(x,y));
  mesh(new THREE.LatheGeometry(profile, 96), glaze);
  const lip = mesh(new THREE.TorusGeometry(.182,.004,10,96), rimGlaze);
  lip.rotation.x = Math.PI / 2;
  lip.position.y = .094;
  const foot = mesh(new THREE.TorusGeometry(.109,.006,10,80), unglazed);
  foot.rotation.x = Math.PI / 2;
  foot.position.y = .006;
  // Fine concentric moulding beneath the lip makes the dish read as ceramic.
  const mould = mesh(new THREE.TorusGeometry(.175,.0017,6,80), glaze);
  mould.rotation.x = Math.PI / 2;
  mould.position.y = .066;

  const stand = new THREE.Group();
  object.add(stand);
  const support = mesh(new THREE.TorusGeometry(.113,.014,10,64), wood, stand);
  support.rotation.x = Math.PI / 2;
  const legGeometry = geometry(new THREE.CylinderGeometry(.012,.016,1,10));
  const legs = Array.from({length:3}, (_, i) => {
    const leg = new THREE.Mesh(legGeometry, wood);
    const angle = i * Math.PI * 2 / 3;
    leg.position.set(Math.cos(angle)*.104,0,Math.sin(angle)*.104);
    leg.castShadow = leg.receiveShadow = true;
    stand.add(leg);
    return leg;
  });
  function setFoodHeight(y = .075) {
    const lift = Math.max(0, Number.isFinite(y) ? y - .075 : 0);
    dish.position.y = lift;
    stand.visible = lift > .015;
    support.position.y = Math.max(0,lift - .006);
    for (const leg of legs) {
      leg.scale.y = Math.max(.001,lift - .008);
      leg.position.y = leg.scale.y / 2;
    }
  }
  setFoodHeight();

  let seed = 39281;
  const random = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  const slots = [];
  // Packed shallow layers remain within the sloping inner wall of the dish.
  for (let layer=0;layer<4;layer++) {
    const radius = .103 + layer * .011;
    const row = [];
    const angle = layer * 2.399;
    const c = Math.cos(angle), s = Math.sin(angle);
    for (let z=-6;z<=6;z++) for (let x=-6;x<=6;x++) {
      const px = (x + (z & 1)*.5)*.025;
      const pz = z*.0217;
      if (Math.hypot(px,pz) > radius) continue;
      const jitterX = px + (random()-.5)*.010, jitterZ = pz + (random()-.5)*.010;
      row.push({ x:jitterX*c-jitterZ*s, y:.037+layer*.014+(random()-.5)*.006,
        z:jitterX*s+jitterZ*c, rotation:[random()*.5,random()*Math.PI*2,random()*.5],
        scale:[.010+random()*.003,.007+random()*.002,.0075+random()*.002], rank:random() });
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
    for(const g of geometries) g.dispose();
    for(const m of materials) m.dispose();
    object.removeFromParent();
  }};
}
