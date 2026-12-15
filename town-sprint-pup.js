/* Original Tail Town runner. Integer pixel clusters; feet anchored at x,y.
 * phase is travel cycles, so pausing travel also pauses the gallop. */
const COATS = {
  hana:  { o:'#493e43', d:'#596173', s:'#8892a6', m:'#c3cfda', l:'#f3ede1', h:'#fffdf2', w:'#dfd1c5', e:'#322632', n:'#3b2e31', a:'#d34231', b:'#ff8360', c:'#92343a' },
  puff:  { o:'#715344', d:'#a77652', s:'#c89262', m:'#e3b67d', l:'#f3d9aa', h:'#fff0cc', w:'#e4c397', e:'#493b38', n:'#614538', a:'#548b9c', b:'#92c4c6', c:'#3c627f' },
  corgi: { o:'#71503e', d:'#ac6b3f', s:'#d18e4e', m:'#edb56b', l:'#f7dfb0', h:'#fff2d1', w:'#e4c995', e:'#443337', n:'#573c37', a:'#758851', b:'#b7c779', c:'#52623d' },
  bear:  { o:'#494047', d:'#4e4b54', s:'#696573', m:'#89818a', l:'#f1e4ce', h:'#fff4dd', w:'#cdbdaa', e:'#302d35', n:'#44333a', a:'#c3854d', b:'#efb46f', c:'#8c573f' },
};

