import * as THREE from 'three';

// Keep Three's triangle intersection (including face indices and barycentric
// coordinates). Only the broad phase changes. Groups use the fixed topology,
// while their bounds always describe the currently posed vertices.
export function indexCoatSurface(surface) {
  const geometry = surface.geometry;
  const positions = geometry.getAttribute('position');
  const vertices = positions.array, indices = geometry.index.array;
  const origin = geometry.boundingBox.min.clone();
  const span = geometry.boundingBox.getSize(new THREE.Vector3()), cell = .10;
  const columns = 1+Math.ceil(span.x/cell), rows = 1+Math.ceil(span.y/cell);
  const byCell = new Map();
  for (let start=0; start<indices.length; start+=3) {
    const a=3*indices[start], b=3*indices[start+1], c=3*indices[start+2];
    const x=Math.floor(((vertices[a]+vertices[b]+vertices[c])/3-origin.x)/cell);
    const y=Math.floor(((vertices[a+1]+vertices[b+1]+vertices[c+1])/3-origin.y)/cell);
    const z=Math.floor(((vertices[a+2]+vertices[b+2]+vertices[c+2])/3-origin.z)/cell);
    const key=x+columns*(y+rows*z);
    if (!byCell.has(key)) byCell.set(key,{indices:[], faces:[]});
    const group=byCell.get(key);
    group.indices.push(indices[start],indices[start+1],indices[start+2]);
    group.faces.push(start/3);
  }
  const groups = Array.from(byCell.values(), group => {
    const part = new THREE.BufferGeometry();
    part.attributes = geometry.attributes;
    part.setIndex(new THREE.BufferAttribute(new indices.constructor(group.indices),1));
    part.boundingBox = new THREE.Box3();
    part.boundingSphere = new THREE.Sphere();
    return {part, faces:Uint32Array.from(group.faces),
      offsets:Uint32Array.from(new Set(group.indices), vertex => 3*vertex)};
  });
  const inverse = new THREE.Matrix4(), localRay = new THREE.Ray();
  const probe = new THREE.Mesh(geometry, surface.material), hits = [];
  const exact = surface.raycast;
  let version = -1;

  function refit() {
    for (const {part,offsets} of groups) {
      const {min,max}=part.boundingBox;
      part.boundingBox.makeEmpty();
      for (let i=0; i<offsets.length; i++) {
        const j=offsets[i], x=vertices[j], y=vertices[j+1], z=vertices[j+2];
        if (x<min.x) min.x=x;
        if (y<min.y) min.y=y;
        if (z<min.z) min.z=z;
        if (x>max.x) max.x=x;
        if (y>max.y) max.y=y;
        if (z>max.z) max.z=z;
      }
      part.boundingBox.getBoundingSphere(part.boundingSphere);
    }
    version=positions.version;
  }
  surface.raycast = (raycaster, intersections) => {
    inverse.copy(surface.matrixWorld).invert();
    localRay.copy(raycaster.ray).applyMatrix4(inverse);
    if (!localRay.intersectsBox(geometry.boundingBox)) return;
    if (version!==positions.version) refit();
    probe.matrixWorld.copy(surface.matrixWorld);
    for (const {part,faces} of groups) {
      if (!localRay.intersectsBox(part.boundingBox)) continue;
      probe.geometry=part;
      const first=hits.length;
      exact.call(probe,raycaster,hits);
      for (let i=first;i<hits.length;i++) {
        hits[i].object=surface;
        hits[i].faceIndex=faces[hits[i].faceIndex];
      }
    }
    if (hits.length>1) hits.sort((a,b)=>a.distance-b.distance || a.faceIndex-b.faceIndex);
    for (const hit of hits) intersections.push(hit);
    hits.length=0;
  };
  return () => {
    surface.raycast=exact;
    for (const {part} of groups) part.dispose();
  };
}
