import * as THREE from 'three';

// Both the skin and the outer guard hairs take their colour from the same
// calibrated photographs at their roots. Coordinates here are in metres.
const sampling = `
  uniform sampler2D hanaAtlas;
  uniform sampler2D hanaDiagonal;
  uniform sampler2D hanaPortrait;
  // The original 2128px portrait is registered at both irises and the nose.
  // Its natural head tilt is accounted for in these two projection rows.
  vec4 portraitAt(vec3 p) {
    float x=dot(p,vec3(663.204,-114.932,125.))+143.672;
    float y=dot(p,vec3(-230.206,-717.012,128.))+342.494;
    return texture2D(hanaPortrait,vec2(x/670.,1.-y/335.));
  }
      float frontRow(float y) {
        if(y<.07) return mix(443.,392.,clamp(y/.07,0.,1.));
        if(y<.234) return mix(392.,295.89,(y-.07)/.164);
        if(y<.310) return mix(295.89,207.,(y-.234)/.076);
        return mix(207.,82.,clamp((y-.310)/.126,0.,1.));
      }
      vec3 coatPixel(vec2 p) { return texture2D(hanaAtlas,vec2(p.x/1254.,1.-p.y/1254.)).rgb; }

  vec3 coatAt(vec3 p, vec3 n, out float leather) {
      vec3 frontCoat=coatPixel(vec2(234.+p.x*740.,frontRow(p.y)));
      float headRegion=smoothstep(.20,.32,p.z)*smoothstep(.10,.18,p.y);
      vec3 sideCoat=coatPixel(vec2(870.-p.z*700.+20.11*headRegion,414.-p.y*700.+3.31*headRegion));
      vec3 topCoat=coatPixel(vec2(906.+p.x*700.,860.-p.z*700.));
      vec3 rearCoat=coatPixel(vec2(300.-p.x*740.,925.-(p.y*.6+p.z*.8)*750.));
      vec4 weight=pow(max(vec4(n.z,abs(n.x),n.y,-n.z),vec4(0.)),vec4(4.));
      weight/=max(dot(weight,vec4(1.)),.0001);
      vec3 coat=frontCoat*weight.x+sideCoat*weight.y+topCoat*weight.z+rearCoat*weight.w;
      // The face keeps one pair of eyes and one nose. Front imagery owns the
      // facial mask; profile imagery owns the outer cheek and ear silhouette.
      float face=smoothstep(.22,.31,p.z)*smoothstep(.105,.18,p.y);
      float frontFace=smoothstep(.05,.42,n.z);
      vec2 diagonalPixel = p.x>=0. ? vec2(848.1819*p.x-325.446*p.z+285.0026,52.8621*p.x-900.*p.y+194.6228*p.z+463.8195) : vec2(718.6568*p.x+395.1154*p.z+951.8954,-129.3405*p.x-900.*p.y+196.5805*p.z+458.0184);
      vec3 diagonalCoat=texture2D(hanaDiagonal,vec2(diagonalPixel.x/1254.,1.-diagonalPixel.y/1254.)).rgb;
      float oblique=smoothstep(.10,.58,abs(n.x))*(1.-smoothstep(.88,.99,abs(n.x)));
      vec3 headCoat=mix(mix(sideCoat,frontCoat,frontFace),diagonalCoat,oblique*.94);
      float crown=smoothstep(.33,.405,p.y)*smoothstep(.45,.88,n.y);
      headCoat=mix(headCoat,topCoat,crown);
      coat=mix(coat,headCoat,face);
      float hindFeet=(1.-smoothstep(.105,.175,p.y))*(1.-smoothstep(-.16,-.06,p.z))*smoothstep(.105,.155,abs(p.x))*smoothstep(.15,.55,-n.z);
      vec3 hindFluff=coatPixel(vec2(300.-p.x*600.,960.-p.y*650.+p.z*60.));
      coat=mix(coat,hindFluff,hindFeet);
      // A conformal leather patch follows the SAME reconstructed surface,
      // wrapping the apex onto its sides; it is never a separate sphere.
      float noseDistance=length(vec3(p.x/.038,(p.y-.234)/.026,(p.z-.515)/.027));
      leather=(1.-smoothstep(.86,1.05,noseDistance))*smoothstep(.475,.485,p.z);
      vec3 noseLeather=coatPixel(vec2(235.99+p.x*300.,295.89-(p.y-.234)*420.));
      coat=mix(coat,noseLeather,leather);
      vec3 eyeLandmark = p.x < -.015 ? vec3(-.06216,.309,.39838) : vec3(.03108,.315,.40727);
      float iris = (1.-smoothstep(.72,1.35,length((p.xy-eyeLandmark.xy)/vec2(.029,.020))))
        *(1.-smoothstep(.027,.047,abs(p.z-eyeLandmark.z)));
      vec3 lookup = vec3(p.xy,mix(p.z,eyeLandmark.z,.82*iris));
      vec4 original=portraitAt(lookup);
      float portraitFace=smoothstep(.22,.38,p.z)*smoothstep(.135,.198,p.y)
        *smoothstep(-.08,.40,n.z+.21*max(n.y,0.));
      coat=mix(coat,original.rgb*vec3(.99,1.,1.025),max(portraitFace,iris)*original.a);
      vec2 torsoPixel=vec2(328.-p.z*492.+14.*abs(p.x),280.-p.y*531.-16.*p.z);
      vec4 flank=texture2D(hanaPortrait,vec2(torsoPixel.x/670.,1.-torsoPixel.y/335.));
      float ribs=smoothstep(-.46,-.32,p.z)*(1.-smoothstep(.08,.22,p.z))
        *smoothstep(.25,.78,abs(n.x))*smoothstep(.028,.075,p.y);
      coat=mix(coat,flank.rgb,.81*ribs*flank.a);
      float contact=(1.-smoothstep(0.,.016,p.y))*(1.-smoothstep(-.15,.45,n.y));
      coat*=1.-.17*contact;

    return coat;
  }
`;

