/** Original hand-pixelled garden objects. No images, fonts, DOM or imports.
 * drawItem: 16x16, integer center. drawCrop/drawDecor: bottom center.
 * Coordinates are rounded once; every mark is an integer rectangle.
 */
const C = {
  ink:'#654535', wood:'#946244', tan:'#c28d59', cream:'#ffe6ad', pale:'#fff4cf',
  gold:'#eab65d', orange:'#ea9349', rust:'#b85b39', red:'#ca6652', pink:'#f39b87',
  green:'#639751', leaf:'#91b962', deep:'#3f7049', teal:'#609b92', blue:'#8ec9c2',
  white:'#fff0c9', yellow:'#f2cf69', violet:'#b88dba', dark:'#483e38'
};

function pen(ctx,x,y,night=0) {
  const ox=Math.round(x),oy=Math.round(y),d=Math.max(0,Math.min(1,Number(night)||0));
  const colors={};
  const r=(a,b,w,h,c,lit=false)=>{
    c=C[c]||c;
    if(d&&!lit) {
      if(!colors[c]) {
        const n=parseInt(c.slice(1),16);
        colors[c]='#'+[n>>16,n>>8&255,n&255].map((v,i)=>Math.round(v*(1-d*[.39,.34,.16][i])).toString(16).padStart(2,'0')).join('');
      }
      c=colors[c];
    }
    ctx.fillStyle=c;ctx.fillRect(ox+a,oy+b,w,h);
  };
  const p=(points,c,lit=false)=>{
    const min=Math.min(...points.map(v=>v[1])),max=Math.max(...points.map(v=>v[1]));
    for(let b=min;b<max;b++){
      const hits=[];
      for(let i=0;i<points.length;i++){
        const a=points[i],z=points[(i+1)%points.length],scan=b+.5;
        if((a[1]<=scan&&z[1]>scan)||(z[1]<=scan&&a[1]>scan))hits.push(a[0]+(scan-a[1])*(z[0]-a[0])/(z[1]-a[1]));
      }
      hits.sort((a,b)=>a-b);
      for(let i=0;i+1<hits.length;i+=2){const a=Math.ceil(hits[i]-.5),z=Math.ceil(hits[i+1]-.5);if(z>a)r(a,b,z-a,1,c,lit);}
    }
  };
  return {r,p};
}

function flower(r,x,y,color='white') {
  r(x+1,y,2,6,color);r(x-1,y+2,6,2,color);r(x+1,y+2,2,2,'gold');r(x+1,y+2,1,1,'pale');
}
function leaves(r,x,y) {
  r(x,y,1,7,'deep');r(x-4,y+1,4,2,'green');r(x-3,y,2,1,'leaf');r(x+1,y+3,4,2,'green');r(x+2,y+2,3,1,'leaf');
}
function bone(r,color='cream') {
  r(-6,-4,3,3,'ink');r(3,-4,3,3,'ink');r(-7,-3,4,6,'ink');r(3,-3,4,6,'ink');r(-6,2,3,2,'ink');r(3,2,3,2,'ink');r(-4,-2,8,4,'ink');
  r(-6,-2,3,4,color);r(3,-2,3,4,color);r(-5,-3,2,6,color);r(3,-3,2,6,color);r(-3,-1,6,2,color);
  r(-5,-3,1,2,'pale');r(3,-3,1,2,'pale');r(-3,-1,5,1,'pale');r(-5,2,2,1,'gold');r(3,2,2,1,'gold');
}

/** Supported ids: biscuit carrot pumpkin daisy pinecone shell feather ball
 * acorn button bell bow bone shovel can bag kennel lamp mat planter duck windmill. */
