/* Original, hand-pixelled village dogs. Every mark is an integer rectangle.
 * Coordinates are the centre of the feet; the caller owns ground shadows.
 * No canvas, document, image, or other browser objects are created on import. */
const COATS = {
  hana:  { o:'#493e43', d:'#596173', s:'#8892a6', m:'#c3cfda', l:'#f3ede1', h:'#fffdf2', w:'#dfd1c5', e:'#322632', n:'#3b2e31', a:'#d34231', b:'#ff8360', c:'#92343a' },
  puff:  { o:'#715344', d:'#a77652', s:'#c89262', m:'#e3b67d', l:'#f3d9aa', h:'#fff0cc', w:'#e4c397', e:'#493b38', n:'#614538', a:'#548b9c', b:'#92c4c6', c:'#3c627f' },
  corgi: { o:'#71503e', d:'#ac6b3f', s:'#d18e4e', m:'#edb56b', l:'#f7dfb0', h:'#fff2d1', w:'#e4c995', e:'#443337', n:'#573c37', a:'#758851', b:'#b7c779', c:'#52623d' },
  bear:  { o:'#494047', d:'#4e4b54', s:'#696573', m:'#89818a', l:'#f1e4ce', h:'#fff4dd', w:'#cdbdaa', e:'#302d35', n:'#44333a', a:'#c3854d', b:'#efb46f', c:'#8c573f' },
};

// Small, stepped clusters deliberately leave a one-pixel irregular wool edge.
const FRONT_BODY = [
  '.....ooooooo.....',
  '...oommmmmmm oo...',
  '..ommmmmmmmmmmo..',
  '.omhhmmmmmmmmmso.',
  'omhhmmmmmmmmmsso',
  'ommmmmmmmmmmssso',
  'ommmmmmmmmmsssso',
  '.ommmmmmmssssso.',
  '.olllmmmmmsswlo.',
  '..ollllllllwlo..',
  '...owwwwwwwo...',
  '....ooooooo....',
].map(r=>r.replaceAll(' ',''));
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
const SIDE_BODY = [
  '.....oooooooooo......',
  '...oommmmmmmmmmoo....',
  '..omhhmmmmmmmmmmsso..',
  '.omhhmmmmmmmmmmmssso.',
  'ommmmmmmmmmmmmmmsssso',
  'ommmmmmmmmmmmmmmsssso',
  'ommmmmmmmmmmmmmsssso.',
  '.olllmmmmmmmmmmssso..',
  '.olllllmmmmmmmwwlo...',
  '..owllllllllwwwlo...',
  '...oowwwwwwwwoo.....',
  '.....oooooooo.......',
];
const SIDE_HEAD = [
  '......oo..oo.........',
  '....oohhoohoo........',
  '..oohhhhhhhhhoo......',
  '.ohhhhhhhhhhhhho.....',
  'ohhhhhhhhhhhllllo....',
  'ohhhhhhhhhllllllo....',
  'ohhhhhhhllllllllo....',
  '.ohhhhhllllllllllo...',
  '.olllllllllllllllloo.',
  '.ollllllllllllllllllo',
  '..olllllllllllllllllo',
  '...olllllllllllllllo.',
  '....owllllllllwwwoo..',
  '.....oowwwwwwoo......',
  '.......oooooo........',
];