const FLUFF_HEAD = [
  '........oo...oo........',
  '.....ooohhooohhoo......',
  '...oohhhhhhhhhhhhoo....',
  '..ohhhhhhhhhhhhhhhho...',
  '.ohhhhhhhhhhhhhhllhho..',
  'ohhhhhhhhhhhhhllllllho.',
  'ohhhhhhhhhhhhlllllllho.',
  '.ohhhhhhhlhhlllllllllo',
  'ohhhhhhllllllllllllllo',
  'ohhhhhlllllllllllllllo',
  '.ollllllllllllllllllo.',
  '.ollllllllllllllllllo.',
  '..ollllllllllllllllo..',
  '...ollhlllllllhlllo...',
  '....owllllllllwwo....',
  '.....oowwwwwwwoo.....',
  '.......ooooooo.......',
];
const ROUND_HEAD = [
  '......ooooooo......',
  '....oomhhhhmmoo....',
  '..oomhhhhhhhmmmoo..',
  '.omhhhhhhhhhhmmmmo.',
  'omhhhhhhhhhhmmmmmmo',
  'omhhhhhhhhhmmmmmsmo',
  'omhhhhhhhhmmmmmsmmo',
  'ommmmmmmmmmmmmsssmo',
  '.ommmmmmmmmmmsssmo.',
  '.olllllllllllllllo.',
  '.olhhhlllllllllllo.',
  '..olhhllllllllllo..',
  '...olllllllllllo...',
  '....owwwwwwwo.....',
  '......oooooo.......',
];
const CORGI_HEAD = [
  '.....ooooooooo.....',
  '...oomhhhhhhmmoo...',
  '..omhhhhhhhhmmmoo..',
  '.omhhhhhhhhmmmmmmo.',
  'omhhhhhhllhmmmmmmo.',
  'ommmmmmllllmmmmmmo.',
  'ommmmmmlllllmmmmmo.',
  '.ommmmlllllllmmmo..',
  '.ollllllllllllllo..',
  '..olhhlllllllllo...',
  '...ollllllllllo....',
  '....owwwwwwwo.....',
  '......oooooo.......',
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
// Match the village's woolly lobes and pointed corgi ears, with motion in placement.
const EAR = ['..ooo..','.ohhlo.','ohhlllo','olllllo','ollllwo','ollllwo','olhlwwo','.olwwo.','..ooo..'];
const POINTED_EAR = ['..o....','.omo...','.omhmo.','omhhmmo','omhssmo','ommsmmo','.ommmo.','..ooo..'];
const TAIL = ['..ooo..','.ohhlo.','.ollwo.','..olwo.','..olwo.','.olwwo.','ollwo..','owwo...','ooo....'];
function shade(c,a){return '#'+[1,3,5].map(i=>{const n=parseInt(c.slice(i,i+2),16);return Math.round(n+(a>0?255-n:n)*a).toString(16).padStart(2,'0');}).join('');}
const validColor=c=>typeof c==='string'&&/^#[0-9a-f]{6}$/i.test(c);
export function drawRunner(g,x,y,{pet,scarf,phase=0,turn=0,speed=0,mode='ready',reduced=false}={}) {
  const breed=Object.hasOwn(COATS,typeof pet==='string'?pet:pet?.breed)?(typeof pet==='string'?pet:pet.breed):'hana';
  let p={...COATS[breed]};
  const cloth=COATS[scarf]; if(cloth) Object.assign(p,{a:cloth.a,b:cloth.b,c:cloth.c});
  const custom=Array.isArray(pet?.colors)&&pet.colors.length>=3&&pet.colors.every(validColor);
  if(custom){
    const [base,ear,chest]=pet.colors;
    Object.assign(p,{m:base,l:shade(base,.1),h:shade(base,.22),s:shade(base,-.15),d:shade(base,-.3),o:shade(ear,-.51),w:shade(chest,-.15),e:'#20181b',n:'#291b1c',chest});
  }
  p.r='#d58072';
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
  g.fillStyle='#1d41394d';
  const sw=air>.6?22:28;
  g.fillRect(x-sw/2,y-3,sw,4);g.fillRect(x-sw/2+4,y-4,sw-8,1);g.fillRect(x-sw/2+3,y+1,sw-6,1);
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
    const fx=side<0?-11:5, fy=-7+Math.min(2,reach);
    // Rounded haunches, a tucked hock, then the short foreshortened foot.
    stamp(['..oooo..','.ommmmo.','ommhmmmo','ommmmwmo','ollllwwo','.olllwo.','..olwo..'],fx-1,-18);
    const hock=side<0?fx+2:fx;
    rect(hock-1,-14,6,fy+16,'o');rect(hock,-14,4,fy+16,'l');
    rect(hock+2,-14,2,fy+15,'w');rect(hock,-13,3,3,'m');
    stamp(['.oooooo.','ollllllo','ohllllwo','olllllwo','.owwwwo.','..oooo..'],fx-1,fy);
    if(moving&&stride>.05){
      // Lifted soles: two toe beans and the larger central pad.
      rect(fx+1,fy+1,1,1,'r');rect(fx+4,fy+1,1,1,'r');rect(fx+2,fy+2,2,2,'r');
    }else{rect(fx+1,fy+3,1,1,'w');rect(fx+4,fy+3,1,1,'w');}
  }
  stamp(RUMP,-11,-28,breed==='hana'?{...p,m:p.s,h:p.m,s:p.d}:breed==='bear'?{...p,m:p.d,h:p.s,s:p.o}:p);
  if(breed==='bear'){rect(-4,-27,8,7,'l');rect(-3,-27,5,6,'h');}
  if(breed==='corgi')rect(-6,-19,12,3,'l');
  // Back-of-neck collar, folded knot and two separately waving scarf ends.
  rect(-10,-32,21,6,'c');rect(-10,-32,20,3,'a');rect(-8,-32,15,1,'b');
  const wave=reduced?0:Math.round(Math.sin(t+1)*2);
  for(let i=0;i<8;i++){
    const sx=9+i, sy=-29+Math.floor(i*.65)+Math.round(Math.sin(t+i*.6)*(moving?2:0));
    rect(sx,sy,2,4,'c');rect(sx,sy,2,2,'a');if(i<5)rect(sx,sy,1,1,'b');
  }
  stamp(['.aaaa.','abbbaa','aabbaa','.aaaa.','..aa..'],7,-31+wave);
  // The head moves toward the steering direction, ears lag behind each bound.
  const hx=lean?Math.sign(lean):0, hy=-46+(mode==='bump'?2:0);
  const flap=moving?Math.round(Math.sin(t+1.1)*3):0;
  const ears=custom?{...p,m:pet.colors[1],l:pet.colors[1],h:shade(pet.colors[1],.2),w:shade(pet.colors[1],-.23)}:
    breed==='hana'?{...p,h:p.m,l:p.s,w:p.d}:breed==='bear'?{...p,h:p.s,l:p.d,w:p.o}:
    breed==='puff'?{...p,h:p.m,l:p.s,w:p.d}:p;
  const headY=hy+(breed==='corgi'?3:0);
  if(breed==='corgi'){
    stamp(POINTED_EAR,-9+hx,hy-1+Math.round(flap/3),ears);
    stamp(POINTED_EAR,3+hx,hy-1-Math.round(flap/3),ears);
    rect(-7+hx,hy+2+Math.round(flap/3),1,2,'#d19a7b');
    rect(5+hx,hy+2-Math.round(flap/3),1,2,'#d19a7b');
  }
  const head=breed==='hana'?FLUFF_HEAD:breed==='corgi'?CORGI_HEAD:ROUND_HEAD;
  stamp(head,(breed==='hana'?-11:-9)+hx,headY,breed==='hana'?p:{...p,h:p.m,l:p.m,w:p.s});
  if(breed!=='corgi'){
    stamp(EAR,-14+hx,hy+4+flap,ears);stamp(EAR,7+hx,hy+4-flap,ears);
    if(breed==='puff'){
      rect(-13+hx,hy+6+flap,1,1,'m');rect(-11+hx,hy+9+flap,1,1,'m');
      rect(8+hx,hy+6-flap,1,1,'m');rect(10+hx,hy+9-flap,1,1,'m');
    }
  }
  // The familiar village curl grows from the rump; corgis keep their bobtail.
  const wag=reduced?0:Math.round(Math.sin(t+.6)*2);
  if(breed==='corgi')stamp(['.ooo.','ohllo','olwwo','.oo..'],wag,-22+(moving?Math.round(stride):0));
  else stamp(TAIL,-1+wag,-28+(moving?Math.round(stride):0));
  if(mode==='end'){
    // A three-quarter happy glance reveals the same muzzle and custom blaze.
    const face={...p,h:breed==='bear'?p.s:p.h,l:breed==='bear'?p.d:p.l};
    stamp(['..oooooo..','.olhhhhlo.','olhhhhhhlo','olhhhhhhlo','olhhhhhllo','.ollllllo.','..ollllo..','...orro...','....oo....'],4+hx,headY+5,face);
    const cheek=custom?p.chest:'h';
    rect(9+hx,headY+10,5,3,cheek);rect(10+hx,headY+9,3,3,cheek);
    if(custom&&pet.blaze){rect(10+hx,headY+6,2,4,cheek);rect(9+hx,headY+8,3,2,cheek);}
    rect(7+hx,headY+9,3,1,'e');rect(8+hx,headY+8,1,1,'e');
    rect(13+hx,headY+10,2,2,'n');rect(12+hx,headY+13,2,1,'o');
    rect(12+hx,headY+14,1,1,'r');
  }
  if(pet?.crown) stamp(['g...g...g','gg.ggg.gg','ggggggggg','oggrgrggo','ogggggggo','ooooooooo'],-4+hx,hy-5,{g:'#ffca41',r:'#ed653e',o:'#82422e'});
  g.fillStyle=old;
}