const leftEye = 'vec3(-.06216, .309, .39838)';
const rightEye = 'vec3(.03108, .315, .40727)';

// Short stroke segments stay attached to the coat as the dog moves. Each
// segment relaxes independently, from the oldest part of the stroke first.
const TRACKS = 6;
const strokeField = `
  uniform vec4 trackStart[${TRACKS}];
  uniform vec3 trackEnd[${TRACKS}];
  float combAt(vec3 p,out vec3 flow) {
    float strongest=0.; flow=vec3(0.);
    for(int i=0;i<${TRACKS};i++){
      if(trackStart[i].w<.012) continue;
      vec3 start=trackStart[i].xyz, path=trackEnd[i]-start;
      float length2=max(.000001,dot(path,path));
      float along=clamp(dot(p-start,path)/length2,0.,1.);
      float load=(1.-smoothstep(.007,.036,length(p-start-path*along)))*trackStart[i].w;
      if(load>strongest){strongest=load; flow=path*inversesqrt(length2);}
    }
    return strongest;
  }`;

function strokeTrail() {
  const starts=Array.from({length:TRACKS},()=>new THREE.Vector4(0,0,0,0));
  const ends=Array.from({length:TRACKS},()=>new THREE.Vector3());
  const last=new THREE.Vector3(), start=new THREE.Vector3(), leg=new THREE.Vector3(), next=new THREE.Vector3();
  let current=-1, linked=false;
  return {starts,ends,update(dt,site,moved,load) {
    const fade=Math.exp(-dt*2.7);
    for (const mark of starts) mark.w*=fade;
    if (!site) { linked=false; return; }
    next.subVectors(site,last);
    const distance=next.lengthSq();
    if (linked && moved && distance>.000002 && distance<.009) {
      let extend=false;
      if (current>=0 && starts[current].w>.10 && last.distanceToSquared(ends[current])<.000025) {
        start.copy(starts[current]); leg.subVectors(last,start);
        extend=start.distanceToSquared(site)<.0008 && leg.dot(next)>0;
      }
      if (!extend) {
        current=(current+1)%TRACKS;
        starts[current].set(last.x,last.y,last.z,0);
      }
      ends[current].copy(site); starts[current].w=Math.max(load,starts[current].w);
    }
    last.copy(site); linked=true;
  }};
}