function painter(ctx, x, y, palette, flip = false) {
  return {
    colors:palette,ox:0,oy:0,
    rect(px,py,w,h,color) {
      ctx.fillStyle=palette[color] || color;
      ctx.fillRect(x+(flip?-px-w:px)+(flip?-this.ox:this.ox),y+py+this.oy,w,h);
    },
    stamp(rows,px,py,overrides) {
      const colors=overrides?{...palette,...overrides}:palette;
      rows.forEach((row,j)=>{
        for(let i=0;i<row.length;) {
          const c=row[i]; let end=i+1;
          while(end<row.length&&row[end]===c) end++;
          if(c!=='.'&&c!==' ') {
            ctx.fillStyle=colors[c];
            ctx.fillRect(x+(flip?-px-end:px+i)+(flip?-this.ox:this.ox),y+py+j+this.oy,end-i,1);
          }
          i=end;
        }
      });
    },
  };
}
function paw(p,x,y,back=false,tucked=false) {
  // Narrow upper legs overlap the belly. Feet never float as detached blocks.
  if(!tucked) {
    p.rect(x+1,y-4,4,5,'o');
    p.rect(x+2,y-4,2,5,back?'w':'l');
    if(!back) p.rect(x+2,y-3,1,3,'h');
  }
  p.stamp(['.oooo.','ollllo','olhhlo','olllwo','.oooo.'],x,y,
    back?{l:'#c8bfb4',h:'#e1d7c3'}:undefined);
  p.rect(x+2,y+3,1,1,'w');
}
function tail(p,breed,side,frame) {
  if(breed==='corgi') {
    p.stamp(['.ooo.','ohllo','olwwo','.oo..'],(side?-14:7)+(frame===0?-1:frame===2?1:0),side?-13:-17);
    return;
  }
  const lean=frame===0?-1:frame===2?1:0;
  const tx=side?-15:9;
  const ty=side?-22:-18;
  if(!side) {
    p.stamp(['..ooo..','.ohhlo.','.ollwo.','..olwo.','..olwo.','.olwwo.','ollwo..','owwo...','ooo....'],7+lean,ty);
    return;
  }
  p.stamp(['..oo...','.ohho..','ohhlo..','ollwo..','.olwwo.','..olwwo','...ooo.'],tx+lean,ty);
  p.rect(tx+2,ty+5,4,3,'o');
  p.rect(tx+2,ty+5,3,2,'l');
  if(frame===2) p.rect(tx,ty+1,2,2,'h');
}
function scarf(p,x,y,breed,side=false) {
  p.rect(x,y,side?9:15,3,'c');
  p.rect(x,y,side?8:14,1,'b');
  p.rect(x+1,y+1,side?7:13,1,'a');
  p.stamp(['.aa.','abba','aaba','.aa.','.aa.','..a.'],x+(side?2:10),y+2);
}
function ear(p,breed,x,y,right=false,flop=0) {
  if(breed==='corgi') {
    p.stamp(['..o....','.omo...','.omhmo.','omhhmmo','omhssmo','ommsmmo','.ommmo.','..ooo..'],x,y,p.colors.ears);
    p.rect(x+2,y+3,1,2,'#d19a7b');
  } else {
    const palette=p.colors.ears|| (breed==='hana'?{h:COATS.hana.m,l:COATS.hana.s,w:COATS.hana.d}:
      breed==='bear'?{h:COATS.bear.s,l:COATS.bear.d,w:COATS.bear.o}:
      {h:COATS.puff.m,l:COATS.puff.s,w:COATS.puff.d});
    p.stamp(['..ooo..','.ohhlo.','ohhlllo','olllllo','ollllwo','ollllwo','olhlwwo','.olwwo.','..ooo..'],x,y+flop,palette);
    if(breed==='puff') { p.rect(x+1,y+2+flop,1,1,'m');p.rect(x+3,y+5+flop,1,1,'m'); }
  }
}
function eye(p,x,y,closed,happy=false) {
  x+=p.look||0;
  if(closed||happy) {
    p.rect(x,y+1,3,1,'e');
    if(happy) p.rect(x+1,y,1,1,'e');
  } else {
    p.rect(x,y,3,3,'e');
    p.rect(x,y,1,1,'h');
    p.rect(x+2,y+2,1,1,'n');
  }
}
// The toy uses the room's red-orange palette, with a cream tennis seam.
function heldBall(p,x,y) {
  p.stamp(['..ooo..','.orrrro','orrhhrr','orhrrro','orrrrso','.orsso.','..ooo..'],x,y,
    {o:'#a94e45',r:'#dd7562',s:'#b9584b',h:'#fff0cc'});
}
function raisedPaw(p,left){
  const x=left?-15:6;
  p.rect(left?-10:5,-10,5,4,'o');
  p.rect(left?-10:5,-10,5,3,'l');
  p.stamp(['..oo.oo..','.ohhohho.','ohlhlhlho','olrlrlrlo','ohlllllho',
    'ollrrrllo','.olrrrlo.','.owlllwo.','..ooooo..'],x,-15,{r:'#d58072'});
}
function headGesture(p,pose,hy,side=false) {
  p.ox=Math.round(p.lean*(pose==='offer-ear'?3:pose.startsWith('pet-')||pose==='idle'?2:0));
  p.oy=0;
  p.head={x:p.ox+(side?2:-4),y:hy-(side?2:4)};
}
function gestureDepth(p,fallback=1) { return p.pressure===null?fallback:Math.round(p.pressure*3); }
function earMotion(p,time){
  if(p.pressure===null)return Math.floor(time*7)%2?-1:1;
  const side=p.lean<0?-1:1;
  return side*Math.round(p.pressure*(1.55+.6*Math.cos(time*8)));
}
function front(p,breed,dir,pose,time,phase) {
  const back=dir==='up', moving=pose==='walk', happy=pose==='happy',bow=pose==='bow',offering=pose==='offer-ear';
  const touch=pose.startsWith('pet-'),soft=pose==='pet-head'||pose==='pet-back';
  const beat=Math.floor(time*(happy?14:10))%4;
  const stride=moving?[0,1,0,-1][beat]:0;
  const bob=moving?(beat%2?1:0):pose==='idle'?Math.floor(time*1.4)%2:0;
  const dip=pose==='sniff'?3+(Math.floor(time*5)%2):pose==='dig'?2+(Math.floor(time*12)%2):bow?5:0;
  tail(p,breed,false,touch?pose==='pet-tail'?Math.floor(time*15)%3:pose==='pet-back'?Math.floor(time*9)%3:1:Math.floor(time*(happy||bow||pose==='paw'?15:6))%3);
  paw(p,-9,-5+stride,true); paw(p,4,-5-stride,true);
  const coat=p.colors;
  const saddle=breed==='hana'?{m:coat.s,h:coat.m,s:coat.d}:breed==='bear'?{m:coat.d,h:coat.s,s:coat.o}:undefined;
  const settle=pose==='pet-back'&&p.pressure!==null?Math.round(p.pressure*2):0;
  p.oy=settle;
  p.stamp(FRONT_BODY,-8,-16+bob,saddle);
  if(breed==='bear') {p.rect(-3,-16,6,9,'l');p.rect(-2,-17,4,8,'h');}
  if(breed==='corgi') {p.rect(-5,-13,10,5,'l');}
  p.oy=0;
  if(pose!=='paw'||p.lean>=0)paw(p,bow?-9:-7,-5-stride+(pose==='dig'?-beat%2:0));
  if(pose!=='paw'||p.lean<0)paw(p,bow?4:2,-5+stride+(pose==='dig'?(beat%2?-1:1):0));
  const hy=-29+bob+dip+(breed==='corgi'?1:0)+(pose==='pet-head'?gestureDepth(p):pose==='pet-back'?-gestureDepth(p):0);
  headGesture(p,pose,hy);
  const flop=pose==='pet-ear'?earMotion(p,time):offering?(p.lean<0?-2:2):moving?stride:happy?(beat%2?-1:0):0;
  if(breed==='corgi') {ear(p,breed,-9,hy+flop);ear(p,breed,3,hy-flop);}
  if(back) {
    // The white nape and saddle remain recognisable from behind.
    const rows=breed==='hana'?FLUFF_HEAD:breed==='corgi'?CORGI_HEAD:ROUND_HEAD;
    p.stamp(rows,breed==='hana'?-11:-9,hy+(breed==='corgi'?5:0),breed==='hana'?undefined:{l:coat.m,h:coat.m,w:coat.s});
    if(breed!=='corgi') {ear(p,breed,-13,hy+5,false,flop);ear(p,breed,7,hy+5,true,-flop);}
    scarf(p,-7,hy+15,breed);
    p.rect(-4,hy+8,2,1,breed==='hana'?'h':'m');
    p.ox=0;
    return;
  }
  scarf(p,-7,-12+bob+(bow?3:dip),breed);
  const headY=hy+(breed==='corgi'?5:0);
  p.stamp(breed==='hana'?FLUFF_HEAD:breed==='corgi'?CORGI_HEAD:ROUND_HEAD,breed==='hana'?-11:-9,headY,
    breed==='bear'?{h:coat.s,m:coat.d}:undefined);
  if(breed!=='corgi') {ear(p,breed,-13,hy+5,false,flop);ear(p,breed,7,hy+5,true,-flop);}
  if(breed==='bear') {
    p.rect(-2,hy+2,3,8,'l');p.rect(-1,hy+1,1,8,'h');
    p.rect(-6,hy+6,3,2,'a');p.rect(4,hy+6,3,2,'a');
  }
  const ey=hy+(breed==='corgi'?10:8);
  if(coat.ears){
    if(coat.blaze){
      p.rect(-1,headY+1,3,ey-headY+2,coat.chest);p.rect(-2,ey-2,5,4,coat.chest);
    }
    p.rect(-5,ey+2,11,4,coat.chest);
  }
  const blink=(time+(breed==='puff'?1.7:breed==='bear'?2.8:.3))%5.3>5.12;
  const wink=offering||pose==='pet-ear';
  eye(p,-5,ey,blink||soft||(wink&&p.lean<0),happy);eye(p,3,ey,blink||soft||(wink&&p.lean>=0),happy);
  p.rect(-7,ey+3,2,1,'#eaa18b');p.rect(5,ey+3,2,1,'#eaa18b');
  // Two cream cheek pillows sit below the eyes, with a triangular warm nose.
  p.rect(-5,ey+4,10,3,coat.chest||'h');p.rect(-3,ey+3,6,3,coat.chest||'h');
  p.rect(-2,ey+3,4,2,'n');p.rect(-1,ey+5,2,1,'n');
  p.rect(-1,ey+3,1,1,'s');
  p.rect(0,ey+6,1,1,'o');
  if(happy) {p.rect(-1,ey+7,3,2,'n');p.rect(0,ey+7,2,2,'#e9988b');}
  else {p.rect(-2,ey+7,2,1,'w');p.rect(1,ey+7,2,1,'w');}
  if(breed==='hana') {
    p.stamp(['..oo...','oohhoo.','hhhhhoo','hhhlhho','hhlhlhh','hlhlllh','lhlwlhl'], -4,hy-2);
    p.rect(-6,ey-2,3,1,'w');p.rect(3,ey-2,3,1,'w');
  }
  if(p.carrying)heldBall(p,-3,ey+6);
  p.ox=0;
  if(pose==='paw')raisedPaw(p,p.lean<0);
}
function side(p,breed,pose,time,phase) {
  const moving=pose==='walk', happy=pose==='happy',bow=pose==='bow',offering=pose==='offer-ear';
  const touch=pose.startsWith('pet-'),soft=pose==='pet-head'||pose==='pet-back';
  const beat=Math.floor(time*(happy?14:11))%4, stride=moving?[0,2,0,-2][beat]:0;
  const bob=moving?(beat%2?1:0):pose==='idle'?Math.floor(time*1.4)%2:0;
  const dip=pose==='sniff'?5+(Math.floor(time*5)%2):pose==='dig'?4+(Math.floor(time*12)%2):bow?7:0;
  tail(p,breed,true,touch?pose==='pet-tail'?Math.floor(time*15)%3:pose==='pet-back'?Math.floor(time*9)%3:1:Math.floor(time*(happy||bow||pose==='paw'?16:6))%3);
  paw(p,-10+stride,-5,true);paw(p,4-stride,-5,true);
  const coat=p.colors;
  const saddle=breed==='hana'?{m:coat.s,h:coat.m,s:coat.d}:breed==='bear'?{m:coat.d,h:coat.s,s:coat.o}:undefined;
  p.oy=pose==='pet-back'&&p.pressure!==null?Math.round(p.pressure*2):0;
  p.stamp(SIDE_BODY,-13,-19+bob,saddle);
  // Three directional tufts break the saddle into soft clumps of fur.
  p.rect(-10,-15+bob,2,1,'m');
  p.rect(-8,-14+bob,1,1,'m');
  p.rect(-4,-10+bob,3,1,breed==='hana'?'d':'s');
  p.rect(-3,-9+bob,1,1,breed==='hana'?'d':'s');
  if(breed==='bear') {p.rect(1,-13,5,5,'l');p.rect(-10,-9,4,2,'a');}
  p.oy=0;
  paw(p,-11-stride,-5);paw(p,(bow?10:pose==='paw'?9:5)+stride,pose==='paw'?-12:-5+(pose==='dig'?(beat%2?-2:0):0));
  const hy=-31+bob+dip+(breed==='corgi'?1:0)+(pose==='pet-head'?gestureDepth(p):pose==='pet-back'?-gestureDepth(p):0);
  headGesture(p,pose,hy,true);
  const flick=pose==='pet-ear'?earMotion(p,time):offering?(p.lean<0?-2:2):0;
  scarf(p,2,bow?Math.min(-9,hy+17):hy+17,breed,true);
  const colors=breed==='hana'?undefined:breed==='bear'?{h:coat.s,l:coat.d,w:coat.s}:
    {h:coat.m,l:coat.m,w:coat.s};
  if(breed==='corgi') ear(p,breed,0,hy-1+flick);
  p.stamp(SIDE_HEAD,-3,hy,colors);
  if(breed==='corgi') ear(p,breed,0,hy-1+flick);
  else ear(p,breed,-3,hy+5,false,moving?stride/2:flick);
  if(breed==='bear') {p.rect(9,hy+5,3,3,'a');p.rect(13,hy+6,2,4,'l');}
  p.stamp(['.hhhhhh.','hhhhhllo','hhlllllo','.lllllo.','..wwwo.'],9,hy+9,coat.ears?{h:coat.chest,l:coat.chest}:undefined);
  const blink=(time+(breed==='puff'?1.7:.3))%5.3>5.12;
  eye(p,9,hy+7,blink||soft||pose==='pet-ear'||offering,happy);
  p.rect(15,hy+9,3,2,'n');p.rect(16,hy+9,1,1,'s');
  p.rect(14,hy+12,3,1,'o');
  if(happy) {p.rect(14,hy+13,2,2,'#e9988b');}
  // Fluffy brow, chest fringe, and a tiny warm forepaw separation.
  p.rect(8,hy+5,3,1,breed==='hana'?'h':'m');
  if(p.carrying)heldBall(p,14,hy+11);
  p.ox=0;
  p.rect(6,-7,2,1,'h');
}
function asleep(p,breed,time) {
  const breathe=Math.floor(time*1.6)%2;
  p.stamp(SIDE_BODY,-14,-13-breathe);
  p.stamp(['..ooooo..','.olllllo.','olhhhhllo','olllllwwo','.owwwwwo.','..ooooo..'],-15,-7);
  p.stamp(breed==='hana'?FLUFF_HEAD:ROUND_HEAD,breed==='hana'?-4:0,-20-breathe,
    breed==='bear'?{h:COATS.bear.s,l:COATS.bear.d,w:COATS.bear.s}:undefined);
  ear(p,breed,-3,-14-breathe);
  if(breed==='corgi') ear(p,breed,8,-23-breathe);
  p.rect(7,-8-breathe,8,3,'l');p.rect(11,-9-breathe,3,2,'n');
  eye(p,6,-12-breathe,true);eye(p,14,-12-breathe,true);
  paw(p,5,-4,false,true);paw(p,11,-4,false,true);
  p.rect(-1,-6,4,2,'a');p.rect(0,-6,2,1,'b');
}