export function drawItem(ctx,id,x,y) {
  const {r,p}=pen(ctx,x,y);
  switch(id) {
    case 'biscuit': case 'bone':
      bone(r,id==='biscuit'?'gold':'cream');
      if(id==='biscuit'){r(-5,0,1,1,'wood');r(4,-1,1,1,'wood');r(1,0,1,1,'tan');} break;
    case 'carrot':
      p([[-3,-2],[4,-2],[3,2],[-2,7],[-4,5]],'ink');p([[-2,-2],[3,-2],[2,2],[-2,6],[-3,4]],'orange');
      r(-2,-1,2,4,'yellow');r(0,1,2,1,'rust');r(-2,4,2,1,'rust');
      r(-1,-6,2,4,'deep');r(-4,-6,2,2,'green');r(-3,-5,2,3,'green');r(1,-5,3,2,'leaf');r(3,-6,2,2,'green');break;
    case 'pumpkin':
      r(-1,-7,2,3,'wood');r(1,-6,3,1,'green');r(-4,-4,8,1,'ink');r(-6,-3,12,8,'ink');r(-4,5,8,2,'ink');
      r(-5,-2,10,7,'rust');r(-3,-3,6,9,'orange');r(-1,-3,3,9,'gold');r(-4,-2,1,6,'orange');r(3,-2,1,6,'orange');r(-2,-2,1,6,'yellow');r(-4,-2,2,1,'cream');break;
    case 'daisy':
      leaves(r,0,0);flower(r,-1,-7);r(-3,-5,1,2,'gold');break;
    case 'pinecone':
      p([[0,-7],[4,-4],[6,2],[3,6],[-3,6],[-6,2],[-4,-4]],'ink');
      p([[0,-6],[3,-3],[4,2],[2,5],[-2,5],[-4,2],[-3,-3]],'wood');
      for(let b=-3;b<5;b+=3){r(-2,b,2,2,'tan');r(1,b+1,2,2,'gold');r(-4,b+2,2,1,'tan');}r(-1,-5,2,1,'cream');break;
    case 'shell':
      p([[-6,3],[-7,-1],[-5,-4],[-2,-6],[2,-6],[5,-4],[7,0],[4,4],[1,6],[-1,6]],'ink');
      p([[-5,2],[-6,-1],[-4,-3],[-1,-5],[2,-5],[4,-3],[6,0],[3,3],[0,5]],'pink');
      p([[-4,-3],[-2,-4],[0,4],[-1,3]],'cream');p([[0,-5],[1,-5],[1,3],[0,4]],'pale');p([[4,-3],[5,-1],[2,3],[1,4]],'cream');r(-1,4,3,1,'gold');break;
    case 'feather':
      p([[3,-7],[6,-6],[6,-2],[3,3],[-2,5],[-5,7],[-5,5],[-3,3],[-3,-1],[0,-5]],'ink');
      p([[3,-6],[5,-5],[4,-1],[1,3],[-2,4],[-2,-1],[0,-4]],'blue');
      p([[3,-5],[4,-5],[-4,6],[-5,6]],'cream');r(1,-4,2,1,'pale');r(-1,0,2,1,'pale');r(2,0,2,1,'teal');break;
    case 'ball':
      r(-3,-6,6,12,'ink');r(-5,-4,10,8,'ink');r(-6,-2,12,4,'ink');r(-3,-5,6,10,'leaf');r(-4,-3,8,6,'leaf');r(-5,-1,10,2,'leaf');
      r(-3,-4,3,2,'yellow');r(-4,-2,2,3,'yellow');r(3,-3,1,3,'cream');r(2,0,1,2,'cream');r(0,2,2,1,'cream');r(-3,3,3,1,'cream');r(-2,-4,2,1,'pale');break;
    case 'acorn':
      r(0,-7,2,3,'ink');r(-4,-4,8,3,'ink');r(-5,-2,10,3,'ink');p([[-4,1],[4,1],[3,4],[0,7],[-3,4]],'ink');
      p([[-3,1],[3,1],[2,4],[0,6],[-2,4]],'gold');r(-3,-3,6,3,'wood');r(-4,-1,8,1,'tan');r(-2,-3,1,1,'cream');r(1,-2,1,1,'gold');r(-2,1,1,3,'cream');break;
    case 'button':
      r(-3,-6,6,12,'ink');r(-5,-4,10,8,'ink');r(-6,-2,12,4,'ink');r(-3,-5,6,10,'teal');r(-4,-3,8,6,'blue');r(-5,-1,10,2,'blue');r(-3,-4,5,1,'pale');
      for(const a of [-2,1])for(const b of [-2,1])r(a,b,1,1,'ink');r(-2,4,5,1,'teal');break;
    case 'bell':
      r(-1,-7,2,2,'ink');r(-3,-5,6,2,'ink');p([[-4,-3],[4,-3],[4,1],[6,3],[6,5],[-6,5],[-6,3],[-4,1]],'ink');
      p([[-2,-4],[2,-4],[3,-2],[3,2],[5,4],[-5,4],[-3,2],[-3,-2]],'gold');r(-2,-3,2,5,'cream');r(-4,3,8,1,'yellow');r(-1,5,2,2,'wood');break;
    case 'bow':
      p([[-7,-5],[-4,-5],[0,-2],[4,-5],[7,-5],[7,3],[4,3],[1,1],[3,6],[0,6],[-1,3],[-3,6],[-6,6],[-3,1],[-7,3]],'ink');
      p([[-6,-4],[-4,-4],[-1,-1],[-1,0],[-6,2]],'pink');p([[6,-4],[4,-4],[1,-1],[1,0],[6,2]],'red');r(-1,-2,3,4,'gold');r(-1,-2,2,1,'cream');r(-5,-3,1,3,'cream');r(3,-2,2,1,'pink');r(-4,3,2,2,'red');r(0,3,2,2,'pink');break;
    case 'shovel':
      r(-3,-7,6,4,'ink');r(-2,-6,4,2,'tan');r(-1,-6,2,1,'dark');r(-1,-3,2,7,'wood');r(-1,-3,1,6,'gold');
      p([[-4,1],[4,1],[4,5],[1,7],[-1,7],[-4,5]],'ink');p([[-3,2],[3,2],[3,4],[0,6],[-3,4]],'teal');r(-2,2,2,3,'blue');break;
    case 'can':
      r(-5,-5,7,3,'ink');r(-4,-4,5,2,'cream');r(-7,-1,3,5,'ink');r(-6,0,2,3,'teal');r(-5,-2,9,8,'ink');r(-4,-1,7,6,'teal');r(-3,-1,2,5,'blue');r(-4,-2,7,1,'blue');r(-4,5,7,1,'deep');
      p([[3,2],[5,0],[5,-3],[7,-3],[7,2],[4,5]],'ink');p([[3,2],[6,-1],[6,2],[4,4]],'blue');r(4,-4,3,2,'teal');r(4,-4,3,1,'cream');break;
    case 'bag':
      r(-3,-7,6,4,'ink');r(-2,-6,4,2,'gold');r(-5,-4,10,10,'ink');r(-6,-1,12,5,'ink');r(-4,-3,8,9,'tan');r(-4,-3,8,4,'gold');r(-3,-3,6,1,'cream');
      r(-3,2,6,4,'wood');r(-2,2,4,3,'orange');r(-2,2,4,1,'gold');r(-1,-1,2,3,'wood');r(-1,0,2,1,'cream');r(-5,0,1,3,'gold');break;
    case 'kennel':
      r(-6,-1,12,8,'ink');r(-5,0,10,6,'red');p([[-8,0],[0,-7],[8,0]],'ink');p([[-6,-1],[0,-6],[6,-1]],'pink');r(-2,1,4,6,'ink');r(-1,0,2,1,'ink');r(-5,1,1,4,'gold');break;
    case 'lamp':
      r(-1,-2,2,8,'wood');r(-4,6,8,1,'ink');r(-4,-6,8,5,'ink');r(-3,-5,6,3,'yellow');r(-2,-5,2,2,'pale');p([[-5,-6],[0,-8],[5,-6]],'green');r(-1,-5,1,4,'wood');break;
    case 'mat':
      p([[-5,-5],[6,-5],[8,5],[-7,5]],'ink');p([[-4,-4],[5,-4],[7,4],[-6,4]],'cream');
      for(let a=-4;a<6;a+=3)r(a,-3,1,7,'pink');for(let b=-3;b<4;b+=3)r(-5,b,11,1,'red');r(1,-3,4,4,'wood');r(1,-3,4,1,'gold');break;
    case 'planter':
      r(-7,1,14,2,'ink');r(-6,3,12,4,'wood');r(-5,3,10,2,'tan');leaves(r,-4,-4);leaves(r,3,-4);flower(r,-5,-7,'pink');flower(r,2,-6,'yellow');r(-7,1,14,1,'gold');break;
    case 'duck':
      r(0,-6,5,7,'ink');r(-1,-5,7,4,'ink');r(-6,-1,11,6,'ink');r(-4,5,7,1,'ink');r(0,-5,4,5,'yellow');r(-5,0,9,4,'yellow');r(-3,4,5,1,'gold');r(3,-4,1,1,'ink');r(5,-3,2,2,'orange');r(-4,0,4,2,'cream');r(-1,2,3,1,'gold');break;
    case 'windmill':
      r(-1,-1,2,8,'wood');p([[0,-1],[-6,-1],[-6,-6]],'pink');p([[0,-1],[0,-7],[5,-7]],'blue');p([[0,-1],[6,-1],[6,4]],'yellow');p([[0,-1],[0,5],[-5,5]],'leaf');r(-1,-2,2,2,'ink');r(-1,-2,1,1,'cream');break;
  }
}

