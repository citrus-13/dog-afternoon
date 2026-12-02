import * as THREE from 'three';
import { createCoat } from './hana-coat.js?v=hana-face-2';
import { indexCoatSurface } from './hana-picking.js?v=rest-1';

// The face photographs and body reference views follow a single closed mesh.
// Rest coordinates keep each coat marking attached throughout the animation.
export async function createHanaProneBody() {
  const base = new URL('./assets/hana-prone/', import.meta.url);
  // Keep the asset names usable from disk as well as over HTTP.
  const fitted = name => {
    const url = new URL(name, base);
    if (url.protocol !== 'file:') url.searchParams.set('v','hana-face-2');
    return url;
  };
  const [buffer, atlas, face, portrait, info] = await Promise.all([
    fetch(fitted('body.bin')).then(r => { if (!r.ok) throw new Error('Hana geometry unavailable'); return r.arrayBuffer(); }),
    new THREE.TextureLoader().loadAsync(new URL('coat-atlas.webp', base).href),
    new THREE.TextureLoader().loadAsync(new URL('face-colour.webp', base).href),
    new THREE.TextureLoader().loadAsync(new URL('../rana.webp', base).href),
    fetch(fitted('model.json')).then(r => r.json()),
  ]);
  const header = new DataView(buffer);
  if (header.getUint32(0, true) !== 0x414e4148) throw new Error('Unexpected Hana body data');
  const count = header.getUint32(4, true), indexCount = header.getUint32(8, true);
  const position = new Float32Array(buffer, 12, count * 3).slice();
  const normal = new Float32Array(buffer, 12 + count * 12, count * 3).slice();
  const indexOffset=12+count*24;
  const IndexArray=buffer.byteLength-indexOffset===indexCount*2?Uint16Array:Uint32Array;
  const index = new IndexArray(buffer,indexOffset,indexCount).slice();
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  geometry.setAttribute('restPosition', new THREE.BufferAttribute(position.slice(), 3));
  geometry.setAttribute('restNormal', new THREE.BufferAttribute(normal.slice(), 3));
  geometry.setIndex(new THREE.BufferAttribute(index, 1));
  geometry.computeBoundingBox(); geometry.computeBoundingSphere();
  for (const texture of [atlas, face, portrait]) {
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
  }
  const eyes = info.landmarks.eyes.map(p => new THREE.Vector3().fromArray(p));
  const coat = createCoat(geometry, atlas, portrait, face, eyes);
  const object = new THREE.Group(); object.name = 'HanaProne';
  const surface = new THREE.Mesh(geometry, coat.material); surface.name = 'HanaCoherentSurface';
  const releaseIndex = indexCoatSurface(surface);
  surface.castShadow = true; surface.receiveShadow = true; surface.frustumCulled = false;
  surface.userData.zone = 'back'; object.add(surface, coat.hairs);
  const V = (x,y,z) => new THREE.Vector3(x,y,z);
  const landmarks = {
    nose: new THREE.Vector3().fromArray(info.nose), eyes,
    leftEar:V(-.132,.283,.300),rightEar:V(.132,.283,.300),
    headPivot:V(0,.258,.250), paws:[V(-.11,.037,.443),V(.105,.037,.443),V(-.20,.04,-.24),V(.20,.04,-.24)],
    tailBase:V(0,.075,-.365),tailTip:V(-.025,.046,-.505),
  };
  return { object, surface, landmarks, info, setCoatPose:coat.setPose,
    dispose() { releaseIndex(); geometry.dispose(); coat.dispose(); atlas.dispose(); face.dispose(); portrait.dispose(); },
  };
}
