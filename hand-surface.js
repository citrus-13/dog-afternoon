// Fingertip and knuckle landmarks on the original hand photograph.
const digits=[
  [.048,.073,.21,.20],[.124,.034,.26,.19],[.228,.047,.33,.20],
  [.377,.088,.43,.20],[.075,.264,.21,.33]
];
const cuff=.68,columns=32,rows=36;
function influence(x,y,[tx,ty,kx,ky]){
  const ax=tx-kx,ay=(ty-ky)*1.5,length=ax*ax+ay*ay;
  const along=((x-kx)*ax+(y-ky)*1.5*ay)/length;
  if(along<=0)return 0;
  const across=((x-kx)*ay-(y-ky)*1.5*ax)/Math.sqrt(length);
  return Math.min(1,along)**1.4*Math.exp(-((across/.050)**2));
}
export function bendPad(index,load){
  const d=digits[index];
  return d?{x:(d[2]-d[0])*.16*load,y:(d[3]-d[1])*.16*load}:{x:0,y:0};
}

export function handSurface(hand){
  const canvas=hand.querySelector?.('.hand-fingers'),photo=hand.querySelector?.('.hand-palm');
  if(!canvas||!photo)return null;
  // Leave the intact photographic hand visible while an image or GPU context is unavailable.
  let gl;
  try{gl=canvas.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:false,depth:false,stencil:false});}
  catch{return null;}
  if(!gl)return null;

  const vertices=[],indices=[];
  for(let j=0;j<=rows;j++)for(let i=0;i<=columns;i++){
    const u=i/columns,v=cuff*j/rows;
    const weights=digits.map(d=>influence(u,v,d));
    const total=Math.max(1,weights.reduce((sum,w)=>sum+w,0));
    vertices.push(u,v,...weights.map(w=>w/total));
    const n=j*(columns+1)+i;
    if(j<rows&&i<columns)indices.push(n,n+columns+1,n+1,n+1,n+columns+1,n+columns+2);
  }
  const displacement=digits.map((_,i)=>{
    const delta=bendPad(i,1),weight=i===4?'thumb':'fingers['+i+']';
    return 'p += vec2('+delta.x.toFixed(7)+','+delta.y.toFixed(7)+')*load['+i+']*'+weight+';';
  }).join('\n');
  const vs=`attribute vec2 uv;
    attribute vec4 fingers;
    attribute float thumb;
    uniform float load[5];
    varying mediump vec2 sampleUV;
    varying mediump float contact;
    void main(){
      sampleUV=uv;
      contact=dot(fingers,vec4(load[0],load[1],load[2],load[3]))+thumb*load[4];
      vec2 p=uv;
      ${displacement}
      gl_Position=vec4(2.*p.x-1.,1.-2.*p.y/0.68,0.,1.);
    }`;
  // Only the subpixel outline at a loaded fingertip yields to the underlying fur.
  const fs=`precision mediump float;
    uniform sampler2D image;
    uniform vec2 edgeStep;
    varying vec2 sampleUV;
    varying float contact;
    void main(){
      vec4 skin=texture2D(image,sampleUV);
      float edge=max(0.,skin.a-texture2D(image,sampleUV-edgeStep).a);
      float nap=.45+.35*fract(sampleUV.x*347.-sampleUV.y*107.);
      gl_FragColor=skin*(1.-edge*contact*nap);
    }`;
  let program,texture,vertexBuffer,indexBuffer,location,edgeStep,uploaded=false,available=false;
  const last=new Float32Array(5).fill(-1),loads=new Float32Array(5);
  function initialize(){
    program=gl.createProgram();
    for(const [type,source] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
      const shader=gl.createShader(type);gl.shaderSource(shader,source);gl.compileShader(shader);
      gl.attachShader(program,shader);gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))return;
    gl.useProgram(program);location=gl.getUniformLocation(program,'load[0]');edgeStep=gl.getUniformLocation(program,'edgeStep');
    vertexBuffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,vertexBuffer);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),gl.STATIC_DRAW);
    for(const [name,size,start] of [['uv',2,0],['fingers',4,2],['thumb',1,6]]){
      const attribute=gl.getAttribLocation(program,name);
      gl.enableVertexAttribArray(attribute);gl.vertexAttribPointer(attribute,size,gl.FLOAT,false,28,start*4);
    }
    indexBuffer=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,indexBuffer);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices),gl.STATIC_DRAW);
    texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
    uploaded=false;available=true;last.fill(-1);
  }
  function lost(event){event.preventDefault();available=false;hand.dataset.articulated='false';}
  canvas.addEventListener('webglcontextlost',lost);canvas.addEventListener('webglcontextrestored',initialize);
  initialize();
  function draw(now,pads,width){
    if(!available||!photo.complete||!photo.naturalWidth)return;
    if(!uploaded){
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,photo);uploaded=true;
    }
    const w=Math.min(photo.naturalWidth,Math.round(width*(devicePixelRatio||1))),h=Math.round(w*1.5*cuff);
    for(let i=0;i<5;i++)loads[i]=pads?.[i].load??0;
    if(canvas.width===w&&canvas.height===h&&loads.every((v,i)=>Math.abs(v-last[i])<.002))return;
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;gl.viewport(0,0,w,h);}
    gl.uniform2f(edgeStep,.55/width,.75/(width*1.5));
    gl.uniform1fv(location,loads);gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_SHORT,0);
    last.set(loads);hand.dataset.articulated='true';
  }
  draw.dispose=()=>{
    canvas.removeEventListener('webglcontextlost',lost);canvas.removeEventListener('webglcontextrestored',initialize);
    gl.deleteTexture(texture);gl.deleteBuffer(vertexBuffer);gl.deleteBuffer(indexBuffer);gl.deleteProgram(program);
  };
  return draw;
}