/** stage 0 seed, 1 sprout, 2 mature. No ground or cast shadow. */
export function drawCrop(ctx,id,stage,x,y) {
  if(!['carrot','pumpkin','daisy'].includes(id))return;
  const {r,p}=pen(ctx,x,y);
  const s=Math.max(0,Math.min(2,Math.floor(stage)));
  if(s===0){r(-2,-2,4,2,'wood');r(-1,-2,2,1,'gold');return;}
  if(s===1){r(0,-5,1,5,'deep');r(-4,-6,4,2,'green');r(-3,-7,2,1,'leaf');r(1,-5,4,2,'green');r(2,-6,2,1,'leaf');r(0,-6,1,2,'green');return;}
  if(id==='carrot'){
    r(-3,-5,7,5,'rust');r(-2,-6,5,5,'orange');r(-1,-5,2,4,'yellow');r(2,-2,1,2,'rust');
    p([[0,-5],[-8,-10],[-8,-14],[-5,-13],[1,-7]],'deep');p([[0,-6],[-5,-11],[-5,-15],[-3,-14],[2,-7]],'green');
    p([[0,-6],[-2,-16],[0,-20],[2,-18],[2,-7]],'green');r(-1,-17,1,7,'leaf');
    p([[1,-6],[3,-15],[7,-17],[8,-14],[4,-7]],'deep');p([[2,-6],[5,-12],[9,-12],[8,-9],[4,-6]],'green');r(5,-12,3,1,'leaf');
  }else if(id==='pumpkin'){
    r(-7,-7,14,5,'ink');r(-5,-10,11,9,'ink');r(-3,-11,6,11,'ink');r(-6,-7,12,5,'rust');r(-4,-9,9,8,'orange');r(-2,-10,5,9,'gold');
    r(-1,-9,2,7,'orange');r(-3,-8,1,6,'yellow');r(-5,-6,1,3,'gold');r(4,-6,1,3,'rust');r(-1,-13,2,4,'wood');r(0,-13,1,2,'tan');
    p([[1,-12],[5,-16],[9,-15],[8,-12],[3,-11]],'deep');r(4,-14,4,1,'green');r(6,-15,2,1,'leaf');r(-7,-2,2,1,'green');r(-8,-3,1,2,'deep');
  }else{
    leaves(r,0,-8);r(-4,-12,1,9,'deep');r(5,-13,1,11,'deep');r(-6,-7,3,1,'green');r(3,-5,3,1,'leaf');
    flower(r,-6,-17,'white');flower(r,3,-18,'pink');flower(r,-1,-13,'white');
  }
}

