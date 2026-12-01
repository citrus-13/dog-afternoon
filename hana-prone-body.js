import * as THREE from 'three';

// Six calibrated views from the generated reference views paint one closed
// reconstructed volume. Sampling is anchored to immutable REST coordinates so
// the animator can deform position/normal without sliding or reprojecting fur.
export async function createHanaProneBody() {
  const base = new URL('./assets/hana-prone/', import.meta.url);
  const [buffer, atlas, diagonal, info] = await Promise.all([
    fetch(new URL('body.bin', base)).then(r => { if (!r.ok) throw new Error('Hana geometry unavailable'); return r.arrayBuffer(); }),
    new THREE.TextureLoader().loadAsync(new URL('coat-atlas.webp', base).href),
    new THREE.TextureLoader().loadAsync(new URL('diagonal-atlas.webp', base).href),
    fetch(new URL('model.json', base)).then(r => r.json()),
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
  atlas.colorSpace = THREE.SRGBColorSpace;
  atlas.anisotropy = 4; diagonal.colorSpace=THREE.SRGBColorSpace;diagonal.anisotropy=4;
  const material = new THREE.MeshStandardMaterial({ color:0xffffff, roughness: .97, metalness: 0 });
  material.onBeforeCompile = shader => {
    shader.uniforms.hanaAtlas = { value: atlas };
    shader.uniforms.hanaDiagonal = { value: diagonal };
    shader.vertexShader = `attribute vec3 restPosition; attribute vec3 restNormal; varying vec3 vHanaRest; varying vec3 vHanaNormal;\n` + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\nvHanaRest=restPosition;vHanaNormal=restNormal;`);
    shader.fragmentShader = `uniform sampler2D hanaAtlas;uniform sampler2D hanaDiagonal; varying vec3 vHanaRest; varying vec3 vHanaNormal;
      float frontRow(float y) {
        if(y<.07) return mix(443.,392.,clamp(y/.07,0.,1.));
        if(y<.234) return mix(392.,295.89,(y-.07)/.164);
        if(y<.310) return mix(295.89,207.,(y-.234)/.076);
        return mix(207.,82.,clamp((y-.310)/.126,0.,1.));
      }
      vec3 coatPixel(vec2 p) { return texture2D(hanaAtlas,vec2(p.x/1254.,1.-p.y/1254.)).rgb; }
    ` + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
      vec3 p=vHanaRest, n=normalize(vHanaNormal);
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
      float leather=(1.-smoothstep(.86,1.05,noseDistance))*smoothstep(.475,.485,p.z);
      vec3 noseLeather=coatPixel(vec2(235.99+p.x*300.,295.89-(p.y-.234)*420.));
      coat=mix(coat,noseLeather,leather);
      float contact=(1.-smoothstep(0.,.016,p.y))*(1.-smoothstep(-.15,.45,n.y));
      coat*=1.-.17*contact;
      diffuseColor.rgb *= coat;
    `);
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight = mix(diffuseColor.rgb * .92, outgoingLight, .32);\n#include <opaque_fragment>');
  };
  material.customProgramCacheKey = () => 'hana-prone-rest-projection-4';
  const object = new THREE.Group(); object.name = 'HanaProne';
  const surface = new THREE.Mesh(geometry, material); surface.name = 'HanaCoherentSurface';
  surface.castShadow = true; surface.receiveShadow = true; surface.frustumCulled = false;
  surface.userData.zone = 'back'; object.add(surface);
  const V = (x,y,z) => new THREE.Vector3(x,y,z);
  const landmarks = {
    nose: V(0,.234,.521775), eyes:[V(-.062162,.309,.398383),V(.031081,.315,.407267)],
    leftEar:V(-.132,.283,.300),rightEar:V(.132,.283,.300),
    headPivot:V(0,.258,.250), paws:[V(-.11,.037,.443),V(.105,.037,.443),V(-.20,.04,-.24),V(.20,.04,-.24)],
    tailBase:V(0,.075,-.365),tailTip:V(-.025,.046,-.505),
  };
  return { object, surface, landmarks, info,
    dispose() { geometry.dispose(); material.dispose(); atlas.dispose(); diagonal.dispose(); },
  };
}
