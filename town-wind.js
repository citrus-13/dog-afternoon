import {memoryKey} from './town-bond.js?v=snout14';

// The new post route has its own bookmark so neither book needs to be reset.
// 0 unopened, 1 met halfway, 2 at the destination, 3 waiting for an answer.
export const hills=[
  {x:534,y:144,name:'风车坡',kind:'ribbon',title:'挂在风里的邮袋',invite:'风筝尾巴沾着墨水',task:'借风放飞红风筝'},
  {x:102,y:174,name:'睡莲塘',kind:'boat',title:'水上的小脚印',invite:'池塘边有墨爪印',task:'陪小狗过池塘'},
  {x:114,y:492,name:'松果林',kind:'bell',title:'栅栏后的小邮差',invite:'林子里传来呜咽声',task:'用松果抬起木闸'},
  {x:678,y:462,name:'云顶邮局',kind:'letter',title:'没有地址的信',invite:'豆包等在山路上',task:'和豆包分信'}
];
export function readWind(raw){
  const valid=typeof raw?.path==='string'&&/^[01]{0,4}$/.test(raw.path);
  const path=valid?raw.path:'';
  return {path,step:valid&&path.length<4&&[1,2,3].includes(raw.step)?raw.step:0};
}
export function windTicket(s){
  const {path,step}=s.story.wind;
  return {owner:memoryKey(s.life),step,path};
}
export function windAction(s,a){
  const w=s.story.wind;
  if(a.away||w.path.length>=4||a.owner!==memoryKey(s.life)||a.step!==w.step||a.path!==w.path)return;
  if(a.type==='windWalk'&&w.step<2)w.step++;
  else if(a.type==='windFind'&&w.step===2&&a.index===6+w.path.length)w.step=3;
  else if(a.type==='windAnswer'&&w.step===3&&(a.choice===0||a.choice===1)){
    w.path+=a.choice;w.step=0;
  }else return;
  return true;
}
export function windPage(s,i){
  const dog=s.life.pet.name,p=s.story.wind.path;
  if(!Number.isInteger(i)||i<0||i>p.length||i>=4)return;
  const scenes=[
    [dog+'叼回一个小邮袋。每封信都写满了地址，只有一封写着「给愿意等我的朋友」。',
      ['让它闻闻信封','它鼻尖蹭了一点蓝墨水，和塘边的爪印一个颜色。'],
      ['把邮袋交给它','它把袋子背好。袋底掉出一片还带着水珠的睡莲。']],
    [(p[0]==='0'?'墨爪印在对岸又出现了。':'睡莲叶上也有墨爪印。')+dog+'停在一棵松树前。树皮上刻着「豆包，送信第一天」。',
      ['和它留下引路的爪印','它把自己的大爪印按在小脚印旁边。树林里有谁也踩了一下。'],
      ['请它叫一声','它朝林间叫了一声。很久以后，有一声小小的回应。']],
    [(p[1]==='0'?'小黑狗踩着你们的爪印走出来。':'刚才应声的小黑狗探出头。')+'豆包低着头。「第一天就弄丢了信，谁还肯等我呀？」',
      ['让它陪豆包慢慢走','它放慢脚步。豆包走一步，它走一步，一起到了邮局门前。'],
      ['让豆包带一次路','它把位置让出来。豆包试探着往前跑了两步，又回头等你。']],
    [(p[2]==='0'?'两只狗并肩把信分好。':'豆包带头把信分好。')+'最后那封没写地址。豆包把它推给'+dog+'。「你一直在等我，就是写给你的。」',
      ['一起盖个爪印','一大一小两个爪印挤在一张邮票里。豆包把它贴到了第一封回信上。'],
      ['约它明天再来','豆包把红风筝系在门口。「下次见到它在飞，就知道我来了。」']]
  ];
  const [text,...options]=scenes[i];
  return {...hills[i],text,options:options.map(([label,reply])=>({label,reply}))};
}
export function windEnding(s){
  const p=s.story.wind.path;
  if(p.length!==4)return null;
  const dog=s.life.pet.name;
  return {title:p[3]==='0'?'两枚爪印的邮票':'风筝升起的时候',
    text:'「'+dog+'，今天我自己送完了所有的信。'+(p[1]==='0'?'你留的爪印还在。':'我会学你那天叫的声音了。')+(p[2]==='0'?'轮到我等你啦。':'下次换我带你去玩。')+'」',
    note:p[3]==='0'?'豆包 · 盖着两枚爪印':'豆包 · 系着红风筝线'};
}
