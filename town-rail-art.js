import {drawDog} from './town-dogs.js?v=release10';

/* A hand-pixelled railway postcard. All geometry is native 1×; no DOM,
 * fonts, image assets, random state, or transforms are needed. */
const W=240,H=112,R=Math.round;
const clock=t=>Number.isFinite(t)?Math.max(0,t)%3600:0;
const THEMES=[
  ['#8caeb5','#efb99e','#f7ddb3','#798f89','#536f76','#61999d','#ead2a4'],
  ['#bdd6cb','#e3d8b3','#fff0b7','#b8a370','#8c8e63','#779e96','#d7bb84'],
  ['#3d526e','#79849a','#efe9c6','#667f89','#426672','#467a8b','#a1b7a3'],
  ['#a4c4bf','#dae0c3','#f6e8b6','#7c9d87','#456d65','#689a91','#b5bc8d'],
  ['#a9ccd0','#e7dfb7','#fff2c7','#a2b77f','#78966c','#6aadb0','#dccb94'],
  ['#8daeb9','#d0d5c6','#f9ecc4','#7d9a95','#567c83','#679eaa','#bac3ae'],
  ['#9bb9cd','#dde4db','#fff3d4','#a6b8bf','#738f9e','#80a8b7','#d8dfd3'],
  ['#273d5c','#4d6980','#ece4bd','#465f76','#304f66','#396c81','#839d9d'],
  ['#283957','#566982','#fff0bc','#546d7c','#354f66','#477789','#a7b3a0'],
];
const ROUTES=[['#576d67','#6e9690','#b9cead','#e6b15e'],['#72535c','#ae7580','#e2aaa2','#9dd6cc']];
function rect(g,x,y,w,h,c){w=R(w);h=R(h);if(w<1||h<1)return;g.fillStyle=c;g.fillRect(R(x),R(y),w,h);}
function dot(g,x,y,c){rect(g,x,y,1,1,c);}
function line(g,x,y,u,v,c){const n=Math.max(Math.abs(R(u)-R(x)),Math.abs(R(v)-R(y)),1);for(let i=0;i<=n;i++)dot(g,x+(u-x)*i/n,y+(v-y)*i/n,c);}
function oval(g,x,y,w,h,c){for(let j=-h;j<=h;j++){const a=R(w*Math.sqrt(Math.max(0,1-j*j/(h+.35)**2)));rect(g,x-a,y+j,a*2+1,1,c);}}
function star(g,x,y,c,big=false){dot(g,x,y,c);if(big){rect(g,x-2,y,5,1,c);rect(g,x,y-2,1,5,c);}}
function cloud(g,x,y,w,c){rect(g,x,y,w,3,c);rect(g,x+3,y-3,w-6,4,c);rect(g,x+8,y-5,w-16,3,c);}
function hill(g,x,y,w,h,c){for(let j=0;j<h;j++){const a=R(w*Math.sqrt(1-(1-j/h)**2));rect(g,x-a,y+j,a*2+1,1,c);}}
function pine(g,x,y,h,snow=false){rect(g,x-1,y-h,3,h,'#676e61');for(let j=0;j<3;j++){const yy=y-h+j*h*.23;for(let k=0;k<h*.43;k++)rect(g,x-R(k*.55),yy+k,R(k*.55)*2+1,1,j%2?'#527c70':'#41685f');if(snow)rect(g,x-2,yy+3,5,2,'#e2e8d8');}}
function flower(g,x,y,c){rect(g,x,y-3,1,4,'#738e66');rect(g,x-2,y-5,5,2,c);rect(g,x-1,y-6,3,4,c);dot(g,x,y-5,'#fff0c1');}
function lamp(g,x,y){rect(g,x,y-25,2,25,'#4e6264');rect(g,x-3,y-28,8,2,'#485c62');rect(g,x-2,y-26,6,8,'#957a58');rect(g,x-1,y-25,4,6,'#efca84');rect(g,x,y-24,2,4,'#fff1c4');rect(g,x-3,y-19,8,2,'#4e6264');rect(g,x-1,y-30,4,2,'#687778');}
function backdrop(g,o){
  const {p,n,t,travel}=o,night=n===2||n>=7;
  rect(g,0,0,W,H,p[0]);rect(g,0,23,W,35,p[1]);rect(g,0,48,W,16,p[2]);
  const drift=travel?R(t*3)%280:0;
  if(night){
    for(let i=0;i<33;i++){const x=(i*67+11)%W,y=4+i*17%35;star(g,x,y,(i+Math.floor(t))%4?'#b9c9cc':p[2],i%11===0);}
    oval(g,191,17,8,8,p[2]);if(n!==8)oval(g,194,14,7,7,p[0]);
  }else{oval(g,185,20,10,9,p[2]);cloud(g,((20-drift+280)%280)-30,14,43,n===0?'#ead9c3':'#edf0da');cloud(g,((165-drift+280)%280)-30,9,47,'#d7e2d4');}
  for(let i=0;i<6;i++){
    const x=((i*59-(travel?R(t*5):0)+360)%360)-60;
    hill(g,x,32+i%2*4,45,28,p[3]);hill(g,x+30,46,38,19,p[4]);
  }
  rect(g,0,59,W,29,p[5]);
  for(let i=0;i<46;i++){const x=(i*47+R(t*2)*(i%3===0?1:0))%W;rect(g,x,61+i*7%25,3+i%9,1,i%3?p[3]:p[2]);}
  if(n===0||n===7){
    rect(g,21,35,7,24,'#e4d7b8');rect(g,20,32,9,4,'#6f7372');rect(g,22,33,5,2,'#f5d992');rect(g,21,44,7,4,'#bd8071');
    for(let j=0;j<7;j++)rect(g,174-j%3*3,62+j*3,17+j%3*5,1,n===0?'#e7bb9c':'#a2b7ae');
  }
  if(n===1){for(let i=0;i<19;i++){const x=(i*31-(travel?R(t*8):0)+480)%260-10;line(g,x,71,x-3,57+i%7,'#ac8a56');rect(g,x-4,56+i%7,3,4,i%2?'#e4c87e':'#c9995d');}}
  if(n===2){for(let j=0;j<16;j++)rect(g,111-j*3,49+j*2,9+j*2,1,j%3?'#8eb3b7':'#ced6b9');}
  if(n===3){for(let i=0;i<10;i++)pine(g,(i*31-(travel?R(t*8):0)+360)%300-30,69,27+i%3*6);}
  if(n===4){
    const x=35-(travel?R(t*6)%300:0);
    rect(g,x-5,42,11,26,'#e8dbb8');rect(g,x-3,43,3,24,'#f9edc9');rect(g,x-1,59,4,9,'#767c68');
    for(let k=0;k<4;k++){const a=t*.3+k*Math.PI/2,u=x+Math.cos(a)*17,v=39+Math.sin(a)*17;line(g,x,39,u,v,'#756b5a');line(g,x+1,39,u+1,v,'#f1e4bb');rect(g,u-2,v-2,5,5,'#e7d8ac');}oval(g,x,39,2,2,'#a68761');
  }
  if(n===5){
    for(let x=0;x<70;x++){const q=(x-35)/35,y=54+R(q*q*9);rect(g,x,y,1,9,'#a4b4ac');rect(g,x,y,1,2,'#e4dfc3');if(x%9===0)rect(g,x,y+3,1,4,'#748e8e');}
    for(let x=0;x<73;x+=8){rect(g,x,49+R(((x-35)/35)**2*9),2,8,'#b3c2b5');}
    for(let i=0;i<5;i++)line(g,6+i*2,35,21+i*2,23,['#d6aaa2','#e1bf9c','#e4d5a5','#bdd2b3','#a9c5cd'][i]);
  }
  if(n===6){
    for(const [x,y,h] of [[36,14,45],[104,24,36],[204,18,42]])for(let j=0;j<h;j++){const w=R(j*.8);rect(g,x-w,y+j,w*2+1,1,j<13?'#edf0de':p[3]);if(j>8&&j<18)rect(g,x-w,y+j,w,1,'#c7d7d4');}
    for(const x of [6,51,222])pine(g,x,73,28,true);
  }
}
function station(g,o){
  const {p,n}=o;
  rect(g,0,86,W,26,p[6]);rect(g,0,86,W,2,'#f1e0b7');rect(g,0,109,W,3,'#6b736c');
  for(let i=0;i<55;i++){const x=i*41%W,y=90+i*7%19;rect(g,x,y,3+i%7,1,i%3?'#b8ab8b':'#e5d7b4');}
  if(!o.travel){
    rect(g,4,51,43,36,'#d9c8a4');rect(g,7,54,37,29,'#ecdbb8');rect(g,37,54,7,29,'#b4b69c');
    for(let j=0;j<9;j++)rect(g,10-j,42+j,31+j*2,1,j%2?'#687c79':'#526866');rect(g,0,51,51,3,'#405c5f');rect(g,3,51,45,1,'#a7b8a3');
    rect(g,24,61,12,24,'#6e7466');rect(g,26,63,8,21,'#8e9b81');rect(g,28,64,5,9,'#e8bc78');dot(g,32,77,'#ffe5ab');
    rect(g,10,61,10,13,'#68796e');rect(g,11,62,8,10,'#edc486');rect(g,12,63,3,7,'#ffe4a8');rect(g,15,62,1,11,'#817e65');rect(g,10,74,11,2,'#9b8568');
    rect(g,8,78,13,6,'#aa785d');for(let i=0;i<3;i++)flower(g,10+i*4,78,['#efb1a1','#f2d89e','#c5cfa5'][i]);
    lamp(g,227,88);rect(g,208,83,12,3,'#9c795d');rect(g,209,86,2,5,'#766858');rect(g,217,86,2,5,'#766858');
    if(n===8){line(g,2,30,118,39,'#9b9882');line(g,118,39,238,28,'#9b9882');for(let i=0;i<16;i++){const x=8+i*15,y=31+R(Math.sin(i/15*Math.PI)*8);rect(g,x,y,3,4,i%2?'#e8b47b':'#bdd7bd');dot(g,x,y,'#fff2c6');}}
  }
  const shift=o.travel?R(o.t*23)%14:0;
  rect(g,0,89,W,9,'#65716d');for(let x=-14;x<W;x+=14)rect(g,x-shift,90,8,7,'#9b8a70');
  rect(g,0,90,W,1,'#d5cbb0');rect(g,0,96,W,2,'#424e55');rect(g,0,95,W,1,'#c2bbb0');
  if(n===6)for(let i=0;i<12;i++)rect(g,i*23,101+i%3*3,9,2,'#eef0dc');
}
function wheel(g,x,y,t){oval(g,x,y,6,6,'#3f4b52');oval(g,x,y,4,4,'#88938a');oval(g,x,y,3,3,'#52676b');const a=t*5;line(g,x-Math.cos(a)*3,y-Math.sin(a)*3,x+Math.cos(a)*3,y+Math.sin(a)*3,'#c4c6a9');dot(g,x,y,'#eed3a1');}
function actor(g,x,y,{pet,scarf,breed='hana',t=0,pose='idle',dir='down'}={}){
  oval(g,x,y,14,2,'#7e8775');
  const ink={fillStyle:g.fillStyle,fillRect(a,b,w,h){rect(g,a,b,w,h,this.fillStyle);}};
  drawDog(ink,breed,x,y,{pet,scarf,time:t,pose,dir});
}
function train(g,o){
  const {a,t,travel}=o,roll=travel?t:0;
  // An open observation coach leaves room for an unscaled, complete pet.
  rect(g,63,80,89,6,'#4c585b');rect(g,66,79,84,5,a[0]);rect(g,67,80,82,1,a[2]);
  rect(g,64,48,3,32,a[0]);rect(g,143,48,3,32,a[0]);
  rect(g,59,44,92,5,'#3f555b');rect(g,63,41,84,3,'#637e7b');rect(g,67,40,76,1,'#a8b8a0');
  for(const x of [68,131]){rect(g,x,52,10,24,a[0]);rect(g,x+1,53,8,17,'#e1ba7d');rect(g,x+2,54,3,12,'#ffdea0');rect(g,x+5,53,1,18,'#8a8b72');rect(g,x,70,10,1,a[2]);}
  for(const x of [72,140,165,198])wheel(g,x,88,roll);
  rect(g,153,80,59,6,'#3d5158');rect(g,151,78,63,3,'#b89365');
  rect(g,151,50,27,29,a[0]);rect(g,153,52,23,25,a[1]);rect(g,154,53,19,17,'#3e5a62');rect(g,156,55,15,13,'#eac88b');rect(g,157,56,6,10,'#ffe9b0');rect(g,164,54,2,15,a[0]);
  rect(g,147,47,34,4,'#3b535a');rect(g,151,45,27,2,'#92a798');rect(g,154,72,17,1,a[2]);rect(g,157,75,5,1,a[3]);
  rect(g,177,62,30,17,a[0]);rect(g,178,61,25,3,a[2]);rect(g,179,64,27,5,a[1]);rect(g,180,69,26,8,a[0]);
  for(const x of [183,199]){rect(g,x,63,2,15,'#afbaa0');rect(g,x+1,65,1,11,'#536c65');}
  rect(g,190,49,7,13,'#3d555b');rect(g,188,47,11,3,'#354d55');rect(g,191,51,2,9,'#86988a');
  oval(g,207,70,4,8,'#344e56');oval(g,209,70,2,5,'#698780');rect(g,211,66,3,5,'#ffe4a0');rect(g,213,67,2,3,'#fff2c5');
  rect(g,211,79,9,3,'#677e78');rect(g,214,82,8,2,'#3e545c');
  rect(g,163,88,36,2,'#cab68f');rect(g,164,88,34,1,'#e1d3ab');
  for(let i=0;i<4;i++){const phase=(t*.65+i*.23)%1,x=193-phase*(travel?41:15),y=45-phase*29;cloud(g,x-7,y,14+R(phase*10),i%2?'#c5c9b8':'#e2ddc7');}
  if(travel){actor(g,108,78,{pet:o.pet,scarf:o.scarf,t,pose:'idle'});rect(g,81,79,47,2,a[2]);rect(g,81,81,47,3,a[0]);for(const x of [84,124])rect(g,x,74,2,7,a[0]);}
}

