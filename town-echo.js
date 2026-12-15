// Optional finds sit between the two books. Unlocks, choices and HTML escaping
// belong to the caller; these pages only describe an already discovered object.
const binary=path=>typeof path==='string'&&!/[^01]/.test(path);
const full=path=>binary(path)&&path.length===6;
const name=s=>typeof s?.life?.pet?.name==='string'&&s.life.pet.name.trim()?s.life.pet.name:'狗狗';
const kinds=['boat','bell','ribbon','lamp','shell','letter'];
const titles=['门外的纸船','怕吵醒谁的铃铛','朝外的丝带','低低的提灯','海螺里的回声','最后一步的信'];
const invites=['石缝里飘来纸味','草里有铁锈味','枝间有布料的气味','落叶里有灯油味','路边有海盐味','墙脚藏着红蜡味'];

export function echoPage(s,path=''){
  if(!binary(path)||path.length>5)return null;
  const i=path.length,dog=name(s),pal=s?.story?.route===1?'麦麦':'福宝';
  const lead=[
    '',
    path[0]==='0'?'照着纸船上的铃印，':'沿着纸船朝向的小路，',
    path[1]==='0'?'比着铃底的花纹，':'找到摇晃的那片草，',
    path[2]==='0'?'循着丝带的灯油味，':'顺着转过来的箭头，',
    path[3]==='0'?'比着灯脚的小海螺，':'沿着高灯指的方向，',
    path[4]==='0'?'比着壳口的信封印，':'循着壳底的红蜡味，'
  ];
  const bodies=[
    '@从石缝里叼出旧纸船。船底画着六个脚印，最后一个停在门外。',
    '@从草里拨出旧铁铃。铃舌裹着棉花，仿佛怕惊动谁。',
    '@扯出枝间的丝带，#帮它抖开。带上的箭头，全朝门外。',
    '@掀开落叶，露出旧提灯。灯罩的小窗很低，只够照着脚边。',
    '@从路边刨出海螺。壳背刻着「听见回声，就往前一步。」',
    '@拱出墙脚的旧信。小满写道，「练习回家的路，我总差最后一步。」'
  ];
  const choices=[
    [
      ['陪它摊平纸船','@按住纸角。摊开的小图上，有一枚铃印。你把它收好。'],
      ['和它扶正纸船','@嗅到船头的铁锈味。你把船扶正，船头恰好朝着小路。']
    ],
    [
      ['陪它取下棉花','@咬住棉絮，露出铃底的丝带花纹。棉絮轻得像一声叹气。'],
      ['和它轻摇铃铛','@用爪尖拨响铃沿。草丛深处，一条丝带也轻轻晃了晃。']
    ],
    [
      ['陪它闻闻丝带','@嗅到淡淡灯油味。#把丝带折好，交给你。'],
      ['和它系好丝带','@叼住带尾，你把箭头转向小路。风里露出一枚灯形绣记。']
    ],
    [
      ['陪它擦净灯脚','@替你拱开碎叶。泥下露出海螺图，旁边写着「小声一点」。'],
      ['和它把灯挂高','@衔来树枝。你挂好提灯，灯背的海螺箭头指向海边。']
    ],
    [
      ['陪它贴近海螺','@把耳朵挨过来。只有风声。你在壳口摸到一个信封小印。'],
      ['和它对着海螺轻呼','@朝壳口轻轻呜了一声。回声很近，壳底还有红蜡的味道。']
    ],
    [
      ['陪它补上脚印','@在信角按下爪印。你添上一扇开着的门，脚印落在门里。'],
      ['和它叼信去敲门','@叼着信敲门。小满补上最后一枚脚印。「这回，一起走。」']
    ]
  ];
  const format=text=>text.replaceAll('@',()=>dog).replaceAll('#',()=>pal);
  return {kind:kinds[i],title:titles[i],invite:invites[i],body:lead[i]+format(bodies[i]),
    options:choices[i].map(([label,reply])=>({label,reply:format(reply)}))};
}

// Replaying volume two must not replace a completed memory with an unfinished
// choice. Archived endings remain usable after the player starts another route.
function homeMemory(s){
  const bay=s?.story?.bay;
  const path=full(bay?.path)?bay.path:Array.isArray(bay?.endings)?bay.endings.find(full):'';
  return path?.[0]==='0'?'门槛边那一觉':path?.[0]==='1'?'滚进院的那颗球':'一起走过的那些路';
}

export function echoEnding(s,path){
  if(!full(path))return null;
  // Every choice can affect the destination. A tied path follows the last act;
  // one late choice cannot erase a clear preference from the previous five.
  const close=[...path].filter(bit=>bit==='0').length;
  const quiet=close>3||close===3&&path[5]==='0';
  const dog=name(s),boat=path[0]==='0'?'摊平的纸船':'朝向小路的纸船',old=homeMemory(s);
  return quiet?{
    title:'最后一步，有你陪',
    body:dog+'把'+boat+'压在旧信上。'+old+'，小满还记得。两只狗挨着坐下，那最后一步，原来只要有人陪。'
  }:{
    title:'这条路，也留给你',
    body:dog+'把'+boat+'摆到路口。'+old+'，小满还记得。它们添好了最后的脚印，给每个走累的朋友留一条回家的路。'
  };
}
