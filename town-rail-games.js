import {drawDog} from './town-dogs.js?v=release10';
const hues=['#ffc753','#8ad6a1','#9ecff9'],names=['太阳','叶子','月亮'];
const shape=[
  ['...#...','.#...#.','..###..','#.###.#','..###..','.#...#.','...#...'],
  ['.....##','..#####','.###.##','###.##.','##.###.','.####..','#......'],
  ['..###..','.##....','##.....','##....#','###..##','.#####.','..###..'],
  ['.##.##.','#######','#######','.#####.','..###..','...#...'],
  ['..#.#..','#.#.#.#','#.....#','..###..','.#####.','.#####.','..#.#..']
];
function box(g,x,y,w,h,c){g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),w,h);}
function glyph(g,i,x,y,c,z=1){
  shape[i].forEach((row,j)=>[...row].forEach((v,k)=>{if(v==='#')box(g,x+(k-3)*z,y+(j-3)*z,z,z,c);}));
}
function twilight(g,t){
  ['#353462','#514679','#80578a','#c57689','#f09d83','#f8c083'].forEach((c,i)=>box(g,0,i*13,240,13,c));
  for(let i=0;i<36;i++){
    const x=i*83%240,y=3+i*37%55;
    box(g,x,y,1,1,'#ffe6b4');
    if(Math.sin(t*2+i)>.88){box(g,x-1,y,3,1,'#fffada');box(g,x,y-1,1,3,'#fffada');}
  }
  glyph(g,2,208,23,'#ffe5a0',3);
  for(let i=0;i<40;i++){
    const y=56+Math.round(Math.sin(i*.4)*8+Math.cos(i*.8)*4);
    box(g,i*6,y,6,80-y,'#644876');
    box(g,i*6,y,6,2,'#a35c89');
  }
  box(g,0,76,240,27,'#403759');
  for(let i=0;i<15;i++){
    const x=i*17-6,y=61+i*73%15;
    box(g,x,y,14,80-y,'#433858');
    for(let k=0;k<4;k++)box(g,x+k*2,y-k,14-k*4,2,'#302d4c');
    box(g,x+3,y+3,3,4,'#ffd680');box(g,x+9,y+3,2,4,'#fda273');
  }
  for(const x of [11,225]){
    box(g,x,32,4,55,'#422a42');box(g,x+1,36,1,50,'#996054');
    box(g,x-6,23,16,15,'#3f2a40');box(g,x-8,20,20,4,'#332637');box(g,x-3,17,10,3,'#55334a');
    box(g,x-4,24,12,11,'#ffb553');box(g,x-3,25,10,7,'#fff6b8');box(g,x+1,23,2,13,'#6d4543');
  }
  for(let x=0;x<240;x+=24)box(g,x+4,74,4,17,'#5e3541');
  box(g,0,73,240,4,'#683c49');box(g,0,72,240,2,'#df795a');
  for(let i=0;i<8;i++){
    const y=i*9+87;
    box(g,0,y,240,9,'#633848');box(g,0,y,240,7,i%2?'#ac5d50':'#c67158');
    box(g,0,y,240,1,'#e69768');
    for(let j=0;j<4;j++)box(g,(i*31+j*65)%240,y,2,8,'#743d42');
  }
}
function tile(g,x,y,w,h,c){
  box(g,x-w/2-2,y+2,w+4,h-4,'#422c3d');box(g,x-w/2,y,w,h,'#422c3d');
  box(g,x-w/2,y+2,w,h-5,c);box(g,x-w/2+2,y+2,w-4,2,'#fff3be');
}
const step=dt=>Number.isFinite(dt)?Math.min(.1,Math.max(0,dt)):0;
export function echoGame({pet,scarf,level=0,seed=1,reduced,signal=()=>{}}){
  const controls=names.map((label,i)=>({label,x:46+74*i,y:127}));
  let r=seed>>>0,clock=0,age=0,n=0,hit=0,lit=-1,flash=0,phrase=[],cursor=0,tip=0,x=120;
  function start(){
    phrase=[];cursor=0;hit=0;age=-.15;
    for(let i=0;i<2+level+Number(n===2);i++){
      r=(Math.imul(r,1664525)+1013904223)>>>0;
      const prev=phrase.at(-1);
      phrase.push(i?(prev+1+(r>>>31))%3:(r>>>8)%3);
    }
  }
  start();
  const demo=()=>age<phrase.length*.55;
  function note(i){signal('note'+i);lit=i;flash=.4;}
  return {
    controls,get count(){return n;},get done(){return n===3;},
    get hint(){
      if(n===3)return '汽笛响啦！';
      if(demo())return pet.name+' 在领唱，听一听';
      return (tip>0?'再试试':'轮到你啦')+' · '+names[phrase[hit]];
    },
    update(dt){
      dt=step(dt);clock+=dt;age+=dt;flash-=dt;tip-=dt;
      if(n<3&&cursor<phrase.length&&age>=cursor*.55)note(phrase[cursor++]);
      const dest=lit>=0?controls[lit].x:120;
      x=reduced?dest:x+Math.max(-dt*390,Math.min(dt*390,dest-x));
    },
    input(kind,px,py){
      if(kind!=='down'||n===3||demo()||!Number.isFinite(px+py)||py<96||py>152)return;
      const i=controls.findIndex(k=>Math.abs(k.x-px)<36);
      if(i<0)return;
      note(i);
      if(i!==phrase[hit]){tip=.7;return;}
      tip=0;
      if(++hit===phrase.length){
        if(++n===3)signal('found');
        else {start();age=-.62;}
      }
    },
    draw(g){
      const t=reduced?0:clock;
      twilight(g,t);
      phrase.forEach((v,i)=>{
        const u=120+24*(i-(phrase.length-1)/2);
        tile(g,u,7,18,21,i<hit?'#a1dfa3':i===hit&&!demo()?hues[v]:'#f4d7a1');
        glyph(g,i<hit?4:v,u,17,'#60363b',2);
        if(i===(demo()?cursor-1:hit))box(g,u-5,30,10,2,'#fff4cf');
      });
      for(const [i,k] of controls.entries()){
        const pressed=lit===i&&flash>0,y=pressed?110:106;
        tile(g,k.x,106,60,39,'#703f43');tile(g,k.x,y,60,34,pressed?'#fff5b4':hues[i]);
        glyph(g,i,k.x,y+16,'#573341',3);
        if(!demo()&&phrase[hit]===i)box(g,k.x-15,142,30,2,'#ffed97');
      }
      const play=flash>0,hop=reduced||!play?0:Math.round(9*Math.sin(flash/.4*Math.PI));
      const u=Math.round(x);
      box(g,u-14,97,28,3,'#67394a');
      drawDog(g,pet.breed,u,98-hop,{pet,scarf,time:t,pose:play?'paw':n===3?'happy':'idle',lean:lit===0?-.6:.6});
      if(play)glyph(g,lit,u+(u>175?-22:22),54-hop,hues[lit],2);
    }
  };
}

