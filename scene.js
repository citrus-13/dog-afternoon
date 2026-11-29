import {handSurface,bendPad} from './hand-surface.js?v=portrait-detail-29';
import {eyeShader,CanvasEyeTexture} from './face-expression.js?v=meal-expression-31';
import {DogMotion,feedingMouthClose,feedingMouthBlend} from './motion.js?v=meal-expression-31';
import {dogRig} from './motion-rig.js?v=grounded-care-30.1';
import {CoatTrail,coatColumns,coatRows} from './coat-trail.js?v=close-coat-27.1';

const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n));
const smooth=(a,b,t)=>{const p=clamp((t-a)/(b-a));return p*p*(3-2*p);};
// The cutouts have different tail positions. Blend movement into the fur at the root.
const tailRoot={
  sheepdog:{x:.775,y:.443,slope:-.10,extended:true},
  cockapoo:{x:.83,y:.39},
  golden:{x:.77,y:.59},
  shiba:{x:.84,y:.35},
  samoyed:{x:.74,y:.56},
  bichon:{x:.795,y:.52},
  bernese:{x:.731,y:.585,slope:-.16,extended:true,bend:.72}
};
// Coordinates are measured on the transparent cutouts, so the same gestures
// follow the dog's anatomy when the stage or proportions change.
const face={
  sheepdog:{head:[.20625,.34167],chin:[.29125,.77250]},
  cockapoo:{head:[.224,.32],chin:[.325,.784]},
  golden:{head:[.263,.34],chin:[.135,.63]},
  shiba:{head:[.174,.34],chin:[.120,.63]},
  samoyed:{head:[.171,.39],chin:[.127,.67]},
  bichon:{head:[.258,.350],chin:[.282,.681]},
  bernese:{head:[.226,.196],chin:[.220,.455]}
};
const back=[.58,.40];
const pointZones=['nose','paw','tail','ear','chest','side'];
const coatZones=new Set(['head','ear','cheek','chin','chest','side','back','tail']);
const restingZones=new Set(['head','chest','back']);
const faceZones=new Set(['head','ear','cheek','chin','nose']);
const coatPressure={head:.91,ear:.65,cheek:.60,chin:.52,nose:.38,paw:.56,chest:.72,side:.70,back:.84,tail:.66};
const regionRadius=(u,v,[cx,cy,rx,ry])=>((u-cx)/rx)**2+((v-cy)/ry)**2;
const jointWeight=(u,v,region)=>1-smooth(.55,4.8,regionRadius(u,v,region));
// Rotate in image units so an ear or paw keeps the same proportions.
function turn(u,v,x,y,angle,aspect){
  const dx=u-x,dy=(v-y)*aspect;
  const sin=Math.sin(angle),cos=Math.cos(angle)-1;
  return [cos*dx-sin*dy,(sin*dx+cos*dy)/aspect];
}
// Keep nutrition-driven proportions in the torso so the face and paws retain
// their shape even when a dog's body condition changes.
const torso=(u)=>smooth(.34,.52,u)*(1-smooth(.73,.93,u));
const canvasCols=36,canvasRows=18;
const propDuration={treat:1.90,meal:2.80,ball:2.55};
// Contact locations on the open-hand photograph, measured in its own UV space.
const palmPads=[
  [.048,.073,.14,.095],[.124,.034,.19,.105],[.228,.047,.18,.099],
  [.377,.088,.10,.088],[.075,.264,.065,.106],[.312,.283,.325,.245]
];
const textureCoordinates=`
#ifdef GL_FRAGMENT_PRECISION_HIGH
varying highp vec2 vUV;
#else
varying mediump vec2 vUV;
#endif`;
const vertexShader=`attribute vec3 aPosition;attribute vec2 aUV;attribute vec4 aCoat;
${textureCoordinates}
varying mediump float vPadLight;varying mediump vec4 vCoat;
void main(){vUV=aUV;vPadLight=aPosition.z;vCoat=aCoat;gl_Position=vec4(aPosition.xy,0.,1.);}`;
const fragmentShader=`
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D uImage;
uniform sampler2D uMouthPatch;
uniform vec4 uMouthRect;
uniform float uMouthClose;
uniform vec4 uTouch;
uniform vec2 uCoatStep;
uniform float uContact;
uniform float uFurPress;
uniform vec4 uEyeA;
uniform vec4 uEyeB;
uniform vec4 uEyeAxes;
${eyeShader}
${textureCoordinates}
varying mediump float vPadLight;
varying mediump vec4 vCoat;

vec4 dogTexture(vec2 uv){
  vec4 source=texture2D(uImage,uv);
  if(uMouthClose>.001){
    vec2 patchUV=(uv-uMouthRect.xy)/uMouthRect.zw;
    if(patchUV.x>=0.&&patchUV.y>=0.&&patchUV.x<=1.&&patchUV.y<=1.){
      vec4 patch=texture2D(uMouthPatch,patchUV);
      source.rgb=mix(source.rgb,patch.rgb,patch.a*uMouthClose);
    }
  }
  return source;
}
void main(){
  vec2 coatUV=expressEye(expressEye(vUV,uEyeA,uEyeAxes.xy,uExpression.x),uEyeB,uEyeAxes.zw,uExpression.y);
  vec4 coat=dogTexture(coatUV);
  vec2 offset=(vUV-uTouch.xy)*vec2(1.,.60);
  float contact=uContact*exp(-dot(offset,offset)*mix(340.,205.,uContact));
  vec2 pressOffset=(vUV-uTouch.zw)*vec2(1.,.60);
  float press=uFurPress*exp(-dot(pressOffset,pressOffset)*mix(390.,250.,uFurPress));
  // Stroke direction changes the nap. Never translate the face texture with the pointer.
  vec2 brushedUV=coatUV-vCoat.xy*uCoatStep;
  vec4 brushed=dogTexture(brushedUV);
  float inside=smoothstep(.85,.99,min(coat.a,brushed.a));
  vec3 fur=mix(coat.rgb,brushed.rgb,inside);
  float rim=press*smoothstep(-.047,.035,-pressOffset.y);
  float strands=dot(brushed.rgb-coat.rgb,vec3(.30,.59,.11));
  float lay=inside*(vCoat.w+clamp(strands*vCoat.z*.62,-.068,.075));
  gl_FragColor=vec4(fur*(1.-contact*.059-press*.032-rim*.027+lay+vPadLight),coat.a);
}`;

