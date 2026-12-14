import {drawDog} from './town-dogs.js?v=release10';

/* Original storybook pixel scenes. Drawn at 184 × 86 logical pixels, with
 * deliberate flat colour clusters, stepped silhouettes and no font or image
 * dependencies. `time` is seconds; the caller owns the animation clock.
 * Importing this module never creates a canvas or touches browser globals. */
const W=184,H=86,round=Math.round,sin=Math.sin;
const ROUTES=[
  {edge:'#78534b',dark:'#a57350',mid:'#e9ae55',light:'#ffdc83',core:'#fff5ca',glow:'#88724f',glass:'#e7b66c'},
  {edge:'#355b71',dark:'#3b8194',mid:'#75c7cf',light:'#b4f0e2',core:'#effff0',glow:'#476f79',glass:'#89d5d9'},
];
const palette=route=>ROUTES[route===1?1:0];
const clock=time=>Number.isFinite(time)?Math.max(0,time):0;
function rect(g,x,y,w,h,color){
  g.fillStyle=color;g.fillRect(round(x),round(y),round(w),round(h));
}
function oval(g,x,y,a,b,color){
  for(let j=-b;j<=b;j++){
    const r=round(a*Math.sqrt(Math.max(0,1-j*j/((b+.35)**2))));
    rect(g,x-r,y+j,r*2+1,1,color);
  }
}
function stamp(g,x,y,rows,colors){
  rows.forEach((row,j)=>{
    for(let i=0;i<row.length;){
      const c=row[i];let end=i+1;while(row[end]===c)end++;
      if(colors[c])rect(g,x+i,y+j,end-i,1,colors[c]);i=end;
    }
  });
}
function glint(g,x,y,color,size=1){
  rect(g,x-size,y,size*2+1,1,color);rect(g,x,y-size,1,size*2+1,color);
}
function cloud(g,x,y,w,color='#fff0d3',shade='#e6d9cd'){
  rect(g,x+3,y,w-6,5,shade);rect(g,x,y-2,w,4,color);
  rect(g,x+4,y-5,w-8,5,color);rect(g,x+9,y-7,Math.max(4,w-19),5,color);
  rect(g,x+4,y+2,w-8,1,'#fff5db');
}
function gull(g,x,y,t){
  const flap=Math.floor(t*3)%2;
  rect(g,x-4,y-flap,3,1,'#f9f0d7');rect(g,x+2,y-flap,3,1,'#f9f0d7');
  rect(g,x-1,y,3,1,'#729ca7');
}
function hill(g,x,y,w,h,top,shade){
  oval(g,x,y,w,h,shade);oval(g,x-2,y-2,w-2,Math.max(1,h-2),top);
}
function rock(g,x,y,w=6,h=3){
  oval(g,x,y,w,h,'#676b70');oval(g,x-1,y-1,w-1,h-1,'#a1a39b');
  rect(g,x-w+2,y-h,w-2,1,'#d7cdb3');rect(g,x+1,y+1,w-2,1,'#727f7c');
}
function grass(g,x,y,dark='#407d59',light='#85b56b'){
  rect(g,x-3,y-3,1,4,dark);rect(g,x-4,y-5,1,3,dark);
  rect(g,x,y-6,1,7,light);rect(g,x+1,y-8,1,3,light);
  rect(g,x+3,y-3,1,4,dark);rect(g,x+4,y-5,1,3,dark);
  rect(g,x-1,y-2,1,3,light);
}
function flower(g,x,y,color='#ffe6b3',night=false){
  rect(g,x,y-3,1,4,night?'#527c77':'#56864e');rect(g,x+1,y-1,2,1,night?'#719783':'#83aa59');
  rect(g,x-1,y-6,3,5,color);rect(g,x-2,y-5,5,3,color);rect(g,x,y-4,1,1,'#e5a152');
}
function tree(g,x,y,night=false){
  const c=night?['#253e53','#315467','#426c72','#609384']:['#44684f','#598454','#79a15e','#afc875'];
  rect(g,x-2,y-17,5,18,night?'#405061':'#7b6954');rect(g,x-1,y-16,1,16,night?'#637377':'#af9068');
  rect(g,x-7,y-14,6,2,night?'#405061':'#7b6954');rect(g,x-7,y-18,2,5,night?'#405061':'#7b6954');
  for(const [dx,dy,a,b] of [[-8,-22,9,7],[5,-24,11,8],[-1,-31,10,7],[10,-18,8,6]]){
    oval(g,x+dx,y+dy,a,b,c[0]);oval(g,x+dx-1,y+dy-2,a-1,b-2,c[1]);
    rect(g,x+dx-5,y+dy-4,7,2,c[2]);rect(g,x+dx-3,y+dy-6,4,2,c[3]);
  }
}
function sea(g,{top=24,bottom=59,dusk=false,time=0}={}){
  const colors=dusk?['#476887','#4e849b','#699ba8','#87b8b8']:['#579faa','#65b7ba','#8acfc7','#b2e3cd'];
  rect(g,0,top,W,bottom-top,colors[0]);
  rect(g,0,top+8,W,Math.max(1,bottom-top-8),colors[1]);
  for(let i=0;i<48;i++){
    const x=(i*41+9)%W,y=top+3+(i*13)%Math.max(1,bottom-top-4);
    rect(g,x,y,3+i%7,1,colors[2+i%2]);
  }
  const shift=Math.floor(time*1.6)%4;
  for(let i=0;i<11;i++)rect(g,(i*19+shift)%W,top+5+(i*7)%Math.max(1,bottom-top-8),4+i%4,1,dusk?'#b8d5ca':'#e2f4d7');
}
function village(g,x,y){
  for(let i=0;i<4;i++){
    const u=x+i*10,v=y-(i%2)*3;
    rect(g,u,v,8,9,'#e8d5b6');rect(g,u+6,v+1,2,8,'#b3bbaa');
    rect(g,u-1,v-2,10,2,i%2?'#b47a68':'#687f8c');rect(g,u+1,v-4,6,2,i%2?'#cb9b7d':'#89999c');
    rect(g,u+2,v+2,2,3,'#6d8b8b');rect(g,u+6,v-6,1,3,'#7c7771');
  }
}
function boat(g,x,y,{sail=true,blue=false,time=0,small=false}={}){
  const bob=round(sin(time*1.4+x)*.65);y+=bob;
  if(small){
    rect(g,x-6,y,13,2,'#765d62');rect(g,x-4,y+2,9,1,'#4e6679');
    rect(g,x,y-9,1,9,'#8e7f78');for(let j=0;j<7;j++)rect(g,x-j,y-8+j,j+1,1,blue?'#a2dcd7':'#f9dfb6');
    rect(g,x-7,y+4,16,1,'#95c0bf');return;
  }
  rect(g,x-15,y,30,3,'#675367');rect(g,x-12,y+3,24,3,'#a46b55');rect(g,x-9,y+6,18,2,'#795b58');
  rect(g,x-15,y,30,1,'#e7bb84');rect(g,x-11,y+3,23,1,'#ca8d64');
  rect(g,x-2,y-28,2,29,'#7b665c');rect(g,x-2,y-29,1,27,'#f8e4ba');
  if(sail)for(let j=0;j<25;j++){
    const width=Math.max(1,Math.floor(j*.62));rect(g,x+1,y-27+j,width,1,blue?'#c5e8dc':'#fff0c8');
    if(width>4)rect(g,x+width-1,y-27+j,2,1,blue?'#80afae':'#d8bc97');
  }
  for(let j=0;j<19;j++)rect(g,x-3-Math.floor(j*.45),y-23+j,Math.max(1,Math.floor(j*.45)),1,'#e6d6b8');
}
function lantern(g,x,y,a,lit=true){
  rect(g,x-1,y-10,3,2,a.edge);rect(g,x-3,y-8,7,1,a.edge);
  rect(g,x-3,y-7,7,7,a.dark);rect(g,x-2,y-7,5,6,lit?a.light:a.glass);
  rect(g,x-1,y-6,2,4,lit?a.core:a.mid);rect(g,x,y-8,1,8,a.edge);
  rect(g,x-3,y,7,1,a.edge);
}
function envelope(g,x,y,a){
  rect(g,x,y,11,7,a.edge);rect(g,x+1,y+1,9,5,'#fff0cf');
  for(let i=0;i<4;i++){rect(g,x+1+i,y+1+i,1,1,'#bfaa87');rect(g,x+9-i,y+1+i,1,1,'#bfaa87');}
  rect(g,x+4,y+4,3,2,a.mid);
}
function bottle(g,x,y,a){
  oval(g,x,y+1,6,2,'#c7aa7d');
  stamp(g,x-4,y-16,[
    '...cc...','...bb...','...dd...','...dd...','..dggd..','.dggggd.','.dglggd.',
    '.dgppgd.','.dgppgd.','.dgppgd.','.dggggd.','.dggggd.','..dddd..',
  ],{c:'#9e7553',b:'#d1a26e',d:a.dark,g:a.glass,l:a.core,p:'#fae5b8'});
  rect(g,x-2,y-9,1,6,'#e4f2dc');rect(g,x,y-6,1,2,'#aa8c70');
}
function bell(g,x,y,a){
  rect(g,x-1,y-8,3,2,a.edge);rect(g,x-3,y-6,7,5,a.dark);rect(g,x-2,y-6,5,4,a.mid);
  rect(g,x-4,y-1,9,2,a.edge);rect(g,x-3,y-1,7,1,a.light);rect(g,x,y+1,2,1,a.mid);
  rect(g,x-2,y-5,1,3,a.core);
}
// Dog sprites are snapped to this illustration's pixel grid, including the
// existing walk pose's half-pixel ear movement. Their custom coat stays intact.
function actor(g,x,y,{breed='hana',pet,scarf,pose='idle',dir='right',time=0,lean=0,shadow='#b39b7e'}={}){
  oval(g,x,y,15,3,shadow);
  const ink={fillStyle:g.fillStyle,fillRect(a,b,w,h){rect(g,a,b,w,h,this.fillStyle);}};
  drawDog(ink,breed,x,y,{pet,scarf,pose,dir,time,lean});
}
function beach(g,o){
  const {a,time:t,pet,scarf,lit}=o;
  rect(g,0,0,W,H,'#f7ddad');rect(g,0,0,W,17,'#b7d8d1');
  oval(g,122,17,9,8,'#ffecb8');cloud(g,16,12,35);cloud(g,146,9,29);
  sea(g,{top:25,bottom:62,time:t});
  hill(g,18,33,40,9,'#8fae8a','#728d81');village(g,3,23);
  hill(g,171,31,34,10,'#86a99c','#6d9295');
  rect(g,158,17,5,13,'#e8e1c3');rect(g,157,15,7,3,'#a78373');rect(g,159,18,2,2,a.mid);
  for(let x=0;x<W;x+=2){
    const y=52+round(sin(x*.027)*7);
    rect(g,x,y,2,H-y,'#cfbe93');rect(g,x,y+2,2,H-y-2,'#efcf97');rect(g,x,y,2,1,'#f6edd1');
  }
  for(let i=0;i<41;i++)rect(g,(i*37+7)%W,64+(i*17)%21,1+i%3,1,i%3?'#deb985':'#f9e2ae');
  // The bottle is the quiet focal point between a curious nose and the surf.
  actor(g,114,74,{pet,scarf,pose:'sniff',dir:'left',time:t});
  actor(g,151,73,{breed:'puff',dir:'left',time:t+.4});bottle(g,82,70,a);
  if(lit||sin(t*2)>.4)glint(g,77,52,a.core);
  gull(g,88,22,t);gull(g,70,18,t+.3);
  grass(g,11,84,'#6c8b65','#a2b876');grass(g,20,80,'#6c8b65','#a2b876');
  grass(g,175,84,'#6c8b65','#a2b876');rock(g,28,78,6,3);
  stamp(g,52,76,['..hh..','.hmmh.','hmmmmh','.dddd.'],{h:'#ffeacf',m:'#e8baa3',d:'#bf9681'});
  rect(g,42,65,4,1,'#c9ac82');rect(g,46,63,3,1,'#c9ac82');
}
function meadow(g,o){
  const {a,time:t,pet,scarf,lit}=o;
  rect(g,0,0,W,H,'#d5e2c7');rect(g,0,0,W,19,'#badbd4');
  cloud(g,24,11,37);cloud(g,128,16,35);oval(g,102,12,7,7,'#ffedb3');
  sea(g,{top:28,bottom:47,time:t});
  hill(g,41,43,65,17,'#96ba87','#6f9c82');hill(g,155,40,68,16,'#a3bc7d','#79a274');
  rect(g,0,49,W,37,'#86ab63');hill(g,59,57,79,10,'#a0bd70','#85a85f');
  for(let y=53;y<H;y++){const x=93-round((y-53)*.48);rect(g,x,y,10+Math.floor((y-53)*.65),1,'#d9c48e');}
  for(let i=0;i<50;i++){
    const x=(i*31+9)%W,y=47+(i*11)%38;if(x>63&&x<108&&y>60)continue;
    if(i<30)rect(g,x,y,2,1,i%2?'#bbcd7c':'#719857');
    else flower(g,x,y,['#f5dabd','#f7e8ba','#deb8cb','#eeb77f'][i%4]);
  }
  tree(g,10,52);tree(g,176,49);
  // The empty crook explains the search; the small bell glints in the clover.
  rect(g,113,31,2,26,'#937357');rect(g,109,29,6,2,'#937357');rect(g,109,31,1,5,'#a48769');
  if(lit)bell(g,109,44,a);
  actor(g,64,76,{pet,scarf,pose:'sniff',time:t,shadow:'#6d925a'});
  actor(g,142,71,{breed:o.route?'corgi':'puff',pose:'sniff',dir:'left',time:t+.6,shadow:'#6d925a'});
  if(!lit)bell(g,102,71,a);
  flower(g,98,76,'#fce4b5');flower(g,108,76,'#eab3a4');
  if(sin(t*2)>.25)glint(g,lit?109:102,lit?31:60,a.core);
  for(const [x,y,c] of [[8,81,'#e9b7c8'],[19,85,'#fbe3af'],[39,82,'#eab5aa'],[163,83,'#f9dda6'],[174,80,'#e6b2c7']])flower(g,x,y,c);
  stamp(g,83+round(sin(t)*2),35+round(sin(t*2)),['p.p','ppp','.d.'],{p:'#f3be8c',d:'#846766'});
}
function pier(g,o){
  const {a,time:t,pet,scarf,lit}=o;
  rect(g,0,0,W,H,'#f1d3ac');rect(g,0,0,W,15,'#bfd7ce');
  cloud(g,18,13,35);cloud(g,138,9,30);sea(g,{top:29,bottom:H,time:t});
  hill(g,170,35,34,9,'#91a591','#708e8d');village(g,157,25);
  boat(g,103,58,{blue:o.route===1,time:0});
  // Exposed blue sky between cream panels makes the torn seam legible.
  if(!lit){
    for(let j=0;j<9;j++)rect(g,107+Math.floor(j/3)%2,45+j,2+j%2,1,'#65b7ba');
  }
  else {
    stamp(g,106,44,['..ddd..','.dgggd.','dgggggd','dgggggd','dgggggd','dgggggd','dgggggd','.dggggd','..dddd.'],{d:a.dark,g:a.glass});
    for(let j=0;j<4;j++){rect(g,107,45+j*2,1,1,'#fff1c8');rect(g,111,45+j*2,1,1,'#fff1c8');}
    rect(g,109,44,1,1,'#fff1c8');rect(g,109,52,1,1,'#fff1c8');
  }
  for(let x=0;x<W;x+=13){
    rect(g,x,67,13,19,'#946d5a');rect(g,x+1,68,11,18,'#cf9b6a');
    rect(g,x+1,68,10,1,'#edc28a');rect(g,x+4,74,1,9,'#b8825c');
    rect(g,x+2,70,1,1,'#856254');rect(g,x+9,82,1,1,'#856254');
  }
  for(const x of [8,173]){
    rect(g,x,54,5,28,'#735d58');rect(g,x+1,54,3,27,'#b78d69');rect(g,x-1,53,7,3,'#e5bd87');
    rect(g,x,59,5,2,'#75655a');rect(g,x,62,5,2,'#d1b18a');
  }
  actor(g,55,80,{pet,scarf,pose:'paw',time:t,shadow:'#99715d'});
  actor(g,147,80,{breed:o.route?'corgi':'puff',pose:lit?'happy':'paw',dir:'left',time:t+.4,shadow:'#99715d'});
  oval(g,96,79,7,2,'#99715d');oval(g,96,76,6,3,'#c4a26f');oval(g,96,76,3,1,'#887459');
  rect(g,104,75,10,2,'#d7c498');rect(g,110,73,4,1,'#e9d8b4');
  rect(g,123,73,2,6,'#7b807b');rect(g,120,74,8,2,'#9b8170');
  gull(g,69,21,t);gull(g,126,17,t+.2);
}
function letter(g,o){
  const {a,time:t,pet,scarf,lit}=o;
  rect(g,0,0,W,H,'#f1d1ac');rect(g,0,0,W,12,'#b6d2c9');
  oval(g,142,15,9,9,'#f8e7b6');cloud(g,24,12,31);sea(g,{top:26,bottom:51,time:t});
  hill(g,20,31,45,9,'#8ba08b','#788d82');village(g,2,22);
  rect(g,0,48,W,9,'#8c9791');rect(g,0,48,W,2,'#d1cdb2');rect(g,0,53,W,4,'#737e7a');
  for(let i=0;i<15;i++)rect(g,i*13+(i%2)*3,50,1,3,'#aab2a0');
  rect(g,0,57,W,29,'#cfb58c');rect(g,0,62,W,17,'#ecd19b');
  for(let i=0;i<34;i++)rect(g,(i*37)%W,61+i%23,2+i%4,1,i%2?'#e1c089':'#f6dfaa');
  tree(g,176,56);
  // Mailbox, flag and circular seal have no text at this tiny scale.
  rect(g,160,52,3,24,'#9a7359');rect(g,157,46,11,10,a.edge);rect(g,156,49,13,7,a.dark);
  rect(g,158,47,8,7,a.mid);rect(g,159,50,6,2,a.edge);rect(g,167,43,1,9,a.edge);rect(g,168,43,5,3,'#d77d62');
  const step=round(sin(t*1.7)*2);
  actor(g,33,76,{breed:'puff',pose:'walk',time:t+.25,shadow:'#bea27d'});
  actor(g,84+step,75,{pet,scarf,pose:'walk',time:t,shadow:'#bea27d'});
  actor(g,131,75,{breed:'corgi',pose:lit?'happy':'walk',time:t+.6,shadow:'#bea27d'});
  envelope(g,lit?157:100+step,lit?48:53,a);
  for(const [x,y,w] of [[9,70,6],[56,67,7],[62,73,5],[109,79,6]])rect(g,x-round(t*3)%3,y,w,1,'#f6e1b5');
  grass(g,7,86,'#7f9565','#b6bd7e');flower(g,177,82,'#f6d2ac');
}
function fireflies(g,o){
  const {a,time:t,pet,scarf,lit}=o;
  rect(g,0,0,W,H,'#53617e');rect(g,0,19,W,30,'#7e7b91');rect(g,0,37,W,12,'#a090a0');
  oval(g,127,13,6,6,'#ede7c8');oval(g,130,11,5,5,'#53617e');
  sea(g,{top:41,bottom:59,dusk:true,time:t});hill(g,41,52,73,14,'#536f77','#3c5a68');hill(g,162,52,52,14,'#446774','#345462');
  rect(g,0,59,W,27,'#3b5f60');hill(g,93,72,96,16,'#4b7568','#345e59');
  oval(g,48,60,28,5,'#456578');oval(g,47,59,25,3,'#668b96');
  rect(g,34,58,18,1,'#a1b9b0');rect(g,50,61,13,1,'#8dada5');
  tree(g,8,57,true);tree(g,176,60,true);
  for(let i=0;i<30;i++)rect(g,(i*37+5)%W,62+i%23,2+i%3,1,i%2?'#5c8971':'#3e665e');
  actor(g,83,78,{pet,scarf,pose:'walk',time:t,shadow:'#315557'});
  actor(g,139,78,{breed:'puff',dir:'left',pose:lit?'happy':'idle',time:t+.4,shadow:'#315557'});
  lantern(g,111,80,a,lit);
  for(let i=0;i<11;i++){
    const x=27+(i*37)%136+round(sin(t*.8+i*2)*3),y=20+(i*13)%35+round(sin(t*1.2+i)*2);
    const bright=sin(t*2+i)>.1;
    rect(g,x-1,y-1,3,3,a.glow);rect(g,x,y,1,1,bright?a.core:a.mid);
    if(bright&&i%3===0)glint(g,x,y,a.light);
  }
  for(const [x,y] of [[9,81],[20,85],[165,84],[175,80]]){grass(g,x,y,'#2e5456','#749b7f');flower(g,x+3,y,'#a9a4c5',true);}
}
function fog(g,o){
  const {a,time:t,pet,scarf,lit}=o;
  rect(g,0,0,W,H,'#9cabb7');rect(g,0,18,W,22,'#acbdc1');
  sea(g,{top:38,bottom:68,dusk:true,time:t});
  hill(g,154,56,52,16,'#778e8e','#5c757f');hill(g,3,61,41,13,'#6e8586','#536d78');
  for(let i=0;i<5;i++){
    const y=15+i*9,x=((i*43+round(t*2))%230)-40;
    rect(g,x,y,66,2,'#c0cbcb');rect(g,x+8,y+2,60,2,'#b6c4c6');
  }
  drawBeacon(g,144,61,{lit,route:o.route,time:t});
  rect(g,0,70,W,16,'#5d7779');hill(g,92,81,99,15,'#79918b','#5b7778');
  for(let i=0;i<21;i++)rect(g,(i*41)%W,73+i%12,3,1,i%2?'#9ca99b':'#647e7c');
  actor(g,65,82,{pet,scarf,dir:'right',time:t,shadow:'#536e70'});
  actor(g,108,82,{breed:'bear',dir:'up',time:t+.8,shadow:'#536e70'});
  lantern(g,86,80,a,true);
  rock(g,17,80,10,5);rock(g,168,80,12,5);grass(g,7,83,'#4b6870','#8b9b91');grass(g,178,78,'#4b6870','#8b9b91');
  // Low foreground mist moves slowly, without covering the dogs' faces.
  const drift=round(sin(t*.35)*5);
  rect(g,7+drift,83,51,2,'#a5b7b2');rect(g,128+drift,73,43,2,'#a8b9b5');
  if(lit)glint(g,144,25,a.core);
}
function homecoming(g,o){
  const {a,time:t,pet,scarf,lit}=o;
  rect(g,0,0,W,H,'#374c6c');rect(g,0,20,W,22,'#586d86');
  for(const [x,y] of [[10,10],[34,19],[58,8],[119,10],[148,15],[174,6]])rect(g,x,y,1,1,'#d7dfcd');
  oval(g,156,10,5,5,'#eddfb9');oval(g,158,8,4,4,'#374c6c');
  sea(g,{top:35,bottom:66,dusk:true,time:t});
  hill(g,92,61,40,12,'#6b8b86','#476b78');
  if(lit){
    // Opaque, stepped light bands preserve the hand-pixelled palette at 1×.
    for(let x=0;x<75;x++){
      const h=2+Math.floor((75-x)*.12);rect(g,x,28-h,1,h*2,'#737f88');
      rect(g,W-1-x,28-h,1,h*2,'#737f88');
    }
    for(let x=0;x<74;x+=2){rect(g,x,28,2,1,a.light);rect(g,W-2-x,28,2,1,a.light);}
    for(let i=0;i<8;i++)rect(g,84-i%3*3,45+i*2,15+i%3*6,1,a.mid);
  }
  boat(g,28+round(sin(t*.4)*2),48,{small:true,time:t,blue:o.route===1});
  boat(g,153-round(sin(t*.4)*2),51,{small:true,time:t+.4,blue:o.route===1});
  drawBeacon(g,92,58,{lit,route:o.route,time:t});
  rect(g,0,66,W,20,'#52736d');hill(g,91,85,110,17,'#6b8a74','#47695e');
  for(let i=0;i<25;i++)rect(g,(i*43+6)%W,70+i%15,2+i%2,1,i%2?'#8a9e77':'#527663');
  for(let x=8;x<177;x+=12){
    const y=57+round(sin((x-8)/168*Math.PI)*6);rect(g,x,y,12,1,'#41596a');rect(g,x+5,y+1,2,3,a.mid);
    if(lit)rect(g,x+5,y+1,1,2,a.core);
  }
  actor(g,27,82,{breed:'puff',dir:'right',pose:'happy',time:t+.2,shadow:'#45665e'});
  actor(g,69,83,{pet,scarf,dir:'down',pose:'happy',time:t,shadow:'#45665e'});
  actor(g,118,82,{breed:'corgi',dir:'left',pose:'happy',time:t+.4,shadow:'#45665e'});
  actor(g,159,83,{breed:'bear',dir:'left',pose:'happy',time:t+.6,shadow:'#45665e'});
  for(const [i,x] of [45,91,139].entries()){
    const on=lit||i<o.bells;
    lantern(g,x,i===1?82:83,a,on);
    if(on&&sin(t*3+i)>.1)glint(g,x,69,a.core);
  }
  flower(g,5,84,'#e2c6ac',true);flower(g,179,84,'#bdc9cb',true);
}

