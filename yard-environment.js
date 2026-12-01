import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';

const url = name => new URL('./assets/room/' + name, import.meta.url).href;
const FLOOR = -.018, WALL = 3.95, HEIGHT = 3.05;

export async function createYardEnvironment(scene, renderer) {
  const room = new THREE.Group();
  room.name = 'FurnishedLivingRoom';
  const textures = new THREE.TextureLoader(), models = new GLTFLoader();
  const stock = [
    ['wood', textures.loadAsync(url('parquet.webp'))],
    ['woodNormal', textures.loadAsync(url('parquet-normal.webp'))],
    ['cloth', textures.loadAsync(url('wool-color.webp'))],
    ['clothNormal', textures.loadAsync(url('wool-normal.webp'))],
    ['plaster', textures.loadAsync(url('plaster.webp'))],
    ['garden', textures.loadAsync(url('garden-window.webp'))],
    ['art', textures.loadAsync(url('canopy-print.webp'))],
    ['hdr', new HDRLoader().loadAsync(url('room.hdr'))],
    ...['sofa_03','mid_century_lounge_chair','side_table_01','modern_wooden_cabinet','potted_plant_02']
      .map(name => [name, models.loadAsync(url(name + '.glb'))]),
  ];
  const loaded = await Promise.allSettled(stock.map(([, request]) => request));
  function free(root) {
    const disposable = new Set();
    root.traverse(node => {
      if (node.geometry) disposable.add(node.geometry);
      for (const mat of [].concat(node.material || [])) {
        disposable.add(mat);
        for (const v of Object.values(mat)) if (v?.isTexture) disposable.add(v);
      }
    });
    disposable.forEach(v => v.dispose());
  }
  if (loaded.some(res => res.status === 'rejected')) {
    for (const res of loaded) if (res.status === 'fulfilled') {
      if (res.value.scene) free(res.value.scene); else res.value.dispose();
    }
    throw loaded.find(res => res.status === 'rejected').reason;
  }
  const assets = Object.fromEntries(stock.map(([key],i) => [key,loaded[i].value]));
  const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  for (const t of ['wood','cloth','plaster','garden','art']) assets[t].colorSpace=THREE.SRGBColorSpace;
  function repeat(t,x,y) {
    t.wrapS=t.wrapT=THREE.RepeatWrapping; t.repeat.set(x,y); t.anisotropy=anisotropy;
  }
  repeat(assets.wood,4,4); repeat(assets.woodNormal,4,4);
  repeat(assets.cloth,4.7,4.4); repeat(assets.clothNormal,4.7,4.4); repeat(assets.plaster,4,2);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const reflection = pmrem.fromEquirectangular(assets.hdr);
  pmrem.dispose(); assets.hdr.dispose();
  const previous = {background:scene.background,environment:scene.environment,intensity:scene.environmentIntensity};
  scene.environment=reflection.texture; scene.background=new THREE.Color(0xd0c1a8);

  const material = (color, options={}) => new THREE.MeshStandardMaterial({color,roughness:.8,...options});
  const walnut=material(0x66412a), oak=material(0xa9825b), ivory=material(0xe4d7bf), black=material(0x38362f);
  const brass=material(0x967445,{metalness:.55,roughness:.44}), pottery=material(0x928a6f,{roughness:.49});
  const plaster=material(0xe4d9c4,{bumpMap:assets.plaster,bumpScale:.007});
  const wallTint=material(0xaaa590,{bumpMap:assets.plaster,bumpScale:.006});
  const cube=new THREE.BoxGeometry(1,1,1);
  function addMesh(name,geo,mat,x,y,z,parent=room) {
    const m=new THREE.Mesh(geo,mat);m.name=name;m.position.set(x,y,z);
    m.receiveShadow=true;m.castShadow=true;parent.add(m);return m;
  }
  function box(name,x,y,z,w,h,d,mat,parent=room) {
    const m=addMesh(name,cube,mat,x,y,z,parent);m.scale.set(w,h,d);return m;
  }
  function plane(name,w,h,mat,x,y,z,rx=0,ry=0) {
    const m=addMesh(name,new THREE.PlaneGeometry(w,h),mat,x,y,z);m.rotation.set(rx,ry,0,'YXZ');
    m.castShadow=false;return m;
  }
  function cylinder(name,x,y,z,top,bottom,h,mat) {
    return addMesh(name,new THREE.CylinderGeometry(top,bottom,h,40),mat,x,y,z);
  }
  function furniture(key,x,z,rotation=0){
    const model=assets[key].scene;model.position.set(x,FLOOR,z);model.rotation.y=rotation;
    model.traverse(n=>{if(n.isMesh){n.castShadow=n.receiveShadow=true;}});
    room.add(model);
  }
  const floorMat=material(0xe4d8c8,{map:assets.wood,normalMap:assets.woodNormal,
    normalScale:new THREE.Vector2(.29,.29),roughness:.63});
  plane('Oak parquet',WALL*2,WALL*2,floorMat,0,FLOOR,0,-Math.PI/2);
  const rugMat=material(0xffffff,{map:assets.cloth,normalMap:assets.clothNormal,
    normalScale:new THREE.Vector2(.36,.36),roughness:.98});
  // A quiet flax/olive dye keeps the photographed loops and woven checks
  // readable under the dog without competing with her grey markings.
  rugMat.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
      vec3 yarn = texture2D(map,vMapUv).rgb;
      float value = pow(dot(yarn,vec3(.24,.59,.17)),.54);
      vec3 wool = mix(vec3(.265,.255,.212),vec3(.56,.51,.425),value);
      diffuseColor.rgb *= wool * (.91 + .18*yarn);
    `);
  };
  const trimMat=material(0x897460), narrowMat=material(0xc6ad8d);
  plane('Woven wool rug',2.52,2.95,rugMat,0,-.002,0,-Math.PI/2);
  for(const s of [-1,1]) {
    for(const [off,wide,mat] of [[.055,.019,trimMat],[.087,.009,narrowMat],[.105,.007,trimMat]]){
      plane('Woven border',2.52-2*off,wide,mat,0,-.0017,s*(1.475-off),-Math.PI/2);
      plane('Woven selvedge',wide,2.95-2*off,mat,s*(1.26-off),-.0017,0,-Math.PI/2);
    }
  }

  // The left wall is built around a real opening. All four walls, furniture
  // backs and the room beyond the dog have their own depth as the camera moves.
  plane('Rear wall',WALL*2,HEIGHT,plaster,0,HEIGHT/2,-WALL);
  plane('Front wall',WALL*2,HEIGHT,wallTint,0,HEIGHT/2,WALL,0,Math.PI);
  plane('Right wall',WALL*2,HEIGHT,plaster,WALL,HEIGHT/2,0,0,-Math.PI/2);
  plane('Ceiling',WALL*2,WALL*2,material(0xf0e5d5,{emissive:0xc2b7a4,emissiveIntensity:.21}),0,HEIGHT,0,Math.PI/2);
  for (const [cy,cz,h,w] of [[.34,0,.68,2.65],[2.78,0,.54,2.65],[HEIGHT/2,-2.6375,HEIGHT,2.625],[HEIGHT/2,2.6375,HEIGHT,2.625]]) {
    const m=box('Window wall',-WALL,cy,cz,.12,h,w,plaster);m.castShadow=false;
  }
  for(const s of [-1,1]){
    box('Skirting',0,.055,s*(WALL-.02),WALL*2,.115,.045,ivory);
    box('Skirting',s*(WALL-.02),.055,0,.045,.115,WALL*2,ivory);
  }
  const outside=new THREE.MeshBasicMaterial({map:assets.garden,color:0xdfdbc7,toneMapped:false});
  plane('Garden beyond window',5.7,3.8,outside,-WALL-1.6,1.58,0,0,Math.PI/2);
  for(const z of [-1.34,0,1.34]) box('Window stile',-WALL+.07,1.61,z,.12,1.90,.048,ivory);
  for(const y of [.68,1.63,2.52]) box('Window rail',-WALL+.07,y,0,.12,.045,2.73,ivory);
  box('Oak window sill',-WALL+.12,.665,0,.33,.06,2.94,oak);
  const curtainMat=material(0xd9cbb3,{side:THREE.DoubleSide});
  for(const side of [-1,1]){
    const g=new THREE.PlaneGeometry(.62,2.34,40,9),pos=g.attributes.position;
    for(let i=0;i<pos.count;i++){
      const u=g.attributes.uv.getX(i),v=g.attributes.uv.getY(i);
      pos.setZ(i,.039*Math.sin(u*Math.PI*12)+.016*Math.cos(u*22+v*1.6));
      pos.setX(i,pos.getX(i)*(1.05-.13*v));pos.setY(i,pos.getY(i)+.016*(1-v)*Math.sin(u*18));
    }
    g.computeVertexNormals();
    addMesh('Linen curtain',g,curtainMat,-WALL+.22,1.50,side*1.42).rotation.y=Math.PI/2;
  }
  furniture('sofa_03',-1.10,-3.22,.08);
  furniture('side_table_01',.63,-3.29,-.06);
  furniture('mid_century_lounge_chair',2.72,-1.80,-.74);
  furniture('modern_wooden_cabinet',.56,3.38,Math.PI);
  furniture('potted_plant_02',-2.85,-2.62,.35);
  assets.potted_plant_02.scene.scale.setScalar(1.16);
  box('Print frame',-1.10,1.87,-WALL+.055,1.98,.90,.055,walnut);
  box('Cotton mat',-1.10,1.87,-WALL+.087,1.93,.85,.009,ivory);
  plane('Canopy photograph',1.69,.64,material(0xffffff,{map:assets.art}),-1.10,1.87,-WALL+.096);

  // A working lamp on the end table gives a visible local pool of warm light.
  const tableY=.55+FLOOR;
  cylinder('Lamp foot',.63,tableY+.022,-3.29,.116,.13,.044,brass);
  cylinder('Stoneware lamp',.63,tableY+.18,-3.29,.092,.125,.29,pottery);
  cylinder('Lamp neck',.63,tableY+.355,-3.29,.025,.025,.11,brass);
  const shadeMat=material(0xf1dfbc,{emissive:0xffbc76,emissiveIntensity:.22,side:THREE.DoubleSide});
  cylinder('Linen lampshade',.63,tableY+.54,-3.29,.18,.275,.29,shadeMat);
  const lamp=new THREE.PointLight(0xffc18c,8,7,2);lamp.position.set(.63,1.17,-3.14);room.add(lamp);

  // Subtle ground occlusion locates the furniture even outside the sun patch.
  const aoCanvas=document.createElement('canvas');aoCanvas.width=aoCanvas.height=128;
  const ao=aoCanvas.getContext('2d'),gradient=ao.createRadialGradient(64,64,0,64,64,64);
  gradient.addColorStop(0,'rgba(49,32,21,.48)');gradient.addColorStop(.54,'rgba(49,32,21,.34)');
  gradient.addColorStop(1,'rgba(49,32,21,0)');ao.fillStyle=gradient;ao.fillRect(0,0,128,128);
  const contactMat=new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(aoCanvas),transparent:true,depthWrite:false,toneMapped:false});
  for(const [x,z,width,depth] of [[-1.1,-3.22,3.1,1.28],[2.72,-1.8,1.56,1.48],[.56,3.38,2.7,.96],[-2.85,-2.62,.91,.85],[.63,-3.29,.70,.65]]){
    const patch=plane('Furniture contact shade',width,depth,contactMat,x,FLOOR+.001,z,-Math.PI/2);
    patch.receiveShadow=false;
  }
  for(const side of [-1,1]){
    box('Picture rail',0,2.91,side*(WALL-.027),WALL*2,.045,.055,ivory);
    box('Picture rail',side*(WALL-.027),2.91,0,.055,.045,WALL*2,ivory);
  }

  // Door and joinery on separate walls make the reverse view identifiable.
  const door=material(0xa98461);
  box('Door jamb',WALL-.038,1.11,1.48,.085,2.24,1.08,walnut);
  box('Oak door',WALL-.093,1.09,1.48,.042,2.18,1.0,door);
  for(const z of [1.075,1.89])box('Door moulding',WALL-.127,1.13,z,.013,1.91,.022,oak);
  for(const y of [.18,1.06,2.08])box('Door moulding',WALL-.127,y,1.48,.013,.022,.83,oak);
  box('Brass handle',WALL-.17,1.02,1.18,.09,.024,.15,brass);
  for(const [x,y,z,w,h,depth,c] of [[.12,.694,3.30,.42,.045,.26,0x743f32],[.14,.741,3.30,.39,.042,.23,0xa89b70],[.08,.783,3.31,.37,.036,.25,0x48544d]]) {
    box('Clothbound book',x,y+FLOOR,z,w,h,depth,material(c)).rotation.y=y*.21;
  }
  const mirror=addMesh('Brushed brass mirror edge',new THREE.CylinderGeometry(.445,.445,.024,72),brass,-.57,1.64,WALL-.065);
  mirror.rotation.x=Math.PI/2;
  const glass=addMesh('Round wall mirror',new THREE.CircleGeometry(.424,72),material(0xe4ddd3,{metalness:.93,roughness:.13}),-.57,1.64,WALL-.081);
  glass.rotation.y=Math.PI;
  const vaseProfile=[[0,0],[.09,0],[.13,.052],[.145,.135],[.12,.20],[.059,.276],[.056,.30],[.047,.30],[.047,.282]];
  addMesh('Olive ceramic vase',new THREE.LatheGeometry(vaseProfile.map(([x,y])=>new THREE.Vector2(x,y)),40),pottery,1.33,.68+FLOOR,3.38);
  const fill=new THREE.HemisphereLight(0xdbe7f2,0x897568,1);room.add(fill);
  const key=new THREE.DirectionalLight(0xffecda,2.0);key.target.position.set(.1,.12,-.18);
  key.castShadow=true;key.shadow.mapSize.setScalar(renderer.domElement.clientWidth<700?1024:2048);
  Object.assign(key.shadow.camera,{left:-4.6,right:4.6,top:3.3,bottom:-3.3,near:.1,far:11});
  key.shadow.normalBias=.002;key.shadow.bias=-.00015;room.add(key,key.target);
  const rim=new THREE.DirectionalLight(0xffc99c,.6);rim.position.set(.93,1.75,-2.8);room.add(rim);
  const nightSky=new THREE.Color(0xadc2df), daySky=new THREE.Color(0xe4eff7);
  const nightWindow=new THREE.Color(0xb8cdef), warmSun=new THREE.Color(0xffcc9d), noonSun=new THREE.Color(0xfff0da);
  scene.add(room);
  let minute=-1;
  function update(){
    const now=new Date(),m=now.getHours()*60+now.getMinutes();if(m===minute)return;minute=m;
    const h=m/60,day=THREE.MathUtils.smoothstep(h,6,9)*(1-THREE.MathUtils.smoothstep(h,17,20));
    const noon = Math.max(0,1-Math.abs(h-13)/6);
    key.color.copy(warmSun).lerp(noonSun,noon).lerp(nightWindow,1-day);
    key.position.set(-3.65,1.75+day*(.6+noon*.65),.9 + 1.65*Math.sin((h-7)*Math.PI/12));
    key.intensity=.33+day*2.00; fill.intensity=.62+day*.34;
    fill.color.copy(nightSky).lerp(daySky,day);
    rim.intensity=.91-day*.66; lamp.intensity=8.9-day*7.9;
    shadeMat.emissiveIntensity=.42-day*.34;
    outside.color.setRGB(.050+day*.92,.082+day*.90,.17+day*.81);
    scene.environmentIntensity=.31+day*.27;
  }
  update();
  return {update,dispose(){
    room.removeFromParent();free(room);reflection.dispose();key.shadow.map?.dispose();
    scene.environment=previous.environment;scene.background=previous.background;scene.environmentIntensity=previous.intensity;
  }};
}
