import {drawDog} from './town-dogs.js?v=release10';
import {drawItem} from './town-items.js?v=release10';

/* 明年也坐这里 — twelve small days after the reunion in 等我一下.
 * One bit per chapter records the second option. These are memories, not a
 * score: both choices belong in the story, and neither closes a later chapter.
 * The caller supplies the actual saved friend and owns all progression. */
const chapterIndex=n=>Number.isFinite(n)?Math.max(0,Math.min(11,Math.floor(n))):0;
const choiceMask=n=>Number.isFinite(n)?Math.max(0,Math.min(4095,Math.floor(n))):0;
const petName=(p,fallback)=>typeof p?.name==='string'&&p.name.trim()?p.name:fallback;
const actionFor={morning:'踢球，一起追',sea:'一起挖贝壳',firefly:'跟着亮光跳一下',rain:'一起踩水坑',snow:'一起刨雪',party:'顶起彩球',trail:'跟着小狗慢慢走',dew:'抖抖毛，浇一棵苗',duet:'和朋友一起找小花'};

export function yearPage({chapter=0,pet,friend,choices=0,route=0}={}){
  const c=chapterIndex(chapter),bits=choiceMask(choices),pick=i=>Boolean(bits&(1<<i));
  const n=petName(pet,'小狗'),f=petName(friend,'福宝'),b=pick(c);
  const pages=[
    {date:'秋 · 重逢后三天',title:'门口的半张席',
      intro:`芝麻回家才三天，又跟家人来敲门。${n}横在草席上，明明摇着尾巴，却不肯挪屁股。`,
      options:['留给它半张席','先带它认认路'],kind:b?'trail':'morning',
      play:b?`${f}在巷口等。你把门敞着，让${n}带芝麻走一圈。它走得快，走两步又折回来。`:`${f}把球滚进院里。${n}终于站起来追，芝麻趁机坐上半张席，还把边角压得很平。`,
      end:b?`回来时，芝麻抢先认出了门。${n}装作还要往前走，耳朵却朝后竖着，等它把自己叫住。`:`球滚回席边，${n}没有再横着躺。它和芝麻各占一半。你放下水碗时，才发现自己没地方坐。`},
    {date:'秋 · 一次退潮',title:'舍不得送的贝壳',
      intro:`海水退了很远。${n}找到一枚白贝壳，叼着不给看。${f}凑近一点，它就把脑袋偏开一点。`,
      options:['留住最喜欢的','挑一枚送给朋友'],kind:'sea',
      play:b?`你摊开手，${n}犹豫着放下白贝壳。${f}没有立刻叼走，先陪它去湿沙里找下一枚。`:`你把白贝壳放进它的小袋。${f}刨开旁边的湿沙，露出一枚粉的。芝麻一屁股坐在了上面。`,
      end:b?`${f}把白贝壳藏进围巾。${n}盯了好一会儿，后来只顾着追浪，连新找到的也忘了带。`:`白贝壳留了下来。${f}有粉的，芝麻有一裤子沙。回去路上，三个口袋都鼓鼓的。`},
    {date:'秋 · 芦苇变黄',title:'再等一小会儿',
      intro:`说好在木栈道碰头，${f}却还没来。${n}把牵绳叼给你三次，芝麻也跟着往村口张望。`,
      options:['沿着亮光等','到村口接它'],kind:b?'trail':'firefly',
      play:b?`你们沿石路往回走。转过卖豆花的小屋，${f}正翘着脚，请家人摘掉毛里粘住的草籽。`:`芦苇间亮起几点小光。你把绳子放松，${n}跟着光跳了一下，又回头看看那条来时的路。`,
      end:b?`${n}没有催。等草籽摘完，它贴着${f}慢慢走。芝麻在后面学，学成了两条狗挤一个脚印。`:`${f}终于跑来，耳朵上还粘着草籽。${n}先闻耳朵，才去闻口袋里的点心。夜还很长。`},
    {date:'冬 · 第一场冷雨',title:'把雨踩小一点',
      intro:`雨把巷子洗得发亮。${f}一抖毛，${n}就眯起眼，转身钻进伞下。芝麻偏偏还想再踩一下。`,
      options:['先踩小小的水坑','给檐下的小苗喝水'],kind:b?'dew':'rain',
      play:b?`屋檐下的三棵苗没淋到雨。你蹲在花盆旁，${n}试着踩进浅水，满肚子的水珠有了去处。`:`${f}先踩最小的水坑。你挪开伞一点，${n}伸出一只爪子，再一只。芝麻急得原地打转。`,
      end:b?`三棵苗喝饱了。${n}还想再抖，芝麻已经先躲进你的雨衣。回家时，雨衣里有三颗湿脑袋。`:`水坑踩完，${n}还是不喜欢湿耳朵。${f}贴过来，它却没躲。你拿一条大毛巾，把两只一起包住。`},
    {date:'冬 · 海边落薄雪',title:'歪耳朵的雪狗',
      intro:`海堤只积了薄薄一层雪。你刚堆好小雪狗，${n}打了个喷嚏，鼻子没了。芝麻还在等它叫。`,
      options:['找颗贝壳当鼻子','找根树枝当耳朵'],kind:'snow',
      play:b?`${f}闻着雪边，${n}一起刨。你想找两根一样的树枝，芝麻却先叼来一长一短两根。`:`你们在薄雪下找贝壳。${n}刨得很认真，${f}帮它拱开碎雪。每找到一枚，芝麻都要先闻。`,
      end:b?`两根树枝插上去，雪狗一只耳朵歪着。${n}也歪了歪头。你决定不修了，已经很像一家人。`:`贝壳鼻子安好了。${n}凑过去碰了一下，这回轻轻的。回家时，它不停回头，看雪狗还在不在。`},
    {date:'冬 · 除夕的灯',title:'最暖的那块地方',
      intro:`屋里最暖的垫子被${n}占满了。芝麻只坐到一个角，${f}叼着彩球进门，尾巴还带着冷风。`,
      options:['先让芝麻顶球','先请朋友顶一下'],kind:'party',
      play:b?`你把彩球轻轻抛给${f}。它顶得太高，${n}忍不住跳下垫子，连芝麻也跑来帮忙。`:`你把彩球滚向芝麻。它顶偏了，${n}一跃而起去接。那块最暖的垫子，一下空得能坐三只。`,
      end:b?`${f}最后顶歪了球，正好落在你腿上。三只狗都来讨。等你回神，最暖的那块地方换成了你身边。`:`芝麻又顶偏一次，大家追进了同一条毯子。${n}这次没把它挤走，还在睡着前替它舔平一只耳朵。`},
    {date:'春 · 惊蛰过后',title:'跑在前面，等在后面',
      intro:`第一阵暖风吹来，${n}冲出门，连芝麻都追不上。${f}叫了两声，它只顾闻新冒头的青草。`,
      options:['沿旧路慢慢走','把球滚回伙伴脚边'],kind:b?'morning':'trail',
      play:b?`你把球滚向落在后面的${f}。${n}追了回来，快碰到球时停住，等那只熟悉的鼻子先碰一下。`:`你们仍走去年的石路。${n}到岔口才发现身后很安静，折回来时，芝麻正认真闻同一片青草。`,
      end:b?`球在两只狗之间来回滚，芝麻总差半步。最后${n}用爪子按住球，一直等到那半步追上来。`:`${n}今天还是跑得最快。只是每跑到一棵树下，就停下来闻很久，久到两位伙伴都跟了上来。`},
    {date:'春 · 清明雨后',title:'花圃里那个大坑',
      intro:`你一转身，${n}就在花圃挖了个坑。它趴进去试大小，芝麻也要挤。${f}站在边上，满脸泥点。`,
      options:['留作小小水塘','在坑边种上小苗'],kind:b?'dew':'rain',
      play:b?`${pick(3)?'檐下那三棵苗长高了':'你抱来三棵嫩绿的小苗'}。${f}守住坑边，${n}从浅水里跑回来，一身水珠正好浇根。`:`昨夜的雨积在坑里。${f}轻踩一下，芝麻退半步，${n}却舍不得走：原来自己还会挖水塘。`,
      end:b?`苗种好了，${n}想再躺下，发现坑边已经没地方伸腿。它看了又看，改到你的鞋边睡午觉。`:`水面只照得下半张狗脸。三只轮流低头，又一起踩碎倒影。你把花盆挪远一点，把这个坑留了下来。`},
    {date:'春 · 立夏前的风',title:'只转半圈的风车',
      intro:`你折的纸风车总停在半圈。${n}使劲吹似的打了个喷嚏，芝麻去咬杆子。${f}只好用爪子按住。`,
      options:['去海边找个底座','找朵花补上缺角'],kind:b?'duet':'sea',
      play:b?`${pick(7)?'坑边的小花终于开了':'路边的小花开得正好'}。${f}带你们慢慢找，${n}叼得很轻，花瓣一路都没掉。`:`你们到海边找贝壳，给风车做底座。${f}翻出一枚平的，${n}却还抱着自己那枚圆的刨。`,
      end:b?`小花补在缺角上，风车转得一晃一晃。${n}追着自己的影子转，芝麻跟了三圈，就坐下看它转。`:`底座终于站稳，风车仍旧只转半圈。${n}每次路过都碰一下。慢慢地，你觉得半圈也挺好看。`},
    {date:'夏 · 梅雨放晴',title:'今天先不跟你玩',
      intro:`${n}抢走最后一颗球，芝麻不追了，转头坐到${f}旁边。它叼着球站了很久，尾巴慢慢垂下来。`,
      options:['先把球滚过去','绕条小路去找它'],kind:b?'trail':'morning',
      play:b?`你陪${n}绕过晒网架。它一路叼着球，走到芝麻背后才放下，轻轻用鼻子推过最后一段。`:`你蹲下来等，${n}松开了嘴。球滚到${f}脚边，它又轻轻踢给芝麻。这回谁都没抢。`,
      end:b?`芝麻没有马上回头。${n}就坐着，直到小鼻子蹭了过来。那颗球留在中间，谁想玩都够得到。`:`芝麻终于去追球，${n}跟了两步，又停下来等它叼回来。晚些时候，两只还争过一次，又和好了。`},
    {date:'夏 · 大暑夜里',title:'不带回家的亮光',
      intro:`荷塘亮起一盏小灯，又飞走了。芝麻追过去，${n}也要追。${f}先趴下，给你留了石阶上最凉的一块。`,
      options:['坐着等亮光过来','沿着亮光再走一段'],kind:'firefly',
      play:b?`你们沿荷塘轻轻走。${n}跟着亮光跳一下，芝麻跳两下。${f}每隔几步就回头数一数鼻子。`:`你在石阶上坐下，${n}忍不住站起又坐下。终于，一点亮光落近了，三只鼻子同时忘了呼吸。`,
      end:b?`亮光飞过水面，你们停在岸边。${n}把鼻子碰到你手心。什么也没带回家，这一晚却记得很满。`:`萤火虫飞走后，芝麻睡着了。${n}的下巴压着你的鞋，${f}挨着另一只。今晚，连脚也不用挪。`},
    {date:'又一年 · 共同的小生日',title:'明年也坐这里',
      intro:`你们约好，把初见那天过成每年的小生日。芝麻跟家人来了，${f}也来了。${n}还叼来了你的拖鞋。`,
      options:['把生日办在院里','把生日办在海边'],kind:'party',
      play:`你把草席铺${b?'到沙滩':'回院里'}。${pick(1)?`${f}带回那枚收到的白贝壳`:'芝麻也带来一枚白贝壳'}。旧风车晃了半圈，彩球又飞了起来。`,
      end:`芝麻${route===1?'背过身坐下':'往后退了三步'}，给你让了座。${n}把拖鞋放在${b?'沙上':'席边'}。${pick(0)?'回家的路一直亮着':'那半张席刚刚好'}。明年，也坐这里。`},
  ];
  const page=pages[c];
  return {...page,options:[...page.options],action:actionFor[page.kind]};
}