export class DogScene{
  constructor(canvas,stage,hand){
    this.canvas=canvas;this.stage=stage;this.hand=hand;this.drawFingers=handSurface(hand);
    this.size=1;this.thickness=1;this.pet=0;this.wag=0;this.speed=0;this.dx=0;this.dy=0;
    this.target={x:.50,y:.52};this.handPosition={...this.target};
    this.petTarget={...this.target};
    this.pat=0;
    this.headResponse=0;this.headTurn=0;this.relax=0;
    this.tailPhase=0;
    this.tail=tailRoot.sheepdog;
    this.face=face.sheepdog;this.prop=stage.querySelector('#toy');
    this.floorShadow=stage.querySelector('#floor-shadow');
    this.room=stage.querySelector('#room');this.viewButton=stage.querySelector('#close-view');
    this.closeView=false;this.viewProgress=0;
    this.rig=dogRig.sheepdog;
    this.coatLeft=0;this.tailEdge=1;
    this.bond=0;
    this.resetInteraction();
    this.contact=false;this.handAlpha=0;this.ready=false;this.last=0;
    this.reduce=matchMedia('(prefers-reduced-motion: reduce)');
    try{
      this.gl=canvas.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:false});
      if(this.gl)this.initGL();
    }catch{this.useCanvas();}
    if(!this.gl&&!this.ctx)this.useCanvas();
    this.observer=new ResizeObserver(()=>this.resize());this.observer.observe(stage);
    this.watchDensity=()=>{
      this.densityQuery?.removeEventListener?.('change',this.watchDensity);
      this.densityQuery=matchMedia(`(resolution: ${devicePixelRatio||1}dppx)`);
      this.densityQuery.addEventListener?.('change',this.watchDensity);
      this.resize();
    };
    this.watchDensity();
  }
  initGL(){
    const gl=this.gl;
    this.textureLimit=gl.getParameter(gl.MAX_TEXTURE_SIZE);
    const compile=(kind,source)=>{const s=gl.createShader(kind);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;};
    const program=gl.createProgram(),vs=compile(gl.VERTEX_SHADER,vertexShader),fs=compile(gl.FRAGMENT_SHADER,fragmentShader);
    gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
    gl.deleteShader(vs);gl.deleteShader(fs);gl.useProgram(program);this.program=program;
    this.cols=coatColumns;this.rows=coatRows;
    const count=(this.cols+1)*(this.rows+1);this.uv=new Float32Array(count*2);this.positions=new Float32Array(count*3);
    const indices=[];
    for(let y=0;y<=this.rows;y++)for(let x=0;x<=this.cols;x++){
      const n=y*(this.cols+1)+x;this.uv[n*2]=x/this.cols;this.uv[n*2+1]=y/this.rows;
      if(y<this.rows&&x<this.cols)indices.push(n,n+this.cols+1,n+1,n+1,n+this.cols+1,n+this.cols+2);
    }
    this.positionBuffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,this.positionBuffer);gl.bufferData(gl.ARRAY_BUFFER,this.positions,gl.DYNAMIC_DRAW);
    const pos=gl.getAttribLocation(program,'aPosition');gl.enableVertexAttribArray(pos);gl.vertexAttribPointer(pos,3,gl.FLOAT,false,0,0);
    this.uvBuffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,this.uvBuffer);gl.bufferData(gl.ARRAY_BUFFER,this.uv,gl.STATIC_DRAW);
    const uv=gl.getAttribLocation(program,'aUV');gl.enableVertexAttribArray(uv);gl.vertexAttribPointer(uv,2,gl.FLOAT,false,0,0);
    this.coatBuffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,this.coatBuffer);gl.bufferData(gl.ARRAY_BUFFER,count*16,gl.DYNAMIC_DRAW);
    const comb=gl.getAttribLocation(program,'aCoat');gl.enableVertexAttribArray(comb);gl.vertexAttribPointer(comb,4,gl.FLOAT,false,0,0);
    this.indexBuffer=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,this.indexBuffer);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices),gl.STATIC_DRAW);this.indexCount=indices.length;
    this.texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,this.texture);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    this.uniforms=Object.fromEntries(
      ['uTouch','uCoatStep','uContact','uFurPress','uImage','uEyeA','uEyeB','uEyeAxes','uEyeAspect','uExpression','uMouthPatch','uMouthRect','uMouthClose']
        .map(name=>[name,gl.getUniformLocation(program,name)])
    );
    gl.uniform1i(this.uniforms.uImage,0);
    this.mouthTexture=gl.createTexture();gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,this.mouthTexture);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
    gl.uniform1i(this.uniforms.uMouthPatch,1);gl.uniform4f(this.uniforms.uMouthRect,0,0,1,1);
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,this.texture);
    gl.clearColor(0,0,0,0);gl.disable(gl.BLEND);
    this.canvas.addEventListener('webglcontextlost',()=>{
      try{this.useCanvas();this.resize();}
      catch{
        this.contextLost=true;this.ready=false;this.stage.dataset.ready='false';
        document.querySelector('#loading').textContent='画面暂停，请重新加载';
        document.querySelector('#retry').hidden=false;
      }
    },{once:true});
  }
  useCanvas(){
    // A canvas that already owns a WebGL context cannot acquire a 2D context.
    if(this.gl){
      const next=this.canvas.cloneNode(false);
      this.canvas.replaceWith(next);this.canvas=next;this.gl=null;
    }
    this.ctx=this.canvas.getContext('2d');
    if(!this.ctx)throw Error('Canvas unavailable');
    this.ctx.imageSmoothingQuality='high';
    if(this.image)this.canvasEyes=new CanvasEyeTexture(this.image,this.rig.eyes,this.mouthPatch);
  }
  resize(){
    const {width,height}=this.stage.getBoundingClientRect();if(!width||!height)return;
    this.width=width;this.height=height;
    // Use the native pixel grid on phones. Bound full-screen allocations by
    // their area, so a small three-times screen does not get a two-times image.
    const dpr=Math.min(devicePixelRatio||1,4096/Math.max(width,height),Math.sqrt(6000000/(width*height)));
    const pixelsWide=Math.max(1,Math.round(width*dpr)),pixelsHigh=Math.max(1,Math.round(height*dpr));
    if(this.canvas.width!==pixelsWide)this.canvas.width=pixelsWide;
    if(this.canvas.height!==pixelsHigh)this.canvas.height=pixelsHigh;
    if(this.gl)this.gl.viewport(0,0,this.canvas.width,this.canvas.height);
    else if(this.ctx)this.ctx.imageSmoothingQuality='high';
    this.layout();
  }
  layout(){
    // Keep room at full growth for the muzzle to reach toward a rubbing hand.
    const scale=Math.min(.91*this.size,.429/Math.max(.50-this.coatLeft,.10),.486/Math.max(this.tailEdge-.50,.10));
    const w=this.width*scale,h=w*(this.image?this.image.height/this.image.width:.5);
    this.bounds={x:(this.width-w)/2,y:this.height*.52-h*.5,w,h};
    const density=this.canvas.width/this.width;
    let zoom=1,panX=0,panY=0;
    if(this.viewProgress>0&&this.image&&!this.searchStance){
      const [hx,hy]=this.face.head,[nx,ny]=this.rig.touch.nose;
      const centerX=this.bounds.x+w*(hx*.4+nx*.6+(this.photoShape?0:.065));
      const centerY=this.bounds.y+h*(hy*.43+ny*.57);
      const portrait=this.height>this.width*.65;
      const framing=this.photoShape?clamp(.87*this.width/(w*this.photoShape.box[2]),1.62,2.42):portrait?1.84:1.65;
      // Slow the camera before a source texel spans several display pixels.
      // Keep a small amount of framing travel even for an old, small cutout.
      const close=Math.min(framing,Math.max(1.08,1.25*this.textureWidth/(w*density)));
      const t=smooth(0,1,this.viewProgress);
      zoom=1+(close-1)*t;
      panX=clamp(this.width*.46-centerX*close,this.width*(1-close),0)*t;
      panY=clamp(this.height*.51-centerY*close,this.height*(1-close),0)*t;
      this.bounds={x:this.bounds.x*zoom+panX,y:this.bounds.y*zoom+panY,w:w*zoom,h:h*zoom};
    }
    if(this.room){
      // Lay out the photograph at its final size; scaling an already painted
      // compositor layer also magnifies its first, smaller rasterization.
      const style=this.room.style;
      const {naturalWidth,naturalHeight}=this.room;
      const available=naturalWidth&&naturalHeight?Math.min(naturalWidth/this.width,naturalHeight/this.height)/density:zoom;
      const roomZoom=Math.min(zoom,Math.max(1,available*1.25));
      const panShare=zoom>1?(roomZoom-1)/(zoom-1):0;
      style.width=this.width*roomZoom+'px';style.height=this.height*roomZoom+'px';
      style.left=panX*panShare+'px';style.top=panY*panShare+'px';
    }
    if(this.searchStance){
      const {x,y,step,nudge}=this.searchStance;
      const [nx,ny]=this.rig.touch.nose;
      const sw=this.width*.53,sh=sw*this.image.height/this.image.width;
      this.bounds={x:this.width*x-sw*nx,y:this.height*(y+.012*nudge-.008*Math.abs(step))-sh*ny,w:sw,h:sh};
    }
    if(this.floorShadow){
      const {x,y,w,h}=this.bounds,style=this.floorShadow.style;
      style.left=(x-w*.1)+'px';style.top=(y-h*.1)+'px';
      style.width=w*1.2+'px';style.height=h*1.3+'px';
    }
    const handWidth=clamp(this.width*.235,68,220)*(1+.43*(zoom-1));
    this.handSize={width:handWidth,height:handWidth*1.5};
    this.hand.style.width=`${handWidth}px`;
    this.hand.style.height=`${this.handSize.height}px`;
    if(this.ballWaiting&&!this.stage.dataset.play&&!this.playTarget)this.renderProp(propDuration.ball,'ball');
  }
  setCloseView(value,animate=true){
    this.closeView=value;
    if(this.viewButton){
      this.viewButton.textContent=value?'看全身':'凑近摸';
      this.viewButton.setAttribute('aria-pressed',String(value));
    }
    if(!animate||this.reduce.matches){this.viewProgress=Number(value);this.layout();}
  }
  prepareCareView(kind){
    if(!this.closeView&&!this.viewProgress)return;
    if(kind==='ball'||!this.closeView){this.setCloseView(false,false);return;}
    if(this.viewProgress<1)this.setCloseView(true,false);
    const food=kind==='meal'?this.mealSpot():this.foodMouth();
    const {x,y}=this.stageCoords(food.u,food.v);
    if(x<.08||x>.92||y<.11||y>.88)this.setCloseView(false,false);
  }
  setProportions(size,width){this.size=.72+Number(size)*.056;this.thickness=.8+Number(width)*.04;this.layout();}
  async load(url){
    const img=new Image();img.src=url;await img.decode();
    return img;
  }
  drawFloorShadow(){
    const ctx=this.floorShadow?.getContext('2d');
    if(!ctx)return;
    // Sample where the photographed animal actually meets the rug. Fur and
    // paws close to the floor cast tight shadows; raised tails fade out.
    ctx.setTransform(2,0,0,2,40,20);ctx.clearRect(-20,-10,240,130);
    for(let x=2;x<200;x+=4){
      const y=this.lowerEdge[x],gap=this.floorDepth-y,weight=1-smooth(6,29,gap);
      if(weight<=0)continue;
      ctx.save();ctx.translate(x+1.5,y+1.2+gap*.16);
      ctx.scale(10+gap*.23,2.2+gap*.12);
      const shade=ctx.createRadialGradient(0,0,0,0,0,1);
      shade.addColorStop(0,`rgba(57,39,24,${weight*.17})`);shade.addColorStop(1,'rgba(57,39,24,0)');
      ctx.fillStyle=shade;ctx.fillRect(-1,-1,2,2);ctx.restore();
    }
  }
  ballFloor(x){
    const {w,h,x:left,y:top}=this.bounds;
    const column=Math.floor((x*this.width-left)/w*200);
    const edge=this.lowerEdge?.[column];
    if(edge==null||edge<0||this.floorDepth-edge>26)return 0;
    const floor=top+(edge+1)/100*h+clamp(w*.016,4,10);
    // The receiving paw may be a little higher than the other planted paw.
    const [u,v]=this.rig.paws[this.playPaw];
    const near=1-smooth(.032,.09,Math.abs((x*this.width-left)/w-u));
    return (floor-near*Math.max(0,floor-(top+h*v+4)))/this.height;
  }
  setImage(img,id,photoShape=null,mouthPatch=null){
    this.image=img;
    const rect=mouthPatch?.rect;
    this.mouthPatch=mouthPatch?.image&&rect?.length===4&&rect.every(Number.isFinite)
      &&rect[0]>=0&&rect[1]>=0&&rect[2]>0&&rect[3]>0&&rect[0]+rect[2]<=1&&rect[1]+rect[3]<=1?mouthPatch:null;
    this.photoShape=photoShape;
    if(photoShape){
      this.face={head:photoShape.head,chin:photoShape.chin};
      this.rig=photoShape.rig;this.tail={x:2,y:2};
    }else if(id){this.tail=tailRoot[id]??tailRoot.sheepdog;this.face=face[id]??face.sheepdog;this.rig=dogRig[id]??dogRig.sheepdog;}
    this.canvasEyes=!this.gl&&this.ctx?.createImageData?new CanvasEyeTexture(img,this.rig.eyes,this.mouthPatch):null;
    let textureImage=img;
    if(this.gl&&Math.max(img.width,img.height)>this.textureLimit){
      const factor=this.textureLimit/Math.max(img.width,img.height);
      textureImage=document.createElement('canvas');
      textureImage.width=Math.max(1,Math.round(img.width*factor));
      textureImage.height=Math.max(1,Math.round(img.height*factor));
      const ctx=textureImage.getContext('2d');ctx.imageSmoothingQuality='high';
      ctx.drawImage(img,0,0,textureImage.width,textureImage.height);
    }
    this.textureWidth=textureImage.width;
    const [noseX,noseY,noseWidth,noseHeight]=this.rig.touch.nose;
    const [leftEye,rightEye]=this.rig.eyes,aspect=img.height/img.width;
    this.cheeks=[];this.eyeSpan=0;
    if(rightEye){
      const gap=this.eyeSpan=Math.hypot(rightEye[0]-leftEye[0],(rightEye[1]-leftEye[1])*aspect);
      this.cheeks=this.rig.eyes.map(([x,y],side)=>[
        x+(noseX-x)*.16+(side?1:-1)*gap*.12,y+(noseY-y)*.58,gap*.31,gap*.29/aspect
      ]);
    }
    this.playPaw=Math.max(0,this.rig.paws.findIndex(([,y])=>y>.60));
    const [chinX,chinY]=this.face.chin;
    // Keep the measured face inside a rigid plateau. Only the surrounding
    // neck/shoulder blends into the body; eyes and muzzle share one transform.
    const landmarks=[this.face.head,this.face.chin,[noseX-noseWidth,noseY-noseHeight],
      [noseX+noseWidth,noseY+noseHeight],...this.rig.eyes.flatMap(([x,y,rx,ry])=>[[x-rx,y-ry],[x+rx,y+ry]])];
    const left=Math.min(...landmarks.map(p=>p[0]))-.014,right=Math.max(...landmarks.map(p=>p[0]))+.014;
    const bottom=Math.max(...landmarks.map(p=>p[1]))+.012;
    const span=Math.max(.065,right-left),depth=Math.max(.10,bottom-this.face.head[1]);
    let clearance=Infinity;
    if(!photoShape)for(const [x,y] of landmarks)for(const [px,py,rx,ry] of this.rig.paws){
      const distance=Math.hypot(x-px,(y-py)*aspect),radial=Math.hypot((x-px)/rx,(y-py)/ry);
      clearance=Math.min(clearance,distance*(1-1/Math.max(1,radial)));
    }
    this.headFrame={left,right,bottom,fadeX:Math.max(.075,span*.70),fadeY:Math.max(.075,depth*.38),
      pivotX:photoShape?(left+right)*.5:right+.045,pivotY:bottom+.025,
      radius:Math.hypot(right-left,(bottom+.025-this.face.head[1])*aspect),
      travel:photoShape?.024:clamp(clearance*.5,.0085,.016)};
    this.muzzle=[
      (noseX+chinX)*.5,(noseY+chinY)*.5,
      Math.max(.04,Math.abs(noseX-chinX)*.5+noseWidth),
      Math.max(.04,Math.abs(noseY-chinY)*.5+noseHeight)
    ];
    const sample=document.createElement('canvas');sample.width=200;sample.height=100;const ctx=sample.getContext('2d',{willReadFrequently:true});ctx.drawImage(img,0,0,200,100);this.alpha=ctx.getImageData(0,0,200,100).data;
    this.coatLeft=1;this.tailEdge=0;
    this.lowerEdge=new Int16Array(200).fill(-1);
    this.canvasTiles=new Uint8Array(canvasCols*canvasRows);
    for(let i=3;i<this.alpha.length;i+=4){
      const pixel=(i-3)/4,column=pixel%200;
      if(this.alpha[i]>100)this.lowerEdge[column]=Math.floor(pixel/200);
      if(this.alpha[i]>0){
        const x=Math.floor(column/200*canvasCols),y=Math.floor(Math.floor(pixel/200)/100*canvasRows);
        this.canvasTiles[y*canvasCols+x]=1;
      }
      if(this.alpha[i]<=48)continue;
      this.coatLeft=Math.min(this.coatLeft,column/200);
      this.tailEdge=Math.max(this.tailEdge,(column+1)/200);
    }
    this.floorDepth=Math.max(...this.lowerEdge);this.drawFloorShadow();
    const occupied=this.canvasTiles.slice();
    for(let y=0;y<canvasRows;y++)for(let x=0;x<canvasCols;x++){
      if(!occupied[y*canvasCols+x])continue;
      for(let row=Math.max(0,y-1);row<=Math.min(canvasRows-1,y+1);row++)
        this.canvasTiles.fill(1,row*canvasCols+Math.max(0,x-1),row*canvasCols+Math.min(canvasCols,x+2));
    }
    this.layout();
    if(this.gl){
      const gl=this.gl;
      gl.useProgram(this.program);
      gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,this.mouthTexture);
      if(this.mouthPatch){
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,this.mouthPatch.image);
        gl.uniform4fv(this.uniforms.uMouthRect,this.mouthPatch.rect);
      }else{
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
        gl.uniform4f(this.uniforms.uMouthRect,0,0,1,1);
      }
      gl.uniform1f(this.uniforms.uMouthClose,0);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D,this.texture);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,textureImage);
      const empty=[0,0,0,0,0];
      const [first=empty,second=empty]=this.rig.eyes;
      gl.uniform1f(this.uniforms.uEyeAspect,aspect);
      gl.uniform4f(this.uniforms.uEyeA,first[0],first[1],first[2],first[3]);
      gl.uniform4f(this.uniforms.uEyeB,second[0],second[1],second[2],second[3]);
      gl.uniform4f(this.uniforms.uEyeAxes,Math.cos(first[4]),Math.sin(first[4]),Math.cos(second[4]),Math.sin(second[4]));
    }
    this.ready=true;
    this.pet=0;
    this.wag=0;
    this.pat=0;
    this.headResponse=0;this.headTurn=0;this.relax=0;
    this.tailPhase=0;
    this.speed=0;
    this.dx=0;
    this.dy=0;
    this.contact=false;
    this.handAlpha=0;
    this.hand.style.opacity='0';
    this.target={x:.50,y:.52};
    this.petTarget={...this.target};
    this.resetInteraction();
  }
  resetInteraction(){
    this.motion=new DogMotion();
    this.coatTrail=new CoatTrail({rgba:this.alpha,rig:this.rig,head:this.face.head,
      aspect:this.image?this.image.height/this.image.width:.5,photo:Boolean(this.photoShape)});
    this.padFrames=[0,1].map(()=>palmPads.map(()=>({u:0,v:0,radius:.03,load:0})));
    this.padSide=0;this.skinX=0;this.skinY=0;this.tipRadius=10;this.tipPad=null;
    this.contactTexture=null;
    this.furTouch=null;
    this.headTouch=null;
    this.faceHand=0;this.handLift=1;this.wristTurn=0;
    this.shoulderShift=0;
    this.shoulderRise=0;
    this.neckPitch=0;
    this.touchWeight=0;
    this.contactLean=0;this.tapAt=-Infinity;this.tapPart='idle';this.tapSide=0;
    this.strokeDeltaX=0;this.strokeDeltaY=0;this.strokeGap=0;
    this.returnLookAt=-Infinity;this.returnTarget=null;this.returnSniff=0;
    this.strokeDistance=0;this.strokeExtent=0;this.strokeStart=null;this.strokeExit=null;this.lastInvitation=-Infinity;
    this.rubDirection=null;
    this.rubAnchor=null;
    this.rubTurns=0;
    this.lastRub=-Infinity;
    this.nuzzleStart=-Infinity;
    this.nuzzleZone='idle';
    this.nuzzleSide=0;
    this.inputPressure=undefined;
    this.contactForce=0;
    this.pressAge=0;
    this.nearNose=false;
    this.noseDwell=0;
    this.offeredHand=null;this.palmShift=0;this.palmRise=0;this.palmSniff=0;this.palmPose=0;
    this.breathPhase=0;
    this.earAngles=[0,0];this.briskTravel=0;this.lookBackAt=-Infinity;
    this.noseLook=0;
    this.gazeX=0;this.gazeY=0;this.earEase=[0,0];
    this.cheekIndex=0;this.lastCheek=-1;this.cheekTime=0;this.cheekLean=0;
    this.breathRelease=-Infinity;this.exhale=0;this.listen=0;this.listenFar=0;this.bowlSoundAt=-Infinity;
    this.propLook=null;this.playTarget=null;this.playSniff=0;this.cupDirection=0;this.cupJoy=0;this.cupLean=0;this.ballWaiting=false;
    this.ballHome={u:.84,v:.93};
    this.bowlRest=this.stage.querySelector('#bowl-rest');
    if(this.bowlRest)this.bowlRest.hidden=true;
    this.catchBall=this.stage.querySelector('#return-ball');
    if(this.catchBall)this.catchBall.hidden=true;
    this.zone='idle';
    this.pressed=false;
    this.stillTime=0;
    this.strokeTime=0;
    this.careTime=0;
    this.motionPending=0;
    this.travelThisFrame=0;
    this.brushPace=0;
    this.comfort=0;
    this.action=null;
    this.pendingTap=null;
    this.headTap=0;
    this.tailTap=0;
    this.furPress=0;
    this.furVelocity=0;
    this.tailStraight=0;
    this.tailCurl=0;
    this.tailTravel=0;
    this.tailOverride=0;
    this.tailGrab=false;
    this.tailReleaseTime=0;
    this.tailReleaseTravel=0;
    this.pawIndex=0;
    this.earIndex=0;
    this.feedbackPaw=0;
    this.feedbackZone='idle';
    this.feedbackTime=0;
    this.pose=null;
    this.stage.dataset.touchZone='idle';
    this.stage.dataset.touchPaw='';
    this.stage.dataset.coatBrushed='false';
    if(this.prop)this.prop.dataset.visible='false';
  }
  textureCoords(x,y){
    const b=this.bounds;
    return {u:(x*this.width-b.x)/b.w,v:(y*this.height-b.y)/b.h};
  }
  stageCoords(u,v){
    const b=this.bounds;
    return {x:(b.x+b.w*u)/this.width,y:(b.y+b.h*v)/this.height};
  }
  nearMuzzle(x,y){
    if(!this.ready||this.action||this.stage.dataset.play)return false;
    const nose=this.gesturePoint('nose');
    return Math.hypot((x-nose.x)*this.width,(y-nose.y)*this.height)<clamp(this.bounds.w*.10,17,46);
  }
  approachPalm(dt){
    const hand=this.offeredHand;
    if(!hand){
      const release=Math.exp(-dt*6);
      this.palmShift*=release;this.palmRise*=release;this.palmSniff*=release;
      return;
    }
    hand.age+=dt;
    const nose=this.gesturePoint('nose'),dx=(this.target.x-nose.x)*this.width,dy=(this.target.y-nose.y)*this.height;
    // The eyes get there first. Correct against the projected nose every frame
    // so head tilt, coat size and the owner's photo calibration are respected.
    const reach=smooth(.18,.48,hand.age)*-Math.expm1(-dt*8);
    this.palmShift=clamp(this.palmShift+reach*dx/this.bounds.w,-.061,.061);
    this.palmRise=clamp(this.palmRise-reach*dy/this.bounds.h,-.095,.095);
    const touching=Math.hypot(dx,dy)<=clamp(this.bounds.w*.017,4,10);
    if(touching&&hand.age>=.30&&hand.met===null)hand.met=hand.age;
    const elapsed=hand.met===null?-1:hand.age-hand.met;
    const breath=t=>smooth(0,.085,t)*(1-smooth(.10,.24,t));
    // A tap directly on the nose already has its own sniff in DogMotion.
    const sniff=touching&&hand.reaching ? .84*breath(elapsed)+breath(elapsed-.32) : 0;
    this.palmSniff+=(sniff-this.palmSniff)*-Math.expm1(-dt*24);
  }
  hit(u,v){
    if(u<0||u>=1||v<0||v>=1)return false;
    return this.alpha[4*(Math.floor(v*100)*200+Math.floor(u*200))+3]>35;
  }
  gesturePoint(zone,phase=0,other=false){
    const firstPaw=this.rig.paws.findIndex(([,v])=>v>.60);
    const paw=this.rig.paws[(Math.max(0,firstPaw)+Number(other))%this.rig.paws.length];
    const part=zone==='paw'?paw:zone==='ear'?(other&&this.rig.secondEar||this.rig.ear)
      :zone==='cheek'?this.cheeks[Number(other)]:this.rig.touch?.[zone];
    const [centerU,centerV]=part??(zone==='head'&&this.rig.forehead||this.face[zone])??back;
    const horizontal=zone==='tail'?0:part?Math.min(.025,part[2]*.36):zone==='back'?.128:.028;
    const vertical=zone==='tail'?0:part?Math.min(.017,part[3]*.30):.015;
    const u=centerU+Math.sin(phase*4.1)*horizontal,v=centerV+Math.sin(phase*3.1)*vertical;
    if(!this.pose)return this.stageCoords(u,v);
    const point=this.deform(u,v,this.pose);
    return {x:point.x/this.width,y:point.y/this.height};
  }
  touchZone(u,v){
    // Reserve the bridge and the tip for the nose greeting, on a small face too.
    const [nx,ny,nrx,nry]=this.rig.touch.nose;
    const besideNose=Math.abs(v-ny)<nry*.45&&Math.abs(u-nx)<nrx*1.75;
    let cheek=-1;
    if(!besideNose)cheek=this.cheeks.findIndex(area=>regionRadius(u,v,area)<1);
    if(this.photoShape){
      const {nose,chest}=this.rig.touch;
      if(regionRadius(u,v,nose)<1)return 'nose';
      if(cheek>=0){this.cheekIndex=cheek;return 'cheek';}
      const [hx,hy]=this.face.head,[,,w,h]=this.photoShape.box;
      if(regionRadius(u,v,[hx,hy,w*.26,h*.22])<1)return v>nose[1]?'chin':'head';
      return regionRadius(u,v,chest)<1?'chest':'back';
    }
    let best=null,bestDistance=Infinity;
    for(const zone of pointZones){
      const areas=zone==='paw'?this.rig.paws:zone==='ear'?[this.rig.ear,this.rig.secondEar]
        :zone==='tail'?[this.rig.touch.tail,this.rig.touch.tailTip]:[this.rig.touch[zone]];
      for(const area of areas){
        if(!area)continue;
        const distance=regionRadius(u,v,area);
        const score=distance-(zone===this.zone ? .09 : 0);
        if(distance>=1||score>=bestDistance)continue;
        bestDistance=score;
        best={zone,area};
      }
    }
    if(best){
      if(best.zone==='paw')this.pawIndex=this.rig.paws.indexOf(best.area);
      if(best.zone==='ear')this.earIndex=Number(best.area===this.rig.secondEar);
      return best.zone;
    }
    if(cheek>=0){this.cheekIndex=cheek;return 'cheek';}
    const {head:[hx,hy],chin:[cx,cy]}=this.face;
    if(u>Math.min(hx,cx)-.115&&u<Math.max(hx,cx)+.105){
      const divider=(hy+cy)/2;
      if(v<divider)return 'head';
      if(v>divider+.025)return 'chin';
    }
    return 'back';
  }
  contactPart(u,v,x,y,continuous){
    const ear=this.earIndex,paw=this.pawIndex,cheek=this.cheekIndex;
    const part=this.touchZone(u,v),anchor=this.zoneAnchor;
    if(continuous&&this.pressed&&this.stage.dataset.input==='touch'&&anchor){
      const changed=part!==this.zone||(part==='cheek'&&cheek!==this.cheekIndex)||
        (part==='ear'&&ear!==this.earIndex)||(part==='paw'&&paw!==this.pawIndex);
      const travel=Math.hypot((x-anchor.x)*this.width,(y-anchor.y)*this.height);
      if(changed&&travel<clamp(this.tipRadius*.62,3,6.5)){
        this.earIndex=ear;this.pawIndex=paw;this.cheekIndex=cheek;
        return this.zone;
      }
    }
    this.zoneAnchor={x,y};
    return part;
  }
  contactCoords(x,y){
    const point=this.textureCoords(x,y);
    if(!this.pose)return point;
    // Invert the small mesh deflections so a paw or tail remains touchable
    // where it is painted, including while it is moving away from its rest pose.
    const {w,h}=this.bounds,px=x*this.width,py=y*this.height;
    const unbend=this.tail.extended&&this.pose.tailCurl>.10&&point.u>this.tail.x;
    if(unbend){
      // Seed the inverse on the visible curved tail so its pixels remain
      // touchable even after the tip has moved well away from its original UV.
      const normalSeed={...point};
      let bestDistance=Infinity,tailSeed=null;
      for(let u=this.tail.x+.04;u<this.tailEdge;u+=.018){
        const v=this.tail.y+(u-this.tail.x)*this.tail.slope;
        const p=this.deform(u,v,this.pose),error=(p.x-px)**2+(p.y-py)**2;
        if(error<bestDistance){bestDistance=error;tailSeed={u,v};}
      }
      if(tailSeed&&bestDistance<(w*.047)**2)Object.assign(point,tailSeed);
      const epsilon=.001;
      for(let iteration=0;iteration<6;iteration++){
        const p=this.deform(point.u,point.v,this.pose);
        const ex=px-p.x,ey=py-p.y;
        if(ex*ex+ey*ey<.03)break;
        const horizontal=this.deform(point.u+epsilon,point.v,this.pose);
        const vertical=this.deform(point.u,point.v+epsilon,this.pose);
        const ax=horizontal.x-p.x,ay=horizontal.y-p.y;
        const bx=vertical.x-p.x,by=vertical.y-p.y;
        const determinant=ax*by-ay*bx;
        if(Math.abs(determinant)<1e-7)break;
        point.u+=clamp(epsilon*(ex*by-ey*bx)/determinant,-.075,.075);
        point.v+=clamp(epsilon*(ey*ax-ex*ay)/determinant,-.14,.14);
      }
      const p=this.deform(point.u,point.v,this.pose);
      if(this.hit(point.u,point.v)&&(p.x-px)**2+(p.y-py)**2<3)return point;
      Object.assign(point,normalSeed);
    }
    for(let iteration=0;iteration<3;iteration++){
      const surface=this.deform(point.u,point.v,this.pose);
      point.u+=(px-surface.x)/w;
      point.v+=(py-surface.y)/h;
    }
    // Anchored paws make the nearby neck displacement non-uniform. Refine
    // only residual error so a chin stroke cannot land on the unmoving paw.
    const epsilon=.0005;
    for(let iteration=0;iteration<4;iteration++){
      const surface=this.deform(point.u,point.v,this.pose);
      const ex=px-surface.x,ey=py-surface.y;
      if(ex*ex+ey*ey<.0025)break;
      const horizontal=this.deform(point.u+epsilon,point.v,this.pose);
      const vertical=this.deform(point.u,point.v+epsilon,this.pose);
      const ax=horizontal.x-surface.x,ay=horizontal.y-surface.y;
      const bx=vertical.x-surface.x,by=vertical.y-surface.y;
      const determinant=ax*by-ay*bx;
      if(Math.abs(determinant)<1e-8)break;
      point.u+=clamp(epsilon*(ex*by-ey*bx)/determinant,-.025,.025);
      point.v+=clamp(epsilon*(ey*ax-ex*ay)/determinant,-.045,.045);
    }
    return point;
  }
  point(x,y,force,initialPress=false){
    if(!this.ready||!this.bounds)return;
    const previous=this.target;
    const wasContact=this.contact;
    const previousCoat=this.contactTexture;
    const previousZone=this.zone,previousEar=this.earIndex;
    const distance=Math.hypot(x-previous.x,(y-previous.y)*this.height/this.width);
    const wasOffering=this.offeredHand?.reaching;
    if(this.offeredHand&&Math.hypot((x-this.offeredHand.x)*this.width,(y-this.offeredHand.y)*this.height)>clamp(this.bounds.w*.024,6,13))this.offeredHand=null;
    this.target={x,y};
    let at=this.contactCoords(x,y);
    const delta=(x-previous.x)*this.width/this.bounds.w;
    if(this.tailGrab&&!this.hit(at.u,at.v)&&previousCoat&&previousZone==='tail'){
      const fixed=this.textureCoords(x,y);
      if(fixed.u>this.tail.x-.04&&fixed.u<1.025&&Math.abs(y-previous.y)<.09){
        const u=clamp(previousCoat.u+delta,this.rig.touch.tail[0]-.060,this.tailEdge-.014);
        at={u,v:this.tail.y+(u-this.tail.x)*this.tail.slope};
      }
    }
    const {u,v}=at;
    if(this.pressed&&Number.isFinite(force))this.inputPressure=clamp(force);
    this.contact=this.hit(u,v);
    const zone=this.contact?this.contactPart(u,v,x,y,wasContact&&!initialPress):'idle';
    if(zone!=='tail'&&previousZone==='tail')this.tailTravel=0;
    if(zone!==this.zone)this.stillTime=0;
    this.zone=zone;
    if(!this.pressed||zone!==previousZone||!this.contact||(zone==='ear'&&previousEar!==this.earIndex)){
      this.rubAnchor=null;this.rubDirection=null;this.rubTurns=0;
    }
    if(this.contact&&this.pressed&&(zone==='ear'||zone==='chin'||zone==='chest'))this.trackRub(at,zone);
    const [noseX,noseY]=this.rig.touch.nose;
    this.nearNose=!this.contact&&u<noseX+.055&&v>.28&&v<.95&&
      Math.hypot(u-noseX,(v-noseY)*.5)<.167;
    if(!this.contact){
      if(wasContact&&this.pressed&&this.slowStroke&&coatZones.has(previousZone)&&previousZone!=='tail')
        this.strokeExit={point:previousCoat,time:this.motion.time};
      if(this.pressed)this.petTarget=this.target;
      this.tailGrab=false;
      this.contactTexture=null;this.motionPending=0;this.travelThisFrame=0;this.strokeTime=0;
      return;
    }
    this.petTarget=this.target;
    this.contactTexture=at;
    if(wasOffering&&!this.offeredHand&&wasContact&&this.pressed)this.beginContact(0);
    this.furTouch=at;
    if(zone==='head')this.headTouch=at;
    if(zone==='tail'&&previousZone==='tail'&&!this.tailOverride){
      this.tailTravel=clamp(this.tailTravel+delta/.082,-1,1);
    }
    if(distance>.00001&&previousCoat&&coatZones.has(previousZone)&&coatZones.has(zone)&&!this.action&&
      this.hit((previousCoat.u+u)*.5,(previousCoat.v+v)*.5)){
      this.coatTrail.trace(previousCoat,at,this.pressed ? this.inputPressure??.65 : .38);
    }
    if(!wasContact){
      if(this.pressed&&!initialPress&&!this.offeredHand?.reaching&&this.motion.time-this.tapAt>.14)this.beginContact(0);
      if(this.handAlpha<.15){
        this.handPosition={...this.petTarget};
      }
      return;
    }
    const widthRatio=this.width/this.bounds.w;
    this.strokeDeltaX+=(x-previous.x)*widthRatio;
    this.strokeDeltaY+=(y-previous.y)*this.height/this.bounds.h;

    const moved=distance*widthRatio;
    this.motionPending+=moved;
    this.travelThisFrame+=moved;
  }
  trackRub(at,zone){
    const now=this.motion.time;
    if(!this.rubAnchor||now-this.lastRub>.60){
      this.rubAnchor=at;this.rubDirection=null;this.rubTurns=0;this.lastRub=now;
      return;
    }
    const dx=at.u-this.rubAnchor.u,dy=(at.v-this.rubAnchor.v)*this.bounds.h/this.bounds.w;
    const travel=Math.hypot(dx,dy);
    if(travel<.009)return;
    const direction={x:dx/travel,y:dy/travel};
    if(this.rubDirection&&direction.x*this.rubDirection.x+direction.y*this.rubDirection.y<-.35){
      this.rubTurns++;
      if(this.rubTurns>=2&&!this.action&&now-this.nuzzleStart>2.0){
        this.nuzzleStart=now;this.nuzzleZone=zone;this.rubTurns=0;
        this.nuzzleSide=zone==='ear'?(this.earIndex?this.rig.secondEar:this.rig.ear)[4]
          :clamp((at.u-this.face.head[0])/.10,-1,1);
      }
    }
    this.rubDirection=direction;this.rubAnchor=at;this.lastRub=now;
  }
  press(x,y,force,tailOverride=0){
    this.offeredHand=null;
    this.pressed=true;
    this.inputPressure=Number.isFinite(force)?clamp(force):undefined;
    this.point(x,y,force,true);
    if(this.nearMuzzle(x,y)){
      const nose=this.gesturePoint('nose'),dx=Math.abs(x-nose.x)*this.width,dy=Math.abs(y-nose.y)*this.height;
      // A profile dog's lower jaw occupies the side of its nose. Keep that
      // area for chin rubs; its hand greeting starts out in front of the muzzle.
      const facesPlayer=this.photoShape||this.rig.eyes.length===2;
      const beside=facesPlayer&&(this.zone==='chin'||this.zone==='head')&&dx<this.bounds.w*.067&&dy<dx*.45;
      if(this.zone==='nose'||!this.contact||beside){
        const reaching=this.zone!=='nose'||Math.hypot(dx,dy)>clamp(this.bounds.w*.017,4,10);
        this.offeredHand={x,y,age:0,met:null,reaching};
        if(reaching){this.tapPart='idle';this.pendingTap=null;}
        this.petTarget=this.target;
        if(this.handAlpha<.10){this.handPosition={...this.target};this.faceHand=1;this.palmPose=1;}
      }
    }
    if(this.contact&&!this.offeredHand?.reaching)this.beginContact(tailOverride);
  }
  beginContact(tailOverride){
    this.stillTime=0;
    this.pressAge=0;
    this.strokeStart={...this.contactTexture};this.strokeDistance=0;this.strokeExtent=0;this.strokeExit=null;
    this.pat=1;
    if(this.handAlpha<.10){
      this.handPosition={...this.target};
      this.faceHand=Number(faceZones.has(this.zone));
      this.wristTurn=0;
    }
    this.pendingTap={zone:this.zone,paw:this.pawIndex};
    this.tapAt=this.motion.time;this.tapPart=this.zone;
    this.tapSide=clamp((this.contactTexture.u-this.face.head[0])/.065,-1,1);
    if(this.zone==='head')this.headTap=.32;
    if(this.zone==='tail'){
      this.tailTap=.43;
      this.tailGrab=Boolean(this.tail.extended);
      this.tailReleaseTime=0;
      this.tailOverride=tailOverride;
      this.tailTravel=tailOverride;
    }
  }
  get slowStroke(){return this.strokeDistance>.11&&this.strokeExtent>.045&&this.pressAge>.38&&this.strokeGap<.60;}
  leave(released=true){
    const now=this.motion.time;
    this.offeredHand=null;
    if(!released){this.returnTarget=null;this.returnLookAt=-Infinity;this.breathRelease=-Infinity;}
    const rubbed=this.zone===this.nuzzleZone&&now-this.nuzzleStart<1.65;
    const end=this.contact&&(rubbed||this.slowStroke)?this.contactTexture
      :this.strokeExit&&now-this.strokeExit.time<.26?this.strokeExit.point:null;
    if(released&&this.pressed&&end&&!this.action&&!this.stage.dataset.play&&now-this.lastInvitation>2.8){
      this.returnLookAt=this.motion.time;
      this.returnTarget={...end};
      this.lastInvitation=now;
    }
    if(released&&this.contact&&this.pressed&&!this.action&&this.stillTime>1.25&&
      (this.zone==='chest'||this.zone==='back'))this.breathRelease=this.motion.time;
    this.strokeDistance=0;this.strokeStart=null;this.strokeExit=null;
    if(this.zone==='tail'&&this.pressed&&Math.abs(this.tailTravel)>.09){
      this.tailReleaseTravel=this.tailTravel;
      this.tailReleaseTime=.30;
      this.tailTap=0;
    }
    this.rubAnchor=null;this.rubDirection=null;this.rubTurns=0;
    this.contact=false;this.zone='idle';this.pressed=false;
    this.stillTime=0;this.strokeTime=0;this.motionPending=0;this.travelThisFrame=0;
    this.contactTexture=null;this.inputPressure=undefined;this.pressAge=0;this.nearNose=false;
    this.tailGrab=false;this.tailTravel=0;this.tailOverride=0;
  }
  takeCareTime(){
    const seconds=this.careTime;
    this.careTime=0;
    return seconds;
  }
  setBond(affection){this.bond=clamp(affection/100);}
  get canPerformCare(){return this.ready&&!this.action;}
  foodMouth(){
    const [nx,ny]=this.rig.touch.nose,[cx,cy]=this.face.chin;
    return {u:nx+(cx-nx)*.40,v:ny+(cy-ny)*.56+.022};
  }
  mealGround(){
    return this.photoShape?this.photoShape.box[1]+this.photoShape.box[3]:Math.max(...this.rig.paws.map(p=>p[1]));
  }
  mealSpot(){
    const mouth=this.foodMouth(),ground=this.mealGround();
    // The resting dog can reach a bowl beside its muzzle without walking or
    // dragging the photographed body. The bowl stays on that patch of rug.
    return {u:clamp(mouth.u-.012,.035,.95),v:Math.min(.96,mouth.v+clamp((ground-mouth.v)*.40,.075,.118))};
  }
  placeBowlRest(spot,opacity=1){
    if(!this.bowlRest)return;
    const drop=spot?this.mealGround()-spot.v:0;
    this.bowlRest.hidden=drop<=.14;
    if(this.bowlRest.hidden)return;
    const pos=this.stageCoords(spot.u,spot.v),style=this.bowlRest.style;
    style.left=pos.x*100+'%';style.top=pos.y*100+'%';
    style.setProperty('--stand-drop',drop*this.bounds.h+'px');style.opacity=String(opacity);
  }
  cancelFood(){
    if(!this.action||this.action.kind==='ball')return false;
    this.action=null;this.propLook=null;this.placeBowlRest(null);
    if(this.prop)this.prop.dataset.visible='false';
    return true;
  }
  mealHeadWeight(u,v){
    const [hx,hy]=this.face.head,mouth=this.foodMouth();
    const head=1-smooth(.6,3.1,regionRadius(u,v,[hx,hy,.15,.23]));
    const muzzle=1-smooth(.7,2.8,regionRadius(u,v,[mouth.u,mouth.v,.07,.10]));
    let weight=Math.max(head,muzzle);
    for(const paw of this.rig.paws){
      const clearance=Math.min(1.15,Math.max(.02,regionRadius(mouth.u,mouth.v,paw)*.85));
      weight*=smooth(0,clearance,regionRadius(u,v,paw));
    }
    return weight;
  }
  performCare(kind,origin=null){
    if(!this.canPerformCare||!propDuration[kind])return;
    this.offeredHand=null;
    if(!origin||kind==='ball')this.prepareCareView(kind);
    this.returnTarget=null;this.returnLookAt=-Infinity;
    this.ballWaiting=false;
    if(this.catchBall)this.catchBall.hidden=true;
    // A handed treat has already been sniffed. A freely rolled ball has
    // already reached the paw. Continue from that part of the interaction.
    const time=origin?(kind==='ball'?1.01:kind==='treat'?.55:0):0;
    if(kind==='ball'&&origin?.returnTo){
      const [px,py]=this.rig.paws[this.playPaw],back=origin.returnTo;
      if(Math.abs(back.u-px)>.15){
        this.ballHome={u:clamp(back.u,.045,.95),v:clamp(Math.max(back.v,py+.06),.35,1.04)};
      }
    }
    if(kind==='meal')origin=origin??this.mealSpot();
    this.action={kind,time,origin,consumed:false};
    if(this.prop){
      this.prop.dataset.kind=kind;
      this.prop.dataset.visible='true';
      this.renderProp(time,kind);
    }
  }
  renderProp(time,kind){
    if(!this.prop)return;
    const duration=propDuration[kind];
    const [cx,cy]=this.face.chin;
    const [pawX,pawY]=this.rig.paws[this.playPaw];
    const reduced=this.reduce.matches;
    const origin=this.action?.origin;
    const isBall=kind==='ball',isTreat=kind==='treat';
    const arrive=reduced?1:smooth(.10,isTreat?.66:.80,time);
    let u,v,spin=0,portion=1,scale=1;
    if(isBall){
      // Pause at the paw before the outward stroke sends the ball back.
      const inward=reduced?1:1-(1-clamp(time/1.06))**2;
      const outward=reduced?Number(time>=1.42):1-(1-clamp((time-1.24)/1.02))**2;
      const along=inward*(1-outward);
      const home=this.ballHome;
      u=home.u+(pawX+.016-home.u)*along;
      v=home.v+(Math.min(.94,pawY+.035)-home.v)*along;
      if(origin){
        u=origin.u+(home.u-origin.u)*outward;
        v=origin.v+(home.v-origin.v)*outward;
      }
      spin=reduced?0:origin?(origin.spin??0)+outward*(home.u-pawX)*620:-along*420;
    }else if(kind==='meal'){
      const spot=origin??this.mealSpot();u=spot.u;v=spot.v;
      this.placeBowlRest(spot,1-smooth(duration-.55,duration,time));
      if(this.action?.consumed)portion=1-(smooth(.70,.91,time)+smooth(1.36,1.57,time)+smooth(1.99,2.22,time))/3;
    }else{
      const [nx,ny]=this.rig.touch.nose;
      const mouthX=nx+(cx-nx)*.40,mouthY=ny+(cy-ny)*.56+.022;
      u=mouthX+.044*(1-arrive);
      v=Math.min(.94,mouthY+(isTreat?.14:.16))*(1-arrive)+(mouthY+(isTreat?0:.054))*arrive;
      if(origin&&isTreat){
        const mouth=this.pose&&this.deform(mouthX,mouthY,this.pose);
        const bite=mouth?this.textureCoords(mouth.x/this.width,mouth.y/this.height):{u:mouthX,v:mouthY};
        const take=smooth(.64,.94,time);
        u=origin.u+(bite.u-origin.u)*take;
        v=origin.v+(bite.v-origin.v)*take;
      }
      if(isTreat)scale=1-smooth(.66,.96,time);
      else portion=1-(smooth(.70,.91,time)+smooth(1.36,1.57,time)+smooth(1.99,2.22,time))/3;
    }
    const position=this.stageCoords(u,v);
    if(isBall)position.y=Math.max(position.y,this.ballFloor(position.x));
    this.propLook=this.textureCoords(position.x,position.y);
    this.prop.style.left=`${position.x*100}%`;
    this.prop.style.top=`${position.y*100}%`;
    this.prop.style.setProperty('--prop-turn',`${spin}deg`);
    this.prop.style.setProperty('--prop-scale',String(scale));
    this.prop.style.setProperty('--portion',String(portion));
    this.prop.style.opacity=String((origin?1:smooth(0,.16,time))*(isBall?1:1-smooth(duration-.55,duration,time)));
    if(isBall&&this.catchBall){
      this.catchBall.style.left=this.prop.style.left;
      this.catchBall.style.top=this.prop.style.top;
    }
  }
  coatCoverage(u,v){
    if(u<0||v<0||u>=1||v>=1)return 0;
    const x=clamp(u*200-.5,0,199),y=clamp(v*100-.5,0,99);
    const i=Math.floor(x),j=Math.floor(y),right=Math.min(i+1,199),down=Math.min(j+1,99);
    const alpha=(col,row)=>this.alpha[(row*200+col)*4+3]/255;
    const top=alpha(i,j)+(alpha(right,j)-alpha(i,j))*(x-i);
    const bottom=alpha(i,down)+(alpha(right,down)-alpha(i,down))*(x-i);
    return top+(bottom-top)*(y-j);
  }
  fingertipPads(dt,load){
    const last=this.tipPad,at=this.furTouch;
    if(!at||(!last&&!load))return null;
    const depth=load*this.coatCoverage(at.u,at.v);
    const previous=last?.load??0;
    const lag=depth>previous?.037:.14*this.rig.pile;
    const next=previous+(depth-previous)*-Math.expm1(-dt/lag);
    if(next<.005&&!load){this.tipPad=null;return null;}
    // A small collar of fur beyond the actual skin contact moves as well.
    const radius=clamp((this.tipRadius+4+4*depth)/this.bounds.w,.018,.08);
    this.tipPad=load?{u:at.u,v:at.v,radius,load:next}:{...last,load:next};
    return [this.tipPad];
  }
  contactPads(dt,load,hand){
    const old=this.padFrames[this.padSide];
    this.padSide=1-this.padSide;
    const pads=this.padFrames[this.padSide],b=this.bounds;
    let active=false;
    for(let i=0;i<pads.length;i++){
      const pad=pads[i],last=old[i],[x,y,weight,radius]=palmPads[i];
      pad.u=last.u;pad.v=last.v;pad.radius=last.radius;
      let target=0;
      if(load>.001){
        const bend=this.hand.dataset?.articulated==='true'?bendPad(i,last.load):{x:0,y:0};
        const dx=(x+bend.x-hand.anchorX)*this.handSize.width*hand.scale;
        const dy=(y+bend.y-hand.anchorY)*this.handSize.height*hand.scale*hand.flatten;
        const px=this.handPosition.x+(dx*hand.cos-dy*hand.sin)/this.width;
        const py=(hand.contactY+dy*hand.cos+dx*hand.sin)/this.height;
        const at=this.contactCoords(px,py);
        const size=Math.max(.018,radius*this.handSize.width*hand.scale/b.w);
        const rx=size*.32,ry=rx*b.w/b.h;
        const coverage=(2*this.coatCoverage(at.u,at.v)+this.coatCoverage(at.u-rx,at.v)
          +this.coatCoverage(at.u+rx,at.v)+this.coatCoverage(at.u,at.v-ry)+this.coatCoverage(at.u,at.v+ry))/6;
        if(coverage>.015){
          target=load*Math.sqrt(weight/.325)*coverage;
          pad.u=at.u;pad.v=at.v;pad.radius=size;
        }
      }
      const settle=target>last.load?.055:.105*this.rig.pile;
      pad.load=last.load+(target-last.load)*-Math.expm1(-dt/settle);
      active||=pad.load>.008;
    }
    return active?pads:null;
  }
  headTransform(pose){
    const frame=this.headFrame,aspect=this.bounds.h/this.bounds.w;
    let headAngle=pose.headTurn+pose.neckPitch+pose.chin*.030+pose.sniff*.015+pose.cheekLean*.035;
    let headShift=pose.shoulderShift-pose.sniff*.006+pose.cheekLean*Math.min(.012,(this.eyeSpan||0)*.12);
    let headRise=pose.headLift+pose.shoulderRise+pose.chin*.003;
    // Several small reflexes can peak together after release. Limit their
    // combined excursion before skinning, so the resting jaw cannot pull
    // away from its planted wrist. Deliberate care keeps its explicit reach.
    const excursion=Math.hypot(headShift,headRise*aspect)+Math.abs(headAngle)*frame.radius;
    // Let the dog look back after a stroke that finishes past its shoulder.
    const lookBack=this.returnTarget&&this.returnTarget.u>frame.right+frame.fadeX?this.returnSniff*.0135:0;
    const limit=Math.max(frame.travel,lookBack,Math.abs(pose.cheekLean)*.016)+(pose.careWeight||0)*.12;
    const settle=Math.min(1,limit/Math.max(.0001,excursion));
    headAngle*=settle;headShift*=settle;headRise*=settle;
    return {sin:Math.sin(headAngle),cos:Math.cos(headAngle)-1,shift:headShift,rise:headRise,
      active:Math.abs(headAngle)+Math.abs(headShift)+Math.abs(headRise)>.0001};
  }
  deform(u,v,pose,head=this.headTransform(pose)){
    const {w,h}=this.bounds,aspect=h/w;
    const frame=this.headFrame;
    let skull=smooth(frame.left-frame.fadeX,frame.left,u)*(1-smooth(frame.right,frame.right+frame.fadeX,u))
      *(1-smooth(frame.bottom,frame.bottom+frame.fadeY,v));
    // Uploaded pictures only have inferred feet/ears. Their head transition
    // ends toward the lower body without pretending those guesses are joints.
    if(!this.photoShape)for(const paw of this.rig.paws)skull*=smooth(.45,1.8,regionRadius(u,v,paw));
    const px=u-frame.pivotX,py=(v-frame.pivotY)*aspect;
    const headDX=head.cos*px-head.sin*py+head.shift;
    const headDY=(head.sin*px+head.cos*py)/aspect-head.rise;
    if(this.photoShape){
      const [left,top,width,height]=this.photoShape.box;
      const center=left+width*.5, ground=top+height;
      const planted=clamp((ground-v)/height);
      const dx=headDX*skull
        +(u-center)*(pose.breath*.45+(this.thickness-1)*.16)*planted*(1-skull);
      const dy=headDY*skull
        -planted*(pose.breath*height*.70+pose.chest*.012)*(1-skull);
      return this.displaceCoat(u,v,pose,dx,dy);
    }
    const [,chinY]=this.face.chin;
    const {paws,touch:{nose,chest,side,tail}}=this.rig;
    let dx=0,dy=torso(u)*(v-.47)*(this.thickness-1)*(1-skull);
    const ribcage=smooth(.27,.48,u)*(1-smooth(.66,.84,u));
    dy+=ribcage*(v-.47)*pose.breath*(1-skull);

    // Weight transfers through the shoulder, with the rear and planted feet
    // carrying the load. Carry the whole upper silhouette through the shift.
    const planted=1-smooth(Math.max(.44,chinY-.105,nose[1]-.045),Math.max(.96,chinY+.26),v);
    let shoulder=(1-smooth(.34,.88,u))*planted;
    // The foot silhouette is the anchor, including when a neck turn would
    // otherwise slide an entire front leg. Explicit paw gestures are added later.
    for(const paw of paws)shoulder*=smooth(.45,1.8,regionRadius(u,v,paw));
    dx+=shoulder*(1-skull)*pose.shoulderShift*.40;
    dy-=shoulder*(1-skull)*pose.shoulderRise*.40;
    const movingPaws=pose.paw+pose.stretch>.001&&u<.46;
    // During care, move the muzzle with the head and taper the correction
    // before it reaches either front paw.
    let muzzle=0;
    if(pose.careWeight>.001&&(head.active||movingPaws)){
      let pawDistance=Infinity;
      for(const paw of paws)pawDistance=Math.min(pawDistance,regionRadius(u,v,paw));
      const mouthWeight=1-smooth(1.18,3.1,regionRadius(u,v,this.muzzle));
      muzzle=pose.careWeight*mouthWeight*smooth(.98,1.75,pawDistance);
    }
    if(head.active){
      skull+=muzzle*(1-skull);
      dx+=skull*headDX;
      dy+=skull*headDY;
    }
    if(Math.abs(pose.earLocalA)+Math.abs(pose.earLocalB)+pose.listen+pose.listenFar>.0001){
      const count=this.rig.secondEar?2:1;
      for(let i=0;i<count;i++){
        const ear=i===0?this.rig.ear:this.rig.secondEar;
        const [ex,ey,rx,ry,outward]=ear;
        const rootY=ey+ry*(this.rig.uprightEar?.74:-.78);
        const local=i===0?pose.earLocalA:pose.earLocalB;
        const orient=(i===0?pose.listen:pose.listenFar)*(this.rig.uprightEar?.14:.18);
        const angle=outward*(local*.70+orient);
        if(Math.abs(angle)<.0001)continue;
        const weight=1-smooth(.55,1.8,regionRadius(u,v,ear));
        const [exShift,eyShift]=turn(u,v,ex-outward*rx*.40,rootY,angle,aspect);
        dx+=weight*exShift;
        dy+=weight*eyShift;
      }
    }
    if(movingPaws){
      const reach=pose.stretch*(1-muzzle);
      const recoil=1-muzzle*.86;
      for(let index=0;index<paws.length;index++){
        const area=paws[index],strength=(index===0?pose.pawA:pose.pawB)*(.32+.68*(pose.careWeight||0));
        const [px,py,rx]=area;
        let weight=1-smooth(.70,1.8,regionRadius(u,v,area));
        if(paws.length>1){
          // At overlapping wrists, divide the pull smoothly between both feet.
          const other=1-smooth(.70,1.8,regionRadius(u,v,paws[1-index]));
          weight*=weight/(weight+other+.0001);
        }
        const [pxShift,pyShift]=turn(u,v,px+rx*.78,py-area[3]*.38,-strength*.080,aspect);
        const volley=pose.ballReach&&index===this.playPaw;
        const playReach=pose.ballReach?(volley?1:0):1;
        dx+=weight*((pxShift+strength*Math.min(.020,rx*.46))*recoil+reach*(volley?pose.pawReachX:-.006)*playReach);
        dy+=weight*((pyShift-strength*Math.min(.030,area[3]*.54))*recoil+reach*(volley?pose.pawReachY:.005)*playReach);
      }
    }
    if(pose.chest>.001){
      const [cx,cy]=chest;
      const breathing=pose.chest*jointWeight(u,v,chest)*(1-skull);
      dx+=breathing*(u-cx)*.044;
      dy+=breathing*((v-cy)*.071-.016);
    }
    if(pose.side>.001){
      const lean=pose.side*jointWeight(u,v,side)*(1-skull);
      dx+=lean*.003;
      dy+=lean*.021;
    }
    const root=this.tail,perk=pose.tailPerk??0;
    if(u>root.x-.025&&(Math.abs(pose.wag)+perk+pose.tailStraight+pose.tailCurl)>.001){
      if(root.extended){
        const along=Math.max(0,u-root.x),length=Math.max(.15,this.tailEdge-root.x);
        const axis=root.y+along*root.slope;
        const offset=(v-axis)*aspect;
        const bend=(pose.tailCurl*(root.bend??1.12)-pose.tailStraight*.135+pose.wag*.19+perk*.46)/length;
        if(along>0&&Math.abs(bend)>.001){
          const angle=bend*along,sin=Math.sin(angle),cos=Math.cos(angle);
          const across=v-axis;
          const bridge=1-smooth(.061,.32,Math.abs(across));
          const outside=1-smooth(.067,across>0?.53:.40,Math.abs(across));
          // Bend the tail around its center line while carrying each cross section
          // with the arc. This moves the tip without pulling the fur lengthwise.
          dx+=sin/bend-along-bridge*offset*sin*.42;
          dy+=outside*(1-cos)/bend/aspect+bridge*across*(cos-1)*.57;
        }
      }else{
        const [tipX,tipY,,tipRadiusY]=tail;
        const along=smooth(root.x-.025,Math.max(tipX,root.x+.044),u);
        const band=Math.exp(-(((v-(tipY+root.y)*.5)/(tipRadiusY*1.65))**2));
        const [tx,ty]=turn(u,v,root.x,root.y,pose.wag*.28+perk*.24+pose.tailCurl*.34-pose.tailStraight*.12,aspect);
        dx+=along*band*tx;
        dy+=along*band*ty;
      }
    }
    return this.displaceCoat(u,v,pose,dx,dy);
  }
  displaceCoat(u,v,pose,dx,dy){
    const {x,y,w,h}=this.bounds,aspect=h/w;
    // When a dog deliberately reaches to sniff a still hand, the front of
    // the body comes forward with the nose. Spread the shift through the
    // trunk so the chin and the paw it rests on travel together.
    if(pose.palmShift||pose.palmRise){
      const shoulder=this.photoShape
        ?1-smooth(this.headFrame.bottom,this.headFrame.bottom+Math.max(.17,this.photoShape.box[3]*.50),v)
        :1-smooth(this.headFrame.right+.04,.94,u);
      dx+=pose.palmShift*shoulder;
      dy-=pose.palmRise*shoulder;
    }
    if(pose.mealReach){
      const weight=this.mealHeadWeight(u,v);
      dx+=pose.mealReach.x*weight;
      // As the muzzle dips, the brow comes forward over it. Carry the
      // ears with the skull and leave vertices near the paws anchored.
      dy+=(pose.mealReach.y+(pose.mealReach.mouthV-v)*pose.mealReach.nod)*weight;
    }
    let shade=0;
    if(pose.mouthClose>0){
      const [nx,ny,nw,nh]=this.rig.touch.nose,[cx,cy]=this.face.chin;
      const mx=nx+(cx-nx)*.52,my=Math.max(ny+nh*.55,ny+(cy-ny)*.70);
      const rx=Math.max(.018,Math.min(.065,nw*1.08+Math.abs(cx-nx)*.23));
      const ry=Math.max(.021,Math.min(.075,Math.abs(cy-ny)*.48+nh*.22));
      // Only the lower muzzle closes. Explicit eye/nose/paw exclusion keeps
      // profile faces resting on a foot from dragging the skull or toes.
      let jaw=(1-smooth(.22,1.35,regionRadius(u,v,[mx,my,rx,ry])))
        *smooth(ny-nh*.12,ny+Math.max(.012,nh*.65),v);
      if(jaw>0){
        jaw*=smooth(.16,1.1,regionRadius(u,v,this.rig.touch.nose));
        for(const eye of this.rig.eyes)jaw*=smooth(.8,3,regionRadius(u,v,eye));
        for(const paw of this.rig.paws)jaw*=smooth(.45,1.8,regionRadius(u,v,paw));
      }
      dy-=jaw*pose.mouthClose*Math.min(.009,ry*.14)*(this.mouthPatch?.5:1);
    }
    if(pose.pads){
      for(const pad of pose.pads){
        const px=(u-pad.u)/pad.radius,py=(v-pad.v)*aspect/pad.radius;
        const r2=px*px+py*py;
        if(r2>=1||pad.load<.008)continue;
        const bell=pad.load*(1-r2)**2;
        // A fingertip changes the local light on the hair, not the shape of the dog.
        shade+=bell*(-.064+.15*(px*.40+py*.85)+.070*(px*pose.skinX+py*pose.skinY));
      }
    }
    return {x:x+w*(u+dx),y:y+h*(v+dy),shade:clamp(shade,-.19,.14)};
  }
  followTouch(dt,zone,cue,force){
    const approach=(from,to,rise,fall)=>from+(to-from)*-Math.expm1(-dt/(Math.abs(to)>Math.abs(from)?rise:fall));
    const touching=this.contact&&!this.action&&!this.offeredHand?.reaching;
    const response=this.rig.response??{gain:.72,latency:1.1,recovery:1.2};
    const depth=touching?force:0;
    // Contact registers in the coat immediately. Weight follows only after
    // the hand has stayed, so crossing a region cannot yank the whole dog.
    const sustained=touching&&this.pressed?smooth(.10,.46,this.pressAge):0;
    this.touchWeight=approach(this.touchWeight,sustained,.18*response.latency,.32*response.recovery);
    const pace=touching&&this.strokeTime>0?smooth(.10,1.6,this.brushPace):0;
    const ear=this.earIndex&&this.rig.secondEar?this.rig.secondEar:this.rig.ear;
    // Local reflex first, then a slower transfer of weight. A still palm
    // and a moving hand therefore produce different poses on the same spot.
    const forehead=zone==='head'&&touching?depth:0;
    const back=cue.back;
    const backPress=zone==='back'?Math.max(depth,this.pat*.80):0;
    if(zone==='side'&&touching){
      const relative=(this.contactTexture.v-this.rig.touch.side[1])/this.rig.touch.side[3];
      this.contactLean=approach(this.contactLean,clamp(relative,-1,1),.12,.16);
    }
    // Two reversals of the fingertip invite one neck stretch toward the hand.
    // Ignore tiny sensor jitter and let the dog finish the gesture between rubs.
    if(this.action||(touching&&zone!==this.nuzzleZone))this.nuzzleStart=-Infinity;
    const age=this.motion.time-this.nuzzleStart;
    const nuzzle=smooth(0,.32,age)*(1-smooth(.48,1.18,age));
    // Tap responses survive pointer-up. A dog yields to a nose tap, then
    // reaches back to investigate. Under the chin it lifts into the palm.
    const tapAge=this.motion.time-this.tapAt;
    const responds=!this.action&&(!touching||zone===this.tapPart);
    const reflexDelay=({nose:.02,paw:.04,ear:.07,head:.10,chin:.14,chest:.20,side:.16,back:.18,tail:.12}[this.tapPart]??.1)*response.latency;
    const responseAge=tapAge-reflexDelay;
    const impulse=responds?smooth(0,.13,responseAge)*(1-smooth(.25,.78,responseAge)):0;
    const after=responds?smooth(.27,.52,responseAge)*(1-smooth(.72,1.30,responseAge)):0;
    const tap=part=>this.tapPart===part?impulse:0;
    const onCheek=touching&&this.pressed&&zone==='cheek';
    if(onCheek&&this.cheekIndex===this.lastCheek)this.cheekTime+=dt;
    else this.cheekTime=0;
    this.lastCheek=onCheek?this.cheekIndex:-1;
    // A light tap gets an eyelid response. The dog only transfers its weight
    // into a hand that stays; a brisk pass keeps the head nearly still.
    const settle=1-.17*smooth(.85,1.65,Math.min(this.cheekTime,this.stillTime));
    const lean=onCheek?(this.cheekIndex?1:-1)*smooth(.10,.36,this.cheekTime)*(.76+.24*depth)*settle:0;
    this.cheekLean=approach(this.cheekLean,lean,.115*response.latency,.23*response.recovery);
    const head=Math.max(forehead*.50*this.touchWeight,tap('head')*.40);
    const chin=Math.max(cue.chin,tap('chin')*.65);
    const earLean=ear[4]*Math.max(cue.earFold*.64*this.touchWeight,tap('ear')*.32);
    const noseBack=tap('nose'),noseReach=this.tapPart==='nose'?after:0;
    const brace=cue.paw;
    const flank=Math.max(cue.side*.52,tap('side')*.28);
    const chest=Math.max(cue.chest*.65,tap('chest')*.30);
    const arch=Math.max(back*.60,tap('back')*.26);
    const tailLook=Math.max(tap('tail')*.30,cue.tail*(zone==='tail'?.20:0));
    // Eyes lead. The neck follows the place the hand lifted, or reaches the
    // last short distance to a stationary morsel. The body stays planted.
    const seek=this.returnTarget?this.returnSniff:0;
    const offering=this.stage.dataset.play==='treat'?this.playTarget
      :this.action?.kind==='treat'&&this.action.time<.96?this.action.origin:null;
    const [nx,ny]=this.rig.touch.nose;
    const dx=offering?offering.u-nx:0,dy=offering?offering.v-ny:0;
    const reach=offering?1-smooth(.066,.17,Math.hypot(dx,dy*this.bounds.h/this.bounds.w)):0;
    const towards=this.returnTarget?clamp((this.returnTarget.u-nx)/.22,-1,1):0;
    const slide=seek*towards*.042+reach*clamp(dx*1.22,-.050,.050)
      +nuzzle*this.nuzzleSide*.018+earLean*.020+head*this.tapSide*.012
      +noseBack*.024-noseReach*.017+brace*.006+flank*.018+tailLook*.012;
    const rise=seek*.038-reach*clamp(dy*1.12,-.060,.065)
      +nuzzle*.026+chin*.043+chest*.035+arch*(.030+.012*pace)
      -backPress*.012*(1-arch)-head*.020-brace*.010-flank*this.contactLean*.024
      +noseBack*.018+noseReach*.009+tailLook*.018;
    const pitch=seek*(.040+towards*.050)+nuzzle*(.042+this.nuzzleSide*.020)+earLean*.075+chin*.072
      +head*(-.052+.018*pace)+arch*.050+flank*.036+tailLook*.065-brace*.018
      -noseBack*.045+noseReach*.055;
    // The neck leads, then the dog's weight arrives through the shoulder.
    const deliberate=Boolean(this.action||offering||seek),touchGain=deliberate?1:response.gain;
    this.neckPitch=approach(this.neckPitch,pitch*touchGain,deliberate?.070:.11*response.latency,deliberate?.33:.36*response.recovery);
    this.shoulderShift=approach(this.shoulderShift,slide*touchGain,deliberate?.115:.21*response.latency,deliberate?.39:.46*response.recovery);
    this.shoulderRise=approach(this.shoulderRise,rise*touchGain,deliberate?.14:.27*response.latency,deliberate?.43:.53*response.recovery);
    return nuzzle;
  }
  hearBowl(){
    if(this.ready&&!this.pressed&&!this.action&&!this.stage.dataset.play&&!this.reduce.matches){
      this.bowlSoundAt=this.motion.time;
    }
  }
  expression(dt,cue,nuzzle,lookBack){
    const approach=(from,to,seconds)=>from+(to-from)*-Math.expm1(-dt/seconds);
    const paired=this.rig.eyes.length===2;
    const hand=this.contactTexture??(this.nearNose||this.offeredHand?this.textureCoords(this.target.x,this.target.y):null);
    if(this.action||this.stage.dataset.play||(this.contact&&this.pressed)){this.returnLookAt=-Infinity;this.returnTarget=null;}
    const releaseAge=this.motion.time-this.returnLookAt;
    const follow=smooth(.10,.42,releaseAge)*(1-smooth(.68,1.48,releaseAge));
    this.returnSniff=approach(this.returnSniff,follow,.08);
    if(this.pressed||this.action||this.stage.dataset.play)this.bowlSoundAt=-Infinity;
    const soundAge=this.motion.time-this.bowlSoundAt;
    const orient=smooth(.03,.18,soundAge)*(1-smooth(.46,1.05,soundAge));
    const [nx,ny]=this.rig.touch.nose;
    const bowlTarget=orient>.05?{u:nx+(nx<.5?-.08:.08),v:ny+.13}:null;
    const target=this.action?this.propLook:this.playTarget??hand??(releaseAge<1.22?this.returnTarget:bowlTarget);
    const [first,second=first]=this.rig.eyes;
    const gazeX=paired&&target?clamp((target.u-(first[0]+second[0])*.5)/(this.eyeSpan*1.10),-1,1):0;
    const gazeY=paired&&target?clamp((target.v-(first[1]+second[1])*.5)*this.image.height/(this.image.width*this.eyeSpan*1.35),-1,1):0;
    this.gazeX=approach(this.gazeX,gazeX,target ? .09 : .24);
    this.gazeY=approach(this.gazeY,gazeY,target ? .11 : .28);
    const ear=this.earIndex&&this.rig.secondEar?this.rig.secondEar:this.rig.ear;
    const softness=Math.max(cue.chin*.45,nuzzle*.72);
    const cheekTapAge=this.motion.time-this.tapAt;
    const cheekTap=this.tapPart==='cheek'&&!this.action&&(!this.contact||this.zone==='cheek')
      ?smooth(0,.055,cheekTapAge)*(1-smooth(.11,.27,cheekTapAge)):0;
    // A dog opens its eye a little once the hand is quietly resting. Moving
    // the fingertips through the same patch of fur softens the lid again.
    const rested=smooth(.86,1.70,Math.min(this.cheekTime,this.stillTime));
    const cheekLid=Math.max(cheekTap*.72,this.lastCheek>=0?.64+.23*smooth(.05,.42,this.cheekTime)-.41*rested:0);
    const lids=[0,0];
    const touched=this.earIndex&&this.rig.secondEar?1:0;
    for(let i=0;i<this.earAngles.length;i++){
      const local=i===touched?cue.ear*.26-cue.earFold*(this.rig.uprightEar?.23:.27):0;
      this.earAngles[i]=approach(this.earAngles[i],local,i===touched?.026:.11);
    }
    for(let i=0;i<this.rig.eyes.length;i++){
      const near=!paired||Math.abs(this.rig.eyes[i][0]-ear[0])<Math.abs(this.rig.eyes[1-i][0]-ear[0]);
      const easedLid=Math.max(softness,cue.earFold*(near?.92:.28),Math.abs(cue.ear)*(near?.98:.22),
        cheekLid*(i===this.cheekIndex?1:.17*smooth(.06,.29,this.cheekTime)));
      this.earEase[i]=approach(this.earEase[i],easedLid,easedLid>this.earEase[i]?.06:.23);
      lids[i]=Math.max(cue.blink,this.earEase[i]);
    }
    // The ears orient as the ball starts moving, or just after the nose investigates a hand.
    const ballTime=this.action?.kind==='ball'?this.action.time:Infinity;
    const ball=smooth(.06,.22,ballTime)*(1-smooth(.58,.99,ballTime));
    const attention=this.offeredHand?.age??0;
    this.listen=approach(this.listen,Math.max(orient,ball,cue.sniff*.84,lookBack*.95,smooth(.07,.22,attention)*.56,this.playTarget ? .60 : 0),.105);
    this.listenFar=approach(this.listenFar,this.rig.secondEar?this.listen*.72:0,.14);
    if(this.action||(this.contact&&(this.pressed||this.strokeTime>0)))this.breathRelease=-Infinity;
    const age=this.motion.time-this.breathRelease;
    const sigh=smooth(0,.36,age)*(1-smooth(.57,1.62,age));
    this.exhale=approach(this.exhale,sigh,.12);
    return lids;
  }
  frame(now){
    if(!this.ready)return;
    const time=now/1000,dt=Math.min((now-this.last)/1000||.016,.05);this.last=now;
    if(this.viewProgress!==Number(this.closeView)&&!this.pressed){
      this.viewProgress=this.reduce.matches?Number(this.closeView):clamp(this.viewProgress+(this.closeView?1:-1)*dt*2.25);
      this.layout();
    }
    const approach=(a,b,rate)=>a+(b-a)*(1-Math.exp(-dt*rate));
    const traveled=this.travelThisFrame;
    this.travelThisFrame=0;
    const sampleTime=Math.max(dt,.001);
    this.dx=approach(this.dx,clamp(this.strokeDeltaX/sampleTime,-1,1),traveled?22:6);
    this.dy=approach(this.dy,clamp(this.strokeDeltaY/sampleTime,-1,1),traveled?22:6);
    this.strokeDeltaX=0;this.strokeDeltaY=0;
    this.strokeGap=traveled>0?0:this.strokeGap+dt;
    this.brushPace=approach(this.brushPace,clamp(traveled/Math.max(dt,.010),0,5),9);
    // A quick pass along the flank draws a short glance back at the hand.
    // Require real travel; a jittery pointer or a jump across the room cannot trigger it.
    const onFlank=this.contact&&this.pressed&&(this.zone==='side'||this.zone==='back')&&!this.action;
    if(onFlank&&traveled<.16&&traveled/sampleTime>1.10)this.briskTravel+=traveled;
    else this.briskTravel=onFlank?Math.max(0,this.briskTravel-dt*.9):0;
    if(this.briskTravel>.105&&this.motion.time-this.lookBackAt>3.5){
      this.lookBackAt=this.motion.time;this.briskTravel=0;
    }
    if(this.action||(this.contact&&!onFlank))this.lookBackAt=-Infinity;
    const glanceAge=this.motion.time-this.lookBackAt;
    const lookBack=smooth(0,.17,glanceAge)*(1-smooth(.31,.88,glanceAge));
    const movementThreshold=this.zone==='back'?.006:this.zone==='nose'?.0018:.0033;
    const moved=this.motionPending>movementThreshold;
    if(moved){this.strokeTime=.21;this.stillTime=0;this.motionPending=0;}
    else if(this.strokeGap>.22)this.motionPending=0;
    this.strokeTime=Math.max(0,this.strokeTime-dt);
    const strokingBack=this.contact&&this.zone==='back'&&this.strokeTime>0;
    const gentle=smooth(.10,.32,this.brushPace)*(1-smooth(1.10,2.35,this.brushPace));
    if(this.strokeStart&&this.contact&&this.pressed&&!this.action&&coatZones.has(this.zone)&&this.zone!=='tail'){
      const dx=this.contactTexture.u-this.strokeStart.u,dy=this.contactTexture.v-this.strokeStart.v;
      this.strokeExtent=Math.max(this.strokeExtent,Math.hypot(dx,dy*this.bounds.h/this.bounds.w));
      if(traveled/sampleTime<1.65)this.strokeDistance+=Math.min(traveled,.050)*smooth(.018,.085,this.brushPace);
      else this.strokeDistance=Math.max(0,this.strokeDistance-traveled);
      if(this.strokeGap>.38)this.strokeDistance=Math.max(0,this.strokeDistance-dt*.32);
    }else this.strokeDistance=0;
    const comfortGain=strokingBack?Math.min(traveled,.065)*gentle*2:0;
    this.comfort=clamp(this.comfort+comfortGain-dt*(strokingBack?.11:.30));
    if(this.contact&&this.pressed){this.stillTime+=dt;this.pressAge+=dt;}
    const stillContact=this.contact&&this.pressed&&this.stillTime>1.12;
    const resting=stillContact&&restingZones.has(this.zone);
    const quietCare=resting||(stillContact&&(this.zone==='ear'||this.zone==='side'||this.zone==='cheek'));
    if(!this.action&&this.contact&&(this.strokeTime>0||(quietCare&&this.stillTime<6)))this.careTime+=dt;
    if(this.action){
      const {kind}=this.action;
      const elapsed=this.action.time+=dt;
      const duration=propDuration[kind];
      this.renderProp(elapsed,kind);
      if(elapsed>=duration){
        this.action=null;this.placeBowlRest(null);
        this.ballWaiting=kind==='ball';
        if(this.prop)this.prop.dataset.visible=String(this.ballWaiting);
        if(this.catchBall)this.catchBall.hidden=!this.ballWaiting;
      }
    }
    const tapped=this.pendingTap;
    this.pendingTap=null;
    const zone=tapped?.zone??this.zone;
    const pawIndex=tapped?.paw??this.pawIndex;
    this.noseDwell=this.nearNose&&!this.pressed&&!this.action?this.noseDwell+dt:0;
    this.approachPalm(dt);
    this.headTap=Math.max(0,this.headTap-dt);
    this.tailTap=Math.max(0,this.tailTap-dt);
    const headContact=this.contact&&this.zone==='head';
    const tailContact=this.contact&&this.zone==='tail';
    const heldDepth=this.inputPressure===undefined ? .41+.51*smooth(.045,.54,this.pressAge)
      : .29+.70*smooth(0,1,this.inputPressure);
    // Hover brushing has pressure only while the mouse is moving. A parked
    // cursor releases the coat; a held mouse, finger or pen keeps its pressure.
    const hoverDepth=this.strokeTime>0?(this.stage.dataset.input==='mouse'?.46:.27):0;
    const forceTarget=!this.contact?0:this.pressed?heldDepth:hoverDepth;
    this.contactForce=approach(this.contactForce,forceTarget,19);
    const cue=this.motion.step(dt,{zone,contact:this.contact&&!this.offeredHand?.reaching,resting,action:this.action,bond:this.bond,
      comfort:this.comfort,rubbing:this.strokeTime>0,tapped:Boolean(tapped),pawIndex,sniffHand:this.noseDwell>.28,
      pressure:this.contactForce});
    const furTarget=this.action?0:headContact&&forceTarget>0?this.contactForce:.56*smooth(0,.32,this.headTap);
    const tailEngaged=!this.action&&tailContact&&(this.pressed||this.strokeTime>0);
    this.tailReleaseTime=Math.max(0,this.tailReleaseTime-dt);
    const carryTail=!this.action&&!this.contact?smooth(0,.18,this.tailReleaseTime):0;
    const tailDirection=tailEngaged?this.tailTravel:this.tailReleaseTravel;
    const tailWeight=tailEngaged?1:carryTail;
    const inward=smooth(.045,.87,-tailDirection)*tailWeight;
    const tailTarget=this.action?0:tailEngaged||carryTail>0
      ?(.65+.24*smooth(.04,.90,tailDirection))*(1-smooth(.075,.86,-tailDirection))*tailWeight
      :this.tailTap*1.12;
    // A critically damped return preserves the movement's momentum without
    // making the coat bounce past its rest position.
    const pile=this.rig.pile;
    const furRate=(furTarget>this.furPress?18:14)/pile;
    const offset=this.furPress-furTarget;
    const carry=this.furVelocity+furRate*offset;
    const decay=Math.exp(-furRate*dt);
    this.furPress=clamp(furTarget+(offset+carry*dt)*decay);
    this.furVelocity=(this.furVelocity-furRate*carry*dt)*decay;
    this.tailStraight=approach(this.tailStraight,tailTarget,tailTarget>this.tailStraight?7.6:5.8);
    this.tailCurl=approach(this.tailCurl,inward,inward>this.tailCurl?5.9:4.2);
    this.pet=approach(this.pet,this.contact?1:0,this.contact?19:10);
    this.wag=approach(this.wag,cue.tail,8);
    this.tailPhase+=dt*(10+this.wag*3);
    this.speed=approach(this.speed,clamp(traveled/Math.max(.001,dt)*.92),traveled>0?24:6);
    this.pat*=Math.exp(-dt*8.5);
    // Filter input between samples, keeping fast strokes close to the finger.
    const gap=Math.hypot((this.petTarget.x-this.handPosition.x)*this.width,
      (this.petTarget.y-this.handPosition.y)*this.height);
    const follow=-Math.expm1(-dt*(32+Math.min(60,gap*1.6)));
    this.handPosition.x+=(this.petTarget.x-this.handPosition.x)*follow;
    this.handPosition.y+=(this.petTarget.y-this.handPosition.y)*follow;
    const showingHand=this.contact||Boolean(this.offeredHand);
    this.handLift=approach(this.handLift,this.contact?0:(this.offeredHand ? .12 : 1),showingHand?20:11);
    // Keep the fingers opaque on the coat, and fade only after lifting away.
    this.handAlpha=showingHand?1:1-smooth(.24,.93,this.handLift);
    const b=this.bounds;
    const motion=this.reduce.matches?0:1;
    const {width:handWidth,height:handHeight}=this.handSize;
    // Lead with the fingertips around the face so the palm leaves the eyes visible.
    const faceHand=this.offeredHand?1:this.contact?Number(faceZones.has(zone)):this.faceHand;
    this.faceHand=approach(this.faceHand,faceHand,9);
    this.palmPose=approach(this.palmPose,Number(Boolean(this.offeredHand)),12);
    this.wristTurn=approach(this.wristTurn,this.dx*5+this.dy*1.5,11);
    const anchorX=.24-.045*this.faceHand-.071*this.palmPose,anchorY=.17-.085*this.faceHand-.051*this.palmPose;
    const handScale=1-.085*this.faceHand+.025*this.handLift*motion;
    const handAngle=this.wristTurn*motion-25*this.faceHand;
    const radians=handAngle*Math.PI/180;
    const handX=this.handPosition.x*this.width-handWidth*anchorX;
    const give=this.contactForce*motion;
    const contactY=this.handPosition.y*this.height-this.handLift*handHeight*.062*motion*(1-this.palmPose);
    const handY=contactY-handHeight*anchorY;
    // Extend only the sleeve so the fingers keep their scale and the arm exits the frame.
    const down=Math.cos(radians);
    const cuffY=contactY+handScale*(handWidth*(.65-anchorX)*Math.sin(radians)+handHeight*(.68-anchorY)*down);
    const sleeveLength=handHeight*.32*handScale*down;
    const sleeveMargin=handHeight*(.035+.09*this.faceHand);
    const sleeveStretch=Math.max(1,(this.height-cuffY+sleeveMargin)/sleeveLength);
    this.hand.style.setProperty('--lift-shadow',(1.2+this.handLift*4.5).toFixed(2)+'px');
    this.hand.style.setProperty('--sleeve-stretch',sleeveStretch.toFixed(3));
    this.hand.style.transformOrigin=`${anchorX*100}% ${anchorY*100}%`;
    this.hand.style.transform=`translate3d(${handX}px,${handY}px,0) rotate(${handAngle}deg) scale(${handScale}) scaleY(${1-give*.035})`;
    this.hand.style.opacity=String(this.handAlpha);
    const palmVisible=this.stage.dataset.input!=='pen'&&(this.stage.dataset.input!=='touch'||this.stage.dataset.touchMode!=='direct');
    // Track the on-screen palm on the moving coat. Direct touch uses the real fingertip.
    if(this.contact&&this.pose&&coatZones.has(this.zone)&&this.zone!=='tail'){
      const at=palmVisible?this.contactCoords(this.handPosition.x,contactY/this.height)
        :this.contactCoords(this.target.x,this.target.y);
      if(this.hit(at.u,at.v)){
        this.furTouch=at;
        if(this.zone==='head')this.headTouch=at;
      }
    }
    const {u:touchX,v:touchY}=this.furTouch??{u:.50,v:.52};
    const {u:pressX,v:pressY}=this.headTouch??{u:touchX,v:touchY};
    const contactInk=this.contactForce;
    const surfaceZone=tapped?.zone??(this.contact?zone:this.feedbackZone);
    const pressure=this.action?0:contactInk*(coatPressure[surfaceZone]??0);
    const padLoad=this.contact&&!this.action&&(!this.stage.dataset.play||this.stage.dataset.praise==='true')&&coatZones.has(this.zone)&&this.zone!=='tail'
      ?this.contactForce*motion:0;
    const pads=palmVisible?this.contactPads(dt,padLoad,{anchorX,anchorY,contactY,scale:handScale,flatten:1-give*.035,
      cos:Math.cos(radians),sin:Math.sin(radians)}):this.fingertipPads(dt,this.pressed?padLoad:0);
    if(palmVisible&&this.handAlpha>.012)this.drawFingers?.(now,pads,this.handSize.width);
    const skinRate=padLoad>0?15:8;
    this.skinX=approach(this.skinX,this.dx*padLoad,skinRate);
    this.skinY=approach(this.skinY,this.dy*padLoad,skinRate);
    const targetNoseX=(this.target.x*this.width-b.x)/b.w-this.rig.touch.nose[0];
    this.noseLook=approach(this.noseLook,this.nearNose&&!this.action?clamp(targetNoseX*.17,-.021,.016):0,4.5);
    const lift=cue.nod*.052*(1-this.furPress*.76);
    this.cupLean=approach(this.cupLean,this.cupDirection,5);
    const lure=this.playTarget;
    const liftToward=lure?clamp((this.rig.touch.nose[1]-lure.v)*.10,-.024,.045):0;
    const turnToward=lure?clamp((lure.u-this.face.head[0])*.18,-.060,.075):0;
    this.headResponse=approach(this.headResponse,lift+liftToward+this.playSniff*.012,5.8);
    this.headTurn=approach(this.headTurn,cue.tilt*.060+this.noseLook+turnToward,5.2);
    this.relax=approach(this.relax,resting?1:0,3);
    const careEnd=this.action?propDuration[this.action.kind]:0;
    const careWeight=this.action?smooth(0,.21,this.action.time)*(1-smooth(careEnd-.30,careEnd,this.action.time)):0;
    const nuzzle=this.followTouch(dt,zone,cue,this.contactForce);
    const lids=this.expression(dt,cue,nuzzle,lookBack);
    this.sniffBreath=Math.max(cue.sniff,this.returnSniff*.70,this.playSniff,this.palmSniff);
    this.breathPhase+=dt*(1.35-this.relax*.22);
    const tailAge=this.motion.time-this.tapAt;
    const tailPerk=!this.action&&this.tapPart==='tail'
      ?smooth(0,.15,tailAge)*(1-smooth(.26,.74,tailAge))*(1-Math.max(this.tailCurl,this.tailStraight)):0;
    const searchStep=(this.searchStance?.step??0)*motion;
    const searchNudge=(this.searchStance?.nudge??0)*motion;
    const greeting=(this.searchStance?.greet??0)*motion;
    const catchAt=this.action?.kind==='ball'?this.action.origin:null;
    const [px,py,rx,ry]=this.rig.paws[this.playPaw];
    const pose={
      mouthClose:this.reduce.matches?0:feedingMouthClose(this.action?.kind,this.action?.time??0),
      mouthBlend:this.reduce.matches?0:feedingMouthBlend(this.action?.kind,this.action?.time??0),
      pads,skinX:this.skinX,skinY:this.skinY,tailPerk:tailPerk*motion,cheekLean:this.cheekLean*motion,
      earLocalA:this.earAngles[0]*motion,earLocalB:this.earAngles[1]*motion,
      listen:this.listen*motion,listenFar:this.listenFar*motion,
      palmShift:this.palmShift*motion,palmRise:this.palmRise*motion,
      shoulderShift:(this.shoulderShift+this.cupLean*.025)*motion+greeting*(this.searchStance?.toward??0)*.027,shoulderRise:(this.shoulderRise-this.exhale*.049)*motion,neckPitch:(this.neckPitch-this.exhale*.021+lookBack*.135)*motion,
      touchX,touchY,pressX,pressY,
      careWeight:careWeight*motion,ballReach:this.action?.kind==='ball',
      pawReachX:catchAt?clamp((catchAt.u-px)*1.9,-rx*.95,rx*.95):Math.min(.046,rx*.85),
      pawReachY:catchAt?clamp((catchAt.v-py)*1.8,-ry*.78,ry*1.12):-.018,
      headLift:(this.headResponse+this.returnSniff*.012)*motion-searchNudge*.045+greeting*.028,
      headTurn:this.headTurn*motion,
      breath:(Math.sin(this.breathPhase)*(.011+this.relax*.015)-this.exhale*.049)*motion,
      wag:Math.sin(this.tailPhase)*Math.max(this.wag,this.cupJoy*.82)*motion*(1-.8*Math.max(this.tailStraight,this.tailCurl)),
      stretch:cue.stretch*motion,
      earIndex:this.earIndex,
      ear:cue.ear*motion,
      earFold:cue.earFold*motion,
      sniff:Math.max(cue.sniff,this.palmSniff)*motion,
      paw:Math.max(cue.paw*motion,Math.abs(searchStep)*.6),
      pawA:Math.max(cue.pawA*motion,searchStep*.6),
      pawB:Math.max(cue.pawB*motion,-searchStep*.6),
      chin:cue.chin*motion,
      chest:cue.chest*motion,
      side:cue.side*motion,
      back:cue.back*motion,
      furPress:this.furPress*pile*motion,
      tailStraight:this.tailStraight*motion,
      tailCurl:this.tailCurl*motion
    };
    if(this.action?.kind==='meal'){
      const action=this.action,mouth=this.foodMouth(),at=this.deform(mouth.u,mouth.v,pose);
      const spot=action.origin,rim={u:spot.u,v:spot.v-.022};
      const chew=action.consumed&&!this.reduce.matches?.035*pose.mouthClose:0;
      const reach=(this.reduce.matches?1:smooth(.10,.62,action.time)*(1-smooth(2.22,2.72,action.time)))*(1-chew);
      const weight=Math.max(.12,this.mealHeadWeight(mouth.u,mouth.v));
      // Move only the neck and head to the stationary rim. No body translation.
      pose.mealReach={x:(rim.u-(at.x-b.x)/b.w)*reach/weight,y:(rim.v-(at.y-b.y)/b.h)*reach/weight,
        mouthV:mouth.v,nod:this.reduce.matches?0:reach*.13};
      const contact=this.deform(mouth.u,mouth.v,pose);
      const target=this.stageCoords(rim.u,rim.v);
      if(!action.consumed&&action.time>=.70&&Math.hypot(contact.x-target.x*this.width,contact.y-target.y*this.height)<Math.max(2,b.w*.008)){
        action.consumed=true;this.onFoodTaken?.(action);
      }
    }else if(this.action?.kind==='treat'&&!this.action.consumed&&this.action.time>=.94){
      this.action.consumed=true;this.onFoodTaken?.(this.action);
    }
    this.pose=pose;
    const coat=this.coatTrail.update(dt);
    const coatActive=this.coatTrail.active;
    if(this.stage.dataset.coatBrushed!==String(coatActive))this.stage.dataset.coatBrushed=String(coatActive);
    if(this.gl){
      const gl=this.gl;
      const head=this.headTransform(pose);
      for(let i=0,j=0;i<this.uv.length;i+=2,j+=3){
        const p=this.deform(this.uv[i],this.uv[i+1],pose,head);
        this.positions[j]=p.x/this.width*2-1;this.positions[j+1]=1-p.y/this.height*2;this.positions[j+2]=p.shade;
      }
      gl.clear(gl.COLOR_BUFFER_BIT);gl.useProgram(this.program);gl.bindBuffer(gl.ARRAY_BUFFER,this.positionBuffer);gl.bufferSubData(gl.ARRAY_BUFFER,0,this.positions);
      gl.uniform4f(this.uniforms.uTouch,touchX,touchY,pressX,pressY);
      const strandStep=Math.min(.85,b.w*.0018)*motion;
      gl.uniform2f(this.uniforms.uCoatStep,strandStep/b.w,strandStep/b.h);
      gl.uniform1f(this.uniforms.uContact,pressure);
      gl.uniform4f(this.uniforms.uExpression,lids[0]*motion,lids[1]*motion,this.gazeX*motion,this.gazeY*motion);
      gl.uniform1f(this.uniforms.uFurPress,this.furPress);
      gl.uniform1f(this.uniforms.uMouthClose,this.mouthPatch?pose.mouthBlend:0);
      if(coatActive||this.coatOnGPU){
        gl.bindBuffer(gl.ARRAY_BUFFER,this.coatBuffer);gl.bufferSubData(gl.ARRAY_BUFFER,0,coat);
        this.coatOnGPU=coatActive;
      }
      gl.drawElements(gl.TRIANGLES,this.indexCount,gl.UNSIGNED_SHORT,0);
    }else{
      const ctx=this.ctx,dpr=this.canvas.width/this.width;ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,this.width,this.height);
      const texture=this.canvasEyes?.update(lids.map(lid=>lid*motion),this.gazeX*motion,this.gazeY*motion,pose.mouthBlend)??this.image;
      this.drawCanvasPose(ctx,pose,dpr,coatActive?this.coatTrail.tint(texture):texture);
      if(pads||pressure>.012||this.furPress>.012)this.drawContactShadow(ctx,touchX,touchY,pressure,pressX,pressY);
    }
    this.stage.dataset.contact=String(this.contact);this.stage.dataset.wagging=String(this.wag>.1);
    this.stage.dataset.reaction=this.action?.kind??(this.motion.time-this.bowlSoundAt<1.05?'hear-bowl':resting?'rest':this.zone);
    if(this.contact||tapped){this.feedbackZone=zone;this.feedbackPaw=pawIndex;this.feedbackTime=.68;}
    else if(motion&&this.exhale>.18)this.feedbackTime=.14;
    else this.feedbackTime=Math.max(0,this.feedbackTime-dt);
    const feedback=this.feedbackTime>0&&!this.action?this.feedbackZone:'idle';
    if(this.stage.dataset.touchZone!==feedback)this.stage.dataset.touchZone=feedback;
    const pawFeedback=feedback==='paw'?String(this.feedbackPaw+1):'';
    if(this.stage.dataset.touchPaw!==pawFeedback)this.stage.dataset.touchPaw=pawFeedback;
    const localFeedback=feedback==='idle'?'idle':this.strokeTime>0&&coatActive?'brush':contactInk>.10?'touch':'idle';
    const behavior=this.action?cue.behavior
      :motion&&this.offeredHand?.met!=null&&this.offeredHand.age-this.offeredHand.met<.65?'sniff-palm'
      :motion&&this.offeredHand?.age>.18&&this.offeredHand.met===null?'offer-hand'
      :motion&&this.returnTarget&&this.returnSniff>.28?'seek-hand'
      :motion&&feedback==='cheek'&&Math.abs(this.cheekLean)>.26?'cheek-lean'
      :motion&&lookBack>.37&&(feedback==='side'||feedback==='back')?'look-back'
      :motion&&this.exhale>.18&&(feedback==='chest'||feedback==='back')?'exhale'
      :motion&&feedback===this.nuzzleZone&&nuzzle>.42?'nuzzle'
      :motion&&headContact&&cue.blink>.60?'head-soften'
      :feedback==='head'&&this.furPress>.15?'fur-press'
      :!motion?localFeedback
      :feedback==='tail'&&pose.tailCurl>.16&&pose.tailCurl>pose.tailStraight?'tail-curl'
      :feedback==='tail'&&pose.tailStraight>.15&&tailDirection>.055?'tail-straight'
      :feedback==='ear'&&pose.earFold>.25&&Math.abs(pose.ear)<.12?'ear-fold'
      :(!this.gl&&cue.behavior==='blink')||cue.behavior==='watch'||cue.behavior==='idle'?localFeedback:cue.behavior;
    if(this.stage.dataset.behavior!==behavior)this.stage.dataset.behavior=behavior;
  }
  drawCanvasPose(ctx,pose,dpr,texture){
    const activity=Math.abs(pose.palmShift)+Math.abs(pose.palmRise)+Math.abs(pose.shoulderShift)+Math.abs(pose.shoulderRise)+Math.abs(pose.neckPitch)
      +Math.abs(pose.headLift)+Math.abs(pose.headTurn)+Math.abs(pose.ear)+pose.earFold+Math.abs(pose.earLocalA)+Math.abs(pose.earLocalB)+pose.listen+pose.listenFar+pose.chin
      +pose.sniff+pose.paw+pose.stretch+pose.side+pose.chest
      +(pose.mouthClose??0)+(pose.mealReach?1:0)+Math.abs(pose.wag)+pose.tailStraight+pose.tailCurl+Math.abs(pose.cheekLean);
    // Use the same rig at rest and under the finger. Switching to column
    // strips at release used to change the shape of the face and ribcage.
    if(activity<.0005&&Math.abs(pose.tailPerk)<.0005&&!pose.breath&&this.thickness===1){
      const b=this.bounds;
      ctx.drawImage(texture,b.x,b.y,b.w,b.h);return;
    }
    // Each patch follows the same joints used for picking and WebGL. One
    // device pixel of overlap keeps adjacent patch edges joined on rotation.
    const cols=canvasCols,rows=canvasRows,stride=cols+1,sw=this.image.width/cols,sh=this.image.height/rows;
    const points=this.canvasMesh??=new Array(stride*(rows+1));
    const head=this.headTransform(pose);
    for(let y=0;y<=rows;y++)for(let x=0;x<=cols;x++)
      points[y*stride+x]=this.deform(x/cols,y/rows,pose,head);
    for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
      if(!this.canvasTiles[y*cols+x])continue;
      const index=y*stride+x,a=points[index],b=points[index+1],c=points[index+stride],d=points[index+stride+1];
      const ax=(b.x-a.x+d.x-c.x)/2,ay=(b.y-a.y+d.y-c.y)/2;
      const bx=(c.x-a.x+d.x-b.x)/2,by=(c.y-a.y+d.y-b.y)/2;
      const left=(a.x+b.x+c.x+d.x)/4-(ax+bx)/2,top=(a.y+b.y+c.y+d.y)/4-(ay+by)/2;
      ctx.setTransform(ax*dpr,ay*dpr,bx*dpr,by*dpr,left*dpr,top*dpr);
      const overlapX=x+1<cols?Math.min(.12,1/(Math.hypot(ax,ay)*dpr)):0;
      const overlapY=y+1<rows?Math.min(.12,1/(Math.hypot(bx,by)*dpr)):0;
      ctx.drawImage(texture,x*sw,y*sh,sw*(1+overlapX),sh*(1+overlapY),0,0,1+overlapX,1+overlapY);
    }
    ctx.setTransform(dpr,0,0,dpr,0,0);
  }
  drawContactShadow(ctx,touchX,touchY,pressure,pressX,pressY){
    ctx.save();
    ctx.globalCompositeOperation='source-atop';
    const shadows=[[touchX,touchY,pressure*.075,.045],[pressX,pressY,this.furPress*.04,.043]];
    for(const pad of this.pose.pads??[])shadows.push([pad.u,pad.v,pad.load*.075,pad.radius]);
    for(const [u,v,strength,size] of shadows){
      if(strength<.01)continue;
      const {x,y}=this.deform(u,v,this.pose),radius=this.bounds.w*size;
      const shadow=ctx.createRadialGradient(x,y,0,x,y,radius);
      shadow.addColorStop(0,`rgba(38,26,20,${strength})`);
      shadow.addColorStop(1,'rgba(38,26,20,0)');
      ctx.fillStyle=shadow;
      ctx.fillRect(x-radius,y-radius,radius*2,radius*2);
    }
    ctx.restore();
  }
  destroy(){this.drawFingers?.dispose?.();this.observer.disconnect();this.densityQuery?.removeEventListener?.('change',this.watchDensity);if(this.gl){const gl=this.gl;gl.deleteTexture(this.texture);gl.deleteTexture(this.mouthTexture);gl.deleteProgram(this.program);for(const b of [this.positionBuffer,this.uvBuffer,this.coatBuffer,this.indexBuffer])gl.deleteBuffer(b);}}
}
