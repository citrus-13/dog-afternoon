import * as THREE from 'three';

// The uppermost fingertip on the existing hand photograph is the point the
// dog can touch. The sleeve runs forward toward the viewer, away from the dog.
export function createHandOffer(dog,onCue) {
  const object=new THREE.Group();
  object.name='OfferedHand'; object.visible=false;
  const geometry=new THREE.PlaneGeometry(1,1,12,16);
  const vertex=geometry.attributes.position, uv=geometry.attributes.uv;
  const sample=new THREE.Vector3();
  function handPoint(u,v,out) {
    const sleeve=v-.018, forearm=Math.max(0,(sleeve-.27)/.73);
    return out.set((u-.119)*.23,-sleeve*.345,.038*sleeve+.46*forearm*forearm);
  }
  for(let i=0;i<vertex.count;i++){
    // Keep an actual vertex at the photographed contact fingertip.
    const column=Math.round(12*uv.getX(i)), row=Math.round(16*(1-uv.getY(i)));
    const u=column===1 ? .119 : column/12, v=row===1 ? .018 : row/16;
    uv.setXY(i,u,1-v);
    handPoint(u,v,sample);
    vertex.setXYZ(i,sample.x,sample.y,sample.z);
  }
  geometry.computeBoundingSphere();
  const material=new THREE.MeshBasicMaterial({transparent:true,alphaTest:.035,depthWrite:false});
  const palmLift={value:0};
  material.onBeforeCompile=shader=>{
    shader.uniforms.palmLift=palmLift;
    shader.vertexShader='uniform float palmLift;\n'+shader.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      float reach = min(1.0, length(position.xy) / .038);
      mvPosition.xyz -= normalize(mvPosition.xyz) * (palmLift * reach);
      gl_Position = projectionMatrix * mvPosition;
    `);
  };
  const hand=new THREE.Mesh(geometry,material);
  hand.name='BackOfHand'; hand.visible=false; object.add(hand);
  hand.onBeforeRender=(renderer,scene)=>{
    const sun=THREE.MathUtils.clamp((scene.environmentIntensity-.31)/.27,0,1);
    material.color.setRGB(.86+.11*sun,.84+.13*sun,.81+.16*sun);
  };
  const dot=new THREE.Mesh(new THREE.RingGeometry(.006,.009,30),
    new THREE.MeshBasicMaterial({color:0xe9d9c2,transparent:true,opacity:.8,depthWrite:false}));
  object.add(dot);
  const nose=new THREE.Vector3().fromArray(dog.metrics.restNose);
  const parked=nose.clone().add(new THREE.Vector3(.175,-.061,.052));
  const fingertip=parked.clone(), goal=parked.clone(), stillAt=parked.clone();
  const normal=new THREE.Vector3(), plane=new THREE.Plane(), point=new THREE.Vector3();
  const worldTip=new THREE.Vector3(), direction=new THREE.Vector3(), surfaceRay=new THREE.Raycaster();
  // Sample the four fingertips, thumb and heel of the palm against the
  // moving head. Lift the connected hand about its contact pad as one piece.
  const pads=[[.035,.10],[.16,.055],[.245,.04],[.385,.08],[.075,.28],
    [.22,.18],[.33,.25],[.43,.33],[.50,.43],[.58,.52],[.66,.62]]
    .map(([u,v])=>handPoint(u,v,new THREE.Vector3()));
  const coverRay=new THREE.Raycaster(), coverHits=[];
  const input={target:worldTip,held:false,still:false,sinceTouch:null};
  let texture=null, disposed=false, held=false, active=false, armed=true, contacts=0, automatic=0;
  let stillTime=0, farNotified=false, nextSide=1;

  let groomingOpacity=0;
  function loadPhoto() {
    if (!texture) {
      texture=new THREE.TextureLoader().load(new URL('./assets/petting-hand.webp',import.meta.url).href,map=>{
        if (disposed) return;
        map.colorSpace=THREE.SRGBColorSpace;
        material.map=map; material.needsUpdate=true; hand.visible=true; dot.visible=false;
      });
    }
  }
  function start() {
    loadPhoto();
    groomingOpacity=0; palmLift.value=0; material.opacity=1; dot.visible=!hand.visible;
    active=object.visible=true; held=false; armed=true; contacts=automatic=stillTime=0;
    input.sinceTouch=null;
    goal.copy(parked); fingertip.copy(parked); stillAt.copy(parked);
  }
  function release() {
    held=input.held=input.still=false; stillTime=automatic=0; goal.copy(parked); farNotified=false;
    input.sinceTouch=null;
  }
  function move(ray) {
    if (!active) return false;
    dog.object.updateWorldMatrix(true,false);
    normal.set(0,0,1).transformDirection(dog.object.matrixWorld);
    plane.setFromNormalAndCoplanarPoint(normal,dog.object.localToWorld(point.copy(parked)));
    if (ray.direction.dot(normal)>-.14 || !ray.intersectPlane(plane,point)) { release(); return false; }
    dog.object.worldToLocal(point);
    goal.set(THREE.MathUtils.clamp(point.x,-.42,.42),THREE.MathUtils.clamp(point.y,.09,.47),parked.z);
    return true;
  }
  function present(ray) {
    if (!move(ray)) return false;
    held=true; automatic=0; stillTime=0; farNotified=false; stillAt.copy(goal);
    return true;
  }
  function guided(side) {
    if (!active) return;
    const s=side || nextSide; nextSide=-s;
    goal.set(nose.x+s*.078,nose.y+.005,parked.z); stillAt.copy(goal);
    held=true; stillTime=0; automatic=2.35; farNotified=false;
  }
  function invitation(side) {
    return dog.object.localToWorld(new THREE.Vector3(nose.x+(side ? .078 : -.078),nose.y+.005,parked.z));
  }
  function place(tip,camera,angle,scale) {
    object.position.copy(tip); object.quaternion.copy(camera.quaternion);
    object.rotateZ(angle);
    hand.scale.set(scale,scale,Math.max(.4,2.25*camera.position.distanceTo(tip)));
  }
  function clearFingers(camera,dt) {
    hand.updateWorldMatrix(true,false);
    let lift=0;
    for (const pad of pads) {
      sample.copy(pad).applyMatrix4(hand.matrixWorld);
      direction.subVectors(sample,camera.position);
      const depth=direction.length();
      coverRay.set(camera.position,direction.multiplyScalar(1/depth));
      coverRay.far=depth+.012;
      coverHits.length=0;
      coverRay.intersectObject(dog.surface,false,coverHits);
      if (!coverHits.length) continue;
      const reach=Math.min(1,Math.hypot(pad.x,pad.y)/.038);
      lift=Math.max(lift,(depth-coverHits[0].distance+.010)/reach);
    }
    palmLift.value=Math.max(Math.min(lift,.17),palmLift.value*Math.exp(-dt*12));
  }
  // Mouse and button-assisted petting show a hand coming from the side.
  // Its fingertip sits on the picked surface; all fingers obey scene depth.
  function groom(tip,camera,dt) {
    if (active) return false;
    if (tip) {
      loadPhoto();
      direction.subVectors(camera.position,tip).setLength(.004);
      place(point.copy(tip).add(direction),camera,1.35,.90);
      clearFingers(camera,dt);
    }
    groomingOpacity += ((tip ? 1 : 0)-groomingOpacity)*-Math.expm1(-(tip ? 24 : 18)*dt);
    object.visible=groomingOpacity>.015; dot.visible=false; material.opacity=groomingOpacity;
    return hand.visible && groomingOpacity>.12;
  }
  function update(dt,camera) {
    if (automatic>0 && (automatic-=dt)<=0) release();
    fingertip.lerp(goal,1-Math.exp(-dt*(held?25:10)));
    dog.object.localToWorld(worldTip.copy(fingertip));
    place(worldTip,camera,0,1);
    if (!held || stillAt.distanceToSquared(goal)>.009**2 || fingertip.distanceToSquared(goal)>.012**2) {
      stillAt.copy(goal); stillTime=0;
    } else stillTime+=dt;
    input.held=held; input.still=held && stillTime>=.25;
    if (input.sinceTouch!==null) input.sinceTouch+=dt;
    if (input.still && stillTime>.8 && !farNotified && goal.distanceTo(nose)>=.175) {
      onCue('handFar'); farNotified=true;
    }
    return input;
  }
  function checkContact() {
    const muzzle=dog.getMuzzlePosition(), distance=muzzle.distanceTo(worldTip);
    if (distance>.045) { armed=true; input.sinceTouch=null; }
    if (!armed || !input.still || dog.metrics.pose.sniffReach<.55 || distance>.009) return;
    // Both the nose landmark and the visible nose surface must reach the tip.
    direction.subVectors(muzzle,worldTip).normalize();
    surfaceRay.set(worldTip,direction); surfaceRay.far=.010;
    const hit=surfaceRay.intersectObject(dog.surface,false)[0];
    if (!hit || dog.classifyTouch(dog.object.worldToLocal(point.copy(hit.point)),hit)!=='nose') return;
    armed=false; contacts++; input.sinceTouch=0; onCue('handTouch');
  }
  return {
    object, start, present, move, release, guided, groom, update, checkContact, invitation,
    get active(){return active;}, get contacts(){return contacts;},
    getWorldPosition(){return dog.object.localToWorld(point.copy(fingertip)).clone();},
    stop(){release(); active=object.visible=false; groomingOpacity=0; palmLift.value=0;},
    dispose(){disposed=true; object.removeFromParent(); geometry.dispose(); material.dispose(); texture?.dispose(); dot.geometry.dispose(); dot.material.dispose();},
  };
}
