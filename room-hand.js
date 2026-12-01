import * as THREE from 'three';

// The uppermost fingertip on the existing hand photograph is the point the
// dog can touch. The sleeve runs forward toward the viewer, away from the dog.
export function createHandOffer(dog,onCue) {
  const object=new THREE.Group();
  object.name='OfferedHand'; object.visible=false;
  const geometry=new THREE.PlaneGeometry(1,1,2,12);
  const vertex=geometry.attributes.position, uv=geometry.attributes.uv;
  for(let i=0;i<vertex.count;i++){
    const u=uv.getX(i)-.119, sleeve=1-uv.getY(i)-.018;
    const forearm=Math.max(0,(sleeve-.27)/.73);
    vertex.setXYZ(i,u*.23,-sleeve*.345,.038*sleeve+.46*forearm*forearm);
  }
  geometry.computeBoundingSphere();
  const material=new THREE.MeshBasicMaterial({transparent:true,alphaTest:.035,depthWrite:false});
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
  const input={target:worldTip,held:false,still:false,sinceTouch:null};
  let texture=null, disposed=false, held=false, active=false, armed=true, contacts=0, automatic=0;
  let stillTime=0, farNotified=false, nextSide=1;

  function start() {
    if (!texture) {
      texture=new THREE.TextureLoader().load(new URL('./assets/petting-hand.webp',import.meta.url).href,map=>{
        if (disposed) return;
        map.colorSpace=THREE.SRGBColorSpace;
        material.map=map; material.needsUpdate=true; hand.visible=true; dot.visible=false;
      });
    }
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
  function update(dt,camera) {
    if (automatic>0 && (automatic-=dt)<=0) release();
    fingertip.lerp(goal,1-Math.exp(-dt*(held?25:10)));
    dog.object.localToWorld(worldTip.copy(fingertip));
    object.position.copy(worldTip); object.quaternion.copy(camera.quaternion);
    // Keep the cuff leading off-screen even when the camera pulls back. The
    // fingertips stay in the same physical plane at every viewing distance.
    hand.scale.z=Math.max(.4,2.25*camera.position.distanceTo(worldTip));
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
    object, start, present, move, release, guided, update, checkContact,
    get active(){return active;}, get contacts(){return contacts;},
    getWorldPosition(){return dog.object.localToWorld(point.copy(fingertip)).clone();},
    stop(){release(); active=object.visible=false;},
    dispose(){disposed=true; object.removeFromParent(); geometry.dispose(); material.dispose(); texture?.dispose(); dot.geometry.dispose(); dot.material.dispose();},
  };
}
