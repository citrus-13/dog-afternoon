import * as THREE from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';

// Meter-scale patio; all textures are local, documented in assets/yard/ENV-LICENSE.md.
const asset = name => new URL(`./assets/yard/env-${name}`, import.meta.url).href;
export async function createYardEnvironment(scene, renderer) {
  const root = new THREE.Group(); root.name = 'garden-environment'; scene.add(root);
  const resources = new Set(), moving = [];
  const keep = v => { resources.add(v); return v; };
  const loader = new THREE.TextureLoader();
  const compact = renderer.domElement.clientWidth < 700 || matchMedia('(pointer: coarse)').matches ||
    navigator.connection?.saveData || renderer.capabilities.maxTextureSize < 8192;
  const [panorama, hdr, stone, normal, arm] = await Promise.all([
    loader.loadAsync(asset(compact ? 'garden-panorama-4k.webp' : 'garden-panorama.webp')), new HDRLoader().loadAsync(asset('garden.hdr')),
    loader.loadAsync(asset('stone-color.webp')), loader.loadAsync(asset('stone-normal.webp')),
    loader.loadAsync(asset('stone-arm.webp')),
  ]);
  [panorama,hdr,stone,normal,arm].forEach(keep);
  panorama.colorSpace = THREE.SRGBColorSpace;
  panorama.mapping = THREE.EquirectangularReflectionMapping;
  // Native photographic panorama uses sRGB; the HDR light remains linear.
  scene.background = panorama; scene.backgroundIntensity = 1.0; scene.backgroundBlurriness = 0;
  scene.backgroundRotation.y = -0.48;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const environment = keep(pmrem.fromEquirectangular(hdr)); pmrem.dispose();
  scene.environment = environment.texture; scene.environmentIntensity = 0.5;
  scene.environmentRotation.y = -0.48;
  for (const texture of [stone,normal,arm]) {
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(4,4); texture.anisotropy = Math.min(8,renderer.capabilities.getMaxAnisotropy());
  }
  stone.colorSpace = THREE.SRGBColorSpace;
  const groundMat = keep(new THREE.MeshStandardMaterial({map:stone,normalMap:normal,
    normalScale:new THREE.Vector2(.65,.65),aoMap:arm,aoMapIntensity:.7,
    roughnessMap:arm,roughness:.95,metalness:0,color:0xc4b9a5}));
  const groundGeo = keep(new THREE.CircleGeometry(6.4,96));
  groundGeo.setAttribute('uv1',groundGeo.attributes.uv.clone());
  const ground = new THREE.Mesh(groundGeo,groundMat);
  ground.rotation.x = -Math.PI/2; ground.receiveShadow = true; root.add(ground);

  const sky = new THREE.HemisphereLight(0xe4efff,0x65553c,.55); root.add(sky);
  const sun = new THREE.DirectionalLight(0xffe4bc,2.65);
  sun.position.set(-3.5,6,4); sun.target.position.set(0,0,0); root.add(sun,sun.target);
  sun.castShadow=true; sun.shadow.mapSize.setScalar(compact ? 1024 : 2048);
  Object.assign(sun.shadow.camera,{left:-5,right:5,top:5,bottom:-5,near:.5,far:18});
  sun.shadow.normalBias=.018; sun.shadow.bias=-.00025; sun.shadow.radius=3;
  const fill = new THREE.DirectionalLight(0xd7e6fa,.25); fill.position.set(4,2,-3);root.add(fill);

  let seed=23109;
  const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
  function material(options){return keep(new THREE.MeshStandardMaterial(options));}
  function mesh(geo,mat,x=0,y=0,z=0,parent=root){
    const m=new THREE.Mesh(keep(geo),mat);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;
  }
  // Fine stone/terracotta pores, generated deterministically; no repeating painted outlines.
  function grainTexture(base) {
    const c=document.createElement('canvas');c.width=c.height=128;
    const ctx=c.getContext('2d');ctx.fillStyle=base;ctx.fillRect(0,0,128,128);
    for(let i=0;i<6800;i++){const a=rand()*.12;ctx.fillStyle=`rgba(${rand()>.5?'255,240,210':'45,30,20'},${a})`;ctx.fillRect(rand()*128,rand()*128,1+rand()*2,1+rand()*2);}
    const t=keep(new THREE.CanvasTexture(c));t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;return t;
  }
  const clayMap=grainTexture('#a5795c');
  const clay=material({map:clayMap,roughness:1,color:0xe4c5aa});
  const clayDark=material({map:clayMap,roughness:1,color:0x8b8475});
  const earth=material({map:grainTexture('#40382a'),roughness:1});
  const bark=material({map:grainTexture('#706657'),roughness:1});

  // A curved leaf is a small three-dimensional surface, not a flat billboard or sphere.
  const leafGeo=keep(new THREE.BufferGeometry());
  const lp=[],luv=[],li=[];
  for(let j=0;j<=5;j++){
    const t=j/5,w=Math.sin(Math.PI*t)*.019;
    for(let k=0;k<3;k++){lp.push((k-1)*w,t*.14,Math.sin(t*Math.PI)*.009+(k===1?.003:0));luv.push(k/2,t);}
  }
  for(let j=0;j<5;j++)for(let k=0;k<2;k++){const a=j*3+k;li.push(a,a+3,a+1,a+1,a+3,a+4);}
  leafGeo.setAttribute('position',new THREE.Float32BufferAttribute(lp,3));leafGeo.setAttribute('uv',new THREE.Float32BufferAttribute(luv,2));leafGeo.setIndex(li);leafGeo.computeVertexNormals();
  const leafMat=material({color:0xffffff,roughness:1,side:THREE.DoubleSide});
  const leafPale=material({color:0xffffff,roughness:1,side:THREE.DoubleSide});
  const dummy=new THREE.Object3D(), color=new THREE.Color();
  function branch(a,b,r,parent){
    const v=new THREE.Vector3().subVectors(b,a),m=mesh(new THREE.CylinderGeometry(r*.6,r,v.length(),5),bark,0,0,0,parent);
    m.position.copy(a).add(b).multiplyScalar(.5);m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),v.normalize());
  }
  function plant(x,z,height,spread,pot=true,pale=false){
    const g=new THREE.Group();g.position.set(x,0,z);root.add(g);
    const base=pot?.46:0;
    if(pot){
      const profile=[[.23,0],[.27,.025],[.32,.4],[.35,.405],[.35,.46],[.30,.46],[.29,.405],[.25,.05]].map(([a,b])=>new THREE.Vector2(a,b));
      mesh(new THREE.LatheGeometry(profile,32),pale?clayDark:clay,0,0,0,g);
      const soil=mesh(new THREE.CircleGeometry(.296,24),earth,0,.414,0,g);soil.rotation.x=-Math.PI/2;
    }
    const foliage=new THREE.Group();foliage.position.y=base;g.add(foliage);
    branch(new THREE.Vector3(),new THREE.Vector3(.04,height*.85,.03),.025,foliage);
    const count=420,leaves=new THREE.InstancedMesh(leafGeo,pale?leafPale:leafMat,count);leaves.castShadow=true;leaves.receiveShadow=true;foliage.add(leaves);
    let n=0;
    for(let b=0;b<14;b++){
      const angle=b*2.399,level=.25+rand()*.65;
      const start=new THREE.Vector3(.04*level,height*level,.03*level);
      const end=new THREE.Vector3(Math.cos(angle)*spread*(.65+rand()*.35),height*(.45+rand()*.55),Math.sin(angle)*spread*(.65+rand()*.35));
      branch(start,end,.009,foliage);
      for(let j=0;j<30;j++){
        const t=.18+rand()*.82,p=start.clone().lerp(end,t);
        dummy.position.set(p.x+(rand()-.5)*spread*.7,p.y+(rand()-.4)*.3,p.z+(rand()-.5)*spread*.7);
        dummy.rotation.set(rand()*1.6-.8,rand()*Math.PI*2,rand()*2-1);dummy.scale.setScalar(.55+rand()*.7);dummy.updateMatrix();leaves.setMatrixAt(n,dummy.matrix);
        color.setHSL(.23+rand()*.04,.45+rand()*.16,.11+rand()*.10);leaves.setColorAt(n++,color);
      }
    }
    moving.push({g:foliage,phase:rand()*6,amount:.006});
  }
  plant(-5.55,-2.3,.26,.28,true);

  // Low rosemary-like ground cover, kept beyond the camera's complete 3.9 m orbit.
  const grassGeo=keep(new THREE.BufferGeometry());
  grassGeo.setAttribute('position',new THREE.Float32BufferAttribute([-.006,0,0,.006,0,0,-.004,.07,.012,.004,.07,.012,0,.16,.04],3));
  grassGeo.setIndex([0,1,2,1,3,2,2,3,4]);grassGeo.computeVertexNormals();
  const grassMat=material({color:0x62704a,roughness:1,side:THREE.DoubleSide});
  const grasses=new THREE.InstancedMesh(grassGeo,grassMat,3600);grasses.castShadow=true;grasses.receiveShadow=true;root.add(grasses);
  for(let i=0;i<3600;i++){
    const a=rand()*Math.PI*2,r=5.95+rand()*.75;
    dummy.position.set(Math.cos(a)*r,-.015,Math.sin(a)*r);dummy.rotation.set(0,rand()*6.28,rand()*.3-.15);dummy.scale.set(.6+rand(),.35+rand()*.45,.6+rand());dummy.updateMatrix();grasses.setMatrixAt(i,dummy.matrix);
    color.setHSL(.18+rand()*.09,.15+rand()*.20,.19+rand()*.17);grasses.setColorAt(i,color);
  }
  // A modest dark stone edging grounds the material transition at the garden beds.
  const edgingMat=material({map:stone,normalMap:normal,roughness:1,color:0x6e7367});
  const edgeGeo=keep(new THREE.BoxGeometry(.39,.075,.16));
  const edging=new THREE.InstancedMesh(edgeGeo,edgingMat,96);edging.castShadow=true;edging.receiveShadow=true;root.add(edging);
  for(let i=0;i<96;i++){const a=i/96*Math.PI*2;dummy.position.set(Math.cos(a)*6.15,.018,Math.sin(a)*6.15);dummy.rotation.set(0,-a+Math.PI/2,0);dummy.scale.set(1,1,1);dummy.updateMatrix();edging.setMatrixAt(i,dummy.matrix);}
  // Subtle static dappled shade from overhead foliage; the dog's own contact shadow is real.
  const shadowCanvas=document.createElement('canvas');shadowCanvas.width=shadowCanvas.height=512;
  const ctx=shadowCanvas.getContext('2d');
  for(let i=0;i<220;i++){
    const x=rand()*512,y=rand()*512,r=9+rand()*25;
    const grad=ctx.createRadialGradient(x,y,0,x,y,r);grad.addColorStop(0,'rgba(20,29,18,.20)');grad.addColorStop(1,'rgba(20,29,18,0)');ctx.fillStyle=grad;ctx.fillRect(x-r,y-r,r*2,r*2);
  }
  const shadeTex=keep(new THREE.CanvasTexture(shadowCanvas));
  const shadeMat=keep(new THREE.MeshBasicMaterial({map:shadeTex,transparent:true,opacity:.32,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,toneMapped:false}));
  const shade=mesh(new THREE.PlaneGeometry(12,12),shadeMat,0,.002,0);shade.rotation.x=-Math.PI/2;shade.castShadow=false;shade.receiveShadow=false;
  return {
    sunDirection:new THREE.Vector3(-3.5,6,4).normalize(),
    update(dt,elapsed){for(const p of moving)p.g.rotation.z=Math.sin(elapsed*.6+p.phase)*p.amount;},
    dispose(){
      root.removeFromParent(); if(scene.background===panorama)scene.background=null;
      if(scene.environment===environment.texture)scene.environment=null;
      sun.shadow.map?.dispose(); for(const resource of resources)resource.dispose();
    },
  };
}