/* Original, full-bleed pixel tableaux; logical canvas 184 × 86. Every stroke
 * is an opaque integer rectangle. There are no fonts, assets, DOM, randomness
 * or saved state in the painter. Completion changes the dogs and the scene. */
const W=184,H=86,R=Math.round;
const SESAME=Object.freeze({name:'芝麻',breed:'corgi',scarf:'hana',colors:['#edb96e','#bd804a','#fff0cb'],blaze:true});
const FRIEND=Object.freeze({name:'福宝',breed:'puff',scarf:'puff'});
const accents=[['#b3784c','#e4b46d','#fff1bb'],['#4d8587','#8ac5bb','#dbf0ce']];
function box(g,x,y,w,h,c){w=R(w);h=R(h);if(w<1||h<1)return;g.fillStyle=c;g.fillRect(R(x),R(y),w,h);}
function dot(g,x,y,c){box(g,x,y,1,1,c);}
function oval(g,x,y,rx,ry,c){for(let j=-ry;j<=ry;j++){const v=R(rx*Math.sqrt(Math.max(0,1-j*j/(ry+.35)**2)));box(g,x-v,y+j,2*v+1,1,c);}}
function line(g,x,y,u,v,c){x=R(x);y=R(y);u=R(u);v=R(v);const steps=Math.max(Math.abs(u-x),Math.abs(v-y),1);for(let i=0;i<=steps;i++)dot(g,x+(u-x)*i/steps,y+(v-y)*i/steps,c);}
function shine(g,x,y,c){box(g,x-1,y,3,1,c);box(g,x,y-1,1,3,c);}
function cloud(g,x,y,w,c='#f6ead3'){box(g,x,y,w,2,c);box(g,x+3,y-2,w-7,3,c);box(g,x+8,y-4,w-17,3,c);}
function sky(g,top='#b5d7cf',low='#e6e3c4'){box(g,0,0,W,H,top);box(g,0,23,W,25,low);}
function hills(g,y,c='#88a59a'){for(let i=0;i<6;i++)oval(g,i*39-7,y+(i%2)*3,31,9+i%3,c);}
function sea(g,y,t,night=false){box(g,0,y,W,H-y,night?'#365d70':'#659f9c');box(g,0,y+11,W,H-y-11,night?'#426e7e':'#8abcb0');for(let i=0;i<42;i++){const x=(i*43+R(t*2)*(i%3===0?1:0))%W,yy=y+3+i*11%Math.max(1,H-y-4);box(g,x,yy,3+i%9,1,night?(i%3?'#689198':'#b0c1a8'):(i%3?'#b8d7bf':'#e4e6c6'));}}
function roof(g,x,y,w,snow=false){for(let j=0;j<7;j++)box(g,x+7-j,y+j,w-14+j*2,1,j%2?'#405b60':'#617574');box(g,x-2,y+7,w+4,2,'#304f53');for(let i=1;i<w;i+=5)box(g,x+i,y+7,2,1,'#93a69b');if(snow){box(g,x+5,y-1,w-10,2,'#f1f0db');box(g,x,y+5,w,2,'#e4eadd');}}
function house(g,x,y,w,h,lit=false,snow=false){box(g,x,y,w,h,'#eee8d7');box(g,x+w-5,y,5,h,'#bac8bd');box(g,x,y+h-4,w,4,'#a1b29d');roof(g,x-2,y-8,w+4,snow);for(let i=0;i<Math.max(1,Math.floor(w/17));i++){const xx=x+5+i*14;box(g,xx,y+4,7,9,'#536c65');box(g,xx+1,y+5,5,7,lit?'#eebf7e':'#b5cec2');box(g,xx+3,y+5,1,7,'#6c7d68');box(g,xx+1,y+8,5,1,'#6c7d68');}box(g,x+w-13,y+h-14,8,14,'#5e7164');box(g,x+w-11,y+h-13,1,12,'#9b9f7d');dot(g,x+w-7,y+h-7,'#e1c690');}
function ground(g,y,c='#bdc0a1',seams='#9ba78f'){box(g,0,y,W,H-y,c);box(g,0,y,W,2,'#e2ddba');for(let i=0;i<44;i++)box(g,i*37%W,y+4+i*17%Math.max(1,H-y-5),3+i%7,1,i%4?seams:'#d9d3b1');}
function reeds(g,x,y,t,night=false){for(let i=0;i<6;i++){const h=10+i%3*5,dx=i*3,sw=R(Math.sin(t*.8+i));line(g,x+dx,y,x+dx+sw,y-h,night?'#61796a':'#819262');box(g,x+dx+sw-1,y-h-4,2,5,night?'#b2b48a':'#dec58f');}}
function tree(g,x,y,t,season=0){box(g,x-2,y-35,5,36,'#6d795e');box(g,x-1,y-34,1,34,'#aca27a');const pal=season===1?['#a5785d','#d5a26c','#efcd93']:season===2?['#9e9c7e','#d1b8ab','#f4dac4']:['#688e71','#92ad7f','#c4ce8d'];for(let i=0;i<5;i++){const xx=x-15+i*8,yy=y-31-(i%3)*5;line(g,x,y-20,xx,yy,'#7f8362');oval(g,xx,yy,11,7,pal[0]);oval(g,xx-2,yy-2,9,5,pal[1]);box(g,xx-5,yy-5,8,2,pal[2]);}if(season!==0)for(let i=0;i<6;i++)box(g,x-19+i*7+R(Math.sin(t+i)*2),y-23+(i*11+Math.floor(t*4))%23,2,1,pal[1]);}
function lantern(g,x,y,t){x+=R(Math.sin(t*.7+x));box(g,x,y-7,1,7,'#75664e');box(g,x-3,y,7,2,'#c79e64');box(g,x-4,y+2,9,8,'#a64f43');box(g,x-3,y+2,7,7,'#d6784f');box(g,x-2,y+3,2,5,'#f5c382');box(g,x-3,y+10,7,1,'#d8ae68');box(g,x,y+11,1,4,'#bd6f48');}
function boat(g,x,y,w=37){box(g,x-w/2,y,w,3,'#765c4d');box(g,x-w/2+3,y+3,w-6,3,'#a37d59');box(g,x-w/2+7,y+6,w-14,2,'#655b50');box(g,x-w/2+1,y,w-2,1,'#e1bc81');line(g,x+2,y,x+2,y-21,'#8b7b63');line(g,x+2,y-21,x+13,y-8,'#d2d0aa');line(g,x+2,y-8,x+13,y-8,'#d2d0aa');}
function bowl(g,x,y){oval(g,x,y+1,7,2,'#789b91');box(g,x-7,y-4,14,4,'#e6e8cb');box(g,x-8,y-5,16,2,'#f3edce');box(g,x-4,y-2,8,1,'#64a4a0');}
function mat(g,x,y,w=44){box(g,x,y,w,10,'#b18359');box(g,x+1,y+1,w-2,8,'#e0c18a');for(let i=0;i<w-3;i+=3)box(g,x+2+i,y+1,1,8,'#b39767');box(g,x+1,y+3,w-2,1,'#e9d39f');}
function inkAt(g,x,y,scale=1){return {fillStyle:g.fillStyle,fillRect(a,b,w,h){box(g,x+(a-x)*scale,y+(b-y)*scale,Math.max(1,w*scale),Math.max(1,h*scale),this.fillStyle);}};}
function dog(g,x,y,pet,time,pose='idle',dir='right',scale=.82,carry=false){oval(g,x,y+1,R(14*scale),2,'#80917a');drawDog(inkAt(g,x,y,scale),pet?.breed||'hana',x,y,{pet,scarf:pet?.scarf,pose,dir,time,carrying:carry});}
function pair(g,o,p=[65,78,124,78],poses=['idle','idle'],dirs=['right','left']){dog(g,p[0],p[1],o.pet,o.time,poses[0],dirs[0]);dog(g,p[2],p[3],o.friend,o.time+.37,poses[1],dirs[1]);}
function sesame(g,o,x=155,y=79,pose='idle',dir='left'){dog(g,x,y,SESAME,o.time+.61,pose,dir,.57);}
function item(g,id,x,y,s=.7){drawItem(inkAt(g,x,y,s),id,x,y);}
function flies(g,t,n=10){for(let i=0;i<n;i++){const x=17+i*31%155+R(Math.sin(t*.8+i)*3),y=19+i*17%45+R(Math.cos(t+i)*2);if(Math.sin(t*1.6+i)>-.3){dot(g,x,y,'#efe5a1');if(i%3===0)shine(g,x,y,'#d6da96');}}}
function pinwheel(g,x,y,t,broken=false){box(g,x,y-24,2,25,'#a1825c');const a=t*.7,cy=y-24;for(let i=0;i<(broken?3:4);i++){const b=a+i*Math.PI/2,dx=R(Math.cos(b)*6),dy=R(Math.sin(b)*6);line(g,x,cy,x+dx,cy+dy,'#a68b63');box(g,x+dx-2,cy+dy-2,5,5,['#d8947b','#8cbab2','#e1c676','#a8be78'][i]);dot(g,x+dx-1,cy+dy-1,'#f1e4bb');}box(g,x-1,cy-1,3,3,'#bc9c60');dot(g,x,cy,'#fff0bb');}
function ripple(g,x,y,t){const d=R(Math.sin(t*2)*2);box(g,x-10-d,y,7+d,1,'#d5e6ca');box(g,x+4,y+2,8+d,1,'#b9daca');}
function splash(g,x,y,t){for(let i=0;i<5;i++){const q=(t*1.3+i*.18)%1;box(g,x+(i-2)*(3+q*4),y-2-Math.sin(q*Math.PI)*9,1,2,'#d5f0d7');}}
function porch(g,o){
  sky(g,'#bcd6c7','#e7dfb9');hills(g,36);sea(g,43,o.time);house(g,-5,24,76,45,true);ground(g,64,'#c2bb95');tree(g,158,65,o.time,1);lantern(g,15,37,o.time);
  box(g,78,44,2,23,'#8d8464');box(g,175,46,2,22,'#8d8464');line(g,78,47,175,49,'#b3a17b');
  mat(g,76,75,o.b?36:48);bowl(g,37,77);bowl(g,49,81);box(g,3,65,21,14,'#9d8159');box(g,2,64,23,3,'#d8b780');for(let i=0;i<6;i++)box(g,5+i*3,68,1,10,'#c7a46d');
  if(o.b){for(let i=0;i<5;i++)box(g,105+i*12,68+i%2*4,2,2,o.a[1]);}else box(g,98,76,1,8,o.a[0]);
  pair(g,o,[o.ready?65:71,77,132,74],[o.ready?'happy':'paw',o.b?'walk':'bow']);sesame(g,o,o.ready?102:164,81,o.ready?'idle':'walk');item(g,'ball',o.ready?89:113,81);box(g,57,79,6,2,o.a[1]);
}
function lowTide(g,o){
  sky(g,'#adcecc','#dce3cc');cloud(g,8,13,39);oval(g,141,16,8,7,'#f1e5b7');hills(g,34);sea(g,39,o.time);boat(g,151,43+R(Math.sin(o.time)),37);
  for(let y=52;y<H;y++)box(g,0,y,Math.min(W,83+(y-52)*4),1,y<61?'#d8c99e':'#e5d3a6');
  for(let i=0;i<34;i++)box(g,i*37%W,61+i*7%25,3,1,i%3?'#cfbd94':'#f0e2b9');
  oval(g,101,77,24,6,'#a3b6a0');oval(g,101,76,21,4,'#93c4b8');ripple(g,100,77,o.time);oval(g,170,70,19,4,'#a2bab0');
  for(const x of [13,40]){box(g,x,28,2,32,'#8b8061');box(g,x-2,27,6,2,'#c0ab76');}line(g,14,31,41,34,'#d5c68f');for(let i=0;i<7;i++){line(g,14+i*4,32+i/3,14+i*4,51+i%2*3,'#a6aa86');line(g,14,36+i*3,41,39+i*2,'#b7b48e');}
  pair(g,o,[61,77,127,78],[o.ready?'happy':'dig',o.ready?'sniff':'paw']);sesame(g,o,161,83,o.ready?'sleep':'sniff');item(g,'shell',o.ready?(o.b?131:73):97,o.ready?66:76,.52);item(g,'bag',49,80,.7);box(g,48,78,2,2,o.a[1]);
}
function reedWalk(g,o){
  sky(g,'#5b647a','#a5969a');oval(g,139,17,7,7,'#e5dcc0');hills(g,39,'#687980');sea(g,46,o.time,true);house(g,73,30,31,22,true);lantern(g,101,31,o.time);
  for(let x=0;x<W;x++){const y=58+R(Math.abs(x-85)*.09);box(g,x,y,1,25,'#7d7763');box(g,x,y,1,2,'#cfb68a');if(x%8===0)box(g,x,y+3,1,20,'#b1956f');}for(const x of [4,35,149,180]){box(g,x,48,2,21,'#a19071');box(g,x-1,47,4,2,'#d1ba8d');}line(g,4,52,35,52,'#cab38a');line(g,149,52,180,52,'#cab38a');
  pair(g,o,[66,78,o.ready?119:143,79],[o.ready?'happy':o.b?'walk':'idle',o.ready?'idle':'paw']);sesame(g,o,91,82,o.ready?'happy':'idle');reeds(g,-5,85,o.time,true);reeds(g,160,85,o.time,true);flies(g,o.time,12);box(g,o.b?143:66,80,7,2,o.a[1]);if(o.ready)item(g,'acorn',127,52,.35);
}
function rainyLane(g,o){
  sky(g,'#9db6b4','#b9cac0');house(g,-9,14,63,48,true);house(g,132,9,60,55,true);house(g,73,23,34,25);ground(g,50,'#a2b3a2','#849f93');
  for(let y=48;y<H;y++){const q=(y-48)*.7;box(g,84-q,y,18+q*2,1,y%9===0?'#99afa2':'#c3c6ad');}for(let i=0;i<5;i++)line(g,91+i*3,49,40+i*26,85,'#a9b5a1');
  box(g,-2,32,63,3,'#4e7777');for(let x=0;x<61;x+=8)box(g,x,30,4,7,x%16?'#91b6a8':'#d6d5aa');box(g,57,34,2,37,'#7c8265');
  for(let i=0;i<3;i++){box(g,151+i*9,58,7,6,'#9a805c');box(g,150+i*9,57,9,2,'#d3ad79');line(g,154+i*9,58,153+i*9,49,o.ready&&o.b?'#67965e':'#8d9670');box(g,150+i*9,51,5,2,o.ready&&o.b?'#9cc078':'#b5b684');}
  oval(g,96,79,33,5,'#7aa7a2');ripple(g,92,79,o.time);pair(g,o,[76,78,124,78],[o.ready?'paw':o.b?'walk':'idle','paw']);sesame(g,o,34,79,o.ready?'happy':'idle','right');if(o.ready)splash(g,101,78,o.time);
  for(let i=0;i<32;i++){const x=(i*29+Math.floor(o.time*7))%190,y=(i*17+Math.floor(o.time*26))%86;line(g,x,y,x-1,y+3,'#c6ddd1');}box(g,7,40,17,2,o.a[1]);
}
function thinSnow(g,o){
  sky(g,'#bccdd1','#e0e5d9');hills(g,36,'#9baeb0');sea(g,43,o.time);house(g,133,30,52,29,true,true);boat(g,37,48,31);ground(g,63,'#e5e9d8','#c0d0c4');box(g,0,59,137,6,'#92aba1');box(g,0,58,137,2,'#f2f1de');
  for(let i=0;i<18;i++)box(g,i*37%W,67+i*7%19,5,1,'#f7f2dc');oval(g,92,73,13,9,'#afc7c0');oval(g,91,71,12,8,'#eef0dc');oval(g,92,59,8,7,'#f3f0da');dot(g,89,58,'#6a7c77');dot(g,95,58,'#6a7c77');
  if(o.ready){if(o.b){line(g,86,54,83,43,'#9c8b68');line(g,96,54,101,48,'#9c8b68');box(g,91,61,3,2,'#a6b0a1');}else{item(g,'shell',93,62,.32);box(g,85,51,3,4,'#d5ded0');box(g,96,50,3,5,'#d5ded0');}}else item(g,o.b?'pinecone':'shell',94,79,.4);
  box(g,85,66,15,2,o.a[1]);box(g,96,67,2,4,o.a[0]);pair(g,o,[49,79,137,79],[o.ready?'idle':'dig',o.ready?'happy':'sniff']);sesame(g,o,169,82,o.ready?'paw':'idle');for(let i=0;i<12;i++)dot(g,(i*31+R(o.time*4))%W,(i*19+R(o.time*5))%60,'#f6f1df');
}
function newYear(g,o){
  sky(g,'#d2b88e','#e7d0a6');box(g,0,0,8,H,'#827455');box(g,176,0,8,H,'#827455');box(g,0,0,W,7,'#796d52');box(g,12,14,48,34,'#526e72');box(g,14,16,44,30,'#354f67');oval(g,44,26,6,6,'#e5dab3');house(g,17,36,26,10,true);box(g,34,15,2,32,'#a58a61');box(g,13,30,46,2,'#a58a61');
  box(g,118,20,43,29,'#c29e70');box(g,120,21,39,26,'#e6d4a9');box(g,122,23,35,1,'#b79465');for(let i=0;i<5;i++)box(g,124+i*7,28,3,15,i%2?'#b97752':'#c9ac76');
  ground(g,58,'#b49a74','#9c8565');for(let i=0;i<6;i++)line(g,12+i*32,60,i*35,85,'#c7b18b');box(g,15,48,26,18,'#8f856b');box(g,14,46,28,4,'#b1aa8a');box(g,19,50,17,11,'#746a57');box(g,21,54,13,6,'#d98d58');box(g,24,55,7,4,'#e8c17d');
  line(g,55,7,129,12,'#9f835b');for(const [x,y]of [[67,10],[106,13],[164,7]])lantern(g,x,y,o.time);mat(g,63,74,63);pair(g,o,[76,79,131,78],[o.ready?'happy':o.b?'walk':'idle',o.ready?'bow':'paw']);sesame(g,o,o.ready?106:53,83,o.ready?'happy':'idle');item(g,'ball',o.ready?108:o.b?135:96,43+R(Math.sin(o.time*2)*3),.95);box(g,87,75,4,8,o.a[1]);bowl(g,168,79);
}
function springPath(g,o){
  sky(g,'#b4d7cc','#e2e6c4');cloud(g,107,12,44);hills(g,33);sea(g,42,o.time);house(g,132,28,38,22);ground(g,61,'#94b081','#7d9d70');
  for(let y=47;y<H;y++){const q=y-47;box(g,91-q*.9,y,15+q*1.1,1,'#d8d1a7');if(q%7===0)box(g,91-q*.9,y,15+q*1.1,1,'#a8b49a');}tree(g,25,61,o.time,2);for(let i=0;i<12;i++){const x=132+i*7%48,y=59+i*11%26;line(g,x,y,x,y-5,'#729260');box(g,x-1,y-6,3,2,'#e7d680');}
  pair(g,o,[o.ready?67:82,78,127,78],[o.ready?'bow':'walk',o.b?'paw':'sniff']);sesame(g,o,98,83,o.ready?'happy':'walk');item(g,'ball',o.b?107:151,o.b?80:63,.6);for(let i=0;i<4;i++)dot(g,66+i*10,74-i*3,o.a[1]);
}
function gardenHollow(g,o){
  sky(g,'#b7d0bd','#dfe1ba');hills(g,30);house(g,123,25,50,26);ground(g,52,'#9bb281','#829c6c');for(let x=0;x<120;x+=12){box(g,x,41,2,16,'#a79568');box(g,x-1,40,4,2,'#d9c392');}box(g,0,46,120,2,'#c1ad79');box(g,0,52,120,2,'#b6a473');
  oval(g,97,74,27,10,'#8d9470');oval(g,97,72,23,7,o.b?'#a6986e':'#88b8a5');if(!o.b)ripple(g,95,73,o.time);for(let i=0;i<3;i++){const x=11+i*18;box(g,x,67,13,8,'#ad8b5b');box(g,x-1,65,15,3,'#dab67d');item(g,'daisy',x+6,63,.7);}
  if(o.b)for(let i=0;i<3;i++){const x=79+i*18,y=69+(i%2)*4;line(g,x,y,x,y-(o.ready?14:7),'#668456');box(g,x-4,y-(o.ready?10:4),4,2,'#94af6e');box(g,x+1,y-(o.ready?12:5),4,2,'#b3c687');if(o.ready)shine(g,x,y-16,'#e9dd9c');}
  pair(g,o,[64,80,134,78],[o.ready?(o.b?'sleep':'paw'):'dig',o.ready?'happy':'sniff']);sesame(g,o,168,83,o.ready?'paw':'idle');item(g,'can',38,82,.6);box(g,37,80,3,2,o.a[1]);if(o.ready&&!o.b)splash(g,100,73,o.time);
}
function windyTerrace(g,o){
  sky(g,'#a9cfca','#dbe7cc');cloud(g,3,15,43);cloud(g,116,8,49);sea(g,37,o.time);boat(g,140,44,29);house(g,-14,23,49,39);ground(g,64,'#c4c6a6');box(g,35,53,149,10,'#d9ddbf');box(g,34,51,150,3,'#99b3a4');for(let x=39;x<W;x+=19)box(g,x,53,2,10,'#bdc9ae');
  line(g,31,16,173,27,'#8d9575');for(let i=0;i<4;i++){const x=47+i*24,y=18+i*2,sw=R(Math.sin(o.time+i));box(g,x,y,12,17,['#e7d39b','#a5c4ba','#e3b59b','#c3cb97'][i]);box(g,x+2+sw,y+2,8,15,['#f2e3b3','#c6dfcb','#f2d3b0','#dce2b3'][i]);dot(g,x+3,y-1,'#8a8061');}
  pair(g,o,[63,78,116,78],[o.ready?'happy':'sniff',o.b?'paw':'idle']);sesame(g,o,147,83,o.ready?'happy':'sniff');pinwheel(g,155,66,o.time,o.b&&!o.ready);if(o.ready&&o.b)item(g,'daisy',161,40,.44);else item(g,'shell',156,66,o.ready?.5:.35);item(g,'planter',14,80,.85);box(g,45,79,6,2,o.a[1]);
}
function morningShore(g,o){
  sky(g,'#e7b996','#f0d5a8');oval(g,117,30,17,15,'#f5e3b4');hills(g,44,'#a8b5a2');sea(g,47,o.time);for(let i=0;i<6;i++)box(g,103-i*2,50+i*3,30+i*3,1,i%2?'#e4d6aa':'#c7c6a4');
  for(let y=60;y<H;y++){box(g,0,y,184,1,y<69?'#bcb79b':'#d8c9a0');if(y%8===0)box(g,0,y,184,1,'#e8ddba');}box(g,0,51,49,13,'#8eaa9b');box(g,0,50,49,2,'#d9d9b8');for(let i=0;i<4;i++){box(g,28+i*8,55+i*5,8,7,'#9bad93');box(g,28+i*8,55+i*5,8,1,'#e0d5b0');}
  boat(g,19,55,40);for(const x of [146,176])box(g,x,30,2,31,'#948666');line(g,146,34,177,38,'#b3b58c');for(let i=0;i<7;i++)line(g,147+i*5,35,147+i*5,55-i%2*3,'#abb090');
  pair(g,o,[o.ready?72:62,79,129,78],[o.ready?'bow':o.b?'walk':'idle',o.ready?'happy':'idle'],[o.ready?'right':o.b?'right':'left','left']);sesame(g,o,o.ready?101:159,83,o.ready?'happy':'idle',o.ready?'left':'right');item(g,'ball',o.ready?95:79,81,.8);box(g,39,79,6,2,o.a[1]);
}
function lotusNight(g,o){
  sky(g,'#344e64','#57777c');oval(g,138,17,9,9,'#d8dfb5');hills(g,39,'#486f6e');sea(g,45,o.time,true);house(g,118,32,29,18,true);house(g,151,29,34,22,true);
  box(g,3,0,6,66,'#405e55');box(g,6,11,28,4,'#405e55');line(g,9,20,67,3,'#526b5c');for(let i=0;i<6;i++){oval(g,11+i*17,4+i%2*3,14,7,i%2?'#54745f':'#466b5c');box(g,8+i*17,9+i%3,6,2,'#7e9770');}
  for(let i=0;i<9;i++){const x=16+i*21,y=49+i%3*6;oval(g,x,y,7,2,'#638e77');box(g,x-2,y,4,1,'#91aa83');if(i%3===0){box(g,x-2,y-3,5,2,'#c9b5aa');box(g,x-1,y-4,3,1,'#e3cfb6');}}
  ground(g,69,'#8f9e89','#748c7b');box(g,28,64,130,6,'#a4b09a');box(g,25,68,138,2,'#c6c9a7');pair(g,o,[66,80,119,80],[o.ready?'sleep':o.b?'walk':'paw',o.ready?'sleep':'idle']);sesame(g,o,150,83,o.ready?'sleep':'happy');flies(g,o.time,15);box(g,93,78,7,2,o.a[1]);if(o.ready)shine(g,87,56,o.a[2]);
}
function birthday(g,o){
  sky(g,'#ccbdb1','#ead7b3');oval(g,143,20,10,9,'#efe0b3');hills(g,39,'#91a797');sea(g,44,o.time);
  if(o.b){boat(g,19,47,33);boat(g,166,43,27);ground(g,64,'#d9c79e','#c1b58d');reeds(g,1,85,o.time);}
  else{house(g,-8,26,48,39,true);house(g,143,27,50,38,true);ground(g,64,'#b8b79c','#9ba58d');}
  line(g,3,17,93,29,'#a18b68');line(g,93,29,181,15,'#a18b68');for(let i=0;i<11;i++){const x=9+i*16,y=x<93?18+(x-3)*.13:29-(x-93)*.16;for(let j=0;j<6;j++)box(g,x+j/2,y+j,6-j,1,[o.a[1],'#d9977b','#bbca8d'][i%3]);}lantern(g,35,27,o.time);lantern(g,152,25,o.time);
  mat(g,49,74,88);box(g,81,63,31,3,'#d3b17c');box(g,83,66,2,15,'#8f7e5d');box(g,108,66,2,15,'#8f7e5d');box(g,89,54,15,8,'#d7b885');box(g,88,53,17,3,'#efe1b4');box(g,90,58,13,2,'#aa8d62');for(let i=0;i<3;i++){box(g,92+i*4,50,1,3,o.a[0]);if(o.ready)dot(g,92+i*4,49-R(Math.sin(o.time*4+i)),'#f5d485');}
  pair(g,o,[59,79,132,79],[o.ready?'happy':'paw',o.ready?'happy':'bow']);sesame(g,o,o.ready?99:164,84,o.ready?(o.route?'idle':'walk'):'happy',o.ready&&o.route?'up':'left');
  item(g,'shell',o.pick(1)?138:72,81,.45);pinwheel(g,172,78,o.time,!o.pick(8));item(g,'ball',99,35+R(Math.sin(o.time*2)*3),.75);bowl(g,18,77);bowl(g,33,81);box(g,o.b?44:46,81,7,3,o.a[0]);box(g,o.b?45:47,80,5,1,o.a[1]);if(o.ready)shine(g,108,44,o.a[2]);
}
const panels=[porch,lowTide,reedWalk,rainyLane,thinSnow,newYear,springPath,gardenHollow,windyTerrace,morningShore,lotusNight,birthday];

export function drawYear(g,{chapter=0,pet,friend,choices=0,route=0,ready=false,time=0}={}){
  const c=chapterIndex(chapter),bits=choiceMask(choices),pick=i=>Boolean(bits&(1<<i)),r=route===1?1:0;
  const t=Number.isFinite(time)?Math.max(0,time):0;
  g.save();
  try{
    g.imageSmoothingEnabled=false;g.globalAlpha=1;g.globalCompositeOperation='source-over';g.beginPath();g.rect(0,0,W,H);g.clip();g.clearRect(0,0,W,H);
    panels[c](g,{pet,friend:friend||FRIEND,pick,b:pick(c),route:r,ready:Boolean(ready),time:t,a:accents[r]});
  }finally{g.restore();}
}