/** Paint a complete 240×112 scene. Stop is 0..8, route is 0 or 1, t is
 * seconds. Reduced motion freezes all animation, including scenery and dogs.
 * The player and neighbor pet objects are read only. Caller state is restored. */
export function drawRail(g,{pet,scarf,stop=0,route=0,t=0,reduced=false,travel=false,friend=null,complete=false}={}){
  const n=Number.isFinite(stop)?Math.max(0,Math.min(8,Math.floor(stop))):0;
  const o={pet,scarf,n,p:THEMES[n],a:ROUTES[route===1?1:0],t:reduced?0:clock(t),travel:Boolean(travel)&&!complete};
  g.save();
  try{
    g.imageSmoothingEnabled=false;g.globalAlpha=1;g.globalCompositeOperation='source-over';g.beginPath();g.rect(0,0,W,H);g.clip();g.clearRect(0,0,W,H);
    backdrop(g,o);station(g,o);train(g,o);
    if(!o.travel){
      actor(g,109,104,{pet,scarf,t:o.t,pose:complete?'happy':'idle'});
      if(friend)actor(g,155,104,{pet:friend,t:o.t,dir:'left',pose:complete?'happy':'idle'});
      if(complete){
        actor(g,30,104,{breed:'puff',t:o.t,pose:'happy'});actor(g,70,103,{breed:'corgi',t:o.t,pose:'happy'});actor(g,203,104,{breed:'bear',t:o.t,dir:'left',pose:'happy'});
        if(!friend)actor(g,155,104,{breed:'puff',t:o.t,dir:'left',pose:'happy'});
        for(let i=0;i<10;i++)star(g,16+i*23,16+i*13%19,i%2?'#f0d7a2':'#b8d7ce',i%3===0);
      }
    }
    for(const x of [3,235]){flower(g,x,108,o.n>=7?'#d8c4c1':'#edc1a0');flower(g,x+3,111,'#e7d5a1');}
  }finally{g.restore();}
}

