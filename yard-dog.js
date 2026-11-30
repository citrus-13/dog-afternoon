import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// The original mane is made of opaque curved ribbons. _FUR identifies only those
// ribbons; the closed body remains opaque. Each ribbon becomes tapered strands,
// with MSAA coverage rather than costly transparent layers/sorting.
function refineFur(material, softenTexture = false) {
  material.alphaTest = .45;
  material.alphaToCoverage = true;
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 _fur;\nvarying vec3 vYardFur;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvYardFur = _fur;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vYardFur;')
      .replace('#include <alphatest_fragment>', `
        if (vYardFur.z > .5) {
          float along = clamp(vYardFur.y, 0., 1.);
          float across = vYardFur.x * 9. + .12 * sin(along * 7.);
          float strand = floor(across);
          float tip = .70 + .29 * fract(sin(strand * 13.17 + 2.6) * 43758.54);
          float width = mix(.44, .035, smoothstep(.12, tip, along));
          float edge = abs(fract(across) - .5);
          float aa = max(fwidth(across) * .65, .015);
          float coverage = 1. - smoothstep(width - aa, width + aa, edge);
          coverage *= 1. - smoothstep(tip - .08, tip, along);
          coverage *= smoothstep(0., .07, vYardFur.x) * (1. - smoothstep(.93, 1., vYardFur.x));
          diffuseColor.a *= mix(1., coverage, smoothstep(0., .16, along));
        }
        #include <alphatest_fragment>
      `);
    if (softenTexture) {
      shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
        #ifdef USE_MAP
          vec4 sampledDiffuseColor = texture2D(map, vMapUv);
          // Layer short fine coat detail over the subdued broad undercoat.
          vec3 shortHair = texture2D(map, fract(vMapUv * vec2(6.2, 3.7))).rgb;
          vec3 coat = mix(vec3(.71), sampledDiffuseColor.rgb, .25) * mix(vec3(1.), shortHair, .32);
          diffuseColor *= vec4(coat, sampledDiffuseColor.a);
        #endif
      `);
    }
  };
  material.customProgramCacheKey = () => `yard-fur-strands-v1-${softenTexture}`;
}

// The source skeleton is Y-up, +Z forward. No network dependency beyond our GLB.
export async function createYardDog() {
  const gltf = await new GLTFLoader().loadAsync(new URL('./assets/yard/dog-golden-retriever.glb', import.meta.url).href);
  const object = new THREE.Group();
  object.name = 'YardGoldenRetriever';
  const model = gltf.scene;
  object.add(model);
  const bones = {};
  const rest = new Map();
  model.traverse(node => {
    if (node.isBone) {
      bones[node.name] = node;
      rest.set(node, { p: node.position.clone(), q: node.quaternion.clone(), s: node.scale.clone() });
    }
    if (node.isMesh) {
      node.castShadow = true;
      node.receiveShadow = true;
      // Animated fur extends outside the bind-pose sphere.
      node.frustumCulled = false;
      if (node.material?.name === 'Fur' && node.geometry.hasAttribute('_fur')) {
        node.material.normalScale.set(.10, .10);
        node.material.roughness = .91;
        refineFur(node.material, true);
        node.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
        refineFur(node.customDepthMaterial);
        node.customDepthMaterial.alphaToCoverage = false;
      }
    }
  });
  model.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(model, true);
  const scale = .82 / (bounds.max.y - bounds.min.y);
  model.scale.setScalar(scale);
  model.position.y = -bounds.min.y * scale;
  object.updateMatrixWorld(true);

  // Keep only the source's upper-body motion: its stock root/leg bob is unsuitable
  // for the small stationary interaction area. All four paws remain in bind pose.
  const idleSource = gltf.animations.find(clip => clip.name === 'Idle');
  const idleClip = new THREE.AnimationClip('GroundedIdle', idleSource.duration,
    idleSource.tracks.filter(track => /^(Neck[12]|Head|Jaw|Tail[1-5]|Ear_[LR])\./.test(track.name)).map(track => track.clone()));
  const mixer = new THREE.AnimationMixer(model);
  mixer.clipAction(idleClip).play();
  let petWeight = 0, eatWeight = 0;
  const xAxis = new THREE.Vector3(1, 0, 0);
  const zAxis = new THREE.Vector3(0, 0, 1);
  const rotate = new THREE.Quaternion();
  const target = new THREE.Quaternion();

  // The nose mesh has its own material. Derive its location from the downloaded
  // geometry rather than guessing a generic dog mouth coordinate.
  const nose = new THREE.Vector3();
  let noseMesh;
  model.traverse(node => { if (node.isMesh && node.material?.name === 'Nose') noseMesh = node; });
  if (!noseMesh || !bones.Head) throw new Error('Golden retriever is missing its expected head rig');
  const noseBounds = new THREE.Box3().setFromObject(noseMesh, true);
  noseBounds.getCenter(nose);
  bones.Head.worldToLocal(nose);
  const muzzleMarker = new THREE.Object3D();
  muzzleMarker.name = 'MuzzleContact';
  muzzleMarker.position.copy(nose);
  bones.Head.add(muzzleMarker);

  function restore() {
    for (const [bone, pose] of rest) {
      bone.position.copy(pose.p); bone.quaternion.copy(pose.q); bone.scale.copy(pose.s);
    }
  }
  function bend(name, angle, weight) {
    const bone = bones[name];
    target.copy(rest.get(bone).q).multiply(rotate.setFromAxisAngle(xAxis, angle));
    bone.quaternion.slerp(target, weight);
  }
  function eatingPose(weight, chew = 0) {
    bend('Neck1', 1.60, weight);
    bend('Neck2', .10, weight);
    bend('Head', -.25 + chew * .012, weight);
    bend('Jaw', .04 + chew * .04, weight);
  }
  restore(); eatingPose(1);
  object.updateMatrixWorld(true);
  const bowlPosition = muzzleMarker.getWorldPosition(new THREE.Vector3());
  // This is the FOOD SURFACE, not a ground origin. A raised holder lets the dog
  // reach its meal with a plausible neck bend, without folding or moving paws.
  bowlPosition.y -= .025;
  restore(); object.updateMatrixWorld(true);

  function update(dt, elapsed, action = 'idle') {
    const seconds = Math.min(Math.max(Number.isFinite(dt) ? dt : 0, 0), .08);
    const time = Number.isFinite(elapsed) ? elapsed : 0;
    const blend = 1 - Math.exp(-seconds * 5.5);
    petWeight += ((action === 'pet' ? 1 : 0) - petWeight) * blend;
    eatWeight += ((action === 'eat' ? 1 : 0) - eatWeight) * blend;
    restore();
    mixer.update(seconds);
    // Rib-cage expansion with inverse scale on the chest: leg roots and paws
    // stay fixed while the torso's weighted vertices gently breathe.
    const breath = 1 + Math.sin(time * 2.05) * .007;
    bones.Spine.scale.x = breath;
    bones.Chest.scale.x = 1 / breath;
    bones.Head.quaternion.multiply(rotate.setFromAxisAngle(zAxis, Math.sin(time * 1.8) * .085 * petWeight));
    bones.Neck1.quaternion.multiply(rotate.setFromAxisAngle(zAxis, .025 * petWeight));
    for (let i = 1; i <= 5; i++) {
      const tail = bones[`Tail${i}`];
      tail.rotation.y += Math.sin(time * 7.5 - i * .45) * (.20 + i * .025) * petWeight;
    }
    eatingPose(eatWeight, (1 + Math.sin(time * 8)) * .5);
    object.updateMatrixWorld(true);
  }
  update(0, 0);
  return {
    object, bowlPosition, update,
    displayName: '金毛',
    supportedActions: ['idle', 'pet', 'eat'],
    getMuzzlePosition: () => muzzleMarker.getWorldPosition(new THREE.Vector3()),
    dispose() {
      mixer.stopAllAction(); mixer.uncacheRoot(model);
      const geometries = new Set(), materials = new Set(), textures = new Set();
      model.traverse(node => {
        if (!node.isMesh) return;
        geometries.add(node.geometry);
        if (node.customDepthMaterial) materials.add(node.customDepthMaterial);
        for (const material of Array.isArray(node.material) ? node.material : [node.material]) {
          materials.add(material);
          for (const value of Object.values(material)) if (value?.isTexture) textures.add(value);
        }
        node.skeleton?.dispose();
      });
      geometries.forEach(value => value.dispose());
      materials.forEach(value => value.dispose());
      textures.forEach(value => value.dispose());
    },
  };
}
