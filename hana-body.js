import * as THREE from 'three';

// Authored full-volume standing sheepdog, using rana.webp only as a visual
// reference for its white face, silver mantle, eyes and relaxed tail. No image
// planes, downloaded animal or projected photograph form any part of the body.
export function buildHanaBody() {
  const object = new THREE.Group(); object.name = 'Hana';
  const coatMeshes = [], geometries = new Set(), materials = new Set(), textures = new Set();
  let seed = 193721;
  const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  const white = new THREE.Color('#f5efe3'), silver = new THREE.Color('#96999d'), charcoal = new THREE.Color('#747a82');
  function mat(options) { const m = new THREE.MeshStandardMaterial(options); materials.add(m); return m; }
  function canvasMap(fur) {
    const canvas = document.createElement('canvas'); canvas.width = fur ? 128 : 256; canvas.height = 512;
    const c = canvas.getContext('2d');
    if (!fur) { c.fillStyle = '#d8d6d1'; c.fillRect(0,0,256,512); }
    for (let i=0;i<(fur?80:1500);i++) {
      const x=random()*canvas.width, y=fur?random()*50:random()*512, len=fur?350+random()*150:30+random()*100;
      c.beginPath(); c.moveTo(x,y); c.bezierCurveTo(x+(random()-.5)*12,y+len*.28,x+(random()-.5)*16,y+len*.72,x+(random()-.5)*11,y+len);
      c.lineWidth=fur?.35+random()*.85:.25+random()*.5;
      const tone=Math.floor((fur?220:150)+random()*(fur?35:100));
      c.strokeStyle=`rgba(${tone},${tone},${tone},${fur?.45+random()*.50:.15+random()*.35})`;c.stroke();
    }
    const t=new THREE.CanvasTexture(canvas);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;textures.add(t);return t;
  }
  const undercoat=canvasMap(false), strandMap=canvasMap(true);
  const bodyMat=mat({map:undercoat,vertexColors:true,roughness:.96,metalness:0});
  const grayMat=bodyMat.clone();materials.add(grayMat);
  bodyMat.map=undercoat.clone();grayMat.map=undercoat.clone();textures.add(bodyMat.map);textures.add(grayMat.map);
  // Crop only anonymous coat areas from the existing local portrait. Mirrored
  // tiling removes borders; luminance normalization retains curls without
  // baking the portrait's strong photographic shadow into the room lighting.
  let disposed=false;
  const portrait = new THREE.TextureLoader().load(new URL('./assets/rana.webp',import.meta.url).href, texture => {
    if(disposed){texture.dispose();return;}
    for(const [material,rect] of [[bodyMat,[330,255,235,180]],[grayMat,[1080,330,330,310]]]) {
      const canvas=document.createElement('canvas');canvas.width=canvas.height=512;const c=canvas.getContext('2d');
      for(let y=0;y<2;y++)for(let x=0;x<2;x++){c.save();c.translate(x?512:0,y?512:0);c.scale(x?-1:1,y?-1:1);c.drawImage(texture.image,...rect,0,0,256,256);c.restore();}
      const pixels=c.getImageData(0,0,512,512);for(let i=0;i<pixels.data.length;i+=4){const l=(pixels.data[i]*.2126+pixels.data[i+1]*.7152+pixels.data[i+2]*.0722)/255;const v=Math.round(255*(.65+.35*Math.sqrt(l)));pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=v;pixels.data[i+3]=255;}c.putImageData(pixels,0,0);
      const map=material.map;map.image=canvas;map.colorSpace=THREE.SRGBColorSpace;map.wrapS=map.wrapT=THREE.RepeatWrapping;map.repeat.set(2,1.5);map.anisotropy=4;map.needsUpdate=true;
    } texture.dispose();
  });
  textures.add(portrait);
  const furMat=mat({map:strandMap,vertexColors:true,roughness:.97,metalness:0,side:THREE.DoubleSide,alphaTest:.20,alphaToCoverage:true,depthWrite:true});
  const darkMat=mat({color:'#292420',roughness:.62});
  const noseMat=mat({color:'#171a1c',roughness:.38,metalness:0});
  const irisMat=mat({color:'#563f2c',roughness:.35});
  const pupilMat=mat({color:'#090c0c',roughness:.18});
  const glintMat=mat({color:'#fff8e4',roughness:.05});
  function pivot(parent,name,p,zone) {const g=new THREE.Group();g.name=name;g.position.set(...p);g.userData.zone=zone;parent.add(g);return g;}
  function mesh(parent,g,m,name,zone) {geometries.add(g);const o=new THREE.Mesh(g,m);o.name=name;o.userData.zone=zone;o.castShadow=true;o.receiveShadow=true;parent.add(o);return o;}
  // Ring lofts carry an uneven anatomical silhouette and continuous normals.
  // Rings are [axis position, center A, center B, radius A, radius B].
  function loft(rings,axis='z',segments=32,colorFn=()=>white) {
    if(rings[0][0]>rings[rings.length-1][0])rings=[...rings].reverse();
    const path=new THREE.CatmullRomCurve3(rings.map(r=>new THREE.Vector3(r[0],r[1],r[2])),false,'catmullrom',.35);
    const shape=new THREE.CatmullRomCurve3(rings.map(r=>new THREE.Vector3(r[3],r[4],0)),false,'catmullrom',.35);
    const steps=(rings.length-1)*3;
    rings=Array.from({length:steps+1},(_,i)=>{const p=path.getPoint(i/steps),r=shape.getPoint(i/steps);return[p.x,p.y,p.z,Math.max(.002,r.x),Math.max(.002,r.y)];});
    const p=[],uv=[],colors=[],idx=[];
    for(let j=0;j<rings.length;j++) {
      const [a,c1,c2,r1,r2]=rings[j];
      for(let i=0;i<=segments;i++) {
        const theta=i/segments*Math.PI*2;
        const ripple=1+.016*Math.sin(theta*3+j*.8)+.009*Math.sin(theta*7-j*.6);
        const v=axis==='z'?[c1+Math.cos(theta)*r1*ripple,c2+Math.sin(theta)*r2*ripple,a]:[c1+Math.cos(theta)*r1*ripple,a,c2+Math.sin(theta)*r2*ripple];
        p.push(...v);uv.push(i/segments,j/(rings.length-1));
        const color=colorFn(v,j,theta);colors.push(color.r,color.g,color.b);
        if(j<rings.length-1&&i<segments){const k=j*(segments+1)+i;if(axis==='z')idx.push(k,k+1,k+segments+1,k+1,k+segments+2,k+segments+1);else idx.push(k,k+segments+1,k+1,k+1,k+segments+1,k+segments+2);}
      }
    }
    for(const end of [0,rings.length-1]) {
      const r=rings[end],v=axis==='z'?[r[1],r[2],r[0]]:[r[1],r[0],r[2]],center=p.length/3,color=colorFn(v,end,0);
      p.push(...v);uv.push(.5,end?1:0);colors.push(color.r,color.g,color.b);
      for(let i=0;i<segments;i++){const a=end*(segments+1)+i,b=a+1;const reverse=axis==='z'?end===0:end!==0;if(reverse)idx.push(center,b,a);else idx.push(center,a,b);}
    }
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.setIndex(idx);g.computeVertexNormals();return g;
  }
  function fur(parent,surface,{count=500,length=.045,width=.012,zone='back',flow=new THREE.Vector3(0,-1,-.15),filter=()=>true}={}) {
    const src=surface.attributes.position,norm=surface.attributes.normal,col=surface.attributes.color,index=surface.index.array;
    const cumulative=[],triangles=[];let total=0;const a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3();
    for(let i=0;i<index.length;i+=3){a.fromBufferAttribute(src,index[i]);b.fromBufferAttribute(src,index[i+1]);c.fromBufferAttribute(src,index[i+2]);const area=b.clone().sub(a).cross(c.clone().sub(a)).length()/2;if(area>1e-8){total+=area;cumulative.push(total);triangles.push(i);}}
    const pos=[],normal=[],uv=[],colors=[],ix=[];const center=new THREE.Vector3(),n=new THREE.Vector3(),direction=new THREE.Vector3(),across=new THREE.Vector3();
    for(let tuft=0;tuft<count;tuft++) {
      let lo=0,hi=cumulative.length-1,area=random()*total;while(lo<hi){const m=(lo+hi)>>1;if(cumulative[m]<area)lo=m+1;else hi=m;}
      const off=triangles[lo],ids=[index[off],index[off+1],index[off+2]],u=Math.sqrt(random()),v=random(),weights=[1-u,u*(1-v),u*v];
      center.set(0,0,0);n.set(0,0,0);const color=new THREE.Color(0,0,0);
      for(let k=0;k<3;k++){a.fromBufferAttribute(src,ids[k]);b.fromBufferAttribute(norm,ids[k]);center.addScaledVector(a,weights[k]);n.addScaledVector(b,weights[k]);color.r+=col.getX(ids[k])*weights[k];color.g+=col.getY(ids[k])*weights[k];color.b+=col.getZ(ids[k])*weights[k];}
      if(!filter(center))continue;n.normalize();
      direction.copy(typeof flow==='function'?flow(center,n):flow);direction.addScaledVector(n,-direction.dot(n));
      if(direction.lengthSq()<.001)direction.set(.2,-1,.1).addScaledVector(n,-n.dot(new THREE.Vector3(.2,-1,.1)));
      direction.normalize();across.crossVectors(n,direction).normalize();
      const nominal=typeof length==='function'?length(center):length;
      const len=nominal*(.55+random()*.9),w=width*(.65+random()*.7),lift=.007+random()*.009,phase=random()*Math.PI*2,base=pos.length/3,shade=.90+random()*.16;
      color.multiplyScalar(shade);
      for(let j=0;j<=4;j++) {
        const t=j/4;
        for(let side=-1;side<=1;side+=2){
          const q=center.clone().addScaledVector(direction,len*t).addScaledVector(n,.001+lift*Math.sin(t*Math.PI*.85)).addScaledVector(across,side*w*.5*(1-.50*t));
          // Fine curved tips fall with gravity rather than spiking radially out.
          q.addScaledVector(across,Math.sin(t*10+phase)*w*.65*t);
          q.addScaledVector(n,Math.sin(t*9+phase)*w*.16*t);
          q.y-=len*.20*t*t;
          if(zone==='paw')q.y=Math.max(0,q.y);
          pos.push(q.x,q.y,q.z);normal.push(n.x,n.y,n.z);uv.push(side<0?0:1,t);colors.push(color.r,color.g,color.b);
        }
        if(j<4){const k=base+j*2;ix.push(k,k+2,k+1,k+1,k+2,k+3);}
      }
    }
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(normal,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.setIndex(ix);
    const o=mesh(parent,g,furMat,'FlowingCoat',zone);o.castShadow=false;o.receiveShadow=false;o.userData.softFur=true;coatMeshes.push(o);return o;
  }
  function coated(parent,rings,axis,colorFn,settings,name) {const g=loft(rings,axis,32,colorFn);const o=mesh(parent,g,name==='SilverMantle'||name==='TailPlume'?grayMat:bodyMat,name,settings.zone);o.userData.softFur=true;coatMeshes.push(o);fur(parent,g,settings);return o;}
  function ellipsoid(parent,name,p,size,material,zone) {const g=new THREE.SphereGeometry(1,28,20);g.scale(...size);g.translate(...p);return mesh(parent,g,material,name,zone);}
  const torso=pivot(object,'RibCage',[0,.49,-.10],'back');
  coated(torso,[[-.36,0,-.015,.01,.025],[-.32,0,-.005,.105,.13],[-.24,0,.005,.145,.16],[-.12,0,.01,.153,.163],[.01,0,0,.143,.169],[.12,0,-.004,.145,.178],[.22,0,-.025,.128,.16],[.29,0,-.04,.082,.11],[.31,0,-.04,.01,.025]],'z',p=>silver.clone().lerp(charcoal,THREE.MathUtils.clamp((p[1]+.05)*2,0,.4)),{count:3900,length:.059,width:.015,zone:'back',flow:p=>new THREE.Vector3(.25*Math.sin(p.z*34),-.82,-.38+.25*Math.sin(p.y*27+p.z*9))},'SilverMantle');
  const neck=pivot(object,'Neck',[0,.52,.22],'chest');
  coated(neck,[[-.11,0,-.08,.085,.14],[-.06,0,-.025,.132,.165],[.015,0,.025,.150,.180],[.085,0,.09,.132,.15],[.15,0,.13,.07,.08],[.17,0,.13,.01,.02]],'z',()=>white,{count:1700,length:.060,width:.013,zone:'chest',flow:new THREE.Vector3(0,-1,.1)},'WhiteRuff');
  const head=pivot(neck,'Head',[0,.15,.13],'pet');
  coated(head,[[-.13,0,.015,.01,.02],[-.10,0,.025,.09,.095],[-.045,0,.035,.126,.118],[.02,0,.03,.13,.121],[.075,0,.002,.131,.105],[.12,0,-.025,.108,.073],[.165,0,-.038,.088,.050],[.19,0,-.042,.045,.033],[.195,0,-.042,.01,.01]],'z',()=>white,{count:2250,length:p=>p.z>.11&&p.y<-.025?.010:.038,width:.009,zone:'pet',flow:p=>new THREE.Vector3(Math.sign(p.x)*.50,-.68,p.z>.09?.25:-.1),filter:p=> !((Math.abs(Math.abs(p.x)-.073)<.036&&Math.abs(p.y-.048)<.060&&p.z>.045)||(p.z>.15&&Math.abs(p.x)<.047)||(p.z>.13&&p.y<-.055&&Math.abs(p.x)<.052))},'HeadAndMuzzle');
  // Soft beard hangs below the jaw, maintaining a continuous cheek silhouette.
  coated(head,[[.06,0,-.055,.035,.028],[.105,0,-.064,.080,.038],[.155,0,-.058,.067,.028],[.185,0,-.052,.008,.008]],'z',()=>white.clone().multiplyScalar(.92),{count:400,length:.024,width:.008,zone:'pet',flow:new THREE.Vector3(0,-1,.12)},'Beard');
  const ears=[],eyelids=[];
  for(const side of [-1,1]){
    const ear=pivot(head,side<0?'EarLeft':'EarRight',[side*.118,.054,-.02],'ear');ears.push(ear);
    coated(ear,[[-.153,side*.018,.015,.006,.008],[-.137,side*.030,.012,.030,.025],[-.095,side*.035,.010,.042,.032],[-.045,side*.018,0,.043,.039],[.008,0,-.005,.030,.033],[.025,0,-.005,.005,.008]],'y',()=>white.clone().multiplyScalar(.91),{count:480,length:.035,width:.010,zone:'ear',flow:new THREE.Vector3(side*.1,-1,.1)},'DropEar');
    const x=side*.073,y=.038,z=.107;
    ellipsoid(head,'EyeSocket',[x,y,z],[.022,.019,.008],darkMat,'pet');
    ellipsoid(head,'WarmIris',[x,y,z+.007],[.0125,.014,.004],irisMat,'pet');
    ellipsoid(head,'Pupil',[x,y,z+.010],[.0065,.009,.0025],pupilMat,'pet');
    ellipsoid(head,'EyeGlint',[x-.003,y+.005,z+.0125],[.0022,.0027,.001],glintMat,'pet');
    const lid=pivot(head,'UpperEyelid',[x,y+.020,z+.015],'pet');
    const lidMat=mat({color:white,roughness:.96});
    ellipsoid(lid,'ClosedLid',[0,-.020,0],[.025,.022,.005],lidMat,'pet');lid.scale.y=.001;eyelids.push(lid);
  }
  // Black leathery nose has a broad top, tapered lower half and two recessed
  // nostrils, with the landmark on its foremost surface for feeding contact.
  const noseGeo=new THREE.SphereGeometry(1,32,24);
  const np=noseGeo.attributes.position;for(let i=0;i<np.count;i++){const y=np.getY(i);np.setXYZ(i,np.getX(i)*(.039*(.80+.20*(y+1)/2)),y*.026,np.getZ(i)*.025);}noseGeo.computeVertexNormals();noseGeo.translate(0,-.031,.197);
  mesh(head,noseGeo,noseMat,'BlackNose','nose');
  const nostrilMat=mat({color:'#050707',roughness:.8});
  for(const side of [-1,1]){const n=ellipsoid(head,'Nostril',[side*.018,-.037,.218],[.009,.006,.003],nostrilMat,'nose');n.rotation.z=side*-.15;}
  const nose=pivot(head,'NoseContact',[0,-.031,.222],'nose');
  // Restrained dark lip line, visible beneath the mustache from front and side.
  const lipCurve=new THREE.CatmullRomCurve3([new THREE.Vector3(-.052,-.066,.15),new THREE.Vector3(-.027,-.072,.182),new THREE.Vector3(0,-.074,.190),new THREE.Vector3(.027,-.072,.182),new THREE.Vector3(.052,-.066,.15)]);
  mesh(head,new THREE.TubeGeometry(lipCurve,24,.0022,5,false),darkMat,'LipLine','pet');
  const paws=[];
  for(const rear of [false,true])for(const side of [-1,1]) {
    const x=side*(rear?.125:.108),z=rear?-.33:.22;
    const leg=pivot(object,rear?'HindLeg':'Foreleg',[x,0,z],'paw');
    const rings=rear?[[.035,0,.018,.034,.039],[.08,0,-.005,.032,.031],[.15,0,-.04,.027,.030],[.23,side*.008,-.025,.033,.040],[.33,side*.005,.025,.060,.074],[.43,-side*.006,.035,.074,.09],[.52,-side*.025,.020,.030,.038]]:[[.035,0,.022,.036,.042],[.10,0,.005,.031,.033],[.20,0,-.005,.032,.034],[.31,0,-.012,.037,.040],[.42,-side*.008,-.020,.050,.055],[.54,-side*.025,-.025,.052,.065],[.57,-side*.03,-.025,.01,.015]];
    coated(leg,rings.map(r=>[r[0],r[1],r[2],r[3]*1.18,r[4]*1.10]),'y',p=>p[1]<.24?white:silver.clone().lerp(white,rear?.10:.70),{count:740,length:rear?.050:.044,width:.012,zone:'paw',flow:new THREE.Vector3(0,-1,.12)},'LegCoat');
    const paw=pivot(object,rear?'HindPaw':'FrontPaw',[x,0,z+.025],'paw');paws.push(paw);paw.add(leg);leg.position.set(0,0,-.025);
    coated(paw,[[-.042,0,.027,.005,.008],[-.030,0,.033,.033,.029],[.005,0,.032,.045,.030],[.044,0,.025,.040,.023],[.064,0,.020,.023,.016],[.071,0,.018,.004,.006]],'z',()=>white,{count:260,length:.019,width:.007,zone:'paw',flow:new THREE.Vector3(0,-.2,1),filter:p=>p.y>.016},'Paw');
    for(const offset of [-.018,.018]){const curve=new THREE.CatmullRomCurve3([new THREE.Vector3(offset,.025,.060),new THREE.Vector3(offset,.014,.067)]);mesh(paw,new THREE.TubeGeometry(curve,3,.0012,4,false),darkMat,'ToeCrease','paw');}
  }
  const base=pivot(object,'TailBase',[0,.49,-.43],'tail'),mid=pivot(base,'TailMid',[0,-.045,-.13],'tail'),tip=pivot(mid,'TailTip',[0,-.025,-.13],'tail');
  const tail=[base,mid,tip];
  for(let i=0;i<3;i++)coated(tail[i],[[.025,0,0,.021-i*.004,.022-i*.004],[0,0,0,.033-i*.006,.032-i*.006],[-.055,0,-.02,.030-i*.006,.028-i*.006],[-.12,i===2?.018:0,i===2?.015:-.035,.020-i*.006,.020-i*.006],[-.145,i===2?.025:0,i===2?.030:-.042,.003,.004]],'z',()=>silver.clone().lerp(white,.18+i*.16),{count:420,length:.040-i*.009,width:.008,zone:'tail',flow:new THREE.Vector3(0,-.5,-1)},'TailPlume');
  object.updateMatrixWorld(true);
  return {object,head,neck,torso,ears,eyelids,tail,paws,nose,coatMeshes,
    dispose(){disposed=true;geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());},
  };
}
