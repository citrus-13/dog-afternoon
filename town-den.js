import {keepsakeCollection,drawKeepsake} from './town-life.js?v=release10';
/** Original cottage interior, 480 x 520 logical pixels. Main furnishings fit
 * x=122..358, y=145..375. Anchors: bowl (174,321), bed (305,222),
 * toy (307,322), open rug (240,285), birthday cake (240,216).
 * Integer rectangles only. Static scenery is cached per canvas implementation.
 */
let roomCache;
const W=480,H=520;
const C={ink:'#624435',wood:'#a26943',honey:'#d6a16a',light:'#f9dc9b',cream:'#fff0cc',sage:'#81977a',green:'#526e60',rose:'#b96d61'};
function rect(g,x,y,w,h,c){g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));}
function oval(g,x,y,a,b,c){for(let j=-b;j<=b;j++){const d=Math.round(a*Math.sqrt(Math.max(0,1-j*j/((b+.3)*(b+.3)))));rect(g,x-d,y+j,2*d+1,1,c);}}
function surface(g){let c;if(typeof OffscreenCanvas!=='undefined')c=new OffscreenCanvas(W,H);else if(g.canvas?.ownerDocument)c=g.canvas.ownerDocument.createElement('canvas');else if(typeof document!=='undefined')c=document.createElement('canvas');else return null;c.width=W;c.height=H;return c;}
function bone(g,x,y,c){rect(g,x+2,y+2,9,3,c);for(const a of [x,x+10]){rect(g,a,y,4,4,c);rect(g,a,y+4,4,3,c);}}
function paw(g,x,y,c){oval(g,x,y+4,4,3,c);for(const [a,b] of [[-5,-1],[-2,-4],[2,-4],[5,-1]])oval(g,x+a,y+b,1,2,c);}
function plant(g,x,y){rect(g,x-6,y,13,3,'#90563e');rect(g,x-5,y+3,11,10,'#c38355');rect(g,x-3,y+3,2,8,'#edb777');rect(g,x-4,y+12,9,2,C.ink);rect(g,x,y-14,1,15,C.green);for(const [a,b] of [[-6,-6],[2,-9],[-4,-13],[1,-17]]){oval(g,x+a+2,y+b,4,2,C.green);rect(g,x+a,y+b-1,4,1,'#a1b47b');}}
function bookcase(g,x,y,w){rect(g,x-2,y-2,w+4,54,C.ink);rect(g,x,y,w,50,'#c58b54');rect(g,x+3,y+3,w-6,43,'#79523e');for(let row=0;row<3;row++){for(let i=0;i<5;i++){const a=x+5+i*5,b=y+5+row*14,ht=7+(i*3+row)%5;rect(g,a,b+11-ht,4,ht,['#b86e59','#88a19a','#d7af69','#e2c89b','#758b60'][(i+row)%5]);rect(g,a+1,b+12-ht,1,ht-2,'#ffffff26');rect(g,a,b+9,4,1,'#edcb89');}rect(g,x+2,y+16+row*14,w-4,3,'#e1ae6d');rect(g,x+2,y+18+row*14,w-4,1,'#9b663f');}rect(g,x-2,y-3,w+4,3,'#f1c98a');rect(g,x+1,y+51,4,3,C.ink);rect(g,x+w-5,y+51,4,3,C.ink);}
function frame(g,x,y,w,h,kind){rect(g,x+2,y+2,w,h,'#b98d62');rect(g,x,y,w,h,C.ink);rect(g,x+1,y+1,w-2,h-2,'#d7a268');rect(g,x+3,y+3,w-6,h-6,'#f9e5bc');rect(g,x+3,y+3,w-6,1,'#fff6db');if(kind==='bone')bone(g,x+Math.floor(w/2)-7,y+Math.floor(h/2)-3,C.green);else paw(g,x+Math.floor(w/2),y+Math.floor(h/2)-2,C.rose);}
function scene(g){
  rect(g,0,0,W,H,'#c9b193');
  // Quiet surrounding wallpaper and exposed cottage beams extend beyond crops.
  rect(g,0,0,W,222,'#efdcba');
  for(let x=0;x<W;x+=16){rect(g,x,0,1,218,'#e4cca4');for(let y=10;y<215;y+=24){rect(g,x+7,y,2,3,'#dbc19b');rect(g,x+6,y+1,4,1,'#dbc19b');}}
  rect(g,0,82,W,9,'#886146');rect(g,0,83,W,2,'#bb9161');rect(g,0,92,W,2,'#d9b786');
  rect(g,0,219,W,301,'#c39263');
  // Staggered honey floorboards and restrained woodgrain.
  for(let y=220,row=0;y<H;y+=18,row++){
    rect(g,0,y,W,1,'#a97650');rect(g,0,y+1,W,2,'#e5b783');
    for(let x=-80+(row%3)*31;x<W;x+=93){rect(g,x,y,1,18,'#ac7850');rect(g,x+2,y+3,1,12,'#efc68d');rect(g,x+12,y+7,36,1,'#ca9866');rect(g,x+28,y+11,48,1,'#d8a777');if((row+Math.floor(x/93))%3===0){rect(g,x+18,y+13,11,1,'#b68053');rect(g,x+21,y+12,5,1,'#b68053');}rect(g,x+4,y+4,1,1,'#92664b');}
  }
  rect(g,0,216,W,7,'#916648');rect(g,0,216,W,2,'#edc68e');rect(g,0,224,W,2,'#ac7a52');
  for(const x of [91,382]){rect(g,x,88,7,136,'#79533b');rect(g,x+1,89,2,133,'#c5915c');rect(g,x+5,95,1,122,'#97693f');}
  // A generous flat-woven rug leaves the central gathering area clear.
  oval(g,240,290,103,61,'#92694c');oval(g,240,287,103,60,'#e6bb80');oval(g,240,287,98,56,'#9b6b55');oval(g,240,287,94,53,'#d89572');oval(g,240,287,87,48,'#eed0a0');oval(g,240,287,83,44,'#e6c397');
  for(let x=152;x<329;x+=6){rect(g,x,345-Math.round(Math.abs(x-240)/10),2,7,'#efcf97');}
  for(let y=247;y<327;y+=5){const span=Math.round(76*Math.sqrt(Math.max(0,1-((y-287)/43)**2)));rect(g,240-span,y,span*2,1,'#ebcca1');}
  for(let i=0;i<28;i++){const t=i*Math.PI*2/28,x=Math.round(240+91*Math.cos(t)),y=Math.round(287+50*Math.sin(t));rect(g,x-1,y-1,3,3,'#f7d8a3');}
  // Central picture window: the glass is filled separately for day and night.
  rect(g,205,126,70,62,'#ae8057');rect(g,207,126,66,59,C.ink);rect(g,209,128,62,55,'#e2af6f');rect(g,212,131,56,48,'#7eb8b3');
  rect(g,201,125,78,3,C.ink);rect(g,202,124,76,1,'#ddb177');
  for(const x of [204,267]){rect(g,x,129,9,48,'#c2826e');rect(g,x+1,130,3,45,'#e5a58b');rect(g,x+6,131,2,44,'#a26358');rect(g,x-1,161,10,3,'#f6ce8b');rect(g,x+2,164,5,14,'#dc9c80');}
  rect(g,206,181,68,4,'#80543c');rect(g,205,180,70,2,'#ffe0a2');
  // Sage velvet sofa, stout feet, piping, quilt and small cushions.
  oval(g,237,231,46,6,'#a77b54');rect(g,195,222,6,9,C.ink);rect(g,269,222,6,9,C.ink);
  rect(g,192,190,88,34,C.ink);rect(g,194,188,84,31,'#58796b');rect(g,198,187,76,3,'#799a7b');rect(g,197,191,79,22,'#86a287');rect(g,200,192,73,2,'#b1bd91');
  rect(g,195,211,82,14,'#527567');rect(g,199,210,35,10,'#9caf8e');rect(g,237,210,35,10,'#91a886');rect(g,200,210,33,1,'#c9ce9e');rect(g,238,210,32,1,'#c9ce9e');rect(g,198,222,75,2,'#b0b78c');
  for(const x of [190,272]){rect(g,x,204,9,21,C.ink);rect(g,x,202,9,19,'#76947b');rect(g,x+1,202,7,3,'#a5b38a');rect(g,x+1,206,2,14,'#90a78a');}
  rect(g,205,198,14,12,'#eed3a1');rect(g,207,196,10,2,'#f8e3b7');rect(g,207,198,10,10,'#f4dfb2');paw(g,212,201,'#bd8b64');
  rect(g,253,198,14,12,'#b86d60');rect(g,254,197,12,11,'#d89479');rect(g,256,199,8,7,'#e6b495');rect(g,259,201,2,3,'#c7846c');
  for(let y=204;y<225;y+=4){rect(g,237,y,13,3,y%8?'#dca46e':'#f3d9a5');rect(g,240,y,2,3,'#91a187');}for(let x=237;x<250;x+=3)rect(g,x,225,1,3,'#f5dab0');
  // Sandstone hearth, mantel clock and a stacked firewood basket.
  oval(g,155,241,32,6,'#aa7e57');rect(g,124,232,61,7,'#8e7158');rect(g,125,230,59,5,'#c4ac87');rect(g,127,230,55,1,'#edd3a3');
  rect(g,130,180,48,51,'#8f765c');rect(g,132,180,44,49,'#c6af8a');
  for(let y=183;y<230;y+=9){rect(g,132,y,44,1,'#a08a6b');for(let x=132+(y%2?7:0);x<175;x+=15)rect(g,x,y+1,1,7,'#a48b6b');}
  rect(g,142,201,24,29,'#533d34');rect(g,145,197,18,33,'#533d34');rect(g,149,195,10,35,'#533d34');rect(g,146,202,16,25,'#382f2a');
  rect(g,127,177,54,6,C.ink);rect(g,126,175,56,4,'#bd8855');rect(g,128,175,52,1,'#f0c687');
  rect(g,147,159,15,16,C.ink);rect(g,150,156,9,3,C.ink);rect(g,149,161,11,11,'#f1d8a2');rect(g,154,163,1,5,C.ink);rect(g,154,167,4,1,C.ink);rect(g,147,173,15,2,'#d0a570');
  rect(g,132,168,7,7,'#7f9a87');rect(g,133,166,5,3,'#c6d1a5');rect(g,171,168,4,7,'#ecd18e');rect(g,172,165,1,3,'#6e563d');
  rect(g,120,246,25,14,'#936143');rect(g,121,247,23,10,'#bf9564');for(let y=248;y<260;y+=4)rect(g,121,y,23,1,'#e2b77c');for(let x=123;x<144;x+=5)rect(g,x,247,1,12,'#8f6645');
  for(const [x,y] of [[125,246],[135,245],[130,242]]){rect(g,x-4,y-2,10,5,'#79533a');oval(g,x-3,y,3,3,'#d4ad75');rect(g,x-3,y,2,1,'#8d6041');}
  bookcase(g,306,151,35);plant(g,323,135);frame(g,282,149,18,22,'paw');frame(g,160,132,24,22,'bone');frame(g,116,132,18,23,'paw');
  // Quilted dog bed, low enough to preserve a clear view of its occupant.
  oval(g,305,224,25,12,'#9b7354');oval(g,305,221,24,12,'#955f50');oval(g,305,219,23,11,'#c1836b');oval(g,305,217,20,8,'#edc695');oval(g,305,219,17,6,'#dfb47f');
  for(let x=292;x<322;x+=6){rect(g,x,218,3,1,'#f6d5a5');rect(g,x+2,221,3,1,'#cfa371');}rect(g,298,228,14,3,'#e3ac80');bone(g,299,225,'#f8d7a7');
  plant(g,351,219);plant(g,113,209);
  // Reading nook at the periphery, visible in the wider desktop crop.
  bookcase(g,38,144,35);frame(g,400,137,30,36,'bone');plant(g,418,205);
  rect(g,77,187,2,40,'#8a6547');oval(g,78,227,10,3,'#926e4e');rect(g,67,177,23,12,'#e5ba79');rect(g,70,173,17,4,'#f7d99d');rect(g,65,188,27,2,'#ad7f51');
  // Earthenware bowl remains empty until the controller supplies food.
  oval(g,174,327,16,4,'#ac7c54');oval(g,174,323,14,6,'#945640');oval(g,174,320,14,6,'#c78459');oval(g,174,318,12,4,'#f1c58a');oval(g,174,319,10,3,'#7b5541');rect(g,166,324,5,1,'#f0b77e');
  // A threshold and woven runner at the bottom provide depth on tall screens.
  rect(g,201,402,78,67,'#a47b57');rect(g,203,402,74,63,'#7f9580');rect(g,206,403,68,60,'#abb699');for(let y=406;y<463;y+=5)rect(g,208,y,64,1,'#bcc2a1');for(let x=204;x<278;x+=4){rect(g,x,398,1,4,'#ead4a6');rect(g,x,465,1,5,'#ead4a6');}rect(g,0,484,W,8,'#986d4b');rect(g,0,484,W,2,'#ddb37c');
}
function windowView(g,night){
  rect(g,213,132,54,46,night>.5?'#384d70':'#b8d9cf');
  if(night>.5){for(const [x,y] of [[219,139],[251,138],[259,151],[237,145]])rect(g,x,y,1,1,'#fce5b5');oval(g,252,143,4,4,'#f8e3ae');rect(g,250,139,3,5,'#384d70');}
  else{rect(g,220,140,12,2,'#f3edc9');rect(g,224,138,7,2,'#f3edc9');rect(g,247,147,13,2,'#f3edc9');}
  for(let x=213;x<267;x++){const y=160+Math.round(Math.sin(x*.09)*3);rect(g,x,y,1,178-y,night>.5?'#3f665e':'#8baa77');}rect(g,213,170,54,8,night>.5?'#38564f':'#a8b879');
  rect(g,238,131,4,48,C.wood);rect(g,239,131,1,47,'#f3d098');rect(g,212,153,56,3,C.wood);rect(g,212,153,56,1,'#f3d098');rect(g,212,131,1,48,'#f3d098');
}
function celebration(g,time,blown){
  const cols=['#cb7f70','#cbaa63','#85a899','#c19ab4'];
  for(let x=136;x<346;x++){const y=146+Math.round(10*Math.sin((x-136)/210*Math.PI));rect(g,x,y,1,1,C.ink);}
  for(let i=0;i<14;i++){const x=139+i*15,y=147+Math.round(10*Math.sin((x-136)/210*Math.PI));for(let j=0;j<9;j++)rect(g,x+Math.floor(j/2),y+j,9-2*Math.floor(j/2),1,cols[i%4]);rect(g,x,y,9,1,'#ffe1a3');}
  for(const [x,y,c] of [[134,201,'#d58c78'],[344,187,'#93b7a4'],[350,211,'#e1bc73']]){const bob=Math.round(Math.sin(time*1.6+x)*2);rect(g,x,y+9+bob,1,31,'#baa078');oval(g,x,y+bob,7,10,'#776151');oval(g,x,y-1+bob,6,9,c);rect(g,x-3,y-6+bob,2,4,'#fff0c590');rect(g,x-1,y+9+bob,3,2,c);}
  // Small cake on a low pedestal between the sofa and rug; no text.
  oval(g,240,235,17,4,'#a37b58');rect(g,237,224,6,10,C.wood);oval(g,240,233,10,2,'#c49462');oval(g,240,225,19,4,'#e8c68b');oval(g,240,223,19,4,'#fff0c7');rect(g,226,214,29,8,'#b57753');oval(g,240,219,14,4,'#d09b64');rect(g,226,211,29,7,'#f4d2a0');oval(g,240,211,14,4,'#fff1c8');for(const x of [228,235,246,252])rect(g,x,214,2,4,'#fff1c8');for(const x of [232,240,248]){rect(g,x,203,2,7,x===240?'#8aa79b':'#d28478');rect(g,x,201,1,2,'#715139');if(blown)continue;const h=3+Math.round(Math.sin(time*7+x));rect(g,x,201-h,2,h,'#f3b84e');rect(g,x,201-h+1,1,h-1,'#fff6c4');}for(const [x,y] of [[230,211],[250,211],[235,214],[245,214]])rect(g,x,y,2,2,'#c27563');
  for(let i=0;i<44;i++){const x=129+(i*67%222),y=242+(i*37%112);if(Math.abs(x-240)<42&&Math.abs(y-285)<29)continue;rect(g,x,y,2+(i%2),1+(i%3===0?1:0),cols[i%4]);}
}
export function drawToy(g,x,y,lift=0){
  oval(g,x,y+6,Math.max(3,8-Math.round(lift/7)),2,'#79543e66');
  y-=lift;
  oval(g,x,y,7,7,'#a94e45');oval(g,x-1,y-2,6,6,'#dd7562');
  rect(g,x-4,y-6,3,2,'#ffb08a');rect(g,x+3,y-2,1,5,'#b9584b');rect(g,x-6,y+1,8,1,'#ef9b76');
}
export function drawDen(ctx,{night=0,time=0,party=false,food=0,blown=false,wishes=0,showBall=true}={}){
  const dusk=Math.max(0,Math.min(1,Number(night)||0)),t=Number.isFinite(time)?time:0;
  ctx.save();ctx.imageSmoothingEnabled=false;
  if(!roomCache){const c=surface(ctx);if(c){const g=c.getContext('2d');g.imageSmoothingEnabled=false;scene(g);roomCache=c;}}
  if(roomCache)ctx.drawImage(roomCache,0,0);else scene(ctx);
  if(showBall)drawToy(ctx,307,322);
  windowView(ctx,dusk);
  const souvenirs=keepsakeCollection(wishes).filter(a=>a.count);
  if(souvenirs.length){
    rect(ctx,201,121,78,3,C.ink);rect(ctx,202,120,76,2,'#d7a268');
    souvenirs.forEach((item,i)=>drawKeepsake(ctx,item.id,210+i*10,115));
  }
  if(dusk){ctx.globalAlpha=dusk*.18;rect(ctx,0,0,W,H,'#34334a');ctx.globalAlpha=1;}
  // Hearth light and discrete, lively flames retain the pixel palette.
  for(let i=0;i<4;i++){const x=146+i*4,h=7+Math.round(4*Math.sin(t*5+i*1.8));rect(ctx,x,227-h,3,h,'#df8050');rect(ctx,x+1,229-h,2,h-2,'#f6bf66');rect(ctx,x+1,228,2,1,'#ffe6a1');}
  rect(ctx,144,228,21,3,'#78503a');rect(ctx,146,228,7,1,'#b7804e');rect(ctx,156,228,7,1,'#d99a58');
  if(food>0)for(let i=0;i<15;i++){const x=167+(i*5%15),y=317+(i*3%5);rect(ctx,x,y,2,2,i%3?'#bd8953':'#e0b26e');}
  if(party)celebration(ctx,t,blown);
  ctx.restore();
}
