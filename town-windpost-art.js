// Original pixel scenery for the wind-mail journey. All marks use whole pixels.
const C={
  ink:'#51484c',cream:'#fff0cc',wood:'#866347',light:'#c69b69'
}
;
export function box(g,x,y,w,h,c){
  g.fillStyle=c;
  g.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));
}
function oval(g,x,y,rx,ry,c){
  for(let j=-ry;j<=ry;j++){
    const w=Math.round(rx*Math.sqrt(Math.max(0,1-j*j/(ry*ry))));
    box(g,x-w,y+j,w*2+1,1,c);
  }
}
function stroke(g,x,y,a,b,c,w=1){
  const n=Math.max(Math.abs(a-x),Math.abs(b-y),1);
  for(let i=0;i<=n;i++)box(g,x+(a-x)*i/n,y+(b-y)*i/n,w,w,c);
}
function cloud(g,x,y,s=1){
  oval(g,x,y,24*s,8*s,'#dcdce2');
  oval(g,x-9*s,y-5*s,14*s,9*s,'#fff6df');
  oval(g,x+7*s,y-9*s,13*s,12*s,'#fff6df');
  oval(g,x+20*s,y-2*s,11*s,7*s,'#fff6df');
  box(g,x-19*s,y+3*s,47*s,3*s,'#efe7dc');
}
function fir(g,x,y,h,c='#557965'){
  box(g,x-2,y-h+8,5,h,'#735d4d');
  box(g,x+1,y-h+8,2,h,'#a6815b');
  for(let k=0;k<4;k++){
    const top=y-h+k*h*.17,w=7+k*5;
    for(let j=0;j<h*.34;j++)box(g,x-j/(h*.34)*w,top+j,j/(h*.34)*w*2+1,1,c);
    for(let j=0;j<4;j++)box(g,x-w+3+j*5,top+h*.31,3,3,'#426553');
    stroke(g,x-2,top+5,x-w+5,top+h*.27,'#88a27a',2);
  }
}
function daisy(g,x,y){
  box(g,x,y,1,7,'#6f8b50');
  box(g,x-3,y-1,7,2,'#fff4d1');
  box(g,x-1,y-3,2,7,'#fff4d1');
  box(g,x-1,y-1,2,2,'#e1b658');
}
function window(g,x,y,w=13,h=18){
  box(g,x-2,y-2,w+4,h+4,'#725b58');
  box(g,x,y,w,h,'#91afb2');
  box(g,x+2,y+2,w-4,h-4,'#bcd3c7');
  box(g,x+w/2,y,2,h,'#e5c597');
  box(g,x,y+h/2,w,2,'#e5c597');
  box(g,x-4,y+h+2,w+8,3,'#c6a579');
}
function mill(g,t,quiet){
  box(g,26,63,38,61,'#b9a17c');
  box(g,29,59,30,62,'#f3dfb2');
  box(g,54,66,8,57,'#d4b88e');
  for(let i=0;i<6;i++)box(g,30+i%3*9,70+i*9,8,2,'#e1c59b');
  for(let y=42;y<62;y++)box(g,45-(y-40)*1.1,y,(y-40)*2.2,1,y%5===0?'#976453':'#b77a5b');
  box(g,25,61,40,4,'#76594a');
  window(g,37,91,12,17);
  box(g,36,113,17,14,'#795b46');
  box(g,39,113,2,14,'#b68b5c');
  const a=quiet?.55:t*.65;
  for(let i=0;i<4;i++){
    const b=a+i*Math.PI/2,dx=Math.cos(b),dy=Math.sin(b),nx=-dy,ny=dx;
    stroke(g,45,77,45+dx*35,77+dy*35,'#715848',3);
    for(let k=11;k<35;k++){
      const x=45+dx*k,y=77+dy*k;
      stroke(g,x,y,x+nx*8,y+ny*8,k%6<2?'#b39570':'#fff2cb',2);
    }
    stroke(g,45+dx*11+nx*8,77+dy*11+ny*8,45+dx*35+nx*8,77+dy*35+ny*8,'#967956');
  }
  oval(g,46,78,4,4,'#7c5c49');
  box(g,45,76,2,2,'#edc586');
  box(g,5,121,63,4,'#8e7757');
  for(let x=8;x<71;x+=15){
    box(g,x,114,3,17,'#aa8b5f');
    box(g,x,114,3,3,'#e3c88b');
  }
}
function lotus(g,x,y){
  oval(g,x,y+5,12,3,'#618d75');
  box(g,x-1,y,2,8,'#557c65');
  for(const [dx,dy] of [[-6,0],[6,0],[-3,-4],[3,-4],[0,-7]]){
    box(g,x+dx-2,y+dy,5,7,'#cf8294');
    box(g,x+dx-1,y+dy,3,5,'#f0bbc0');
  }
  box(g,x-2,y+2,5,3,'#f3d9a1');
}
function pineFloor(g){
  box(g,0,145,224,63,'#c4ac82');
  for(let i=0;i<115;i++){
    const x=(i*47)%224,y=148+(i*29)%60;
    box(g,x,y,3+i%3,1,i%3?'#d8c495':'#a98c65');
  }
  for(const [x,y] of [[10,184],[195,160],[207,197],[21,147]]){
    box(g,x,y,2,7,'#e3cbaa');
    oval(g,x,y,5,3,'#be7560');
    box(g,x-2,y-1,2,1,'#f0d7b0');
  }
}
export function scenery(g,index,t,quiet,side){
  if(index===6){
    box(g,0,0,224,208,'#a8ccd0');
    box(g,0,54,224,44,'#bfd9ce');
    cloud(g,119,30,.8);
    cloud(g,204,17,.6);
    for(let x=0;x<224;x++){
      const y=88+Math.sin(x*.027)*12;
      box(g,x,y,1,120,'#91ad83');
      const y2=118+Math.sin(x*.022+1)*16;
      box(g,x,y2,1,90,'#b0c58b');
    }
    for(let x=0;x<224;x++){
      const y=151+Math.sin(x*.018+2)*12;
      box(g,x,y,1,208-y,'#cbd194');
    }
    for(let i=0;i<75;i++){
      const x=i*47%224,y=105+i*29%103;
      box(g,x,y,2,3,i%3?'#a2b77a':'#dbe1a6');
    }
    for(let y=135;y<208;y++){
      const x=95+(y-135)*.42;
      box(g,x,y,14+(y-135)*.28,1,'#ddd2a4');
      if(y%9===0)box(g,x+5,y,8,1,'#c5b88d');
    }
    mill(g,t,quiet);
    for(const [x,y] of [[13,170],[21,181],[189,178],[201,166],[213,184],[81,141],[149,195]])daisy(g,x,y);
    box(g,185,120,4,16,'#7e7252');
    box(g,176,118,23,8,'#b79b66');
    box(g,178,119,15,2,'#e1c78e');
  }
  else if(index===7){
    box(g,0,0,224,208,'#77a4a4');
    for(let y=40;y<190;y++)box(g,0,y,224,1,y<80?'#769c98':y<138?'#82afaa':'#91b8ae');
    for(let i=0;i<35;i++){
      const x=i*53%224,y=48+i*17%138;
      box(g,x+(quiet?0:Math.sin(t+i)*2),y,10+i%11,1,'#b3cfba');
    }
    box(g,0,0,224,37,'#a1b58b');
    for(let i=0;i<10;i++){
      fir(g,i*27-6,33,45+i%3*10,'#6c8c75');
      for(let j=0;j<4;j++)box(g,i*27-j*3,40+j*4,11+j*5,2,'#6c9387');
    }
    for(const x of [0,210]){
      box(g,x,20,14,188,'#8ea47a');
      for(let i=0;i<11;i++){
        oval(g,x+3,35+i*17,10,5,'#79936d');
        box(g,x+5,35+i*17,4,2,'#b4bd8c');
      }
    }
    box(g,0,188,224,20,'#b4bb8a');
    for(let i=0;i<22;i++)box(g,i*11,186+i%3,5,3,'#cdd09d');
    for(const [x,y] of [[23,80],[194,120],[25,146],[190,48]]){
      oval(g,x,y+10,17,3,'#a4c4b5');
      oval(g,x,y+10,14,2,'#82aaa3');
      lotus(g,x,y);
    }
    for(let i=0;i<9;i++){
      box(g,6+i%3*5,113+i*8,1,17,'#547964');
      box(g,5+i%3*5,110+i*8,3,7,'#926d51');
    }
  }
  else if(index===8){
    box(g,0,0,224,208,'#bec9a3');
    for(let i=0;i<9;i++)fir(g,i*28,111,125-i%3*14,'#96ac8b');
    box(g,73,4,53,141,'#c8d1a8');
    for(let i=0;i<4;i++)box(g,79+i*12,18,3,120,'#d4d8ac');
    fir(g,15,147,157,'#557e67');
    fir(g,222,147,160,'#527560');
    fir(g,49,116,132,'#749779');
    fir(g,145,85,101,'#799a7b');
    pineFloor(g);
    oval(g,105,143,80,10,'#ae996f');
    box(g,101,122,16,28,'#78614c');
    box(g,104,121,9,26,'#b08a5e');
    for(let i=0;i<4;i++)box(g,105,126+i*5,6,1,'#795d44');
    oval(g,110,127,4,4,'#5e6460');
    box(g,109,125,2,3,'#b7b6a0');
    for(const [x,y] of [[11,154],[198,148],[17,202]]){
      oval(g,x,y,10,4,'#899471');
      box(g,x-6,y-2,6,2,'#b3bb8a');
    }
  }
  else{
    box(g,0,0,224,208,'#a4a9cb');
    box(g,0,90,224,118,'#c3c0d3');
    cloud(g,12,88,.8);
    cloud(g,210,91,.9);
    cloud(g,125,180,1.7);
    // The sky post is a little timber pavilion suspended among the clouds.
    box(g,12,39,200,125,'#8e7275');
    box(g,17,44,190,115,'#dac29f');
    for(let y=47;y<159;y+=10)box(g,17,y,190,1,'#bba181');
    for(let x=13;x<217;x+=64){
      box(g,x,40,6,134,'#6d5961');
      box(g,x+1,42,2,129,'#ab8572');
    }
    for(let y=6;y<42;y++){
      const w=57+y*1.35;
      box(g,112-w,y,w*2,1,y%6===0?'#715c71':'#90778a');
    }
    box(g,7,40,210,5,'#564c61');
    box(g,9,44,206,3,'#d4aa83');
    for(let x=15;x<214;x+=12){
      box(g,x,46,5,6,'#a78070');
      box(g,x+1,46,2,3,'#ebc699');
    }
    window(g,23,111,21,30);
    window(g,181,111,21,30);
    box(g,15,162,195,6,'#806169');
    box(g,19,168,187,6,'#ac8872');
    oval(g,189,19,23,9,'#e1c69c');
    oval(g,189,17,21,7,'#f1deb2');
    box(g,186,10,3,16,'#ba9b7c');
    box(g,200,14,2,10,'#ba9b7c');
    stroke(g,179,25,183,31,'#695c6b');
    stroke(g,198,25,195,31,'#695c6b');
    box(g,181,31,16,5,'#967582');
  }
}
export function detailedCone(g,x,y,weight=1){
  box(g,x,y-4,2,5,'#67533f');
  for(let row=0;row<5;row++){
    const w=[3,6,8,7,5][row];
    box(g,x-w,y+row*3,w*2+1,4,'#72533c');
    for(let col=-w+1;col<w;col+=5){
      box(g,x+col,y+row*3,4,2,'#b78348');
      box(g,x+col,y+row*3,2,1,'#e0b16a');
    }
  }
  for(let j=0;j<weight;j++){
    box(g,x-weight*3+j*6,y+19,4,4,'#715d48');
    box(g,x-weight*3+j*6+1,y+20,2,2,'#f0d79f');
  }
}
export function mailbag(g,x,y){
  box(g,x-10,y-12,21,23,'#783f49');
  box(g,x-8,y-10,17,19,'#b95c5d');
  box(g,x-6,y-8,13,5,'#dc8972');
  box(g,x-9,y-11,19,2,'#f0b68b');
  box(g,x-1,y-6,3,12,'#e5b27c');
  box(g,x-2,y-1,5,4,'#72564c');
  box(g,x-1,y,3,2,'#f5d69c');
  for(let j=0;j<4;j++)box(g,x-7+j*4,y+7,2,1,'#eaa17e');
  stroke(g,x-7,y-12,x-4,y-18,'#895c46',2);
  stroke(g,x-4,y-18,x+5,y-18,'#895c46',2);
  stroke(g,x+5,y-18,x+8,y-12,'#895c46',2);
}