/** A miniature engine centred at (x,y), contained within 28×22 pixels.
 * No clearing or transforms; only fillStyle is touched and restored. */
export function drawEngine(g,x,y,t=0){
  x=Number.isFinite(x)?R(x):0;y=Number.isFinite(y)?R(y):0;t=clock(t);
  const previous=g.fillStyle,b=(u,v,w,h,c)=>rect(g,x+u,y+v,w,h,c);
  try{
    b(-12,5,25,2,'#43585e');b(-11,-5,9,11,'#527c72');b(-10,-4,7,9,'#8fae8c');b(-9,-3,5,5,'#f4d293');b(-8,-2,2,3,'#fff0bc');
    b(-13,-7,12,2,'#40585e');b(-11,-8,8,1,'#a6b89d');b(-2,0,13,6,'#587e72');b(-2,0,11,2,'#9db493');b(0,2,10,2,'#739a84');
    b(6,-6,3,6,'#45616a');b(5,-7,5,2,'#354d58');b(11,2,2,3,'#f6d48f');b(12,5,2,2,'#6e8981');
    b(-10,6,6,4,'#3c515a');b(-9,6,4,3,'#a9b49c');b(3,6,6,4,'#3c515a');b(4,6,4,3,'#a9b49c');b(-7,7,14,1,'#dbc79e');
    const drift=Math.floor(t*2)%2;b(5-drift,-10,5,2,'#dedbc6');b(2-drift,-11,4,1,'#bac9be');
  }finally{g.fillStyle=previous;}
}
