import {drawDog} from './town-dogs.js?v=release10';

/* Six original, wordless story panels, painted on a 184 × 86 pixel grid.
 * Opaque colour clusters keep the little objects legible at native size.
 * The caller supplies the clock. Importing this module has no side effects. */
export const keeper={name:'小满',breed:'puff',colors:['#f5e5c4','#ab633b','#fffaf0'],blaze:true,scarf:'puff'};
const W=184,H=86,round=Math.round;
const C={ink:'#574b50',wood:'#926b55',edge:'#6c554c',gold:'#efbd6b',cream:'#fff0c8',blue:'#7babad'};
function r(g,x,y,w,h,c){g.fillStyle=c;g.fillRect(round(x),round(y),round(w),round(h));}
function oval(g,x,y,w,h,c){
  for(let j=-h;j<=h;j++){const a=round(w*Math.sqrt(Math.max(0,1-j*j/((h+.35)**2))));r(g,x-a,y+j,a*2+1,1,c);}
}
function stamp(g,x,y,rows,colors){
  rows.forEach((row,j)=>{for(let i=0;i<row.length;){const c=row[i];let end=i+1;while(row[end]===c)end++;if(colors[c])r(g,x+i,y+j,end-i,1,colors[c]);i=end;}});
}
function star(g,x,y,c=C.cream){r(g,x-1,y,3,1,c);r(g,x,y-1,1,3,c);}
function cloud(g,x,y,w,dark=false){
  r(g,x+3,y,w-6,4,dark?'#526681':'#e6d6c3');r(g,x,y-2,w,4,dark?'#62728a':'#f9e8cc');
  r(g,x+5,y-5,w-10,4,dark?'#62728a':'#f9e8cc');r(g,x+12,y-7,Math.max(4,w-24),4,dark?'#6c7d91':'#fff0d4');
}
function water(g,top,t,dark=false){
  r(g,0,top,W,H-top,dark?'#42647e':'#679fa9');r(g,0,top+9,W,H-top-9,dark?'#4c7a8c':'#80b8b8');
  for(let i=0;i<39;i++)r(g,(i*37+7)%W,top+3+(i*11)%(H-top-4),3+i%7,1,dark?(i%3?'#6897a3':'#94b6b9'):(i%3?'#a1cebf':'#c6e4cc'));
  for(let i=0;i<9;i++)r(g,(i*23+Math.floor(t*2)%4)%W,top+6+(i*7)%(H-top-7),5+i%3,1,dark?'#a2c6c5':'#e3efd2');
}
function hill(g,x,y,w,h,dark=false){oval(g,x,y,w,h,dark?'#435e70':'#749a8c');oval(g,x-2,y-2,w-2,h-2,dark?'#547583':'#96ae95');}
function leaf(g,x,y,c='#e0a05c',flip=false){
  r(g,x,y,3,1,c);r(g,x+(flip?-1:1),y+1,4,2,c);r(g,x+1,y+3,2,1,c);r(g,x+2,y+2,1,3,'#93765c');
}
function grass(g,x,y,dark=false){
  const c=dark?'#577e77':'#7b9b66';r(g,x,y-5,1,6,c);r(g,x-2,y-3,1,4,c);r(g,x+2,y-4,1,5,c);r(g,x+3,y-5,1,2,c);
}
function autumnTree(g,x,y,season=1){
  const colors=season===3?['#8d9f9e','#b6c4b8','#e5e5cc']:season===0?['#8daa7b','#bfd09b','#e2dfb6']:['#ba825f','#d7a364','#f1c47b'];
  r(g,x-2,y-25,5,26,'#7c6a5a');r(g,x-1,y-25,1,25,'#b59270');r(g,x-9,y-21,8,2,'#7c6a5a');r(g,x+2,y-24,8,2,'#7c6a5a');
  for(const [dx,dy,w,h] of [[-11,-29,12,8],[9,-31,13,9],[-1,-40,14,9],[-4,-27,14,8]]){
    oval(g,x+dx,y+dy,w,h,colors[0]);oval(g,x+dx-1,y+dy-2,w-1,h-2,colors[1]);r(g,x+dx-5,y+dy-5,7,2,colors[2]);
  }
}
function deck(g,y=65,dark=false){
  r(g,0,y,W,H-y,dark?'#705e5c':'#9d755b');
  for(let x=0;x<W;x+=13){r(g,x+1,y+1,11,H-y-1,dark?'#9b8170':'#c69b72');r(g,x+1,y+1,10,1,dark?'#bca18a':'#edc28c');r(g,x+4,y+6,1,8,dark?'#7f6b62':'#af815e');r(g,x+9,y+3,1,1,'#6d5851');}
}
function post(g,x,y,dark=false){r(g,x-2,y-17,5,19,dark?'#635860':'#826654');r(g,x-1,y-17,2,18,dark?'#9e8a7b':'#b7926a');r(g,x-3,y-18,7,3,dark?'#b0a093':'#e5c18d');r(g,x-2,y-11,5,2,'#6a625a');}
function bowl(g,x,y,full=false){
  oval(g,x,y+1,7,2,'#a18c70');r(g,x-7,y-3,14,3,'#718f97');r(g,x-5,y,10,2,'#52727e');r(g,x-6,y-4,12,2,'#b7d0c4');r(g,x-4,y-4,8,1,full?'#997456':'#5d8190');if(full){r(g,x-3,y-5,3,2,'#c99762');r(g,x+1,y-5,2,2,'#e1b478');}
}
function lamp(g,x,y,t,dark=false){
  r(g,x-8,y-9,17,14,dark?'#746e6a':'#d7ad74');r(g,x-5,y-12,11,20,dark?'#877a65':'#e7be7e');
  r(g,x-1,y-12,3,3,C.edge);r(g,x-4,y-9,9,10,C.edge);r(g,x-3,y-8,7,8,C.gold);r(g,x-2,y-7,3,6,C.cream);r(g,x,y-9,1,10,C.edge);r(g,x-4,y+1,9,2,C.edge);
  if(Math.floor(t*2)%4===0)r(g,x+2,y-6,1,3,'#ffe4a3');
}
function bell(g,x,y,t=0,swing=false){
  const dx=swing?round(Math.sin(t*2.6)):0;
  r(g,x,y-13,1,5,'#8b745a');x+=dx;r(g,x-1,y-9,3,2,'#725844');r(g,x-3,y-7,7,6,'#ad7f48');r(g,x-2,y-7,5,5,'#e6b565');r(g,x-2,y-6,1,3,'#fff0b8');r(g,x-4,y-1,9,2,'#8b633d');r(g,x-3,y-1,7,1,'#f8d48b');r(g,x,y+1,2,2,'#c18a48');
}
function bag(g,x,y,open=false){
  r(g,x-6,y-18,12,2,'#754e49');r(g,x-7,y-16,2,7,'#754e49');r(g,x+5,y-16,2,7,'#754e49');
  stamp(g,x-10,y-12,['..eeeeeeeeeeeeee..','.errrrrrrrrrrrrre.','errhhhhrrrrrrrrre','errrrrrrrrrrrrrre','errrrrrrrrrrrrrre','errrrrrrrrrrrrrre','ersssrrrrrrrrrsse','erssssssssssssse','.eeeeeeeeeeeeee.'],{e:'#794e4a',r:'#bd6856',h:'#df9771',s:'#a8574d'});
  r(g,x-7,y-10,13,2,open?'#633e3b':'#dc8b67');r(g,x-2,y-8,4,3,'#e9c793');r(g,x-1,y-8,2,2,'#87694c');
  if(open)r(g,x-5,y-13,8,3,'#f0dfb5');
}
function paper(g,x,y,open=false){
  stamp(g,x,y,['.ppppppppppp...','ppppppppppppp..','.ppppppppppppp.','ppppppppppppppp','pppppppppppppp.','.ppppppppppppp.','..ppppppppppp..'],{p:'#eee1bb'});
  r(g,x+1,y+6,10,1,'#b7bdad');r(g,x+11,y+1,2,2,'#9bbaa9');
  if(open){r(g,x+6,y+1,3,4,'#a47b5c');r(g,x+5,y+1,5,1,'#a47b5c');r(g,x+3,y+5,9,1,'#7b9b9b');}
  else{r(g,x+3,y+2,7,1,'#b8a78a');r(g,x+4,y+4,5,1,'#b8a78a');}
}
function actor(g,x,y,o={},friend=false){
  const {time=0,pose='idle',dir='right',shadow='#9e8c75'}=o;oval(g,x,y,15,3,shadow);
  const ink={fillStyle:g.fillStyle,fillRect(a,b,w,h){r(g,a,b,w,h,this.fillStyle);}};
  drawDog(ink,friend?'puff':'hana',x,y,{pet:friend?keeper:o.pet,scarf:friend?'puff':o.scarf,pose,dir,time,lean:o.lean||0});
}
function doorstep(g,o){
  const t=o.time;r(g,0,0,W,H,'#70858d');r(g,0,32,W,54,'#8e9b91');hill(g,164,45,43,12,true);autumnTree(g,169,61,o.season);
  r(g,0,5,100,58,'#d7b78d');r(g,0,5,100,3,'#f2d4a3');r(g,0,56,100,7,'#aa8c70');
  for(let y=10;y<55;y+=8){r(g,1,y,98,1,'#c9a67d');for(let x=(y%3)*16;x<98;x+=39)r(g,x,y-7,1,7,'#c9a67d');}
  r(g,17,10,44,55,'#8a6853');r(g,21,13,36,49,'#b98557');r(g,25,15,29,44,'#efbd76');r(g,28,16,24,41,'#ffe1a0');
  r(g,27,17,2,40,'#f5cb83');r(g,47,37,2,3,'#9b744c');r(g,14,62,52,4,'#876b58');r(g,12,66,56,4,'#c8a47a');r(g,12,66,56,1,'#f4d49b');
  r(g,67,22,23,22,'#97775e');r(g,70,25,17,16,'#e9bc7a');r(g,72,26,6,14,'#ffe3a2');r(g,78,25,2,17,'#97775e');r(g,70,32,17,2,'#97775e');r(g,65,43,27,3,'#f3d9aa');
  r(g,0,70,W,16,'#a29c82');for(let i=0;i<26;i++)r(g,(i*37)%W,72+(i*7)%13,3,1,i%2?'#bab293':'#8c8f7c');
  for(let j=0;j<16;j++)r(g,24-j,70+j,33+j*3,1,j<9?'#d8bc84':'#c4b087');
  lamp(g,107,30,t);r(g,106,32,2,29,'#776a5d');r(g,101,21,8,2,'#776a5d');
  actor(g,69,77,{...o,dir:'right',pose:o.complete?'happy':'idle',shadow:'#b49d74'});
  actor(g,o.complete?112:149,77,{...o,dir:'left',pose:o.complete?'idle':'offer-ear',shadow:'#828774'},true);
  bowl(g,91,82,true);bowl(g,110,82,o.complete);grass(g,178,83,true);leaf(g,136,82,'#e4b575');
  const drift=o.reduced?0:Math.floor(t*4)%18;leaf(g,128+drift,28+drift,'#d7af72',true);
}
function station(g,o){
  const t=o.time;r(g,0,0,W,H,'#bfc9be');r(g,0,28,W,30,'#dbd5b5');cloud(g,118,15,43);autumnTree(g,166,60,1);
  r(g,0,48,W,10,'#8f9b86');for(let x=5;x<W;x+=10){r(g,x,40,2,18,'#8a8b78');r(g,x-2,44,10,2,'#b8b69b');}
  r(g,0,9,123,7,'#5e6870');r(g,3,5,113,4,'#7b8282');r(g,9,2,99,3,'#9a9b91');r(g,0,16,126,3,'#a1a492');
  for(const x of [13,104]){r(g,x,19,5,42,'#816e5d');r(g,x+1,20,2,40,'#b5a07c');r(g,x-3,19,11,3,'#d6bd8b');}
  r(g,25,24,28,32,'#b09a78');r(g,28,27,22,28,'#e7cea0');r(g,32,29,14,12,'#637e85');r(g,32,42,14,2,'#99785a');r(g,36,46,6,3,'#ad9570');
  oval(g,78,28,9,9,'#806b56');oval(g,78,28,7,7,'#f3dfb2');r(g,78,23,1,6,'#6c6555');r(g,74,28,5,1,'#6c6555');r(g,77,21,2,1,'#b49a70');
  r(g,0,58,W,16,'#d3bf96');r(g,0,58,W,2,'#f3deac');r(g,0,74,W,5,'#9a8974');r(g,0,79,W,7,'#7b7670');
  for(let x=0;x<W;x+=14)r(g,x,80,7,6,'#ad9073');r(g,0,81,W,2,'#c5c6ae');r(g,0,85,W,1,'#d4cfb3');
  r(g,121,40,48,3,'#a77a57');r(g,121,45,48,3,'#bc9064');r(g,118,51,54,3,'#dfb47d');for(const x of [124,163]){r(g,x,41,3,22,'#75614f');r(g,x-2,61,7,2,'#75614f');}
  bag(g,145,51,o.complete);actor(g,53,71,{...o,dir:'right',shadow:'#b5a37e'});actor(g,o.complete?87:99,71,{...o,dir:o.complete?'left':'right',pose:o.complete?'paw':'idle',shadow:'#b5a37e'},true);
  for(const [x,y] of [[7,71],[115,68],[177,65],[145,73]])leaf(g,x,y,'#b58953');
  const fall=o.reduced?4:Math.floor(t*3)%23;leaf(g,151-round(fall*.6),19+fall,'#e8ae63',true);
}
function boardwalk(g,o){
  const t=o.time;r(g,0,0,W,H,'#bbceca');r(g,0,20,W,20,'#d6d8bd');cloud(g,16,14,38);cloud(g,123,10,43);water(g,36,t);
  hill(g,171,39,35,10);r(g,156,17,5,18,'#e9dfbc');r(g,155,15,7,3,'#9b7a67');r(g,157,18,3,3,C.gold);r(g,156,28,5,3,'#b68b73');
  for(let y=45;y<67;y++){const left=100-round((y-45)*2.1),width=17+round((y-45)*2.5);r(g,left,y,width,1,'#b9916b');if(y%5===0)r(g,left,y,width,1,'#e5c28c');}
  for(let i=0;i<4;i++){const y=46+i*6,x=101-i*13;r(g,x,y-8,2,9,'#867161');r(g,x+14+i*4,y-8,2,9,'#867161');}
  deck(g,66);r(g,0,63,W,3,'#9a7d61');r(g,0,62,W,1,'#d9b786');post(g,9,73);post(g,175,73);
  bag(g,24,72,true);oval(g,99,80,17,3,'#88968e');paper(g,92,75,o.complete||o.choice===1);r(g,94,83,10,1,'#b7c8b3');
  actor(g,54,79,{...o,pose:'sniff',dir:'right',shadow:'#9d7c61'});actor(g,o.complete?125:148,79,{...o,pose:o.complete?'paw':'sniff',dir:'left',shadow:'#9d7c61'},true);
  r(g,77,70,4,1,'#7d9e9a');r(g,81,69,5,1,'#bad0bb');r(g,110,83,4,1,'#7d9e9a');
  const gull=round(Math.sin(t*2));r(g,75,24-gull,3,1,'#fff0cd');r(g,79,24-gull,3,1,'#fff0cd');r(g,78,25,1,1,'#7e9193');
}
function shelter(g,o){
  const t=o.time;r(g,0,0,W,H,'#34445f');r(g,0,22,W,28,'#56657e');cloud(g,1,13,54,true);cloud(g,121,16,63,true);water(g,42,t,true);hill(g,181,48,29,9,true);
  for(let i=0;i<32;i++){const x=(i*37+round(t*19))%W,y=(i*17+round(t*30))%66;r(g,x,y,1,3,'#a3b3bd');r(g,x-1,y+3,1,2,'#a3b3bd');}
  r(g,15,23,153,43,'#505b69');r(g,18,26,147,37,'#67716e');r(g,23,27,137,2,'#7f857a');
  for(let x=25;x<161;x+=12){r(g,x,30,1,31,'#56605f');r(g,x+2,33,1,19,'#7c8073');}
  r(g,9,14,165,10,'#3c4657');r(g,13,10,157,4,'#566071');r(g,21,6,141,4,'#67717c');r(g,29,3,125,3,'#7e868a');
  for(let y=7;y<22;y+=5){r(g,17,y,149,1,'#87908e');for(let x=(y%3)*13+12;x<171;x+=21)r(g,x,y,1,4,'#3e4d60');}
  r(g,8,23,167,4,'#273b50');r(g,10,24,163,1,'#91a7ac');deck(g,66,true);
  for(const x of [17,163]){r(g,x,26,5,60,'#4d4a50');r(g,x+1,27,2,59,'#897668');}
  lamp(g,38,43,t,true);bell(g,142,43,t,!o.reduced);r(g,142,27,1,3,'#c2af88');
  oval(g,92,77,37,6,'#7e8d8a');r(g,61,75,66,5,'#89a2a0');r(g,66,80,56,2,'#667d82');
  actor(g,76,78,{...o,pose:o.complete?'idle':'offer-ear',dir:'right',shadow:'#617a7b'});actor(g,o.complete?110:130,78,{...o,pose:o.complete?'idle':'offer-ear',dir:'left',shadow:'#617a7b'},true);bag(g,38,82,true);
  for(const x of [7,175]){const drop=Math.floor(t*18+x)%54;r(g,x,28+drop,1,4,'#a6c8cb');r(g,x-3,83,7,1,'#b8ceca');}
  if(!o.reduced&&Math.floor(t*3)%5===0){r(g,145,31,2,1,'#e6c88c');r(g,147,33,1,2,'#e6c88c');}
}
function lighthouse(g,x,y,t,lit){
  if(lit){for(let j=0;j<32;j++){r(g,x-15-j,17-Math.floor(j*.18),1,6+Math.floor(j*.35),'#ddc78d');r(g,x+16+j,17-Math.floor(j*.18),1,6+Math.floor(j*.35),'#ddc78d');}}
  r(g,x-18,y-3,37,4,'#777e78');r(g,x-16,y-5,33,3,'#dad4b2');
  for(let j=0;j<43;j++){const w=10+Math.floor(j/13);r(g,x-w,y-48+j,w*2+1,1,'#efe0b9');r(g,x-w,y-48+j,4,1,'#fff0c9');r(g,x+w-3,y-48+j,4,1,'#b6b49b');}
  for(const dy of [-40,-20]){const w=dy===-40?11:12;r(g,x-w,y+dy,w*2+1,6,'#ae7161');r(g,x-w,y+dy,4,6,'#d99576');r(g,x+w-3,y+dy,4,6,'#8d625b');}
  r(g,x-4,y-14,9,10,'#74594b');r(g,x-2,y-12,5,8,lit?'#efc67d':'#967c61');r(g,x-1,y-31,4,6,'#779796');r(g,x,y-31,1,5,'#cbd7b8');
  r(g,x-14,y-50,29,3,'#596674');r(g,x-11,y-60,23,10,'#626b72');r(g,x-9,y-58,19,7,lit?'#efc77e':'#b2c6b7');r(g,x-6,y-58,5,7,lit?'#fff0bd':'#d5e0c4');
  for(const dx of [-10,-1,8])r(g,x+dx,y-60,1,10,'#655f60');r(g,x-13,y-62,27,3,'#606976');r(g,x-9,y-65,19,3,'#7f8284');r(g,x-4,y-67,9,2,'#ac9f8c');
  if(lit&&Math.sin(t*1.3)>.4)star(g,x+3,y-55,'#fff4cf');
}
function reunion(g,o){
  const t=o.time;r(g,0,0,W,H,'#c6c7bf');r(g,0,19,W,25,'#e4cba8');oval(g,36,24,10,9,'#ffe6aa');cloud(g,4,15,31);cloud(g,70,9,28);water(g,40,t);hill(g,173,43,35,7);
  r(g,82,60,101,8,'#8e8572');r(g,85,58,98,2,'#c5b697');r(g,89,65,7,14,'#776c61');r(g,168,65,7,14,'#776c61');
  lighthouse(g,133,69,t,o.complete);deck(g,70);post(g,8,80);post(g,175,80);r(g,11,60,55,2,'#938571');r(g,11,63,55,1,'#b9b197');
  actor(g,52,81,{...o,dir:'right',pose:o.complete?'happy':'walk',shadow:'#a48466'});actor(g,o.complete?88:100,81,{...o,dir:o.complete?'left':'right',pose:o.complete?'happy':'idle',shadow:'#a48466'},true);
  bag(g,156,83,o.complete);bell(g,120,51,t,o.complete&&!o.reduced);
  for(let i=0;i<5;i++){const x=17+i*13,y=43+round(Math.sin(i*.65)*3);r(g,x,y,14,1,'#817b76');if(o.complete){r(g,x+5,y+1,4,4,i%2?'#cd8c6b':'#8bab9c');r(g,x+6,y+5,2,1,i%2?'#cd8c6b':'#8bab9c');}}
  r(g,26,54,14,1,'#e2ddba');r(g,30,58,22,1,'#bdd6be');
}
function blanket(g,x,y,w){
  r(g,x-1,y,w+2,12,'#527a8c');r(g,x,y-1,w,12,'#87b1b8');
  for(let j=0;j<2;j++)for(let i=0;i<5;i++){const pw=Math.floor(w/5),px=x+i*pw;r(g,px,y+j*5,pw-1,4,['#b6d2c8','#6c99af','#96bec0','#7e9fb0'][(i+j*2)%4]);}
  for(let i=2;i<w;i+=4){r(g,x+i,y+9,1,1,'#f1e4be');r(g,x+i,y+12,1,2,'#b6d2c8');}
}
function bedroom(g,o){
  const t=o.time,dark=Boolean(o.night)||o.complete;r(g,0,0,W,H,'#e6c9a1');r(g,0,43,W,12,'#c69e7b');r(g,0,43,W,2,'#f4deaf');r(g,0,55,W,31,'#b78967');
  for(let y=58;y<H;y+=8){r(g,0,y,W,1,'#946d56');for(let x=(y%3)*17;x<W;x+=43){r(g,x,y+1,1,7,'#a4775b');r(g,x+5,y+5,16,1,'#c99b73');}}
  r(g,15,6,65,40,'#9b765b');r(g,19,10,57,31,dark?'#4b6685':'#9fc3be');r(g,19,28,57,13,dark?'#7398a5':'#8ab5b0');
  oval(g,59,18,5,5,dark?'#f7e6bd':'#fff0bf');if(dark)oval(g,61,16,4,4,'#4b6685');
  r(g,27,33,18,1,'#c1d5c0');r(g,48,36,21,1,'#bdd4bf');r(g,33,23,5,10,'#cbd4b6');r(g,32,22,7,2,'#a08b77');r(g,34,25,3,2,'#f6d795');
  r(g,46,10,3,31,'#e9cea2');r(g,19,25,57,2,'#e9cea2');r(g,12,42,71,4,'#f8e2b4');
  for(const x of [9,78]){r(g,x,6,7,33,'#b27e69');r(g,x+2,7,2,31,'#d8a285');r(g,x,31,7,2,'#f0c48e');}
  r(g,123,15,29,20,'#a58165');r(g,125,17,25,16,'#f2dcad');stamp(g,132,21,['..bb.bb..','.bbbbbbb.','bbbbbbbbb','.bbbbbbb.','..bbbbb..','...bbb...','....b....'],{b:'#ba8d70'});
  r(g,126,48,43,3,'#85624f');r(g,130,51,3,15,'#997152');r(g,163,51,3,15,'#997152');lamp(g,157,40,t);
  if(!o.quiet)bell(g,137,45,t,false);else{r(g,130,41,13,6,'#87b1b8');r(g,131,42,5,2,'#c3d6c4');r(g,138,44,4,2,'#608aa0');}
  const px=o.complete?77:58,kx=o.complete?117:139;
  oval(g,px,77,29,8,'#92685b');oval(g,px,75,28,7,'#c6816c');oval(g,px,73,25,5,'#df9f7d');r(g,px-17,70,17,1,'#edbb91');
  oval(g,kx,77,26,8,'#927d66');oval(g,kx,75,25,7,'#c6b18a');oval(g,kx,73,22,5,'#8aafb2');r(g,kx-13,70,20,1,'#bed2c0');
  actor(g,px,76,{...o,pose:o.complete?'sleep':'idle',dir:'right',shadow:'#ba826b'});actor(g,kx,76,{...o,pose:o.complete?'sleep':'offer-ear',dir:'left',shadow:'#7d9fa1'},true);
  if(o.complete&&o.quiet)blanket(g,72,77,62);
  bowl(g,20,80,true);bowl(g,37,80,true);bag(g,177,71,false);
  if(dark&&Math.sin(t)>.2){r(g,25,16,1,1,'#f6e5bb');r(g,68,22,1,1,'#f6e5bb');}
}

/** Paint a complete panel while preserving the caller's canvas state.
 * `complete` changes the dogs' distance and poses; `quiet` chooses the final
 * keepsake. Reduced motion freezes all animation at a deliberate still frame. */
export function drawHomecoming(g,{chapter=0,pet,scarf,choice=0,quiet=false,complete=false,time=0,reduced=false,season=1,night=0}={}){
  const n=Number.isFinite(chapter)?Math.max(0,Math.min(5,Math.floor(chapter))):0;
  const t=reduced?0:Number.isFinite(time)?Math.max(0,time):0;
  const fill=g.fillStyle;
  g.save();
  try{
    g.imageSmoothingEnabled=false;g.globalAlpha=1;g.globalCompositeOperation='source-over';g.beginPath();g.rect(0,0,W,H);g.clip();g.clearRect(0,0,W,H);
    [doorstep,station,boardwalk,shelter,reunion,bedroom][n](g,{pet,scarf,choice,quiet:Boolean(quiet),complete:Boolean(complete),time:t,reduced:Boolean(reduced),season,night});
  }finally{g.restore();g.fillStyle=fill;}
}
