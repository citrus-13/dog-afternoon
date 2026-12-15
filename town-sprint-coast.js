/** Hand-painted Tail Town coastal sprint. The shared road projection is 18/(18+z).
 * Pure Canvas2D; fixed 240x320 logical pixels, no actors, assets, DOM, or randomness.
 */
const round=Math.round;
function box(g,x,y,w,h,c){g.fillStyle=c;g.fillRect(round(x),round(y),Math.max(1,round(w)),Math.max(1,round(h)));}
function poly(g,p,c){g.fillStyle=c;g.beginPath();p.forEach(([x,y],i)=>i?g.lineTo(round(x),round(y)):g.moveTo(round(x),round(y)));g.closePath();g.fill();}
function cloud(g,x,y,k=1){
  box(g,x+5*k,y,19*k,3*k,'#ffe9c1');box(g,x,y+3*k,33*k,5*k,'#fff0cf');
  box(g,x-4*k,y+6*k,42*k,3*k,'#fff0cf');box(g,x+2*k,y+9*k,30*k,2*k,'#efcda5');
  box(g,x+11*k,y-2*k,9*k,3*k,'#fff4d8');
}
function gull(g,x,y,k){box(g,x,y,2,1,'#78978f');box(g,x-3,y-k,3,1,'#78978f');box(g,x+2,y-k,3,1,'#78978f');}
function lighthouse(g,x,y){
  poly(g,[[x-24,y+4],[x-17,y-5],[x+13,y-8],[x+28,y+4]],'#8f9980');
  box(g,x-20,y+3,41,3,'#c7b58d');box(g,x-13,y-3,28,5,'#a8b484');
  poly(g,[[x-5,y-39],[x+5,y-39],[x+8,y],[x-8,y]],'#fbe5ba');
  box(g,x-5,y-38,3,37,'#fff0cd');box(g,x+3,y-38,3,36,'#c4b998');
  poly(g,[[x-6,y-23],[x+6,y-23],[x+7,y-14],[x-7,y-14]],'#d98064');
  box(g,x-5,y-23,3,9,'#eea17a');box(g,x-2,y-9,4,9,'#628b8b');
  box(g,x-1,y-34,2,5,'#71999a');box(g,x-9,y-41,18,3,'#537b79');
  box(g,x-6,y-50,12,9,'#557e7b');box(g,x-4,y-49,8,7,'#ffd891');
  box(g,x-3,y-49,2,6,'#fff3c4');box(g,x+1,y-49,1,7,'#77958a');
  poly(g,[[x-8,y-50],[x,y-57],[x+8,y-50]],'#d77d60');box(g,x-1,y-60,2,5,'#638983');
  box(g,x-9,y-43,18,1,'#e1d7ab');for(let i=-8;i<9;i+=4)box(g,x+i,y-43,1,3,'#6e9187');
}
function house(g,x,y,s,roof){
  box(g,x-10*s,y-15*s,21*s,15*s,'#e5cbaa');box(g,x-9*s,y-14*s,13*s,14*s,'#ffdfae');
  poly(g,[[x-13*s,y-15*s],[x-6*s,y-24*s],[x+8*s,y-24*s],[x+14*s,y-15*s]],roof);
  box(g,x-7*s,y-24*s,15*s,2*s,'#f1b18b');box(g,x+5*s,y-27*s,3*s,7*s,'#dec29f');
  box(g,x-6*s,y-11*s,4*s,5*s,'#629998');box(g,x+3*s,y-11*s,4*s,5*s,'#629998');
  box(g,x-6*s,y-11*s,1*s,4*s,'#a1cbc0');box(g,x-1*s,y-5*s,4*s,5*s,'#9b8e79');
  box(g,x-8*s,y-4*s,6*s,2*s,'#a0ae75');box(g,x+5*s,y-3*s,5*s,3*s,'#8eaa76');
}
function tree(g,x,y,s){
  box(g,x-2*s,y-27*s,4*s,27*s,'#9b8d72');box(g,x-1*s,y-26*s,1*s,25*s,'#c0aa80');
  poly(g,[[x,y-23*s],[x-7*s,y-29*s],[x-6*s,y-31*s],[x+1*s,y-26*s]],'#9b8d72');
  box(g,x-15*s,y-37*s,28*s,9*s,'#6e9d7b');box(g,x-10*s,y-42*s,22*s,8*s,'#83af81');
  box(g,x-18*s,y-33*s,33*s,7*s,'#6e9d7b');box(g,x-14*s,y-36*s,12*s,4*s,'#a3bc85');
  box(g,x-7*s,y-42*s,14*s,3*s,'#b3c58c');box(g,x+7*s,y-34*s,9*s,5*s,'#5f9176');
}
function mod(v,n){return ((v%n)+n)%n;}
export function drawCoast(g,{distance=0,time=0,bend=0,shift=0,reduced=false}={}){
  const d=Number.isFinite(distance)?distance:0,t=Number.isFinite(time)?time:0;
  const b=Number.isFinite(bend)?bend:0,sh=Number.isFinite(shift)?shift:0;
  const center=s=>120+sh*s+b*(1-s)*(1-s);
  const project=z=>{const s=18/(18+z);return {s,y:84+180*s,x:center(s)};};
  g.save();g.imageSmoothingEnabled=false;
  box(g,0,0,240,320,'#eec7a0');
  box(g,0,0,240,21,'#efc39e');box(g,0,21,240,26,'#f5cda6');box(g,0,47,240,36,'#f9d9b1');
  // Square-edged summer sun and soft cream clouds.
  box(g,175,17,19,23,'#ffe7ae');box(g,172,21,25,15,'#ffe7ae');box(g,178,19,13,2,'#fff0c1');
  const drift=reduced?0:Math.sin(t*.035)*3;
  cloud(g,16+drift,26,1);cloud(g,92+drift*.5,15,.65);cloud(g,204+drift*.3,42,.8);
  gull(g,81+Math.sin(t*.2)*2,49,2);gull(g,93,43,1);gull(g,74,40,1);
  // Far hills, fishing village, and the turquoise bay.
  poly(g,[[0,78],[11,75],[23,77],[36,70],[48,71],[61,77],[79,73],[101,80],[147,82],[240,84],[240,108],[0,108]],'#a9bca1');
  box(g,0,84,240,236,'#5fbbb1');box(g,0,85,240,6,'#83c8ba');
  poly(g,[[0,99],[46,91],[68,90],[88,86],[113,85],[130,90],[82,103],[24,131],[0,139]],'#6bc7b9');
  poly(g,[[0,153],[44,125],[82,104],[112,90],[144,88],[124,135],[0,224]],'#8dd8c0');
  // Long shallow glints stay low contrast, changing only a few pixels over time.
  for(let i=0;i<38;i++){
    const y=92+mod(i*17,116),x=mod(i*37+(reduced?0:t*(1+i%3)*.65),118)-16;
    box(g,x,y,4+i%5*3,1,i%3?'#a2ddc7':'#d0e7ce');
  }
  lighthouse(g,35-b*.12,96);
  house(g,75-b*.1,88,.43,'#ce8469');house(g,89-b*.1,87,.3,'#b9836d');
  // Two tiny skiffs and a lateen sail beyond the seawall.
  poly(g,[[12,115],[27,115],[23,118],[16,118]],'#d78d69');box(g,13,114,13,1,'#fce4b8');
  box(g,19,100,1,15,'#8e9e87');poly(g,[[18,101],[18,112],[10,112]],'#fff0cc');
  poly(g,[[52,104],[64,104],[61,107],[55,107]],'#bd8164');box(g,53,103,10,1,'#eed5a9');
  // Terraced right-hand headland.
  poly(g,[[149,85],[169,73],[191,64],[218,67],[240,56],[240,320],[160,320],[122,98]],'#c5b88b');
  poly(g,[[155,86],[172,76],[192,68],[216,72],[240,62],[240,91],[202,98],[170,98]],'#a8b687');
  poly(g,[[166,101],[198,91],[240,88],[240,103],[205,108],[190,127]],'#dac59a');
  poly(g,[[201,128],[225,115],[240,115],[240,164],[220,161]],'#b9aa83');
  box(g,220,105,20,3,'#e7d0a3');box(g,211,113,16,2,'#a99d7b');
  house(g,185-b*.15,86,.75,'#cd896d');house(g,213-b*.18,80,.92,'#809f99');house(g,239-b*.2,91,1.05,'#d49472');
  // Sunlit limestone seams, rosemary tufts and flowers on the terraces.
  for(const [x,y,w] of [[225,95,13],[232,123,12],[215,132,9],[228,141,16],[238,169,9],[215,174,13],[229,184,17],[203,114,8]]){
    box(g,x,y,w,2,'#dfcca1');box(g,x+3,y+3,Math.max(3,w-6),1,'#ae9f7d');
  }
  for(const [x,y,s] of [[171,96,.4],[207,101,.7],[234,109,.8],[220,145,1],[238,191,1.2],[207,128,.6]]){
    box(g,x-4*s,y-2*s,9*s,3*s,'#8eaa79');box(g,x-2*s,y-5*s,5*s,5*s,'#9bb87f');
    box(g,x-3*s,y-6*s,2*s,2*s,'#f2d89b');box(g,x+3*s,y-4*s,2*s,2*s,'#e9b18a');
  }
  // Ground and road are painted in two-pixel raster bands, using the exact game projection.
  for(let y=84;y<320;y+=2){
    const s=(y-84)/180,x=center(s),w=102*s;
    const edge=7*s+1;
    box(g,x-w-edge,y,2*(w+edge),2,'#d6c6a2');
    box(g,x-w-2*s,y,2*(w+2*s),2,'#b3b0a0');
    box(g,x-w,y,2*w,2,'#a4aaa2');
    if(s>.03){
      const z=18/s-18,band=Math.floor((z+d)/5);
      if(band%2===0)box(g,x-w,y,2*w,2,'#a7ada5');
      for(const lane of [-1,1])if(mod(z+d,8)<3.8)box(g,x+lane*34*s-1.1*s,y,2.2*s,2,'#d5d4b8');
      box(g,x-w+3*s,y,1.5*s,2,'#d8d2b7');box(g,x+w-4.5*s,y,1.5*s,2,'#d8d2b7');
    }
  }
  // Weathering is sparse enough to keep all hazard silhouettes clear.
  for(let i=0;i<24;i++){
    const z=mod(i*8.1-d,130)-3,p=project(z),lane=((i*19)%53-26)/26;
    if(p.y<320){box(g,p.x+lane*89*p.s,p.y,2*p.s,Math.max(1,p.s),'#999f98');}
  }
  // Receding roadside furniture. Render far to near and derive every anchor from z.
  const things=[];
  for(let i=0;i<19;i++)things.push({z:mod(i*8-d,152)-4,i});
  things.sort((a,c)=>c.z-a.z);
  for(const {z,i} of things){
    const p=project(z),s=p.s,y=p.y;
    if(y>352)continue;
    const left=p.x-112*s,right=p.x+112*s;
    // Painted shadow falls out from its post and only softly grazes the shoulder.
    poly(g,[[right,y],[right-20*s,y+5*s],[right-18*s,y+7*s],[right+2*s,y+2*s]],'#969e92');
    for(const x of [left,right]){
      box(g,x-1.5*s,y-11*s,3*s,12*s,'#7f9990');box(g,x-1.5*s,y-11*s,2*s,10*s,'#e6d9b5');
      box(g,x-2*s,y-12*s,4*s,2*s,'#f5e1b8');
    }
    if(i%3===0){
      const tx=right+19*s;
      tree(g,tx,y-2*s,s);
      // A low-saturation, hand-painted canopy shadow across the roadside.
      poly(g,[[tx,y],[tx-31*s,y+3*s],[tx-39*s,y+8*s],[tx-12*s,y+7*s]],'#939f91');
    }
    if(i%4===1){
      const fx=left-8*s;
      box(g,fx,y-39*s,1.6*s,39*s,'#80988d');box(g,fx,y-40*s,2*s,2*s,'#f8e0b2');
      const wave=reduced?0:Math.sin(t*5+i)*2*s;
      poly(g,[[fx+1*s,y-38*s],[fx+13*s,y-36*s+wave],[fx+11*s,y-27*s+wave],[fx+1*s,y-29*s]],'#df9c77');
      box(g,fx+2*s,y-36*s,2*s,6*s,'#f1c493');
    }
  }
  // Continuous weathered guardrails, pixel-stepped along the same road edge.
  for(let y=88;y<320;y+=2){
    const s=(y-84)/180,x=center(s);
    for(const side of [-1,1]){
      const xx=x+side*112*s;
      box(g,xx-1*s,y-7*s,2.5*s,Math.max(1,2-s*.15),'#e2d5b3');
      box(g,xx-1*s,y-5.8*s,2.5*s,1,'#91a99b');
    }
  }
  g.restore();
}