/** Draw a 1x pixel dog, anchored at its feet. `time` is seconds.
 * breed: hana | puff | corgi | bear; dir: down | up | left | right;
 * pose: idle | walk | dig | sniff | happy | sleep | pet-head | pet-ear | pet-back | pet-tail | offer-ear | bow | paw.
 * `phase` is action progress. `carrying` adds a mouth-held ball (hidden from behind).
 * `pressure` (0..1) controls petting depth; omission preserves the original touch poses.
 * `lean` (-1..1) gently shifts the whole head toward a stroke or offered ear.
 * The implementation changes only fillStyle and restores it before returning.
 */
function shade(c,amount){
  return '#'+[1,3,5].map(i=>{
    const n=parseInt(c.slice(i,i+2),16);
    return Math.round(n+(amount>0?255-n:n)*amount).toString(16).padStart(2,'0');
  }).join('');
}
export function drawDog(ctx,breed,x,y,{dir='down',pose='idle',time=0,phase=0,scarf=breed,pet,look=0,carrying=false,pressure,lean=0}={}) {
  if(pet)breed=pet.breed;
  breed=Object.hasOwn(COATS,breed)?breed:'hana';
  time=Number.isFinite(time)?time:0;
  phase=Math.max(0,Math.min(1,Number.isFinite(phase)?phase:0));
  // Action progress also advances the little gestures when a scene supplies
  // a fixed clock while scrubbing or previewing an interaction.
  if(pose==='dig'||pose==='sniff'||pose==='happy') time+=phase*.5;
  const previous=ctx.fillStyle;
  const jump=pose==='happy'?Math.round(Math.max(0,Math.sin(time*8))*2):0;
  let colors=COATS[breed];
  if((pet||breed==='hana')&&scarf!==breed&&Object.hasOwn(COATS,scarf)){
    const {a,b,c}=COATS[scarf];
    colors={...colors,a,b,c};
  }
  if(pet?.colors){
    const [base,ear,chest]=pet.colors;
    colors={...colors,m:base,l:shade(base,.1),h:shade(base,.22),s:shade(base,-.15),d:shade(base,-.3),
      o:shade(ear,-.51),w:shade(chest,-.15),e:'#20181b',n:'#291b1c',ears:{l:ear,h:shade(ear,.2),w:shade(ear,-.23)},
      chest,blaze:pet.blaze};
    if(breed==='corgi')colors.ears.m=ear;
  }
  const p=painter(ctx,Math.round(x),Math.round(y)-jump,colors,dir==='left');
  p.carrying=Boolean(carrying);
  p.pressure=Number.isFinite(pressure)?Math.max(0,Math.min(1,pressure)):null;
  p.lean=Number.isFinite(lean)?Math.max(-1,Math.min(1,lean))*(dir==='left'?-1:1):0;
  p.look=Number.isFinite(look)?Math.round(Math.max(-1,Math.min(1,look)))*(dir==='left'?-1:1):0;
  if(pose==='sleep') asleep(p,breed,time);
  else if(dir==='left'||dir==='right') side(p,breed,pose,time,phase);
  else front(p,breed,dir,pose,time,phase);
  if(pet?.crown&&pose!=='sleep'){
    const responsive=['offer-ear','bow','paw'].includes(pose)||p.pressure!==null||p.lean!==0;
    const y=responsive?p.head.y:pose==='sniff'||pose==='dig'?-29:-33;
    p.stamp(['g...g...g','gg.ggg.gg','ggggggggg','oggrgrggo','ogggggggo','ooooooooo'],
      responsive?p.head.x:dir==='left'||dir==='right'?2:-4,y,{g:'#ffca41',r:'#ed653e',o:'#82422e'});
  }
  ctx.fillStyle=previous;
}