/** Decoration bounds: [-17,-42,34,42]. Lamp [-8,-45,16,45].
 * time is seconds, night is 0..1. No cast shadows, except lamp's lit glass. */
export function drawDecor(ctx,id,x,y,time=0,night=0) {
  const {r,p}=pen(ctx,x,y,night);
  if(id==='kennel'){
    r(-13,-21,26,20,'ink');r(-12,-19,23,17,'red');r(-11,-18,2,15,'pink');r(10,-18,2,17,'rust');
    for(let b=-16;b<-2;b+=5){r(-11,b,21,1,'rust');r(-11,b+1,21,1,'pink');}
    p([[-17,-20],[0,-36],[17,-20],[17,-17],[-17,-17]],'ink');p([[-15,-21],[0,-34],[15,-21]],'red');p([[-15,-21],[0,-34],[0,-31],[-12,-20]],'pink');
    p([[0,-34],[15,-21],[11,-21],[-2,-32]],'rust');r(-16,-20,32,2,'wood');r(-14,-20,27,1,'gold');
    r(-6,-14,12,13,'ink');r(-4,-17,8,16,'ink');r(-2,-18,4,1,'ink');r(-4,-13,8,12,'dark');
    r(-7,-13,1,12,'cream');r(6,-13,1,12,'tan');r(-5,-16,1,3,'cream');r(-3,-18,6,1,'cream');
    r(-2,-26,4,2,'cream');r(-4,-27,2,4,'cream');r(2,-27,2,4,'cream');r(-3,-27,1,1,'pale');
    r(-14,-2,28,2,'wood');r(-13,-2,26,1,'tan');r(-6,-1,12,1,'gold');
  } else if(id==='lamp'){
    r(-5,-3,10,3,'ink');r(-4,-3,8,1,'tan');r(-2,-31,4,29,'ink');r(-1,-30,1,27,'tan');
    r(-6,-39,12,12,'ink');r(-5,-38,10,9,'gold',true);r(-4,-37,8,7,night>.2?'yellow':'cream',true);r(-4,-37,2,6,'pale',true);
    r(-1,-38,2,10,'wood');r(-5,-29,10,2,'wood');r(-6,-40,12,2,'deep');p([[-8,-40],[0,-45],[8,-40]],'ink');p([[-6,-41],[0,-44],[6,-41]],'green');r(-2,-44,3,1,'leaf');
  } else if(id==='mat'){
    p([[-12,-21],[12,-21],[17,-3],[14,0],[-15,0],[-17,-3]],'wood');p([[-11,-20],[11,-20],[15,-2],[-15,-2]],'cream');
    for(let b=-19;b<-2;b+=4){const spread=Math.floor((b+20)/4);r(-11-spread,b,22+spread*2,2,'pink');}
    for(let a=-10;a<12;a+=5)r(a,-19,2,17,'pink');
    for(let b=-19;b<-2;b+=4)for(let a=-10;a<12;a+=5)r(a,b,2,2,'red');
    for(let a=-13;a<15;a+=3)r(a,-2,1,2,'cream');
    r(2,-23,10,10,'ink');r(3,-22,8,7,'gold');r(4,-21,6,5,'cream');r(3,-18,10,9,'wood');r(4,-17,8,7,'tan');r(3,-18,10,2,'gold');
    for(let a=5;a<12;a+=3)r(a,-16,1,6,'wood');r(4,-13,8,1,'gold');r(-8,-11,6,5,'white');r(-7,-10,4,3,'gold');r(-6,-9,2,1,'rust');
  } else if(id==='planter'){
    leaves(r,-10,-14);leaves(r,-2,-18);leaves(r,8,-14);leaves(r,3,-20);
    flower(r,-12,-20,'pink');flower(r,-4,-23,'white');flower(r,6,-21,'yellow');flower(r,1,-26,'violet');
    r(-16,-12,32,4,'ink');r(-15,-11,30,2,'gold');r(-14,-8,28,7,'wood');r(-13,-8,26,6,'tan');r(-12,-8,2,6,'gold');r(10,-8,3,6,'wood');
    r(-14,-2,28,2,'ink');r(-12,-2,24,1,'wood');r(-6,-8,1,6,'wood');r(4,-8,1,6,'wood');r(-14,-11,28,1,'cream');
  } else if(id==='duck'){
    p([[-12,-13],[-8,-10],[-2,-11],[-2,-17],[0,-21],[7,-21],[10,-18],[10,-12],[7,-9],[8,-6],[5,-2],[-6,-2],[-11,-5]],'ink');
    p([[-11,-11],[-7,-8],[-1,-9],[-1,-16],[1,-20],[6,-20],[9,-17],[9,-13],[5,-10],[7,-6],[4,-3],[-6,-3],[-10,-6]],'yellow');
    r(1,-19,5,2,'cream');r(6,-17,2,2,'ink');r(6,-17,1,1,'pale');r(9,-15,5,2,'rust');r(9,-15,4,1,'orange');
    r(-7,-7,9,3,'gold');r(-7,-8,7,2,'cream');r(-4,-3,8,1,'orange');
  } else if(id==='windmill'){
    r(-1,-28,3,28,'wood');r(-1,-27,1,26,'gold');
    // Four integer-rasterized paper vanes rotate without filtered images.
    const angle=(Number(time)||0)*.8,cy=-27;
    const turn=(a,b)=>[Math.round(a*Math.cos(angle)-b*Math.sin(angle)),cy+Math.round(a*Math.sin(angle)+b*Math.cos(angle))];
    for(let i=0;i<4;i++){
      const a=i*Math.PI/2,rot=(u,v)=>turn(u*Math.cos(a)-v*Math.sin(a),u*Math.sin(a)+v*Math.cos(a));
      p([rot(0,0),rot(-10,-2),rot(-10,-11),rot(-1,-9)],'ink');
      p([rot(-1,-1),rot(-9,-3),rot(-9,-10),rot(-2,-8)],['pink','blue','yellow','leaf'][i]);
      p([rot(-1,-1),rot(-9,-3),rot(-9,-5)],['red','teal','orange','green'][i]);
    }
    r(-2,cy-2,5,5,'wood');r(-1,cy-1,3,3,'gold');r(-1,cy-1,1,1,'pale');
  }
}