function postcardShore(g,o,moon=false){
  rect(g,0,0,W,H,moon?'#53617e':'#f7ddad');rect(g,0,20,W,20,moon?'#7b8399':'#c3dcd1');
  if(moon){oval(g,139,14,8,8,'#f4e8bd');oval(g,143,11,7,7,'#53617e');for(const [x,y] of [[23,9],[65,14],[97,7],[169,23]])rect(g,x,y,1,1,'#e1e6d2');}
  else{cloud(g,18,12,35);cloud(g,139,10,31);oval(g,100,17,7,7,'#fff0c1');}
  sea(g,{top:32,bottom:63,time:o.time,dusk:moon});
  hill(g,18,36,35,7,moon?'#647a89':'#94ad8c',moon?'#4c687b':'#75988a');
  for(let x=0;x<W;x+=2){const y=55+round(sin(x*.03)*5);rect(g,x,y,2,H-y,moon?'#acac9e':'#efd09a');rect(g,x,y,2,1,moon?'#c6d6c3':'#f6edd1');}
  for(let i=0;i<32;i++)rect(g,(i*37+9)%W,66+i%19,2,1,moon?'#bec0a7':'#f7dfad');
  grass(g,11,84,moon?'#587374':'#6c8b65',moon?'#91a391':'#a2b876');grass(g,176,83,moon?'#587374':'#6c8b65',moon?'#91a391':'#a2b876');rock(g,28,79,6,3);
}
function postcardCrab(g,o){
  postcardShore(g,o);actor(g,111,76,{pet:o.pet,scarf:o.scarf,pose:'sniff',dir:'left',time:o.time});
  actor(g,152,74,{breed:'puff',dir:'left',time:o.time+.5});
  const x=75+round(sin(o.time)*2),y=73;
  oval(g,x,y+3,8,2,'#c7a77e');oval(g,x,y,6,3,'#d67550');rect(g,x-3,y-2,6,2,'#f3a770');
  for(const s of [-1,1]){rect(g,x+s*7-(s<0?2:0),y-5,3,3,'#eb9762');rect(g,x+s*6,y-2,1,4,'#ba644c');for(let j=0;j<3;j++)rect(g,x+s*6-(s<0?3:0),y+j*2,4,1,'#ba644c');rect(g,x+s*3,y-5,1,3,'#bf7154');rect(g,x+s*3,y-5,1,1,'#354f5a');}
  rect(g,x-1,y,2,1,'#ffe0a5');gull(g,87,27,o.time);
}
function postcardGarden(g,o,highfive=false){
  rect(g,0,0,W,H,'#d2dfc0');rect(g,0,0,W,26,'#badbd4');cloud(g,24,13,35);cloud(g,131,18,32);
  hill(g,47,45,68,17,'#a1ba7d','#79a274');hill(g,152,44,61,15,'#96b889','#709a79');rect(g,0,51,W,35,'#8eaf69');
  tree(g,10,51);tree(g,176,50);
  for(let i=0;i<32;i++){const x=(i*41+8)%W,y=52+(i*11)%33;if(x>49&&x<151&&y>63)continue;flower(g,x,y,['#f9dfad','#e6b6c6','#eed2bc'][i%3]);}
  oval(g,94,77,51,7,'#a8be79');
  if(highfive){
    actor(g,77,77,{pet:o.pet,scarf:o.scarf,pose:'paw',dir:'down',lean:1,time:o.time,shadow:'#7f9e62'});
    actor(g,107,77,{breed:'puff',pose:'paw',dir:'down',lean:-1,time:o.time+.4,shadow:'#7f9e62'});
    glint(g,92,55,o.a.core);rect(g,87,51,1,2,o.a.mid);rect(g,97,51,1,2,o.a.mid);
  }else{
    actor(g,65,77,{pet:o.pet,scarf:o.scarf,pose:'sniff',time:o.time,shadow:'#7f9e62'});
    actor(g,132,76,{breed:'bear',pose:'sniff',dir:'left',time:o.time+.4,shadow:'#7f9e62'});
    for(const [x,y] of [[112,80],[127,81],[143,79]])grass(g,x,y,'#52835a','#b3cc79');
    flower(g,99,75,'#fce5b5');stamp(g,103,49+round(sin(o.time*2)),['p.p','ppp','.d.'],{p:'#edb38c',d:'#846766'});
  }
}
function postcardBall(g,o){
  postcardShore(g,o,true);actor(g,111,77,{pet:o.pet,scarf:o.scarf,pose:'bow',dir:'left',time:o.time,shadow:'#929d92'});
  const x=73,y=73;oval(g,x,y+4,8,2,'#8c9a93');oval(g,x,y,6,6,'#346d9b');oval(g,x-1,y-1,5,5,'#609fc2');
  rect(g,x-3,y-4,2,2,'#b3e1e1');rect(g,x-1,y-5,1,10,'#d6ecdf');rect(g,x,y-4,1,8,'#9ccdd3');
  rect(g,135,49,12,1,'#b3c9b9');rect(g,130,53,22,1,'#a9c2b4');
}
function postcardRun(g,o){
  postcardShore(g,o);rect(g,0,65,W,16,'#e8c68f');
  actor(g,37,77,{breed:'puff',pose:'walk',time:o.time+.25});
  actor(g,88+round(sin(o.time)*2),76,{pet:o.pet,scarf:o.scarf,pose:'walk',time:o.time});
  actor(g,141,76,{breed:'corgi',pose:'walk',time:o.time+.6});
  for(const [x,y] of [[14,74],[57,70],[65,77],[113,79]])rect(g,x,y,6,1,'#fce5b7');gull(g,78,25,o.time);
}
function postcardNap(g,o){
  rect(g,0,0,W,H,'#efd6b1');rect(g,0,42,W,14,'#cba582');rect(g,0,42,W,2,'#f9e4bd');rect(g,0,54,W,32,'#b88765');
  for(let y=57;y<H;y+=8){rect(g,0,y,W,1,'#966f59');for(let x=(y%3)*17;x<W;x+=43){rect(g,x,y+1,1,7,'#a67659');rect(g,x+5,y+5,16,1,'#c99a73');}}
  rect(g,15,7,48,36,'#9b795f');rect(g,18,10,42,29,'#759ca4');rect(g,18,10,42,14,'#6c839d');
  oval(g,47,17,4,4,'#f3e7bd');rect(g,18,29,42,10,'#75a9ab');rect(g,24,32,12,1,'#c4d9c3');rect(g,40,36,15,1,'#afcfc1');
  rect(g,37,10,2,29,'#e7d0ac');rect(g,18,24,42,2,'#e7d0ac');rect(g,12,40,54,3,'#f8e6bf');
  for(const x of [10,61]){rect(g,x,7,5,31,o.a.dark);rect(g,x+1,8,2,29,o.a.glass);}
  rect(g,137,19,23,17,'#a57d62');rect(g,139,21,19,13,'#fff0cf');flower(g,148,32,'#dda6a5');
  rect(g,127,45,40,3,'#8c6856');rect(g,131,48,3,18,'#9c745b');rect(g,161,48,3,18,'#9c745b');
  lantern(g,149,44,o.a,true);rect(g,132,39,9,5,'#80a3a2');rect(g,134,37,9,2,'#e8bc83');
  oval(g,91,75,43,9,'#946d65');oval(g,91,73,41,8,'#cf9b83');oval(g,91,71,30,7,o.a.dark);oval(g,91,69,29,6,o.a.glass);
  actor(g,91,72,{pet:o.pet,scarf:o.scarf,pose:'sleep',time:o.time,shadow:o.a.dark});
  envelope(g,129,72,o.a);stamp(g,151,72,['....h....','...hhh...','..hhhhh..','.hhhhhhh.','ddddddddd','.mmmmmmm.','..sssss..'],{h:'#fbe8c2',d:'#a98e73',m:'#e2c7a0',s:'#b4997c'});
}
function drawPostcard(g,n,o){
  [postcardCrab,postcardGarden,postcardBall,postcardRun,fireflies,(g,o)=>postcardGarden(g,o,true),postcardNap][n](g,o);
}

