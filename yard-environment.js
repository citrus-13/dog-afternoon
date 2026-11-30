import * as THREE from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';

const asset = name => new URL(`./assets/room/${name}?v=warm-lounge-1`, import.meta.url).href;
const CAPTURE_HEIGHT = 1.48;
// Hana faces the camera along +Z; keep the sofa behind her.
const ROOM_YAW = -1.285;
const CEILING_HEIGHT = 3.05;

// A real CC0 photograph of a furnished timber lounge. The low-poly enclosure
// keeps the floor flat and walls upright, with gentle parallax around the dog.
// These dimensions are photographic estimates, not a surveyed room model.
const BOUNDARIES = [
  { u: 0, distance: 4.1 }, { u: .25, distance: 4.7 },
  { u: .5, distance: 5.1 }, { u: .75, distance: 5.5 },
].map(({ u, distance }) => ({
  x: Math.cos((u - .5) * Math.PI * 2),
  z: Math.sin((u - .5) * Math.PI * 2), distance,
}));
function roomGeometry(compact) {
  const geometry = new THREE.SphereGeometry(20, compact ? 256 : 384, compact ? 128 : 192);
  geometry.scale(1, 1, -1);
  const positions = geometry.attributes.position;
  const ray = new THREE.Vector3();
  for (let i = 0; i < positions.count; i++) {
    ray.fromBufferAttribute(positions, i).normalize();
    let distance = 20;
    if (ray.y < 0) distance = Math.min(distance, -CAPTURE_HEIGHT / ray.y);
    if (ray.y > 0) distance = Math.min(distance, (CEILING_HEIGHT - CAPTURE_HEIGHT) / ray.y);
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

function daylightAt(date) {
  const hour = date.getHours() + date.getMinutes() / 60;
  // Gentle seasonal-neutral local-time adaptation: the photographed lamps stay
  // on, while window fill eases down after dusk. We do not invent weather data.
  return THREE.MathUtils.smoothstep(hour, 6, 9) * (1 - THREE.MathUtils.smoothstep(hour, 17, 20));
}

export async function createYardEnvironment(scene, renderer) {
  const root = new THREE.Group();
  root.name = 'living-room-environment';
  const resources = new Set();
  const keep = resource => { resources.add(resource); return resource; };
  const compact = renderer.domElement.clientWidth < 700 || matchMedia('(pointer: coarse)').matches ||
    navigator.connection?.saveData || renderer.capabilities.maxTextureSize < 6144;
  const loaded = await Promise.allSettled([
    new THREE.TextureLoader().loadAsync(asset(compact ? 'room-panorama-4k.webp' : 'room-panorama.webp')),
    new HDRLoader().loadAsync(asset('room.hdr')),
  ]);
  if (loaded.some(result => result.status === 'rejected')) {
    for (const result of loaded) if (result.status === 'fulfilled') result.value.dispose();
    throw loaded.find(result => result.status === 'rejected').reason;
  }
  const [panorama, hdr] = loaded.map(result => keep(result.value));
  panorama.colorSpace = THREE.SRGBColorSpace;
  panorama.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const roomMaterial = keep(new THREE.MeshBasicMaterial({ map: panorama, toneMapped: false }));
  const room = new THREE.Mesh(keep(roomGeometry(compact)), roomMaterial);
  room.name = 'photographic-furnished-living-room';
  room.rotation.y = ROOM_YAW;
  root.add(room);
  scene.add(root);
  const previous = {
    background: scene.background, environment: scene.environment,
    intensity: scene.environmentIntensity, rotation: scene.environmentRotation.clone(),
  };
  scene.background = new THREE.Color(0x514331);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const environment = keep(pmrem.fromEquirectangular(hdr));
  pmrem.dispose();
  scene.environment = environment.texture;
  scene.environmentRotation.y = ROOM_YAW;

  // Broad window on the left of the sofa. Unlike outdoor sun, this is a subdued
  // indoor key; the actual photographed HDR provides the warm room reflections.
  const windowAzimuth = (.265 - .5) * Math.PI * 2;
  const sunDirection = new THREE.Vector3(Math.cos(windowAzimuth), .58, Math.sin(windowAzimuth))
    .normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), ROOM_YAW);
  const windowLight = new THREE.DirectionalLight(0xffedda, 1.3);
  windowLight.target.position.set(0, .28, 0);
  windowLight.position.copy(sunDirection).multiplyScalar(5).add(windowLight.target.position);
  windowLight.castShadow = true;
  windowLight.shadow.mapSize.setScalar(compact ? 1024 : 2048);
  Object.assign(windowLight.shadow.camera, { left: -1.6, right: 1.6, top: 1.6, bottom: -1.6, near: .5, far: 9 });
  windowLight.shadow.normalBias = .006;
  windowLight.shadow.bias = -.00012;
  windowLight.shadow.radius = 3;
  root.add(windowLight, windowLight.target);
  const lampFill = new THREE.HemisphereLight(0xffdfb1, 0x715036, .28);
  root.add(lampFill);
  const contactMaterial = keep(new THREE.ShadowMaterial({
    color: 0x251a11, opacity: .22, depthWrite: false,
  }));
  // PCFSoftShadowMap ignores LightShadow.radius. Give only the floor receiver a
  // small 5×5 binomial filter (about 6 cm across) for broad indoor window light.
  // Hana's contact shadow stays beneath the resting body.
  contactMaterial.onBeforeCompile = shader => {
    const weights = [1, 4, 6, 4, 1];
    const taps = [];
    for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) {
      taps.push(`${weights[x + 2] * weights[y + 2]}.0 * texture2DCompare( shadowMap, shadowCoord.xy + vec2( ${x}.0, ${y}.0 ) * 0.005, shadowCoord.z )`);
    }
    const chunks = THREE.ShaderChunk.shadowmap_pars_fragment.replace(
      /#elif defined\( SHADOWMAP_TYPE_PCF_SOFT \)[\s\S]*?(?=#elif defined\( SHADOWMAP_TYPE_VSM \))/,
      `#elif defined( SHADOWMAP_TYPE_PCF_SOFT )\nshadow = ( ${taps.join(' + ')} ) / 256.0;\n`,
    );
    shader.fragmentShader = shader.fragmentShader.replace('#include <shadowmap_pars_fragment>', chunks);
  };
  contactMaterial.customProgramCacheKey = () => 'indoor-floor-pcf-5x5-v1';
  const contact = new THREE.Mesh(keep(new THREE.PlaneGeometry(5, 5)), contactMaterial);
  contact.name = 'living-room-contact-shadow-receiver';
  contact.rotation.x = -Math.PI / 2;
  contact.position.y = .002;
  contact.receiveShadow = true;
  root.add(contact);

  let lastMinute = -1;
  function update() {
    const now = new Date(), minute = now.getHours() * 60 + now.getMinutes();
    if (minute === lastMinute) return;
    lastMinute = minute;
    const daylight = daylightAt(now);
    roomMaterial.color.setRGB(.79 + daylight * .21, .74 + daylight * .26, .67 + daylight * .33);
    scene.environmentIntensity = .48 + daylight * .14;
    windowLight.intensity = .7 + daylight * .65;
    lampFill.intensity = .34 - daylight * .10;
  }
  update();
  return {
    sunDirection, update,
    dispose() {
      root.removeFromParent();
      scene.background = previous.background;
      if (scene.environment === environment.texture) {
        scene.environment = previous.environment;
        scene.environmentIntensity = previous.intensity;
        scene.environmentRotation.copy(previous.rotation);
      }
      windowLight.shadow.map?.dispose();
      for (const resource of resources) resource.dispose();
    },
  };
}