// An alpha atlas of tapered, slightly wavy filaments. Adjacent fibres follow
// the same lock but have different tips. Mipmaps integrate them at phone size.
function strandAlpha() {
  const size = 128, width = size * 2, data = new Uint8Array(width * size);
  let seed = 1931;
  const rand = () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296);
  for (let tile = 0; tile < 2; tile++) for (let strand = 0; strand < 32; strand++) {
    const start = 16 + 96 * rand(), end = start * .62 + 23 + (rand() - .5) * 28;
    const length = 76 + 47 * rand(), wave = (rand() - .5) * 17;
    const thickness = .65 + rand() * 1.25, shade = 140 + rand() * 115;
    for (let y = 2; y < length; y++) {
      const t = (y - 2) / length;
      const x = start + (end - start) * t + wave * Math.sin(t * Math.PI) + 2 * Math.sin(t*7 + start) * t;
      const radius = thickness * (1 - .68 * t);
      for (let col = Math.floor(x-2); col <= Math.ceil(x+2); col++) {
        const a = Math.max(0, 1 - Math.abs(col - x) / (radius + .5));
        const i = y * width + tile * size + col;
        data[i] = Math.max(data[i], Math.round(shade * a * Math.min(y/12, 1, (length-y)/9)));
      }
    }
  }
  const map = new THREE.DataTexture(data, width, size, THREE.RedFormat);
  map.magFilter = THREE.LinearFilter; map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = map.needsUpdate = true;
  return map;
}

