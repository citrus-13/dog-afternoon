import {drawBeacon} from './town-story-art.js?v=hearth12';

// Same 240 × 320 grid and vanishing point as the traffic. All edges (even
// distant hills) are stair-stepped in whole pixels, like the village tiles.
const {round,floor,sin}=Math;
const mod=(n,k)=>((n%k)+k)%k;
function box(g,x,y,w,h,c){
  g.fillStyle=c;g.fillRect(round(x),round(y),Math.max(1,round(w)),Math.max(1,round(h)));
}
function tuft(g,x,y,w,h,c){
  box(g,x-w,y-h/2,2*w+1,h,c);box(g,x-w*.73,y-h*.85,w*1.52,h*1.65,c);
  box(g,x-w*.45,y-h,w*.92,h*2,c);
}
// The grove colours follow town-weather, with a second warm tree type
// retained on the winter headland just as it is in the square.
const pine=[
  ['#784853','#b3646a','#e48698','#ffaeb3','#ffe0d3'],
  ['#28583e','#36784a','#519a45','#93ce50','#d0ea6e'],
  ['#793d38','#aa4b31','#dd7138','#f5a640','#ffdb71'],
  ['#446880','#547d92','#78a2ae','#b9d5d7','#f2f9fa']
];
const turf=[
 ['#549450','#87c454','#a8d964','#c9e883'],['#4c9048','#7cb44b','#92c85c','#b6dd66'],
 ['#986039','#c5873e','#e6ac50','#ffdc7f'],['#759eae','#a4c6cf','#d7eced','#f5fcf6']
];
function tree(g,x,y,s,k){
  const [ink,shade,base,lit,top]=pine[k];
  const r=(a,b,w,h,c)=>box(g,x+a*s,y+b*s,w*s,h*s,c);
  r(-4,-15,9,16,'#613c35');r(-2,-12,5,12,'#985135');r(-2,-9,2,7,'#db8846');
  r(-6,-2,13,3,'#764430');
  for(let n=0;n<4;n++){
    const v=-12-n*7,w=15-n*3;
    r(1-w,v-6,w*2,8,ink);r(-w-1,v-5,w*2+2,5,shade);r(-w+4,v-1,w,3,shade);
    r(-w,v-8,w*2-3,7,base);r(3-w,v-11,w*2-8,6,base);
    r(-w+2,v-9,w*.65,7,lit);r(-w+1,v-6,w*.34,5,lit);
    r(-w+4,v-11,w,5,lit);r(w-7,v-8,4,4,lit);
    r(-w+4,v-11,w*.55,3,top);r(-w+2,v-8,2,2,top);
    r(-w+5,v-2,3,2,base);
  }
  r(-3,-46,7,6,lit);r(-2,-47,4,4,top);
  if(k===3){r(0,-17,4,3,lit);r(-4,-14,2,2,top);}
}
function cottage(g,x,y,teal,winter,lit){
  const roof=teal?['#214e4a','#36836b','#56a485','#b3dc99']:['#72372f','#a84c33','#d76a3b','#ffac5c'];
  const r=(a,b,w,h,c)=>box(g,x+a,y+b,w,h,c);
  r(-14,-18,29,18,'#614033');r(-12,-16,25,14,'#e1ac68');r(-11,-15,21,10,'#ffe0a0');
  r(-12,-3,25,2,'#9b6951');r(-4,-11,8,11,'#664235');r(-3,-10,6,10,'#407c58');r(-2,-9,3,4,'#ffd57c');r(1,-5,1,1,'#ffe199');
  for(const a of [-11,5]){
    r(a,-12,6,7,'#764636');r(a+1,-11,4,5,lit?'#fff4aa':'#ffb847');r(a+1,-11,2,2,'#fff5b4');
    r(a+3,-11,1,5,'#b66936');r(a-1,-5,8,2,'#945130');
    r(a,-6,6,2,'#528248');r(a+2,-7,2,2,'#ff815d');
  }
  r(6,-30,5,12,'#774031');r(7,-29,3,10,'#d58b51');r(5,-31,7,2,'#944934');
  for(let i=0;i<6;i++){
    const w=10+i*1.5;
    r(-w,-27+i*2,2*w+1,3,roof[0]);r(1-w,-27+i*2,2*w-2,2,roof[1]);
    r(2-w,-27+i*2,2*w-4,1,roof[2]);r(-w+3+(i%3)*5,-27+i*2,5,1,roof[3]);
  }
  r(-17,-16,35,2,roof[0]);r(-6,-21,12,6,'#744532');r(-4,-20,8,4,'#ffe29b');
  r(-3,-19,6,1,'#427966');r(-3,-20,1,3,'#427966');r(2,-20,1,3,'#427966');
  if(winter){r(-10,-28,20,2,'#f3fcff');r(-13,-23,6,2,'#e1f3f5');r(-16,-17,8,1,'#ffffff');r(6,-32,5,2,'#f3fcff');}
}
function sky(g,wet,night){
  const palette=night>.7?['#213055','#364875','#4b6792','#8099ae']:
    night>.22?['#8987b8','#d99c99','#ffbd87','#ffdfab']:
    wet?['#7696ad','#98bbca','#bcdadd','#e1e9da']:['#65badb','#86d3e6','#ade5ed','#fff1cb'];
  for(const [i,y] of [0,20,43,64].entries())box(g,0,y,240,23,palette[i]);
  if(!wet){
    const dark=night>.7;
    tuft(g,150,39,14,13,dark?'#6a84aa':'#fff1c4');tuft(g,150,39,11,11,dark?'#fff6ca':'#ffda79');
    if(dark){
      tuft(g,155,35,9,9,palette[1]);
      for(let i=0;i<30;i++)box(g,(i*53)%240,(i*41)%63,1+i%2,1,i%3?'#ffedb9':'#b4d2ec');
    }
  }
  for(const [x,y,w] of [[-2,43,37],[59,26,38],[81,37,22],[178,51,47],[213,35,32],[114,62,18]]){
    const c=night>.7?'#667eaa':wet?'#d4e5e9':'#fff9e0';
    box(g,x,y,w,4,c);box(g,x+5,y-3,w*.66,4,c);box(g,x+w*.4,y-6,w*.31,5,c);
    box(g,x-4,y+3,w+9,2,night>.7?'#4c6492':wet?'#bad5db':'#ffe6c1');
  }
}
// The backdrop is painted once per palette, not once per animation frame.
// The road and objects have their own parallax and are drawn over it.
function backdrop(g,k,wet,night){
  sky(g,wet,night);
  const winter=k===3,land=turf[k],lit=night>.35;
  for(let x=0;x<240;x+=2){
    const ridge=round(65+sin(x*.06)*4+sin(x*.15)*2+sin(x*.022)*6);
    box(g,x,ridge,2,85-ridge,'#96babe');
    const hill=round(74+sin(x*.074)*4+sin(x*.30)*1.3);
    box(g,x,hill,2,85-hill,winter?'#7aa6b5':'#619e84');
    if(winter)box(g,x,hill,2,3,'#c8e2e4');
  }
  box(g,0,84,240,236,'#31a8b2');box(g,0,85,240,3,'#60c8be');
  for(let j=0;j<68;j++){
    const x=(j*31)%120,y=89+(j*19)%105;
    box(g,x,y,5+j%21,1+j%4,j%3?'#41b7ba':'#60c8be');
    box(g,x+1,y,2+j%7,1,j%4?'#66d5ca':'#9bf6de');
  }
  // Rocks with foam and a short path to the town's own beacon.
  for(const [x,y,w,h] of [[12,99,10,5],[56,102,12,4],[32,97,26,9],[7,109,6,3],[74,94,5,3]]){
    box(g,x-w-2,y+h-2,w*2+6,3,'#a4edd8');tuft(g,x,y,w,h,'#426c73');
    tuft(g,x-1,y-2,w-1,h*.85,'#719198');tuft(g,x-1,y-4,w*.91,h*.55,land[1]);
    box(g,x-w*.72,y-h*.75-3,w*1.28,3,land[3]);box(g,x-w*.5,y+1,w*.5,2,'#a0a997');
  }
  drawBeacon(g,34,93,{lit,route:0});
  tree(g,15,93,.43,k);tree(g,52,93,.34,k===0?1:k);
  // Terraces and cliffs occupy the right side, down to the road edge.
  for(let y=84;y<320;y++){
    const edge=round(113+.35*(y-84)+sin(y*.17)*5+sin(y*.45)*2);
    box(g,edge-2,y,242-edge,1,'#abedd9');box(g,edge,y,242-edge,1,'#795745');
    box(g,edge+3,y,240-edge,1,'#b97d4b');box(g,edge+8,y,236-edge,1,'#e8ae69');
    box(g,edge+12,y,236-edge,1,land[0]);box(g,edge+15,y,236-edge,1,land[2]);
    if(y%5<2)box(g,edge+4,y,4,1,'#f2cd88');
  }
  for(let j=0;j<116;j++){
    const x=150+j*23%90,y=91+(j*41)%136;
    if(x<138+(y-84)*.37)continue;
    box(g,x,y,2+j%6,1+j%2,land[j%2?1:3]);
    if(j%5===1){box(g,x,y-2,2,3,land[0]);box(g,x-1,y-3,4,2,j%3?'#fff1c7':'#f87454');}
  }
  for(let i=0;i<22;i++){
    const x=234-i*3,y=89+i*2;
    box(g,x-11,y,24,3,'#deb76d');box(g,x-9,y,20,2,'#f5d38f');box(g,x-5,y,3,1,'#ffe9b2');
  }
  tree(g,155,87,.43,1);tree(g,167,89,.63,k);tree(g,203,87,.91,k);
  tree(g,235,84,.95,k===3?2:k);cottage(g,219,88,true,winter,lit);cottage(g,185,96,false,winter,lit);
  tree(g,235,108,.61,k);tree(g,206,113,.42,k===3?2:k);
  for(let j=0;j<3;j++){
    const x=221+j*7;
    box(g,x,110-j*3,3,6,'#84472e');box(g,x,110-j*3,2,4,'#ffc982');
    box(g,x-5,112-j*3,6,2,'#b57043');
  }
}
let cached=null;
function horizon(g,k,wet,night){
  const key=k+':'+wet+':'+(night>.7?3:night>.35?2:night>.22?1:0);
  if(!g.drawImage||typeof document==='undefined'){backdrop(g,k,wet,night);return;}
  if(cached?.key!==key){
    const canvas=document.createElement('canvas');canvas.width=240;canvas.height=320;
    backdrop(canvas.getContext('2d',{alpha:false}),k,wet,night);cached={canvas,key};
  }
  g.drawImage(cached.canvas,0,0);
}
function fishingBoat(g,x,y){
  box(g,x-16,y+2,34,2,'#abedd9');box(g,x-12,y-2,25,3,'#864131');
  box(g,x-9,y+1,18,2,'#634337');box(g,x-12,y-3,24,2,'#ff9b53');
  box(g,x,y-24,1,21,'#704635');box(g,x+1,y-24,6,3,'#f06441');
  for(let j=0;j<8;j++){
    box(g,x-2-j,y-21+j*2,j+1,2,j===6?'#eb7855':'#fff6d5');
    box(g,x+2,y-19+j*2,j+1,2,'#ffdc96');
  }
}
function shoreline(g,t,night){
  for(let i=0;i<22;i++){
    const x=mod(i*43+t*1.5,102)-7,y=90+mod(i*19,87);
    if(y<108&&x<67)continue;
    box(g,x,y,4+i%5,1,i%3?'#7ee9d3':'#fff6c1');
  }
  fishingBoat(g,43+sin(t*.21)*9,132+sin(t*1.8));
  if(night<.6)for(let i=0;i<3;i++){
    const x=92+sin(t*.28)*6-i*11,y=49+i*3+sin(t*1.5+i)*2,u=round(sin(t*4+i));
    box(g,x,y,2,1,'#38637a');box(g,x-3,y-1+u,3,1,'#38637a');box(g,x+2,y-1+u,3,1,'#38637a');
  }
}


