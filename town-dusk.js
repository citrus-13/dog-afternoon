// Original pixel scenes for the final three Echo Path discoveries.
import {drawDog} from './town-dogs.js?v=release10';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const near=(x,y,p,r=20)=>Math.hypot(x-p[0],y-p[1])<=r;
const rect=(g,x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),w,h);};
function paw(g,x,y,c){rect(g,x-3,y,7,5,c);for(const [a,b] of [[-5,-4],[0,-6],[5,-3]])rect(g,x+a,y+b,3,3,c);}
function ring(g,x,y,size,c){rect(g,x-size,y-size,size*2,2,c);rect(g,x-size,y+size,size*2,2,c);rect(g,x-size,y-size,2,size*2,c);rect(g,x+size,y-size,2,size*2+2,c);}
function shell(g,x,y,id,lit=false){
  const base=lit?'#fff0c3':['#efa798','#a9d8c4','#f2ca78'][id],light=lit?'#fff9e6':['#ffd0b5','#d8f1db','#ffe7a4'][id],dark=['#b86d78','#548f91','#b48757'][id];
  rect(g,x-13,y+8,28,4,'#7c75674d');
  if(id===0){
    rect(g,x-14,y-10,28,13,dark);rect(g,x-11,y-16,22,22,base);rect(g,x-7,y-20,14,7,base);rect(g,x-16,y-7,32,8,base);
    for(let i=0;i<5;i++){const xx=x-10+i*5;rect(g,xx,y-12+Math.abs(2-i)*2,2,12-Math.abs(2-i)*2,light);rect(g,xx+2,y-9+Math.abs(2-i)*2,1,10-Math.abs(2-i)*2,dark);}
    rect(g,x-4,y+3,9,7,dark);rect(g,x-3,y+3,7,5,light);
  }else if(id===1){
    rect(g,x-13,y-12,26,18,dark);rect(g,x-9,y-18,18,29,base);rect(g,x-15,y-8,30,11,base);rect(g,x-9,y-14,17,3,light);rect(g,x-11,y-11,3,12,light);rect(g,x-7,y+3,17,3,light);
    rect(g,x-4,y-8,11,2,dark);rect(g,x+5,y-7,2,9,dark);rect(g,x-4,y,10,2,dark);rect(g,x-5,y-6,2,7,dark);rect(g,x-2,y-5,5,2,light);
  }else{
    rect(g,x-13,y+1,27,7,dark);rect(g,x-9,y-4,22,10,base);rect(g,x-5,y-11,17,7,base);rect(g,x,y-18,9,8,base);rect(g,x+3,y-23,4,7,light);rect(g,x-8,y-3,18,2,light);rect(g,x-3,y-10,13,2,light);rect(g,x-13,y+3,7,4,light);rect(g,x+1,y+1,8,6,dark);rect(g,x+3,y+2,4,3,'#635e68');
  }
  for(let k=0;k<=id;k++)rect(g,x-4+4*k-id*2,y+15,2,2,light);
}
function plant(g,x,y,c='#507f75'){
  rect(g,x,y-9,2,12,c);rect(g,x-4,y-7,4,3,c);rect(g,x+2,y-11,5,3,c);rect(g,x-7,y-12,5,2,c);rect(g,x+2,y-4,7,3,c);rect(g,x-3,y-2,3,2,'#83a387');
}
function glow(g,x,y,size=24){for(let i=3;i>0;i--)rect(g,x-size*i/3,y-size*i/4,size*i*2/3,size*i/2,['','#ffe2a820','#efd58a13','#e8c47909'][i]);}
function fly(g,x,y,time,i){const xx=x+Math.round(Math.sin(time*.6+i)*3),yy=y+Math.round(Math.cos(time*.8+i)*3);rect(g,xx-2,yy-2,6,6,'#cfed9a16');rect(g,xx,yy,2,2,Math.sin(time*2+i)>.1?'#e4f2b2':'#9eac7c');}
function letter(g,x,y){rect(g,x-12,y-8,25,17,'#725151');rect(g,x-11,y-7,23,14,'#efe0b3');for(let i=0;i<6;i++)rect(g,x-10+i*2,y-6+i,3,2,'#bb9b7b');for(let i=0;i<6;i++)rect(g,x+i*2,y-i,3,2,'#bb9b7b');rect(g,x-3,y-1,7,6,'#a94b4b');rect(g,x-1,y,3,3,'#e58b71');}
function lamp(g,x,y){rect(g,x-6,y-19,12,3,'#b3a072');rect(g,x-8,y-16,16,22,'#615653');rect(g,x-5,y-14,10,16,'#e7bd72');rect(g,x-2,y-10,4,10,'#fff4c4');rect(g,x-9,y+6,18,4,'#a19a77');rect(g,x-5,y-26,10,2,'#c7af84');rect(g,x-7,y-24,2,6,'#c7af84');rect(g,x+5,y-24,2,6,'#c7af84');}
export function make(index,{state={},side=0,signal=()=>{},quiet=false}={}){
  if(![3,4,5].includes(index))throw new RangeError('Dusk scene index must be 3, 4 or 5');
  side=side===1?1:0;
  const pet={...(state.life?.pet||{breed:'hana'}),crown:state.life?.crown};
  let t=0,held=false,finished=false,x=45,y=163,flash=0,tip='',dogX=42,dogY=187;
  const footprints=side?[[178,169],[131,146],[82,119],[146,92]]:[[46,169],[94,145],[149,121],[177,91]];
  const found=new Set();let lampReady=false;
  const songs=side?[[2,0],[1,2,0],[2,1,0,2]]:[[0,2],[2,0,1],[0,1,2,0]];
  let round=0,note=0,lit=-1,preview=0,wrong=false;
  const target=side?[69,145]:[166,151];let uncovered=0,located=false,carried=false,letterX=target[0],letterY=target[1];
  const door=[112,91];
  function emit(s){signal(s);flash=.7;}
  function markFoot(i){if(!found.has(i)){found.add(i);emit('paw');tip=found.size===4?'点亮叶子里的旧提灯':'继续照亮下一串脚印';}lampReady=found.size===4;}
  function pickNote(i){lit=i;emit('note'+i);if(i!==songs[round][note]){wrong=true;tip='看上方亮点，再试这个';return;}wrong=false;note++;if(note===songs[round].length){round++;note=0;preview=0;emit('found');if(round===3){finished=true;tip='海螺里藏着回家的方向';}else tip='新回声，按亮点顺序轻点';}}
  function finish(){finished=true;held=false;emit('found');tip=index===3?'灯亮了，海边有回声':'最后一步，我们一起走';}
  function brush(){uncovered++;emit('brush');tip=uncovered>=3?'按住旧信，送到亮着的门':'再轻轻拨开一层落叶';}
  function inspect(){const d=Math.hypot(x-target[0],y-target[1]);tip=d<24?'狗狗停下了，点点这片叶子':d<58?'尾巴摇快了，继续靠近':'鼻尖动了，慢慢找找';if(d<24&&!located){located=true;tip='找到了，轻点三次拨开叶子';emit('sniff');}}
  return {
    input(type,px,py){
      if(finished)return;
      if(type==='help'){
        held=false;
        if(index===3){const i=footprints.findIndex((_,j)=>!found.has(j));if(i>=0){[x,y]=footprints[i];markFoot(i);}else finish();}
        if(index===4)pickNote(songs[round][note]);
        if(index===5){if(!located){[x,y]=target;located=true;emit('sniff');tip='找到了，轻点三次拨开叶子';}else if(uncovered<3)brush();else if(!carried){carried=true;letterX=112;letterY=137;tip='把信送到上方亮着的门';emit('pick');}else finish();}return;
      }
      if(type==='cancel'){held=false;return;}
      if(!['down','move','up'].includes(type)||!Number.isFinite(px)||!Number.isFinite(py))return;
      x=clamp(px,10,214);y=clamp(py,60,197);
      if(type==='down')held=true;
      if(index===3&&held&&(type==='down'||type==='move')){
        const wasReady=lampReady;
        footprints.forEach((p,i)=>{if(near(x,y,p,22))markFoot(i);});
        if(wasReady&&type==='down'&&near(x,y,footprints[3],26))finish();
      }
      if(index===4&&type==='down'&&y>=119&&y<=179){const i=[48,112,176].findIndex(a=>Math.abs(a-x)<25);if(i>=0)pickNote(i);}
      if(index===5){
        const wasLocated=located;
        if(held&&!located)inspect();
        if(type==='down'&&wasLocated&&uncovered<3&&near(x,y,target,29)){brush();}
        else if(type==='down'&&uncovered>=3&&near(x,y,[letterX,letterY],29)){carried=true;emit('pick');tip='按住信，拖到上方亮着的门';}
        if(held&&carried){letterX=x;letterY=y;}
        if(type==='up'&&held&&carried){if(near(x,y,door,28))finish();else tip='再按住信，送到亮着的门';}
      }
      if(type==='up')held=false;
    },
    update(dt){dt=Number.isFinite(dt)?clamp(dt,0,.05):0;t+=dt;flash=Math.max(0,flash-dt);if(index===4)preview+=dt;
      const tx=index===4?112:clamp(x-16,22,202),ty=index===4?109:clamp(y+28,110,195);
      const a=quiet?1:Math.min(1,dt*7);dogX+=(tx-dogX)*a;dogY+=(ty-dogY)*a;
    },
    draw(g){
      const time=quiet?0:t;g.save();rect(g,0,0,224,208,'#253044');
      if(index===3){
        rect(g,0,0,224,208,'#24394a');rect(g,0,68,224,140,'#354d4b');rect(g,0,132,224,76,'#40564d');
        // Layered hand-pixelled birches and firs leave a moonlit opening.
        for(let i=0;i<9;i++){const bx=i*29-7;rect(g,bx,0,5,106,'#2c4653');rect(g,bx-11,36+i%3*12,24,4,'#2d4c55');rect(g,bx+4,53,8,2,'#42636a');}
        const trees=[[-2,114,19],[27,93,13],[191,95,14],[218,123,20]];
        for(const [bx,base,w] of trees){rect(g,bx,0,w,base,'#172e38');rect(g,bx+w-5,0,4,base,'#6a7470');rect(g,bx+3,0,3,base,'#3e5759');for(let j=0;j<7;j++){rect(g,bx+w-7,13+j*13,6,2,'#253f47');rect(g,bx-5,base-3,13,4,'#203c3e');}
          for(let j=0;j<4;j++){const yy=17+j*15;rect(g,bx-14,yy,w+31,8,'#1c3e45');rect(g,bx-18,yy+7,w+39,8,'#254a4d');rect(g,bx-9,yy+6,w+17,3,'#37605a');rect(g,bx-14,yy+12,9,2,'#547564');}}
        for(let i=0;i<9;i++){const yy=88+i*14,xx=side?142-i*10:174-i*15;rect(g,xx-20,yy,41,12,'#666950');rect(g,xx-24,yy+5,48,7,'#656b52');rect(g,xx-10,yy+10,23,2,'#7a7c5c');}
        for(let i=0;i<39;i++){const a=(i*47+13)%224,b=86+(i*29)%117;rect(g,a,b,5,2,i%3?'#89906b':'#b09a69');rect(g,a+1,b-2,3,2,'#748163');}
        for(const p of [[13,151],[205,162],[32,129],[189,128],[17,202],[209,197],[68,102]])plant(g,...p);
        for(const [a,b] of [[13,179],[199,142],[58,199]]){rect(g,a,b,3,6,'#c7b994');rect(g,a-3,b-3,9,4,'#c88a79');rect(g,a-1,b-3,2,1,'#eed0a6');}
        // The beam preserves ground texture; every unrevealed print remains readable.
        for(let band=4;band>0;band--)rect(g,x-band*10,y-band*6,band*20,band*12,['','#fae5a945','#efd59424','#edcf8b19','#e6ce8511'][band]);
        footprints.forEach((p,i)=>{const seen=found.has(i),close=near(x,y,p,35);paw(g,p[0]+1,p[1]+1,'#263d3f');paw(g,p[0],p[1],seen?'#ffe2a0':close?'#e4cf91':'#a2b3a0');paw(g,p[0]+7,p[1]-10,seen?'#dfc281':close?'#b9bd8f':'#788f85');if(!seen&&i===footprints.findIndex((_,j)=>!found.has(j))){rect(g,p[0]-12,p[1]+11,5,1,'#c1d9ae');rect(g,p[0]+9,p[1]+11,5,1,'#c1d9ae');}});
        for(let i=0;i<9;i++)fly(g,18+i*24,53+(i*31)%89,time,i);
        if(lampReady){glow(g,...footprints[3],34);lamp(g,...footprints[3]);if(!finished)ring(g,...footprints[3],23,'#f1d38f');}
        glow(g,25,182,32);lamp(g,25,191);
        rect(g,dogX-17,dogY-2,34,5,'#122e3660');
        drawDog(g,pet.breed,dogX,dogY,{pet,scarf:state.scarf,dir:x<112?'left':'right',pose:finished?'happy':held?'sniff':'idle',time});
        rect(g,70,12,86,20,'#203440ba');rect(g,75,10,76,2,'#58736d');for(let i=0;i<4;i++)paw(g,83+i*20,23,found.has(i)?'#ffdda1':'#819c9d');
      }else if(index===4){
        rect(g,0,0,224,73,'#697d90');rect(g,0,31,224,35,'#9b9b9b');rect(g,0,52,224,21,'#c8af9e');
        rect(g,177,44,13,12,'#efdcac');rect(g,180,41,7,18,'#efdcac');
        for(let i=0;i<8;i++){const xx=i*34-18,hh=[8,17,23,13,8,14,21,12][i];rect(g,xx,72-hh,39,hh,'#506c77');rect(g,xx+5,68-hh,27,6,'#506c77');rect(g,xx+13,65-hh,12,7,'#506c77');}
        rect(g,0,72,224,60,'#4e7b87');rect(g,0,76,224,2,'#789b9d');
        for(let i=0;i<8;i++){const yy=76+i*6;for(let j=0;j<5;j++){const xx=((j*53+i*19+Math.floor(time*5))%260)-20;rect(g,xx,yy,17+i%3*4,1,i%2?'#8eb4b1':'#689a9f');rect(g,xx+7,yy+2,9,1,'#507e8d');}rect(g,176-i*3+Math.sin(time+i)*3,yy,10+i*5,1,'#d7c6a188');}
        // A little sandbar lets the dog lean toward the incoming echo.
        rect(g,85,105,56,10,'#cbb99a');rect(g,77,112,72,7,'#e6d3ac');
        rect(g,0,122,224,86,'#c7b695');rect(g,0,119,224,5,'#ebe2be');
        for(let i=0;i<15;i++){rect(g,i*17-4,117+(i%3)*2,13,3,'#f1ead0');rect(g,i*17,122+(i%2)*2,7,1,'#8aaba4');}
        for(let i=0;i<44;i++){const xx=(i*53)%224,yy=130+(i*23)%76;rect(g,xx,yy,3,1,i%2?'#a18d7c':'#eee0b9');}
        for(const [xx,yy] of [[13,185],[207,181],[16,138]]){plant(g,xx,yy,'#7e9c85');rect(g,xx-4,yy,13,3,'#938c78');}
        for(const [xx,yy] of [[31,193],[185,191],[88,181]]){rect(g,xx-3,yy,7,3,'#ac8c81');rect(g,xx-2,yy-2,5,3,'#efd5ba');rect(g,xx,yy-2,1,3,'#caa48b');}
        rect(g,23,7,178,46,'#304b5c');rect(g,26,10,172,40,'#243e52');rect(g,29,10,166,2,'#839c9d');
        const seq=songs[Math.min(round,2)],start=112-(seq.length-1)*19;
        const show=Math.floor(preview/.85)%(seq.length+2);
        seq.forEach((id,j)=>{shell(g,start+j*38,34,id,!finished&&j===note);if(j<note||finished)paw(g,start+j*38,54,'#f8deb4');if(!quiet&&j===show&&!finished)rect(g,start+j*38-9,8,18,2,'#f3d9a4');});
        [48,112,176].forEach((a,i)=>{rect(g,a-24,135,48,41,'#9b8979');rect(g,a-22,133,44,40,'#e3cfaa');rect(g,a-19,131,38,2,'#f2dfb6');rect(g,a-20,172,40,2,'#af987b');shell(g,a,154,i,flash>0&&lit===i);if(flash>0&&lit===i)ring(g,a,153,25,wrong?'#e7aa94':'#fff0c1');});
        rect(g,95,110,34,4,'#53666b70');
        drawDog(g,pet.breed,112,112,{pet,scarf:state.scarf,dir:'down',pose:finished?'happy':flash>0?'paw':'idle',time});
        for(let i=0;i<3;i++){rect(g,91+i*17,190,10,4,i<round?'#f8e9ba':'#887c75');}
      }else{
        rect(g,0,0,224,208,'#354e5c');rect(g,0,83,224,125,'#4f625b');
        for(let i=0;i<9;i++){rect(g,i*28-4,39+(i%3)*8,18,47,'#284651');rect(g,i*28-10,55+(i%3)*7,30,28,'#32534f');}
        rect(g,35,27,154,86,'#a59581');rect(g,41,32,142,78,'#b7a08a');
        for(let row=0;row<5;row++)for(let col=0;col<7;col++){const xx=42+col*21+(row%2)*8;if(xx<180)rect(g,xx,33+row*15,14,2,'#c6af96');}
        // Stepped terracotta roof, individually lit tiles and warm eaves.
        for(let i=0;i<6;i++){rect(g,26+i*7,24-i*5,172-i*14,6,i%2?'#765a64':'#8c6268');for(let j=0;j<9-i;j++)rect(g,33+i*7+j*17,23-i*5,11,1,'#bb8981');}
        rect(g,29,29,166,4,'#d4aa83');rect(g,35,33,154,4,'#685c61');rect(g,158,1,15,12,'#937f80');rect(g,155,0,21,4,'#b29691');
        rect(g,81,39,63,74,'#6d6465');rect(g,86,44,53,66,'#c69965');rect(g,92,48,41,59,'#e0b777');rect(g,96,52,33,51,'#f0d496');rect(g,99,54,27,47,'#f5dda4');
        rect(g,98,72,28,3,'#d9b67d');rect(g,124,80,3,5,'#8a694e');rect(g,99,88,24,6,'#86674f');rect(g,100,88,22,2,'#d5a666');rect(g,102,91,18,2,'#4d4a47');
        rect(g,76,108,73,4,'#e6c99c');rect(g,72,112,81,4,'#9a866e');
        for(const a of [46,153]){glow(g,a+12,65,21);rect(g,a-2,47,29,32,'#6f6a66');rect(g,a,49,25,28,'#e1ba7e');rect(g,a+3,52,19,21,'#f4da9d');rect(g,a+11,52,3,21,'#a88163');rect(g,a+3,61,19,3,'#a88163');rect(g,a-3,78,31,4,'#cbb38f');rect(g,a-1,82,27,7,'#7d6a64');for(let j=0;j<5;j++){plant(g,a+j*5,84,'#618477');rect(g,a+j*5,76-j%2*3,3,3,j%2?'#e5af9c':'#e0cb9a');}}
        for(let i=0;i<18;i++){const xx=i%2?178+(i%3)*3:39-(i%3)*3,yy=36+i*4;rect(g,xx,yy,2,8,'#45655c');rect(g,xx-4,yy,6,3,'#658c6c');rect(g,xx+1,yy+4,6,3,'#89a076');}
        rect(g,0,116,224,92,'#657268');
        for(let i=0;i<6;i++){const yy=119+i*15,left=90-i*7,w=46+i*14;rect(g,left,yy,w,12,'#969b86');rect(g,left+3,yy,w-6,2,'#c0bea0');rect(g,left+4,yy+11,w-9,2,'#495f57');rect(g,left+w*.55,yy+2,2,9,'#697b6c');}
        for(let i=0;i<36;i++){const a=(i*53+7)%224,b=123+(i*31)%82;if(a>81&&a<144)continue;rect(g,a,b,7,3,i%2?'#c3a274':'#9b8e63');rect(g,a+2,b-2,3,2,'#d5ba85');}
        for(const p of [[14,142],[207,144],[24,195],[194,201],[39,166]])plant(g,...p,'#91a783');
        for(const a of [25,199]){rect(g,a-2,77,4,43,'#394d4e');rect(g,a-6,119,12,3,'#3c5350');glow(g,a,88,35);lamp(g,a,94);rect(g,a-13,122,26,3,'#d4b87934');}
        for(let i=0;i<5;i++)fly(g,19+i*46,103+i%2*17,time,i);
        if(uncovered<3){for(let i=0;i<9-uncovered*3;i++)rect(g,target[0]-18+(i*11)%36,target[1]-10+(i*7)%23,9,4,i%2?'#b4996a':'#93815d');if(located)ring(g,...target,25,'#ead294');}
        else letter(g,letterX,letterY);
        if(carried&&!finished)ring(g,...door,26,'#fff0bc');
        rect(g,dogX-18,dogY-2,36,5,'#314a4260');
        drawDog(g,pet.breed,dogX,dogY,{pet,scarf:state.scarf,dir:x<112?'left':'right',pose:finished?'happy':uncovered<3&&located?'dig':held?'sniff':'idle',time,carrying:carried});
        if(!located){const heat=clamp(1-Math.hypot(x-target[0],y-target[1])/150,0,1);for(let i=0;i<5;i++)rect(g,dogX-13+i*6,dogY-43,4,4+i,heat>i/5?'#edcc91':'#545c63');}
        if(finished){letter(g,112,92);paw(g,110,131,'#ead8aa');paw(g,123,142,'#ead8aa');}
      }
      g.restore();
    },
    hint(){return tip||(index===3?'按住提灯光，沿地面找脚印':index===4?'看上方顺序，轻点对应海螺':'按住地面探索，留意狗狗反应');},
    get done(){return finished;},
    get progress(){return finished?1:index===3?found.size/5:index===4?(round+note/songs[round].length)/3:(located?.2:0)+uncovered*.18+(carried?.16:0);}
  };
}