export function createCoat(body, atlas, diagonal, portrait) {
  const alpha = strandAlpha();
  const trail=strokeTrail();
  const uniforms = {
    hanaAtlas:{value:atlas}, hanaDiagonal:{value:diagonal}, hanaPortrait:{value:portrait}, fibreAlpha:{value:alpha},
    touchSite:{value:new THREE.Vector4(0,-10,0,0)}, brush:{value:new THREE.Vector4()},
    trackStart:{value:trail.starts}, trackEnd:{value:trail.ends},
    lid:{value:0}, viewport:{value:new THREE.Vector2(1,1)}, furExposure:{value:1}
  };
  const material = new THREE.MeshStandardMaterial({ roughness:.96 });
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = 'attribute vec3 restPosition, restNormal; varying vec3 coatRest, coatNormal, coatPosition;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      coatRest=restPosition; coatNormal=restNormal; coatPosition=position;`);
    shader.fragmentShader = sampling + strokeField + `
      varying vec3 coatRest, coatNormal, coatPosition;
      uniform float lid;
      uniform vec4 touchSite;
    ` + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
      float leather;
      vec3 p = coatRest, colour = coatAt(p, normalize(coatNormal), leather);
      vec3 orbit = p.x < -.015 ? ${leftEye} : ${rightEye};
      vec2 eye = (p.xy - orbit.xy) / vec2(.021, .0165);
      float socket = (1.-smoothstep(.85,1.3,length(eye))) * (1.-smoothstep(.028,.052,abs(p.z-orbit.z)));
      float covered = 0.;
      if (lid > .005) {
        float x = clamp(eye.x,-1.,1.);
        float crease = -.25+.18*x*x+.06*x*sign(orbit.x);
        float upper = mix(1.29-.16*x*x,crease,lid);
        float lower = mix(-1.30+.13*x*x,crease,lid);
        float feather = max(.075,.6*fwidth(eye.y));
        float closing = socket*smoothstep(0.,.16,lid);
        float fromBrow = closing*smoothstep(upper-feather,upper+feather,eye.y);
        float fromCheek = closing*(1.-smoothstep(lower-feather,lower+feather,eye.y));
        vec3 brow = portraitAt(vec3(p.x,orbit.y+.023+.009*eye.y,orbit.z)).rgb;
        vec3 cheekFur = portraitAt(vec3(p.x,orbit.y-.026+.006*eye.y,orbit.z)).rgb;
        colour = mix(mix(colour,brow*.94,fromBrow),cheekFur*.97,fromCheek);
        covered = 1.-(1.-fromBrow)*(1.-fromCheek);
        // A tapered lash shadow remains where the two lids meet under the fur.
        float lash = (1.-smoothstep(.035,.105+feather,abs(eye.y-crease)))
          *(1.-smoothstep(.57,.94,abs(x)))*socket*smoothstep(.72,.97,lid);
        colour *= 1.-.55*lash;
      }
      float eyeGloss = socket*(1.-covered)*(1.-smoothstep(.10,.23,dot(colour,vec3(.25,.55,.20))));
      float wet = max(eyeGloss, leather);
      float contact = touchSite.w * (1.-smoothstep(.008,.047,distance(coatPosition,touchSite.xyz))) * (1.-wet);
      vec3 comb;
      float parted=combAt(p,comb)*(1.-wet);
      float napHeight=dot(colour,vec3(.24,.57,.19))*(1.-wet)*(1.-.7*max(contact,parted));
      diffuseColor.rgb *= colour*(1.-.10*contact)*(1.+parted*(.065*comb.y-.13));
    `);
    shader.fragmentShader = shader.fragmentShader.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      roughnessFactor = mix(.96-.12*parted, .29, wet);`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition);
      vec3 rx = cross(dy,normal), ry = cross(normal,dx);
      float area = dot(dx,rx);
      vec3 napSlope = .00095*sign(area)*(dFdx(napHeight)*rx + dFdy(napHeight)*ry)/max(abs(area),1.e-10);
      normal = normalize(normal - napSlope / max(1., length(napSlope)/.36));
    `);
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      outgoingLight = mix(diffuseColor.rgb * .74, outgoingLight, mix(.63,.91,wet));
      #include <opaque_fragment>
    `);
  };
  material.customProgramCacheKey = () => 'hana-resting-lids-1';

  const geo = new THREE.BufferGeometry(), roots = [], rest = body.getAttribute('restPosition');
  for (const name of ['position','normal','restPosition','restNormal']) geo.setAttribute(name, body.getAttribute(name));
  for (let i=0; i<rest.count; i++) {
    const x=rest.getX(i), y=rest.getY(i), z=rest.getZ(i);
    const eye = x < -.015 ? [-.06216,.309,.39838] : [.03108,.315,.40727];
    if (y < .015 || body.attributes.restNormal.getY(i) < -.82) continue;
    if (z>.46 && Math.abs(x)<.066 && Math.abs(y-.234)<.05) continue;
    if (Math.abs(x-eye[0])<.033 && Math.abs(y-eye[1])<.025 && Math.abs(z-eye[2])<.055) continue;
    if ((Math.imul(i+19, 2654435761) >>> 0) / 4294967296 < .48) roots.push(i);
  }
  geo.setIndex(roots);
  const fibreMaterial = new THREE.ShaderMaterial({
    uniforms, transparent:true, depthWrite:false,
    vertexShader:sampling + strokeField + `
      attribute vec3 restPosition, restNormal;
      uniform vec4 touchSite, brush;
      uniform vec2 viewport;
      uniform float furExposure;
      varying vec3 hairColour;
      varying vec2 strandAxis, proportions;
      varying float opacity, tile;
      float hash(float n) { return fract(sin(n*1.41)*437.13); }
      void main() {
        vec3 p=restPosition, n=normalize(normal), n0=normalize(restNormal);
        float seed=dot(p,vec3(771.,1439.,953.));
        float a=hash(seed), b=hash(seed+2.7), c=hash(seed+4.3);
        float head=smoothstep(.15,.31,p.z)*smoothstep(.08,.14,p.y);
        vec3 lay=mix(vec3(.32*sign(p.x),-.66,-.83),vec3(.40*sign(p.x),-1.,.10),head);
        lay+=vec3(.32*sin(p.y*83.+p.z*39.),.09*b,.19*sin(p.x*54.+p.z*20.));
        vec3 tangent=lay - n0*dot(lay,n0);
        // Transport the comb direction as the dog's head and paws rotate.
        vec3 axis=cross(n0,n);
        tangent+=cross(axis,tangent)+cross(axis,cross(axis,tangent))/max(.05,1.+dot(n,n0));
        tangent=normalize(tangent+vec3(.0001));
        vec3 comb;
        float parted=combAt(p,comb);
        comb-=n0*dot(comb,n0);
        comb+=cross(axis,comb)+cross(axis,cross(axis,comb))/max(.05,1.+dot(n,n0));
        float contact=touchSite.w*(1.-smoothstep(.009,.051,distance(position,touchSite.xyz)));
        float press=max(contact,.82*parted);
        float lengthM=mix(.011,.026,c)*mix(.75,1.18,smoothstep(.02,.12,p.y));
        vec3 growth=(tangent*(.82+.14*a)+n*(.54+.18*b)*(1.-.91*press))*lengthM;
        growth+=.012*brush.xyz*brush.w*contact+.016*comb*parted;
        vec4 root=modelViewMatrix*vec4(position,1.);
        vec4 tip=modelViewMatrix*vec4(position+growth,1.);
        vec4 clip0=projectionMatrix*root, clip1=projectionMatrix*tip;
        vec2 screen=(clip1.xy/clip1.w-clip0.xy/clip0.w)*.5*viewport;
        float len=max(.35,length(screen)); strandAxis=screen/len;
        float widthM=mix(.006,.013,a), pixelWidth=widthM*viewport.y*projectionMatrix[1][1]*.5/-root.z;
        gl_PointSize=clamp(max(len,pixelWidth)*1.32+1.,1.,64.);
        proportions=vec2(gl_PointSize/max(pixelWidth,1.0),gl_PointSize/len);
        gl_Position=mix(clip0,clip1,.5);
        float leather;
        vec3 source=coatAt(p,n0,leather);
        vec3 nv=normalize(normalMatrix*n);
        float facing=dot(nv,normalize(-root.xyz));
        float softLight=.82+.17*n.y-.08*n.x;
        hairColour=source * softLight * furExposure * mix(.91,1.10,a);
        opacity=smoothstep(-.40,-.08,facing)*mix(.79,.28,smoothstep(.05,.70,facing))*smoothstep(.010,.033,p.y);
        tile=step(.5,b);
      }
    `,
    fragmentShader:`
      uniform sampler2D fibreAlpha;
      varying vec3 hairColour;
      varying vec2 strandAxis, proportions;
      varying float opacity, tile;
      void main() {
        vec2 q=vec2(gl_PointCoord.x-.5,.5-gl_PointCoord.y);
        vec2 uv=vec2(dot(q,vec2(-strandAxis.y,strandAxis.x)),dot(q,strandAxis))*proportions+.5;
        if(any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.)))) discard;
        float a=texture2D(fibreAlpha,vec2((tile+uv.x)*.5,uv.y)).r*opacity;
        if(a<.018) discard;
        gl_FragColor=vec4(hairColour,a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const hairs = new THREE.Points(geo,fibreMaterial);
  hairs.name = 'HanaGuardHairs'; hairs.frustumCulled = false;
  hairs.raycast = () => {}; // The coat's editable skin owns all contact.
  hairs.onBeforeRender = (renderer,scene) => {
    renderer.getDrawingBufferSize(uniforms.viewport.value);
    uniforms.furExposure.value = .78 + .34*scene.environmentIntensity;
  };
  return {
    material, hairs,
    setPose(lid, site, pressure, direction, travel, dt, restContact, moved) {
      trail.update(dt,restContact,moved,pressure);
      uniforms.lid.value=lid;
      uniforms.touchSite.value.set(site.x,site.y,site.z,pressure);
      uniforms.brush.value.set(direction.x,direction.y,direction.z,travel);
    },
    dispose() { geo.dispose(); fibreMaterial.dispose(); alpha.dispose(); material.dispose(); },
  };
}
