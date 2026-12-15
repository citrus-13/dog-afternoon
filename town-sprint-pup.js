/* Original Tail Town runner. Integer pixel clusters; feet anchored at x,y.
 * phase is travel cycles, so pausing travel also pauses the gallop. */
const COATS = {
  hana:{o:'#493e43',d:'#596173',s:'#8892a6',m:'#c3cfda',l:'#f3ede1',h:'#fffdf2',w:'#dfd1c5',a:'#d34231',b:'#ff8360',c:'#92343a'},
  puff:{o:'#715344',d:'#a77652',s:'#c89262',m:'#e3b67d',l:'#f3d9aa',h:'#fff0cc',w:'#e4c397',a:'#548b9c',b:'#92c4c6',c:'#3c627f'},
  corgi:{o:'#71503e',d:'#ac6b3f',s:'#d18e4e',m:'#edb56b',l:'#f7dfb0',h:'#fff2d1',w:'#e4c995',a:'#758851',b:'#b7c779',c:'#52623d'},
  bear:{o:'#494047',d:'#4e4b54',s:'#696573',m:'#89818a',l:'#f1e4ce',h:'#fff4dd',w:'#cdbdaa',a:'#c3854d',b:'#efb46f',c:'#8c573f'}
};
const HEAD = [
 '.......oo...oo........',
 '.....oohhooohhoo......',
 '...oohhhhhhhhhhhhoo...',
 '..ohhhhhhhhhhhhhhhho..',
 '.ohhhhhhhhhhhhhhhllho.',
 'ohhhhhhhhhhhhhhhllllho',
 'ohhhhhhhhhhhhhhlllllho',
 '.ohhhhhhhhhhhlllllllo.',
 'ohhhhhhhhhhhllllllllho',
 'ohhhhhhhhhlllllllllllo',
 '.ohhhhhhllllllllllllo.',
 '.ollllllllllllllllllo.',
 '..ollllllllllllllllo..',
 '...owllllllllllllwo...',
 '....oowwwwwwwwwoo.....',
 '......ooooooooo.......'
];
const RUMP = [
 '.......oooooooo.......',
 '.....oommmmmmmmoo.....',
 '...oommmmmmmmmmmmoo...',
 '..omhhmmmmmmmmmmmsmo..',
 '.omhhmmmmmmmmmmmmssmo.',
 '.ommmmmmmmmmmmmmmssmo.',
 'ommmmmmmmmmmmmmmmsssmo',
 'ommmmmmmmmmmmmmmmsssmo',
 'ommmmmmmmmmmmmmmssssmo',
 '.ommmmmmmmmmmmssssso.',
 '.olllmmmmmmmssswwllo.',
 '..olllllllwwwlllllo..',
 '...owllllllllllwo...',
 '.....oowwwwwwoo.....',
 '.......oooooo.......'
];
const EAR = ['..oooo..','.ommmmo.','ommhmmmo','ommmmsmo','ommmmss o','ommmmss o','.ommsso.','..osso..','...oo...'].map(r=>r.replaceAll(' ',''));
const TAIL = ['...oo..oo...','..ohhoohho..','.ohhhhhhllo.','ohhhhhhhlllo','ohhhoolllwwo','.ollo.ollwo.','..oo..ollwo.','.....olllwo.','....ohllwo..','....ollwo...','.....ooo....'];
function shade(c,a){return '#'+[1,3,5].map(i=>{const n=parseInt(c.slice(i,i+2),16);return Math.round(n+(a>0?255-n:n)*a).toString(16).padStart(2,'0');}).join('');}
const validColor=c=>typeof c==='string'&&/^#[0-9a-f]{6}$/i.test(c);
export function drawRunner(g,x,y,{pet,scarf,phase=0,turn=0,speed=0,mode='ready',reduced=false}={}) {
  const breed=Object.hasOwn(COATS,typeof pet==='string'?pet:pet?.breed)?(typeof pet==='string'?pet:pet.breed):'hana';
  let p={...COATS[breed]};
  const cloth=COATS[scarf]; if(cloth) Object.assign(p,{a:cloth.a,b:cloth.b,c:cloth.c});
  if(pet?.colors?.length>=3&&pet.colors.every(validColor)){
    const [base,ear,chest]=pet.colors;
    Object.assign(p,{m:base,l:shade(base,.1),h:shade(base,.22),s:shade(base,-.15),d:shade(base,-.3),o:shade(ear,-.51),w:shade(chest,-.15)});
  }
  p.r='#d58072'; p.e='#302632';
  const old=g.fillStyle;
  x=Math.round(x); y=Math.round(y);
  const t=(Number.isFinite(phase)?phase:0)*Math.PI*2;
  const velocity=Math.max(0,Math.min(1,Number.isFinite(speed)?speed:0));
  const moving=mode==='run'&&!reduced;
  const stride=moving?Math.sin(t):0;
  const air=moving?Math.max(0,Math.sin(t-.5)):0;
  const lean=Math.round(Math.max(-1,Math.min(1,Number.isFinite(turn)?turn:0))*3);
  const bob=moving?-Math.round(air*(2+velocity*2)):mode==='bump'?3:0;
  const ox=x+lean, oy=y+bob;
  function rect(dx,dy,w,h,c){g.fillStyle=p[c]||c;g.fillRect(ox+Math.round(dx),oy+Math.round(dy),w,h);}
  function stamp(rows,dx,dy,colors=p){rows.forEach((row,j)=>{for(let i=0;i<row.length;i++){if(row[i]!=='.'){g.fillStyle=colors[row[i]]||p[row[i]];g.fillRect(ox+Math.round(dx)+i,oy+Math.round(dy)+j,1,1);}}});}
  // Stepped contact shadow stays on the road while the dog springs above it.
  g.fillStyle='#aa977b';
  const sw=air>.6?22:28;
  g.fillRect(x-sw/2,y-2,sw,3);g.fillRect(x-sw/2+3,y-3,sw-6,5);
  // Forefeet peek out beyond the narrow shoulders, reaching up the road.
  for(const side of [-1,1]){
    const reach=moving?Math.round(Math.cos(t+side*.4)*3):0;
    const fx=side<0?-13:8;
    rect(fx,-25+reach,5,7,'o');rect(fx+1,-24+reach,3,5,'s');
    stamp(['.oooo.','ollllo','ohllwo','.oooo.'],fx-1,-27+reach);
  }
  // Paired hind legs extend behind on the power stroke and fold underneath.
  for(const side of [-1,1]){
    const reach=moving?Math.round(stride*4+side*Math.cos(t)*1.5):0;
    const fx=side<0?-11:5, fy=-9+reach;
    // Rounded haunches, a tucked hock, then the short foreshortened foot.
    stamp(['..oooo..','.ommmmo.','ommhmmmo','ommmmwmo','ollllwwo','.olllwo.','..olwo..'],fx-1,-18);
    const hock=side<0?fx+2:fx;
    rect(hock,-12,4,Math.max(2,fy+14),'o');rect(hock+1,-12,2,Math.max(2,fy+13),'l');
    stamp(['.oooooo.','ollllllo','ohllllwo','olllllwo','.owwwwo.','..oooo..'],fx-1,fy);
    if(moving&&stride>.05){
      // Lifted soles: two toe beans and the larger central pad.
      rect(fx+1,fy+1,1,1,'r');rect(fx+4,fy+1,1,1,'r');rect(fx+2,fy+2,2,2,'r');
    }else{rect(fx+1,fy+3,1,1,'w');rect(fx+4,fy+3,1,1,'w');}
  }
  stamp(RUMP,-11,-29,breed==='hana'?{...p,m:p.s,h:p.m,s:p.d}:breed==='bear'?{...p,m:p.d,h:p.s,s:p.o}:p);
  // Back-of-neck collar, folded knot and two separately waving scarf ends.
  rect(-10,-32,21,5,'c');rect(-10,-32,20,2,'a');rect(-8,-32,15,1,'b');
  const wave=reduced?0:Math.round(Math.sin(t+1)*2);
  for(let i=0;i<8;i++){
    const sx=9+i, sy=-29+Math.floor(i*.65)+Math.round(Math.sin(t+i*.6)*(moving?2:0));
    rect(sx,sy,2,4,'c');rect(sx,sy,2,2,'a');if(i<5)rect(sx,sy,1,1,'b');
  }
  stamp(['.aaaa.','abbbaa','aabbaa','.aaaa.','..aa..'],7,-31+wave);
  // The head moves toward the steering direction, ears lag behind each bound.
  const hx=lean?Math.sign(lean):0, hy=-46+(mode==='bump'?2:0);
  const flap=moving?Math.round(Math.sin(t+1.1)*3):0;
  const ears=pet?.colors?.every(validColor)?{...p,m:pet.colors[1],h:shade(pet.colors[1],.2),s:shade(pet.colors[1],-.23)}:breed==='hana'?{...p,m:p.s,h:p.m,s:p.d}:p;
  if(breed==='corgi'){
    const point=['..oo...','.ommo..','omhmmo.','omhhmmo','ommssmo','.ommmo.','..ooo..'];
    stamp(point,-12+hx,hy-3,ears);stamp(point,5+hx,hy-3,ears);
  }
  stamp(HEAD,-11+hx,hy,breed==='hana'?p:{...p,h:p.m,l:p.m,w:p.s});
  if(breed!=='corgi'){
    stamp(EAR,-17+hx,hy+4+flap,ears);stamp(EAR,9+hx,hy+4-flap,ears);
    rect(-15+hx,hy+6+flap,2,2,'m');rect(11+hx,hy+6-flap,2,2,'m');
  }
  // Soft curled plume sits on the rump, in front of the far shoulders.
  stamp(TAIL,-6+(reduced?0:Math.round(Math.sin(t+.6)*2)),-26+(moving?Math.round(stride):0),breed==='hana'?p:{...p,h:p.l,l:p.l});
  if(mode==='end'){
    // Joyful over-the-shoulder glance, with one cheek outside the silhouette.
    stamp(['..oooooo..','.olhhhhlo.','olhhhhhhlo','olhhehhhlo','olhhhhhllo','.olhhhnno.','..ollllo..','...orro...','....oo....'],4+hx,hy+6);
    rect(8+hx,hy+10,3,1,'e');rect(9+hx,hy+9,1,1,'e');
  }
  if(pet?.crown) stamp(['g...g...g','gg.ggg.gg','ggggggggg','oggrgrggo','ogggggggo','ooooooooo'],-4+hx,hy-5,{g:'#ffca41',r:'#ed653e',o:'#82422e'});
  g.fillStyle=old;
}
