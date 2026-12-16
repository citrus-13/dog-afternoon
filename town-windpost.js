import {scenery,detailedCone,mailbag} from './town-windpost-art.js?v=wind41';
import {drawDog} from './town-dogs.js?v=release10';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function rect(g,x,y,w,h,c){
  g.fillStyle=c;
  g.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));
}
function oval(g,x,y,rx,ry,c){
  for(let j=-ry;j<=ry;j++){
    const w=Math.round(rx*Math.sqrt(Math.max(0,1-j*j/(ry*ry))));
    rect(g,x-w,y+j,w*2+1,1,c);
  }
}
function line(g,x,y,a,b,c){
  const n=Math.max(Math.abs(a-x),Math.abs(b-y));
  for(let i=0;i<=n;i++)rect(g,x+(a-x)*i/n,y+(b-y)*i/n,1,1,c);
}
function paw(g,x,y,c='#454957'){
  rect(g,x-3,y,7,5,c);
  rect(g,x-5,y-4,3,3,c);
  rect(g,x,y-6,3,3,c);
  rect(g,x+5,y-3,3,3,c);
}
function cone(g,x,y,scale=1){
  for(let j=0;j<4;j++){
    rect(g,x-(j%2+1)*scale,y+j*3*scale,(j%2*2+3)*scale,3*scale,j%2?'#a56d41':'#d69b58');
  }
  rect(g,x,y-2,2,3,'#554b38');
}
function icon(g,kind,x,y){
  if(kind===0){
    rect(g,x-1,y,2,10,'#4e8060');
    for(const [dx,dy] of [[-5,0],[5,0],[0,-5],[0,5]])rect(g,x+dx-2,y+dy-2,5,5,'#e68b90');
    rect(g,x-2,y-2,5,5,'#f8d76c');
  }
  else if(kind===1){
    oval(g,x,y,7,4,'#67acbc');
    rect(g,x+7,y-5,3,10,'#67acbc');
    rect(g,x-4,y-1,2,2,'#304f68');
  }
  else cone(g,x,y-5);
}
function letter(g,x,y,kind){
  rect(g,x-17,y-11,34,23,'#aa7856');
  rect(g,x-16,y-12,32,22,'#fff1c8');
  line(g,x-15,y-11,x,y,'#d7bc90');
  line(g,x+15,y-11,x,y,'#d7bc90');
  rect(g,x+5,y-10,9,10,'#d1e6cb');
  icon(g,kind,x+9,y-6);
}
const puppy={breed:'bear',colors:['#403f4c','#2c293a','#a49a9d'],name:'豆包'};
export function make(index,{state={},side=0,signal=()=>{},quiet=false,now=null}={}){
  if(![6,7,8,9].includes(index))throw new RangeError('windpost index');
  side=side?1:0;
  let t=0,done=false,step=0,held=false,charge=0,msg='',drag=-1,px=0,py=0,flash=0;
  let runX=65,hopAge=1,soar=0;
  let downAt=0;
  // Time the gesture with a monotonic clock. Render steps are capped on
  // slow phones and must not stretch the release window.
  const elapsed=dt=>clamp(now?(now()-downAt)/1000:charge+dt,0,3.5);
  const pet=state.life?.pet?{...state.life.pet,crown:state.life.crown}:state.pet,scarf=state.scarf||pet?.scarf;
  const placed=[false,false,false],sent=[false,false,false];
  let balanced=false;
  const target=3+side,weights=[1,2,3],order=side?[2,0,1]:[0,1,2];
  const route=side?[1,0,1,2,1]:[1,2,1,0,1];
  const pad=(r,c)=>({
    x:47+c*65+(quiet?0:Math.sin(t*1.1+r)*5),y:158-r*24
    });
  const total=()=>weights.reduce((v,w,i)=>v+(placed[i]?w:0),0);
  function sound(v){
    signal(v);
    flash=.7;
  }
  function dog(g,x,y,pose='idle',dir='right',small=false){
    g.save();
    if(small){
      g.translate(Math.round(x),Math.round(y));
      g.scale(.7,.7);
      drawDog(g,'bear',0,0,{
        pet:puppy,scarf:'bear',pose,time:quiet?0:t,dir
      });
    }
    else drawDog(g,pet?.breed||'hana',Math.round(x),Math.round(y),{
      pet,scarf,pose,time:quiet?0:t,dir
    });
    g.restore();
  }
  function win(){
    done=true;
    msg=['邮袋安全送回来了','找到对岸的墨爪印了','豆包愿意跟你一起走了','最后一封信是给谁的？'][index-6];
    sound('found');
  }
  function hop(){
    hopAge=0;step++;
    msg='';
    sound('paw');
    if(step===5)win();
  }
  function balance(){
    balanced=total()===target;
    if(balanced){
      msg='门开了，轻轻招呼豆包';
      sound('bark');
    }
    else{
      msg=total()>target?'太重啦，点松果取下来':'再添松果，让横木平衡';
      sound('pick');
    }
  }
  function help(){
    if(index===6){
      if(step===0){
        held=false;
        charge=1.2;msg='风筝飞起来，点邮袋去捡';
        step=1;
        sound('bark');
      }
      else if(step===1){
        step=2;msg='叼到邮袋，点坡下的小旗';
        sound('pick');
      }
      else win();
    }
    else if(index===7)hop();
    else if(index===8){
      if(balanced)win();
      else{
        const desired=side?[true,false,true]:[true,true,false];
        const i=placed.findIndex((v,i)=>v!==desired[i]);
        if(i>=0){
          placed[i]=desired[i];
          balance();
        }
      }
    }
    else{
      const i=sent.indexOf(false);
      if(i>=0){
        sent[i]=true;msg=sent.every(Boolean)?'都盖好章啦，点顶上的铃':'继续投下一封信';
        sound('paw');
      }
      else win();
    }
  }
  function input(type,x,y){
    if(done)return;
    if(type==='help'){
      help();
      return;
    }
    if(type==='cancel'){
      held=false;
      charge=0;
      drag=-1;
      return;
    }
    if(!Number.isFinite(x)||!Number.isFinite(y))return;
    if(index===6){
      if(type==='down'){
        if(step===0){
          held=true;downAt=now?now():0;
          charge=0;
          msg='按住奔跑，绿格亮起松手';
        }
        else if(step===1&&Math.hypot(x-173,y-149)<35){
          step=2;
          sound('pick');
          msg='叼到邮袋，点坡下的小旗';
        }
        else if(step===2&&x<74&&y>130)win();
      }
      if(type==='up'&&held){
        charge=elapsed(0);
        held=false;
        if(charge>=.8&&charge<=2.8){
          step=1;
          sound('bark');
          msg='风筝飞起来，点邮袋去捡';
        }
        else{
          msg=charge<.8?'再跑一会儿，绿格再松手':'稍早松手，绿格里刚刚好';
          charge=0;
        }
      }
    }
    else if(index===7&&type==='down'){
      const p=pad(step,route[step]);
      if(Math.hypot(x-p.x,y-p.y)<25)hop();
      else{
        msg='跟着墨爪印，一片片往前';
        sound('sniff');
      }
    }
    else if(index===8){
      if(type==='down'){
        if(balanced&&x>153&&y<130){
          win();
          return;
        }
        const i=placed.findIndex((v,i)=>v&&Math.hypot(x-(47+i*15),y-(113+clamp((total()-target)*4,-16,16)))<12);
        if(i>=0){
          placed[i]=false;
          balance();
          return;
        }
        drag=weights.findIndex((w,i)=>!placed[i]&&Math.hypot(x-(44+i*64),y-170)<25);
        px=x;
        py=y;
      }
      else if(type==='move'&&drag>=0){
        px=x;
        py=y;
      }
      else if(type==='up'&&drag>=0){
        if(x>22&&x<111&&y>84&&y<146){
          placed[drag]=true;
          balance();
        }
        else msg='把松果拖到左边木盘';
        drag=-1;
      }
    }
    else if(index===9){
      if(type==='down'){
        if(sent.every(Boolean)){
          if(Math.hypot(x-112,y-28)<30)win();
          return;
        }
        drag=sent.findIndex((v,i)=>!v&&Math.hypot(x-(46+i*66),y-146)<26);
        px=x;
        py=y;
      }
      else if(type==='move'&&drag>=0){
        px=x;
        py=y;
      }
      else if(type==='up'&&drag>=0){
        const box=order.findIndex((kind,j)=>Math.abs(x-(46+j*66))<27&&y>43&&y<100);
        if(box>=0&&order[box]===drag){
          sent[drag]=true;
          sound('paw');
          msg=sent.every(Boolean)?'信都盖好章啦，点顶上的铃':'邮票找到家，继续下一封';
        }
        else{
          msg='看邮票图案，投进同图信箱';
          sound('sniff');
        }
        drag=-1;
      }
    }
  }
  function update(dt){
    dt=Number.isFinite(dt)?clamp(dt,0,.05):0;
    t+=dt;
    flash=Math.max(0,flash-dt);
    if(held)charge=elapsed(dt);
    hopAge+=dt;
    if(index===6){
      const target=done?42:step===2?174:step===1?138:65+(held?Math.min(charge*18,53):0);
      runX=quiet?target:runX+clamp(target-runX,-dt*210,dt*165);
      if(step)soar=quiet?1:Math.min(1,soar+dt*2);
    }
  }
  function draw(g){
    g.save();
    g.imageSmoothingEnabled=false;
    if(index===6){
      scenery(g,index,t,quiet,side);
      rect(g,27,147,2,34,'#725b46');
      rect(g,29,148,19,12,'#dc7666');
      const flutter=quiet?0:Math.sin(t*2.2)*3;
      const lift=step?soar:charge*.08;
      const kx=139+lift*26+flutter,ky=109-lift*60;
      for(let j=-16;j<=16;j++)rect(g,kx-Math.floor((16-Math.abs(j))*.7),ky+j,Math.floor((16-Math.abs(j))*.7)*2+1,1,j<0?'#e67564':'#b54b52');
      line(g,kx,ky+16,step?111:runX+10,165,'#886858');
      for(let i=0;i<4;i++)rect(g,kx-5+i%2*5+(quiet?0:Math.sin(t*3+i)*3),ky+20+i*6,7,3,'#e8b26e');
      if(step<2)mailbag(g,173,149);
      const running=held||done&&runX>43||step===1&&runX<137||step===2&&runX<173;
      dog(g,runX,180,running?'walk':done?'happy':step===1?'sniff':'idle',done||step===2&&runX>=173?'left':'right');
      if(step===2){
        g.save();g.translate(Math.round(runX-17),174);g.scale(.6,.6);mailbag(g,0,0);g.restore();
      }
      if(step===1&&!quiet)rect(g,169,121+Math.sin(t*5)*3,8,3,'#fff797');
      rect(g,63,193,142,7,'#776b59');
      rect(g,96,194,81,5,'#a7c77b');
      rect(g,64+Math.min(charge/3.5,1)*139,191,3,11,'#fff3d4');
    }
    else if(index===7){
      scenery(g,index,t,quiet,side);
      for(let r=0;r<5;r++)for(let c=0;c<3;c++){
        const p=pad(r,c),safe=c===route[r],active=r===step;
        if(side&&safe){
          rect(g,p.x-22,p.y-7,44,13,'#986e50');
          rect(g,p.x-19,p.y-4,38,2,'#c29b68');
          for(let k=0;k<3;k++)rect(g,p.x-16+k*14,p.y-6,2,11,'#785e47');
        }
        else{
          oval(g,p.x,p.y,23,9,safe?'#84b481':'#649577');
          rect(g,p.x,p.y-9,3,8,'#729fa3');
          if(!safe){
            rect(g,p.x-7,p.y-8,8,4,'#e9b1b2');
            rect(g,p.x-5,p.y-12,4,7,'#f9d7c0');
          }
        }
        if(safe&&r>=step)paw(g,p.x,p.y-1,active?'#fff1bc':'#465f64');
      }
      for(const x of [7,214])for(let i=0;i<4;i++){
        rect(g,x+i%2*4,100+i*19,2,19,'#466e5f');
        rect(g,x+i%2*4-1,99+i*19,4,8,'#9c7951');
      }
      const at=k=>k?pad(k-1,route[k-1]):{x:112,y:198};
      const p=at(step),from=at(Math.max(0,step-1)),u=quiet?1:Math.min(1,hopAge/.3);
      if(step&&u===1&&!quiet&&hopAge<.64){
        for(const d of [-1,1])rect(g,p.x+d*(17+hopAge*13)-4,p.y+5,9,2,'#b4e2db');
      }
      const x=from.x+(p.x-from.x)*u,y=from.y+(p.y-from.y)*u-14*Math.sin(Math.PI*u);
      dog(g,x,y+5,u<1?'walk':done?'happy':'sniff',u<1&&Math.abs(p.x-from.x)>20?p.x<from.x?'left':'right':done?'down':'up');
      if(done){
        letter(g,155,25,1);
        paw(g,109,18,'#575464');
      }
    }
    else if(index===8){
      scenery(g,index,t,quiet,side);
      rect(g,156,56,7,81,'#7c634d');
      rect(g,207,56,7,81,'#7c634d');
      for(let i=0;i<5;i++)rect(g,161+i*9,balanced?39:73,5,balanced?15:55,'#ac8a63');
      rect(g,158,balanced?43:91,53,6,'#d0ac76');
      dog(g,185,120,balanced?'happy':'idle','left',true);
      rect(g,103,116,12,34,'#735e49');
      rect(g,105,117,6,31,'#b08a5e');
      rect(g,106,120,2,24,'#c8a479');
      oval(g,110,125,4,4,'#596260');
      rect(g,109,123,2,3,'#c6c1a8');
      const tilt=clamp((total()-target)*4,-16,16);
      line(g,34,123+tilt,180,123-tilt,'#6b5549');
      for(let k=0;k<6;k++)line(g,34,123+tilt+k,180,123-tilt+k,'#987450');
      rect(g,30,123+tilt,65,5,'#c19767');
      rect(g,135,123-tilt,45,5,'#c19767');
      for(let i=0;i<target;i++){
        rect(g,139+i*10,112-tilt,8,10,'#81878a');
        rect(g,140+i*10,113-tilt,6,2,'#b7b8a7');
      }
      for(let i=0;i<3;i++){
        if(placed[i])detailedCone(g,47+i*15,104+tilt,weights[i]);
        else if(drag!==i){
          detailedCone(g,44+i*64,161,weights[i]);
        }
      }
      if(drag>=0)detailedCone(g,px,py-9,weights[drag]);
      dog(g,done?148:76,196,done?'happy':drag>=0?'sniff':balanced?'bow':'paw',balanced||drag===2?'right':'left');
    }
    else{
      scenery(g,index,t,quiet,side);
      rect(g,53,128,119,35,'#d7bc96');
      rect(g,51,127,123,4,'#a78166');
      for(let j=0;j<3;j++){
        const x=46+j*66;
        rect(g,x-25,46,50,48,'#756979');
        rect(g,x-22,49,44,41,['#bf8990','#78a9ad','#98aa82'][order[j]]);
        rect(g,x-20,81,40,9,'#b1a075');
        rect(g,x-18,83,36,5,'#514956');
        rect(g,x-16,84,32,1,'#302f40');
        rect(g,x-21,50,2,38,'#e1c49b');
        rect(g,x+19,50,2,38,'#625565');
        rect(g,x-23,91,46,3,'#493f52');
        rect(g,x-16,52,32,26,'#fff0ce');
        icon(g,order[j],x,63);
      }
      rect(g,110,11,3,10,'#6b596b');
      rect(g,104,20,17,12,sent.every(Boolean)?'#f2cf79':'#b99b80');
      rect(g,101,30,23,4,'#f1ce86');
      rect(g,110,34,4,4,'#765c60');
      for(let i=0;i<3;i++){
        if(!sent[i]&&drag!==i)letter(g,46+i*66,146,i);
        if(sent[i])paw(g,46+order.indexOf(i)*66,94,'#f7e4b4');
      }
      if(drag>=0)letter(g,px,py,drag);
      dog(g,44,191,done?'happy':drag>=0?'sniff':flash?'paw':'idle',drag===0?'up':'right');
      dog(g,183,187,done?'happy':flash?'happy':'idle','left',true);
      if(done){
        for(let i=0;i<3;i++)letter(g,50+i*61,quiet?122:121-Math.sin(t*2+i)*6,i);
        for(let i=0;i<10;i++)rect(g,19+i*21,42+i*13%135,3,3,i%2?'#fff0c3':'#e398a1');
      }
    }
    if(flash>0){
      rect(g,6,6,4,4,'#fff5d5');
      rect(g,12,10,2,2,'#fff5d5');
    }
    g.restore();
  }
  return {
    input,update,draw,
    hint:()=>msg||['按住奔跑，绿格亮起松手',side?'踩着亮爪印，沿浮木过塘':'跟着亮爪印，跳上睡莲',
      '拖松果到左盘，与石头平衡','把信拖到同邮票图案的信箱'][index-6],
    get done(){return done;},
    get progress(){
      return done?1:index===6?step/3:index===7?step/5:index===8?(balanced?.8:Math.min(total()/target,.7)):sent.filter(Boolean).length/4;
    }
  };
}