function overpass(g,x,winter){
  // The grey lane recedes under a short stone arch at the far end of the bay.
  for(const [w,y,h,c] of [[19,79,9,'#436d71'],[16,76,8,'#668b8a'],[12,73,4,'#789591'],[11,72,2,winter?'#f2f9fa':'#a2c65a']]){
    box(g,x-w,y,2*w,h,c);
  }
  for(const j of [-15,-11,10,14])box(g,x+j,80+mod(j,3),3,2,'#90aca4');
  box(g,x-8,80,16,6,'#a4b9ac');box(g,x-6,78,12,4,'#a4b9ac');
  box(g,x-6,81,12,6,'#465660');box(g,x-4,79,8,4,'#465660');
  box(g,x-5,82,2,2,'#ffdb75');box(g,x+3,82,2,2,'#ffdb75');
}
function road(g,d,center,wet,winter){
  const pavement=wet?['#778795','#7d8d96','#9bb9bf','#647584']:winter?
    ['#93a2a3','#96a5a4','#b1c7c7','#788d96']:['#a79c8e','#ac9f8f','#c6b7a3','#917e73'];
  for(let y=84;y<320;y++){
    const s=(y-84)/180,x=center(s),w=102*s;
    const z=18/Math.max(.01,s)-18+d;
    const span=(width,c)=>box(g,x-width,y,round(x+width)-round(x-width),1,c);
    span(w+13*s,'#684734');
    span(w+11*s,winter?'#d9eceb':mod(z,5)<2.5?'#e1ac68':'#ffce83');
    span(w+3*s,pavement[3]);span(w,pavement[Number(mod(z,10)<5)]);
    if(s<.06)continue;
    for(const lane of [-1,1]){
      if(mod(z,8)<3.8)box(g,x+(lane*34-1.2)*s,y,2.4*s,1,'#fff2c8');
      box(g,x+(lane*98-1)*s,y,2*s,1,'#ffdea2');
    }
  }
  // These marks move in world space alongside the lane dashes.
  for(let i=0;i<136;i++){
    const z=mod(i*13.9-d,47)-4,s=18/(18+z),y=84+180*s,lane=((i*43)%137-68)/68;
    const x=center(s)+lane*92*s;
    if(y>=320||Math.abs(Math.abs(lane)-.37)<.05)continue;
    box(g,x,y,(i%3+1)*s,s,i%3?pavement[3]:pavement[2]);
    if(i%5===1)box(g,x+1,y+1,3*s,1,pavement[2]);
    if(wet&&i%8===0)box(g,x-4,y+2,11*s,s,'#abc3ca');
  }
}
function fence(g,d,center,k,t,night){
  const winter=k===3;
  // Draw each back rail behind the posts. The moving posts and the lane
  // markings use the same distance so their feet don't slide on turns.
  for(let y=89;y<320;y++){
    const s=(y-84)/180,mid=center(s);
    for(const dir of [-1,1]){
      const x=mid+dir*111*s;
      box(g,x-2*s,y-9*s,4*s,1,'#84472e');
      box(g,x-s,y-9*s,2*s,1,winter?'#ecf6f5':'#ffd584');
    }
  }
  for(let i=15;i>=0;i--){
    const z=i*8-mod(d,8)-4,j=mod(i+floor(d/8),24);
    const s=18/(18+z),y=84+180*s,mid=center(s),left=mid-112*s,right=mid+112*s;
    const shadow=j%3===0?36:14;
    box(g,right-shadow*s,y,shadow*s,3*s,'#53586655');
    box(g,left,y,8*s,2*s,'#5358664a');
    if(j%3===0&&s>.17){
      tree(g,right+17*s,y-2*s,s*1.1,k===3&&j%2?2:k);
    }
    for(const x of [left,right]){
      box(g,x-3*s,y-14*s,6*s,15*s,'#774630');
      box(g,x-2*s,y-14*s,4*s,13*s,'#d28e4b');box(g,x-2*s,y-13*s,1.8*s,11*s,'#ffd584');
      box(g,x-3*s,y-15*s,6*s,3*s,winter?'#f3fcff':'#ffe091');
      if(s>.45)box(g,x-s,y-9*s,2*s,2*s,'#914836');
    }
    if(j%4===1&&s>.14){
      const x=left-6*s;
      box(g,x-s,y-38*s,2*s,38*s,'#774630');box(g,x-s,y-39*s,3*s,3*s,'#ffcc6d');
      for(let f=0;f<7;f++){
        const h=12-f*1.3;
        box(g,x+(f*2+1)*s,y-(32+h/2-sin(t*4+f*.46))*s,2*s,h*s,f===1?'#ffe091':'#de5436');
      }
    }
    if(j%4===2&&s>.2){
      const x=right+6*s;
      box(g,x-s,y-29*s,3*s,29*s,'#674431');
      box(g,x-5*s,y-32*s,11*s,14*s,'#573d30');
      box(g,x-4*s,y-30*s,8*s,10*s,night>.35?'#fff5b4':'#ffbf6b');
      box(g,x,y-30*s,s,10*s,'#9b5531');
      box(g,x-6*s,y-34*s,13*s,3*s,'#28644d');box(g,x-4*s,y-36*s,9*s,2*s,winter?'#ffffff':'#56a370');
    }
  }
}
export function drawCoast(g,{distance=0,time=0,bend=0,shift=0,reduced=false,climate,night=0}={}){
  const d=Number.isFinite(distance)?distance:0,t=reduced||!Number.isFinite(time)?0:time;
  const b=Number.isFinite(bend)?bend:0,sh=Number.isFinite(shift)?shift:0;
  const center=s=>120+sh*s+b*(1-s)*(1-s);
  const k=turf[climate?.season]?climate.season:1;
  const wet=climate?.rain??/小雨|阵雨/.test(climate?.weather);
  g.save();g.imageSmoothingEnabled=false;
  horizon(g,k,wet,night);shoreline(g,t,night);
  overpass(g,center(0),k===3);
  road(g,d,center,wet,k===3);fence(g,d,center,k,t,night);
  if(night>0){
    box(g,0,57,240,263,'rgba(33,50,109,'+(.52*night)+')');
    // Keep windows and the beacon luminous; the runner and traffic stay clear.
    if(night>.35){
      drawBeacon(g,34,93,{lit:true});
      for(const [x,y] of [[219,88],[185,96]])for(const a of [-10,6]){
        box(g,x+a,y-11,4,5,'#ffcc63');box(g,x+a,y-11,2,4,'#fff4ae');
      }
      for(let i=0;i<14;i++){
        const y=108+i*3;
        box(g,31+sin(i*4+t)*3,y,(14-i)*.56,1,'#ffd87b9c');
      }
    }
  }
  g.restore();
}
