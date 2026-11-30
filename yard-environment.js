import * as THREE from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';

const asset = name => new URL(`./assets/yard/env-${name}?v=studio-garden-2`, import.meta.url).href;

// One photograph supplies both the floor and the surrounding garden. The capture
// height is a scene-scale estimate, in metres; the dog and contact floor use y=0.
const CAPTURE_HEIGHT = 1.55;
const GARDEN_RADIUS = 36;
const GARDEN_YAW = -.60;

// A shallow image-based reconstruction of the enclosed garden. A conventional
// grounded skybox bends the lower half of a wall onto the floor. Here every
// photographic ray hits either the actual ground plane or an upright boundary
// plane. A fence post therefore stays vertical across the capture-height line.
// Distances are estimates from the visible ground contacts, not a 3D survey.
const BOUNDARIES = [
  { u: .17, distance: 7.0 }, // White terrace wall and its continuous posts.
  { u: .47, distance: 7.3 }, // Garden gate / rear planting.
  { u: .76, distance: 6.2 }, // Brick house facade.
  { u: .98, distance: 7.8 }, // Side hedge / tree line.
].map(({ u, distance }) => ({
  x: Math.cos((u - .5) * Math.PI * 2),
  z: Math.sin((u - .5) * Math.PI * 2), distance,
}));

function gardenGeometry(compact) {
  const geometry = new THREE.SphereGeometry(GARDEN_RADIUS, compact ? 192 : 256, compact ? 96 : 128);
  geometry.scale(1, 1, -1);
  const positions = geometry.attributes.position;
  const ray = new THREE.Vector3();
  for (let i = 0; i < positions.count; i++) {
    ray.fromBufferAttribute(positions, i).normalize();
    let distance = GARDEN_RADIUS;
    if (ray.y < 0) distance = Math.min(distance, -CAPTURE_HEIGHT / ray.y);
    for (const boundary of BOUNDARIES) {
      const facing = ray.x * boundary.x + ray.z * boundary.z;
      if (facing > 0) distance = Math.min(distance, boundary.distance / facing);
    }
    positions.setXYZ(i, ray.x * distance, ray.y * distance + CAPTURE_HEIGHT, ray.z * distance);
  }
  positions.needsUpdate = true;
  geometry.computeBoundingSphere();
  return geometry;
}

export async function createYardEnvironment(scene, renderer) {
  const root = new THREE.Group();
  root.name = 'garden-environment';
  const resources = new Set();
  const keep = resource => { resources.add(resource); return resource; };
  const compact = renderer.domElement.clientWidth < 700 || matchMedia('(pointer: coarse)').matches ||
    navigator.connection?.saveData || renderer.capabilities.maxTextureSize < 6144;
  const loaded = await Promise.allSettled([
    new THREE.TextureLoader().loadAsync(asset(compact ? 'garden-panorama-4k.webp' : 'garden-panorama.webp')),
    new HDRLoader().loadAsync(asset('garden.hdr')),
  ]);
  if (loaded.some(result => result.status === 'rejected')) {
    for (const result of loaded) if (result.status === 'fulfilled') result.value.dispose();
    throw loaded.find(result => result.status === 'rejected').reason;
  }
  const [panorama, hdr] = loaded.map(result => keep(result.value));
  panorama.colorSpace = THREE.SRGBColorSpace;
  panorama.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const garden = new THREE.Mesh(keep(gardenGeometry(compact)), keep(new THREE.MeshBasicMaterial({
    map: panorama, depthWrite: false, toneMapped: false,
  })));
  garden.name = 'photographic-grounded-garden';
  garden.rotation.y = GARDEN_YAW;
  garden.renderOrder = -10;
  root.add(garden);
  scene.add(root);
  const previousBackground = scene.background;
  // The mesh fills the entire view, including the ground. No independent skybox
  // can leak through the floor at low camera angles.
  scene.background = new THREE.Color(0xa6c9df);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const environment = keep(pmrem.fromEquirectangular(hdr));
  pmrem.dispose();
  scene.environment = environment.texture;
  scene.environmentIntensity = .65;
  scene.environmentRotation.y = GARDEN_YAW;

  // HDR's brightest sun pixel: u=614/1024, top-down v=132/512. This direction
  // follows exactly the panorama yaw, so photographed and rendered shadows agree.
  const sunAzimuth = (614 / 1024 - .5) * Math.PI * 2;
  const sunElevation = (.5 - 132 / 512) * Math.PI;
  const sunDirection = new THREE.Vector3(
    Math.cos(sunAzimuth) * Math.cos(sunElevation), Math.sin(sunElevation),
    Math.sin(sunAzimuth) * Math.cos(sunElevation),
  ).applyAxisAngle(new THREE.Vector3(0, 1, 0), GARDEN_YAW);
  const sun = new THREE.DirectionalLight(0xffefd9, 2.45);
  sun.position.copy(sunDirection).multiplyScalar(5);
  sun.target.position.set(0, .28, 0);
  sun.position.add(sun.target.position);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(compact ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -1.35, right: 1.35, top: 1.35, bottom: -1.35, near: .5, far: 9 });
  sun.shadow.normalBias = .006;
  sun.shadow.bias = -.00012;
  sun.shadow.radius = 2;
  root.add(sun, sun.target);
  const skyFill = new THREE.HemisphereLight(0xc5ddf5, 0x6a7141, .22);
  root.add(skyFill);

  // Transparent receiver preserves the actual grass/cobble photograph. Only
  // current animated object shadows are composited onto it; no painted oval.
  const contact = new THREE.Mesh(keep(new THREE.PlaneGeometry(12, 12)), keep(new THREE.ShadowMaterial({
    color: 0x172017, opacity: .46, depthWrite: false,
  })));
  contact.name = 'garden-contact-shadow-receiver';
  contact.rotation.x = -Math.PI / 2;
  contact.position.y = .001;
  contact.receiveShadow = true;
  root.add(contact);

  return {
    sunDirection,
    update() {},
    dispose() {
      root.removeFromParent();
      scene.background = previousBackground;
      if (scene.environment === environment.texture) scene.environment = null;
      sun.shadow.map?.dispose();
      for (const resource of resources) resource.dispose();
    },
  };
}