export function promiseGame({pet,scarf,reduced,signal=()=>{}}){
  const places=[{label:'摸摸头',x:120,y:45},{label:'揉耳朵',x:96,y:61},{label:'碰爪',x:142,y:82}];
  let n=0,clock=0,glow=0;
  return {
    get controls(){return n<3?[places[n]]:[];},
    get count(){return n;},get done(){return n===3;},
    get hint(){return ['摸摸它的头顶','左边的耳朵凑过来了','伸手和它碰个爪','这张票上有你们两个人的印记'][n];},
    update(dt){dt=step(dt);clock+=dt;glow-=dt;},
    input(kind,x,y){
      if(kind!=='down'||glow>0||n===3||!Number.isFinite(x+y))return;
      if(Math.hypot(x-places[n].x,y-places[n].y)>21)return;
      signal(['stroke','brush','found'][n++]);glow=.62;
    },
    draw(g){
      const t=reduced?0:clock;
      twilight(g,t);
      box(g,40,87,160,20,'#723d44');box(g,43,89,154,9,'#feac66');
      box(g,43,99,154,3,'#bc604d');box(g,92,99,56,4,'#863e40');
      const pose=glow>0?['pet-head','pet-ear','paw'][n-1]:['idle','offer-ear','paw','happy'][n];
      g.save();g.scale(2,2);
      drawDog(g,pet.breed,60,51,{pet,scarf,time:t,pose,pressure:glow>0?Math.sin(glow/.62*Math.PI):0,lean:n===1||pose==='pet-ear'?-.9:.9});
      g.restore();
      if(n===3||glow>0){
        for(let i=0;i<5;i++)glyph(g,3,57+i*31,Math.round(27+10*Math.sin(t*4+i)),i%2?'#ff8b89':'#fff6af',2);
      }else{
        const {x,y}=places[n],b=reduced?0:Math.round(2*Math.sin(t*6));
        glyph(g,3,x,y-11+b,'#5a253a',2);glyph(g,3,x,y-13+b,'#ff7665',2);
        box(g,x-2,y-2+b,5,2,'#fff6b8');box(g,x,y+b,1,1,'#fff6b8');
      }
      tile(g,120,110,110,35,'#fce5a4');
      for(const x of [80,160])for(let i=0;i<5;i++)box(g,x,115+i*5,1,3,'#975449');
      for(let j=0;j<3;j++)glyph(g,4,96+j*24,126,j<n?'#c45344':'#d7ad75',2);
    }
  };
}