/** Paint one complete 184 × 86 illustration, clearing the previous frame.
 * chapter: 0..6; route 0: warm lanterns, 1: sea glass; lit: completed chapter.
 * Caller transforms and canvas state are preserved. No text is drawn. */
export function drawStory(ctx,{chapter=0,pet,scarf,route=0,lit=false,bells=0,time=0,postcard=false}={}){
  const n=Number.isFinite(chapter)?Math.max(0,Math.min(6,Math.floor(chapter))):0;
  ctx.save();
  try{
    ctx.imageSmoothingEnabled=false;ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
    ctx.beginPath();ctx.rect(0,0,W,H);ctx.clip();ctx.clearRect(0,0,W,H);
    const options={pet,scarf,bells,route:route===1?1:0,lit:Boolean(lit),time:clock(time),a:palette(route)};
    if(postcard)drawPostcard(ctx,n,options);
    else [beach,meadow,pier,letter,fireflies,fog,homecoming][n](ctx,options);
  }finally{ctx.restore();}
}

/** A 30 × 40 lighthouse overlay, anchored at the centre of its base (x,y).
 * Every pixel, including its halo and shadow, stays inside x-15..x+15,
 * y-40..y. Lit glass follows the route; nothing is cleared behind the tower. */
export function drawBeacon(ctx,x,y,{lit=false,route=0,time=0}={}){
  x=Number.isFinite(x)?round(x):0;y=Number.isFinite(y)?round(y):0;
  const a=palette(route),t=clock(time),previous=ctx.fillStyle;
  const r=(dx,dy,w,h,c)=>rect(ctx,x+dx,y+dy,w,h,c);
  try{
    if(lit){
      r(-12,-37,25,10,a.glow);r(-15,-34,30,4,a.glow);
      r(-10,-36,21,8,a.dark);r(-13,-32,26,2,a.mid);
    }
    r(-13,-3,26,3,'#546a70');r(-11,-4,22,2,'#bbc1aa');
    for(let j=0;j<23;j++){
      const w=j<8?6:j<17?7:8;
      r(-w,-27+j,w*2+1,1,'#d7d9bb');r(-w,-27+j,3,1,'#f3eccb');r(w-2,-27+j,3,1,'#9caeaa');
    }
    r(-6,-23,13,5,a.dark);r(-6,-23,4,5,a.mid);r(5,-23,2,5,a.edge);
    r(-7,-12,15,3,a.dark);r(-7,-12,4,3,a.mid);r(6,-12,2,3,a.edge);
    r(-2,-9,5,5,'#52656b');r(-1,-8,3,4,'#788d8c');r(1,-6,1,1,a.light);
    r(-1,-18,3,4,'#5e7d89');r(-1,-18,1,3,'#aecac3');
    r(-9,-29,19,3,'#546773');r(-8,-30,17,1,'#d2d3b5');
    r(-7,-36,15,7,a.edge);r(-6,-35,13,5,lit?a.light:'#71989c');
    r(-4,-35,3,5,lit?a.core:'#a6c1b6');r(-1,-36,1,7,a.edge);r(5,-36,1,7,a.edge);
    r(-9,-37,19,2,'#556673');r(-6,-39,13,2,'#718289');r(-3,-40,7,1,'#9a9990');
    r(-9,-27,1,2,'#788d8a');r(9,-27,1,2,'#788d8a');
    if(lit&&sin(t*2)>.25){r(-11,-33,1,1,a.core);r(12,-33,1,1,a.core);}
  }finally{ctx.fillStyle=previous;}
}
