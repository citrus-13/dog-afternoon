/** Original village architecture. Coordinates are integer pixels; (x,y) is the
 * front threshold. Home bounds [-54,-98,108,98], shop [-46,-76,92,76].
 * Smoke anchor: home (-27,-98). Door: home (1,-5), shop (0,-3).
 * All geometry is rasterized with rectangles, so no canvas antialiasing occurs.
 */
export function drawHouse(ctx, kind, x, y, { night = 0, time = 0 } = {}) {
  const dusk = Math.max(0, Math.min(1, Number(night) || 0));
  const ox = Math.round(x), oy = Math.round(y);
  const tintCache = new Map();
  const tint = color => {
    if (!dusk) return color;
    if (tintCache.has(color)) return tintCache.get(color);
    const n = parseInt(color.slice(1), 16);
    const rgb = [n >> 16, n >> 8 & 255, n & 255];
    const shade = [0.61, 0.66, 0.84];
    const out = '#' + rgb.map((v, i) => Math.round(v * (1 - dusk * (1 - shade[i]))).toString(16).padStart(2, '0')).join('');
    tintCache.set(color, out); return out;
  };
  const r = (a,b,w,h,c,lit=false) => { ctx.fillStyle=lit?c:tint(c); ctx.fillRect(ox+a,oy+b,w,h); };
  // Integer scan conversion: polygons never introduce fractional coverage.
  const p = (points,c) => {
    const lo=Math.min(...points.map(v=>v[1])), hi=Math.max(...points.map(v=>v[1]));
    for(let row=lo;row<hi;row++) {
      const hits=[];
      for(let i=0;i<points.length;i++) {
        const a=points[i],b=points[(i+1)%points.length], scan=row+0.5;
        if((a[1]<=scan&&b[1]>scan)||(b[1]<=scan&&a[1]>scan)) hits.push(a[0]+(scan-a[1])*(b[0]-a[0])/(b[1]-a[1]));
      }
      hits.sort((a,b)=>a-b);
      for(let i=0;i+1<hits.length;i+=2) { const a=Math.ceil(hits[i]-0.5),b=Math.ceil(hits[i+1]-0.5); if(b>a)r(a,row,b-a,1,c); }
    }
  };
  const wood='#684734', dark='#49372f', cream='#ffe0a0', gold='#dcaa60';
  const leaf=(a,b)=>{r(a+2,b,5,3,'#628b46');r(a,b+2,8,4,'#3f7042');r(a+1,b+1,3,2,'#9dac55');r(a+4,b+4,4,3,'#315a3b');};
  const bloom=(a,b,c='#ee8778')=>{r(a+1,b,2,4,c);r(a,b+1,4,2,c);r(a+1,b+1,1,1,'#ffe5a1');};
  const pot=(a,b)=>{r(a,b,11,3,'#9b503f');r(a+1,b+3,9,7,'#c5734e');r(a+2,b+3,2,5,'#eda16a');r(a+3,b+10,5,1,wood);};
  const pane = dusk > .3 ? '#ffce67' : '#f8c56d';
  const shine = dusk > .3 ? '#fff1b1' : '#ffe5a1';
  const window=(a,b)=>{
    r(a-2,b-2,19,21,wood);r(a-1,b-1,17,18,'#dca95e');r(a,b,15,16,'#805e47');
    r(a+1,b+1,5,6,pane,true);r(a+8,b+1,5,6,pane,true);r(a+1,b+9,5,5,pane,true);r(a+8,b+9,5,5,pane,true);
    r(a+1,b+1,2,4,shine,true);r(a+8,b+1,2,4,shine,true);r(a+7,b,1,16,cream);
    r(a-4,b+17,23,3,'#8e4f37');r(a-3,b+20,21,4,'#b87545');r(a-2,b+20,2,3,'#dba364');
    leaf(a-3,b+13);leaf(a+5,b+14);leaf(a+12,b+13);bloom(a,b+12);bloom(a+9,b+14,'#e5adcc');bloom(a+14,b+12);
  };
  if(kind==='home') {
    // Honey plaster walls; narrow, darker eastern return gives the top-down depth.
    p([[-44,-54],[43,-54],[43,-8],[-44,-8]],dark);
    r(-42,-53,83,43,'#e1ac68');r(-40,-49,78,38,'#f3cc88');r(-40,-48,3,36,'#ffe2a5');
    p([[42,-53],[50,-60],[50,-17],[42,-8]],'#986a47');
    r(43,-48,5,24,'#ad7f51');r(43,-48,2,24,'#bb905f');
    r(-44,-11,87,5,'#7c6350');r(-42,-10,83,3,'#b6a183');
    for(let a=-40;a<40;a+=12)r(a,-10,1,3,'#8e7d68');
    r(-42,-48,4,38,wood);r(37,-48,4,38,wood);r(-38,-15,75,3,'#bd8b52');r(-38,-14,75,1,'#f9d496');
    // High brick chimney behind the roof, with a projecting stone cap.
    r(-34,-96,14,24,dark);r(-32,-94,10,20,'#b8624a');r(-32,-94,3,20,'#df8b60');
    for(let b=-91;b<-74;b+=5){r(-32,b,10,1,'#e2a06f');r(b%2?-28:-25,b-3,1,3,'#804b3c');}
    r(-36,-98,18,4,wood);r(-35,-98,16,2,'#ddc092');r(-32,-97,9,1,'#564137');
    // Long terracotta roof, sun-facing tiles and a darker east hip.
    p([[-54,-55],[-36,-88],[29,-88],[54,-56],[54,-50],[-54,-50]],dark);
    p([[-51,-56],[-35,-86],[28,-86],[48,-56]],'#ad4d3e');
    p([[28,-86],[51,-56],[40,-56],[21,-86]],'#913e36');
    for(let row=0;row<5;row++) {
      const top=-84+row*6, left=-35-row*3, right=28+row*4;
      r(left,top,right-left,2,row%2?'#de7950':'#e98b59');r(left-1,top+4,right-left+3,1,'#8e4035');
      for(let a=left+((row%2)*5);a<right-2;a+=10){r(a,top+2,1,3,'#b6533c');r(a+1,top+2,2,1,'#ec9360');}
    }
    r(-36,-89,66,3,'#7e4136');r(-35,-89,63,1,'#f2a76e');
    for(let a=-31;a<27;a+=9)r(a,-88,1,2,'#aa5942');
    r(-53,-55,106,4,'#733d31');r(-51,-55,102,1,'#e08a53');r(-47,-51,93,3,'#ad7845');
    // A projecting, carved front gable, with its own deep eave.
    p([[-27,-51],[0,-78],[28,-51]],dark);
    p([[-23,-52],[0,-74],[24,-52]],'#f7d99a');
    p([[-29,-52],[-1,-81],[2,-81],[31,-52],[26,-51],[0,-75],[-24,-51]],'#7f4233');
    p([[-28,-54],[-1,-82],[2,-82],[29,-54],[27,-53],[0,-78],[-25,-53]],'#db7750');
    p([[-27,-55],[-1,-82],[1,-82],[-24,-55]],'#ffc281');
    r(-1,-72,3,20,'#aa7646');r(-21,-53,43,3,'#98643f');r(-19,-52,39,1,'#dba56b');
    // Ivory bone crest on a green shield, large enough to read at native size.
    r(-11,-67,22,12,wood);r(-10,-68,20,12,'#668579');r(-9,-67,18,10,'#446f63');
    r(-6,-64,12,4,'#e4be7e');r(-8,-66,4,4,'#fff0c1');r(-8,-61,4,3,'#fff0c1');r(4,-66,4,4,'#fff0c1');r(4,-61,4,3,'#fff0c1');r(-5,-63,11,3,'#fff0c1');
    window(-33,-41);window(20,-41);
    // Recessed arched door with staggered sandstone voussoirs.
    r(-13,-35,27,29,wood);r(-11,-40,23,34,wood);r(-8,-43,17,37,wood);r(-4,-45,9,38,wood);
    r(-10,-35,21,29,'#315c52');r(-8,-39,17,33,'#437e6b');r(-4,-41,9,35,'#619b7a');
    r(-8,-34,17,27,'#559176');r(-7,-33,2,24,'#7eb18c');r(-1,-34,1,27,'#376a5b');r(7,-34,1,27,'#376a5b');
    r(-5,-38,11,7,wood);r(-4,-37,9,5,pane,true);r(0,-37,1,5,'#a17a45');
    r(5,-20,3,3,'#e8b75f');r(5,-20,2,1,'#fff1ac');r(-7,-11,14,2,'#376a5b');
    [[-16,-34],[-15,-40],[-11,-45],[-5,-48],[3,-48],[10,-44],[14,-38]].forEach(([a,b],i)=>{r(a,b,i===3||i===4?6:4,5,'#d6ae77');r(a,b,i===3||i===4?6:4,1,'#ffe0a4');});
    r(-15,-6,32,3,'#b7a48a');r(-17,-3,36,3,'#806c59');r(-16,-3,34,1,'#dfcaaa');
    // Climbing roses and two little planted urns stay inside the silhouette.
    r(-45,-31,2,22,'#44673c');leaf(-49,-29);leaf(-45,-38);leaf(-50,-18);bloom(-47,-35,'#e79aa4');bloom(-50,-24,'#f3b4aa');
    pot(39,-13);leaf(39,-19);leaf(42,-23);bloom(43,-21,'#efd28a');
  } else if(kind==='shop') {
    // Back wall and open timber bays.
    r(-35,-51,70,43,dark);r(-33,-49,66,39,'#9d704b');r(-30,-46,60,30,'#694d3a');
    r(-32,-46,3,38,'#d4a36a');r(29,-46,4,38,'#9e7148');r(-30,-29,60,3,'#c28e55');
    for(let a=-25;a<26;a+=9){r(a,-42,6,12,'#b5834c');r(a,-42,6,2,'#e0b56d');r(a+2,-40,2,3,'#71543b');}
    // Fabric ridge and fan-shaped stripes, scanned to crisp pixels.
    p([[-46,-32],[-35,-57],[32,-57],[46,-32]],dark);
    for(let b=-55;b<-32;b++) {
      const t=(b+55)/23, left=Math.round(-34-10*t), right=Math.round(31+13*t), width=right-left;
      for(let i=0;i<9;i++) {
        const a=Math.round(left+width*i/9),z=Math.round(left+width*(i+1)/9);
        r(a,b,z-a,1,i%2?'#f7dca3':(i<4?'#5caa9c':'#3e897d'));
        if(i%2===0)r(a,b,1,1,'#347268');
      }
      if(b===-52||b===-36)r(left,b,width,1,b===-52?'#c3d1a5':'#3d796d');
    }
    r(-35,-58,68,3,'#79523b');r(-34,-58,66,1,'#edc28a');
    r(-45,-33,90,3,'#386a5e');
    for(let i=0;i<9;i++) {
      const a=-45+i*10,c=i%2?'#f6d79a':'#63a393';
      r(a,-31,10,5,c);r(a+1,-26,8,2,c);r(a+2,-24,6,1,i%2?'#c89e65':'#3b786b');r(a+1,-31,1,4,i%2?'#ffebba':'#83bfaa');
    }
    // Carved paw medallion. The decorative finials remain inside y=-76.
    r(-18,-72,36,14,dark);r(-15,-75,30,20,wood);r(-11,-76,22,22,wood);
    r(-14,-71,28,12,'#dcb579');r(-11,-74,22,18,'#ecca8a');r(-10,-73,20,1,'#fff0ba');
    r(-3,-65,6,2,'#7d5140');r(-5,-63,10,3,'#7d5140');r(-6,-62,12,2,'#7d5140');r(-4,-60,3,1,'#7d5140');r(1,-60,3,1,'#7d5140');
    for(const [a,b] of [[-9,-69],[-4,-72],[2,-72],[7,-69]]){r(a+1,b,2,4,'#7d5140');r(a,b+1,4,2,'#7d5140');}
    r(-12,-58,24,1,'#a57549');r(-27,-58,3,5,'#e5ba79');r(25,-58,3,5,'#e5ba79');
    // Corner lanterns, warm glass with a gentle two-state twinkle after dusk.
    for(const a of [-39,35]) {
      r(a+1,-25,1,4,wood);r(a-2,-22,7,2,dark);r(a-1,-20,5,8,wood);
      r(a,-19,3,5,dusk>.2?'#ffd477':'#ecc082',dusk>.2);r(a,-19,1,4,shine,dusk>.2);
      r(a-2,-13,7,2,wood);r(a,-12,3,1,gold);
      if(dusk>.5 && Math.floor(time*2)%2===0)r(a+1,-18,1,2,'#fff4bf',true);
    }
    // Crates stacked behind the open counter: biscuits, apples and leafy herbs.
    r(-30,-20,23,11,'#b87c44');r(-29,-20,21,2,'#edc080');r(-28,-17,19,6,'#79553a');
    for(const [a,b] of [[-26,-22],[-19,-24],[-12,-22],[-23,-19],[-15,-19]]) {
      r(a,b,5,4,'#d8a35d');r(a-1,b,2,2,'#f5cb83');r(a+4,b,2,2,'#f5cb83');r(a+1,b+1,1,1,'#9a683e');
    }
    r(-5,-19,18,10,'#b58349');r(-4,-18,16,6,'#6b5739');
    for(const [a,b] of [[-2,-22],[5,-23],[2,-18],[9,-19]]){r(a,b,5,5,'#bb6044');r(a,b,3,2,'#f19c63');r(a+2,b-2,1,2,'#44623c');}
    r(16,-19,15,10,'#b7834a');r(17,-18,13,6,'#6c633c');leaf(18,-25);leaf(24,-23);
    // Front counter with inset panels, pegs and pale worn edges.
    r(-34,-11,68,9,wood);r(-35,-13,70,4,'#c2945d');r(-35,-13,69,1,'#f4cb85');r(-33,-9,65,6,'#d9ab6a');
    for(const a of [-30,-8,14]){r(a,-8,18,5,'#af7a46');r(a+1,-8,16,1,'#e9bd7a');r(a+1,-5,1,1,'#f4d293');r(a+15,-5,1,1,'#704f35');}
    r(-34,-4,4,4,wood);r(29,-4,4,4,wood);
    // An extra basket and fragrant flowers soften the kiosk corners.
    pot(-45,-11);leaf(-45,-18);leaf(-41,-22);bloom(-42,-21,'#edc58b');
    r(35,-7,10,6,'#a97845');r(34,-9,12,3,'#d6a86a');r(36,-8,1,6,'#edc787');r(40,-8,1,6,'#edc787');
    leaf(35,-16);bloom(36,-17,'#eab0c2');bloom(41,-14,'#f5c7c9');
  }
}
