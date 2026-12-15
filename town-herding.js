// Tactical suggestions only: callers move the dog and keep the sheep physics.
// Coordinates and the dog fence match town-pasture.js. No random state is used.
const FIELD={left:10,right:186,top:42,bottom:201};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const finite=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y);
const within=(p,f=FIELD)=>finite(p)&&p.x>=f.left&&p.x<=f.right&&p.y>=f.top&&p.y<=f.bottom;
const bound=(p,f=FIELD)=>({x:clamp(p.x,f.left,f.right),y:clamp(p.y,f.top,f.bottom)});
function gap(a,b,c){
  const dx=b.x-a.x,dy=b.y-a.y;
  const t=clamp(((c.x-a.x)*dx+(c.y-a.y)*dy)/(dx*dx+dy*dy||1),0,1);
  return Math.hypot(a.x+dx*t-c.x,a.y+dy*t-c.y);
}
const clear=(a,b,circles)=>circles.every(c=>gap(a,b,c)>=c.r-1e-7);
const free=(p,circles,f=FIELD)=>within(p,f)&&circles.every(c=>distance(p,c)>=c.r-1e-7);

// A circle visibility graph is deliberately tiny (usually fewer than 75 nodes).
// Every complete segment is checked, including the final step to the stand.
function route(start,end,solid,{flock=[],flank=0,focus=end,skill=0,field=FIELD}={}){
  if(!free(start,solid,field)||!free(end,solid,field))return null;
  const sheep=flock.map(s=>({...s,
    r:Math.max(0,Math.min(39+skill*2,distance(end,s)-.05)),
    influence:47+skill*2
  }));
  function allowed(a,b){
    if(!clear(a,b,solid))return false;
    return sheep.every(s=>{
      if(gap(a,b,s)>=s.r-1e-7)return true;
      // A dog already in a flight zone may leave it, but never cut deeper in.
      return a===start&&distance(a,s)<s.r&&
        (a.x-s.x)*(b.x-a.x)+(a.y-s.y)*(b.y-a.y)>=-1e-7;
    });
  }
  function cost(a,b){
    let weight=1;
    for(const s of sheep)weight+=Math.max(0,s.influence-gap(a,b,s))*.075;
    if(flank&&flank*((a.y+b.y)/2-focus.y)<-1)weight+=.85;
    return distance(a,b)*weight;
  }
  if(!sheep.length&&allowed(start,end))return [{...end}];
  const nodes=[start,end];
  function add(p){
    if(free(p,solid,field)&&sheep.every(s=>distance(p,s)>=s.r-1e-7)&&
      !nodes.some(n=>distance(n,p)<.25))nodes.push(p);
  }
  for(const c of [...solid,...sheep]){
    const radius=(c.influence||c.r+1)/Math.cos(Math.PI/12)+.15;
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6;
      add(bound({x:c.x+Math.cos(a)*radius,y:c.y+Math.sin(a)*radius},field));
    }
  }
  for(const x of [field.left,(field.left+field.right)/2,field.right])
    for(const y of [field.top,(field.top+field.bottom)/2,field.bottom])add({x,y});
  const costs=nodes.map(()=>Infinity),via=[],done=new Uint8Array(nodes.length);
  costs[0]=0;
  for(let turn=0;turn<nodes.length;turn++){
    let u=-1;
    for(let i=0;i<nodes.length;i++)if(!done[i]&&(u<0||costs[i]<costs[u]))u=i;
    if(u<0||!Number.isFinite(costs[u]))return null;
    if(u===1){
      const path=[];
      while(u){path.unshift({x:nodes[u].x,y:nodes[u].y});u=via[u];}
      return path;
    }
    done[u]=1;
    for(let v=1;v<nodes.length;v++){
      if(done[v]||!allowed(nodes[u],nodes[v]))continue;
      const next=costs[u]+cost(nodes[u],nodes[v]);
      if(next<costs[v]-1e-7){costs[v]=next;via[v]=u;}
    }
  }
  return null;
}

/**
 * Return a dog approach, pressure stand and short drive point for one sheep.
 * target accepts a sheep id (including 0) or an object with an id. A missing or
 * home target falls back to the most useful remaining outlier. flank -1/1
 * prefers the upper/lower side of the flock in screen coordinates.
 */
export function planHerd({dog,sheep=[],bales=[],gate}={}, {target=null,flank=0,skill=0}={}){
  const flock=sheep.filter(s=>!s.home&&finite(s));
  if(!flock.length||!within(dog))return null;
  skill=clamp(Math.trunc(Number(skill)||0),0,2);
  flank=flank<0?-1:flank>0?1:0;
  const solid=bales.filter(b=>finite(b)&&Number.isFinite(b.r)&&b.r>=0)
    .map(b=>({x:b.x,y:b.y,r:b.r+7}));
  if(!free(dog,solid))return null;
  const goal={x:198,y:clamp(Number.isFinite(gate?.y)?gate.y:122,43,201)};
  const chosen=target&&typeof target==='object'?target.id:target;
  function priority(s){
    const others=flock.filter(o=>o!==s);
    const isolation=others.length?Math.min(...others.map(o=>distance(s,o))):0;
    return distance(s,goal)+isolation*(.18+skill*.08)+Math.abs(s.y-goal.y)*.15-distance(dog,s)*.08;
  }
  const order=flock.map((s,i)=>({s,i,score:priority(s)})).sort((a,b)=>
    Number(b.s.id===chosen&&chosen!==null)-Number(a.s.id===chosen&&chosen!==null)||
    b.score-a.score||a.i-b.i);
  for(const {s} of order){
    // Route the intended sheep heading around a bale before choosing its rear.
    const sheepField={left:10,right:199,top:42,bottom:201};
    const toward=route(s,goal,solid,{field:sheepField});
    const aim=toward?.find(p=>distance(s,p)>1)||goal;
    const angle=Math.atan2(aim.y-s.y,aim.x-s.x);
    const candidates=[];
    for(const offset of [0,-.22,.22,-.45,.45,-.75,.75,-1.05,1.05,-1.4,1.4,-1.8,1.8,Math.PI]){
      const ux=Math.cos(angle+offset),uy=Math.sin(angle+offset);
      for(const rear of [31,29,34]){
        const stand={x:s.x-ux*rear,y:s.y-uy*rear};
        if(!free(stand,solid))continue;
        let push=null;
        for(const step of [24,20,16,12,8]){
          const p=bound({x:s.x+ux*step,y:s.y+uy*step});
          if(free(p,solid)&&distance(p,s)>2){push=p;break;}
        }
        if(!push)continue;
        let crowd=0;
        for(const other of flock)if(other!==s)crowd+=Math.max(0,34-distance(stand,other))*3;
        candidates.push({stand,push,score:Math.abs(offset)*45+Math.abs(rear-31)+crowd+distance(dog,stand)*.035});
      }
    }
    candidates.sort((a,b)=>a.score-b.score);
    for(const candidate of candidates){
      const path=route(dog,candidate.stand,solid,{flock,flank,focus:s,skill});
      if(path)return {id:s.id,stand:candidate.stand,path,push:candidate.push};
    }
  }
  return null;
}
