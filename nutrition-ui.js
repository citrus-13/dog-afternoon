import {estimate, PetJournal} from './nutrition.js?v=household-1';
import {drinkingReference} from './home-assistant/diet-estimate.js?v=1';

const labels={served:'已端上',eaten:'实际吃下',water:'实际喝水'};
const units={served:'g',eaten:'g',water:'mL'};
const number=value=>new Intl.NumberFormat('zh-CN',{maximumFractionDigits:1}).format(value);
const localDay=at=>{const d=new Date(at);return `${d.getFullYear()}-${d.getMonth()+1}-${d.getDate()}`;};

export function bindNutrition({host}){
  const journal=new PetJournal();
  let dog=null,name='',dirty=false,shown=20,lastDay=localDay(Date.now());
  host.classList.add('nutrition');
  host.innerHTML=`
    <div class="nutrition-heading"><h3 data-name>这只狗狗的饮食手账</h3><span class="nutrition-badge">仅存此浏览器</span></div>
    <p class="nutrition-note">在这里记手动喂养，设备出粮记录见家庭面板。</p>
    <p class="nutrition-status" role="status" aria-live="polite" aria-atomic="true"></p>
    <details class="nutrition-profile"><summary data-profile-summary>填写资料，看看每日参考量</summary>
      <p class="nutrition-note">按当前食物标签填写；换粮时请更新。</p>
      <form class="nutrition-profile-form">
        <div class="nutrition-fields">
          <label>体重（kg）<input name="weightKg" type="number" min="0.1" max="120" step="any" inputmode="decimal" required></label>
          <label>年龄（月）<input name="ageMonths" type="number" min="2" max="360" step="any" inputmode="decimal" required></label>
          <label data-maturity hidden>生长阶段（12–24 月）<select name="growing"><option value="">不确定，暂不估算</option><option value="true">仍在生长</option><option value="false">已成年</option></select></label>
          <label>日常活动<select name="activity" required><option value="">请选择</option><option value="low">较少活动</option><option value="normal">一般活动</option><option value="high">较多活动（轻度工作）</option></select></label>
          <label>绝育情况<select name="neutered" required><option value="">请选择</option><option value="true">已绝育</option><option value="false">未绝育</option></select></label>
          <label>食物热量（kcal / 100 g）<input name="kcalPer100g" type="number" min="10" max="700" step="any" inputmode="decimal" required></label>
          <label>食物含水量（%）<input name="moisturePct" type="number" min="0" max="95" step="any" inputmode="decimal" required></label>
        </div>
        <p class="nutrition-note">kcal/kg ÷ 10 = kcal/100 g。含水量请查包装。</p>
        <button type="submit">保存资料</button>
      </form>
    </details>
    <div class="nutrition-today" aria-label="今日饮食记录"></div>
    <form class="nutrition-log-form">
      <fieldset><legend>记一笔真实照料</legend>
        <div class="nutrition-entry-fields"><label>这次记录<select name="kind"><option value="served">已端上食物</option><option value="eaten">实际吃下食物</option><option value="water">实际喝下的水</option></select></label>
        <label><span data-amount-label>本次食物（g）</span><input name="amount" type="number" min="0.1" max="10000" step="any" inputmode="decimal" required></label>
        <button type="submit">记下这一笔</button></div>
        <p class="nutrition-note" data-log-help>记本次新增量。喝水记喝下的量，不是加水量。</p>
      </fieldset>
    </form>
    <div class="nutrition-history-heading"><h4>手动记录</h4><button type="button" data-refresh>刷新</button></div>
    <ol class="nutrition-history"></ol><button type="button" data-more hidden>显示更早记录</button>
    <details class="nutrition-guidance"><summary>参考量与记录说明</summary>
      <p>记录仅存在此浏览器，按设备本地日期统计，不代表家庭设备总量。无记录不等于没吃喝；端上和吃下分开统计，不相加。</p>
      <p>食物水分按每笔记录当时的标签估算，换粮不改历史；缺标签的记录不计水分。记录实际吃下前，请确认资料中的食物就是这一餐。</p>
      <p>估算只是起点，请结合包装喂食建议、体况和体重变化调整。零食和其他食物也提供热量；这里不能准确合算混合食谱。</p>
      <p>只适用于已断奶犬的一般参考。幼犬的成熟时间因体型而异；怀孕、哺乳、生病、体重异常或高强度工作犬，应由兽医制定饮食计划。</p>
      <p>余量仅在今天已端上量记录完整、且食物热量一致时适用。全天总水量包含食物中的水和喝下的水，不等于水碗需要加多少。随时提供新鲜饮水，不按参考区间限水；天热、运动和健康状况都会改变需求。</p>
      <p class="nutrition-sources">依据：<a href="https://www.aaha.org/resources/2021-aaha-nutrition-and-weight-management-guidelines/feeding-plans-for-healthy-appropriate-weight-cats-and-dogs/0/" target="_blank" rel="noopener noreferrer">AAHA 营养指南</a> · <a href="https://www.merckvetmanual.com/management-and-nutrition/nutrition-small-animals/nutritional-requirements-of-small-animals" target="_blank" rel="noopener noreferrer">Merck 兽医手册</a></p>
    </details>`;
  const $=selector=>host.querySelector(selector);
  const profileForm=$('.nutrition-profile-form'),logForm=$('.nutrition-log-form');
  const status=$('.nutrition-status'),todayHost=$('.nutrition-today'),history=$('.nutrition-history');
  function say(message,error=false){status.textContent=message;status.dataset.error=String(error);}
  function errorMessage(error){return `没有保存成功：${error?.message||'浏览器储存暂时不可用。'} 请检查后重试。`;}
  function fillProfile(profile){
    for(const field of profileForm.elements){if(field.name)field.value=profile?.[field.name]===undefined?'':String(profile[field.name]);}
    syncMaturity();dirty=false;
  }
  function syncMaturity(){
    const age=Number(profileForm.elements.ageMonths.value),needed=age>=12&&age<24;
    $('[data-maturity]').hidden=!needed;
  }
  function renderToday(profile,totals,entries){
    todayHost.replaceChildren();
    const heading=document.createElement('h4');
    heading.textContent=`今天 · ${new Date().toLocaleDateString('zh-CN',{month:'long',day:'numeric'})}`;
    todayHost.append(heading);
    const has=kind=>entries.some(e=>e.kind===kind&&localDay(e.at)===localDay(Date.now()));
    const grid=document.createElement('div');grid.className='nutrition-cards';
    function card(label,value,note=''){const node=document.createElement('div');node.className='nutrition-card';for(const [tag,text] of [['span',label],['strong',value],['small',note]]){if(!text)continue;const part=document.createElement(tag);part.textContent=text;node.append(part);}grid.append(node);}
    let result=null;
    if(profile){try{result=estimate(profile);}catch{}}
    $('[data-profile-summary]').textContent=profile?'修改狗狗资料与食物':'填写资料，看看每日参考量';
    $('.nutrition-profile').classList.toggle('nutrition-profile-empty',!profile);
    const todayEntries=entries.filter(e=>localDay(e.at)===localDay(Date.now()));
    if(!profile&&!todayEntries.length){
      const empty=document.createElement('p');empty.className='nutrition-note';empty.textContent='今天还没有记录。填写资料可估算，也可以直接记一笔。';todayHost.append(empty);return;
    }
    if(result)card('每日食物参考',`约 ${number(result.foodG)} g`,`约 ${number(result.kcal)} kcal`);
    card('已端上',has('served')?`${number(totals.served)} g`:'无记录');
    const remaining=result?result.foodG-totals.served:null;
    if(result)card('按已端上量计算',has('served')?(remaining>0?`参考余量 ${number(remaining)} g`:remaining<0?`超参考 ${number(-remaining)} g`:'已达参考量'):'暂无余量',has('served')?'同款粮 · 记录完整时':'先记已端上量');
    card('实际吃下',has('eaten')?`${number(totals.eaten)} g`:'无记录');
    if(result)card('全天总水参考',`${number(result.waterLowMl)}–${number(result.waterHighMl)} mL`,drinkingReference(profile,result));
    card('实际喝水',has('water')?`${number(totals.water)} mL`:'无记录');
    todayHost.append(grid);
    const eaten=todayEntries.filter(e=>e.kind==='eaten');
    if(eaten.length){
      const known=eaten.filter(e=>Number.isFinite(e.moisturePct));
      const unknown=eaten.length-known.length;
      const foodWater=known.reduce((sum,e)=>sum+e.amount*e.moisturePct/100,0);
      const mixed=new Set(known.map(e=>`${e.moisturePct}/${e.kcalPer100g}`)).size>1;
      const water=document.createElement('p');water.className='nutrition-note';
      water.textContent=known.length?`食物带来约 ${number(foodWater)} mL 水${mixed?'（已逐餐合算）':''}。${unknown?`另 ${unknown} 笔缺标签，水分未知。`:has('water')?`已知总水约 ${number(foodWater+totals.water)} mL。`:''}`:'吃下记录缺少当时的食物标签，水分未知。';
      todayHost.append(water);
    }
  }

  function renderHistory(entries){
    history.replaceChildren();
    if(!entries.length){const empty=document.createElement('li');empty.className='nutrition-empty';empty.textContent='还没有记录。';history.append(empty);}
    for(const entry of entries.slice(0,shown)){
      const row=document.createElement('li'),description=document.createElement('span'),time=document.createElement('time'),undo=document.createElement('button');
      description.textContent=`${labels[entry.kind]} ${number(entry.amount)} ${units[entry.kind]}`;
      time.dateTime=new Date(entry.at).toISOString();time.textContent=new Date(entry.at).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit',year:'numeric'});
      description.append(time);undo.type='button';undo.textContent='撤销';undo.dataset.remove=entry.id;undo.setAttribute('aria-label',`撤销 ${time.textContent} ${labels[entry.kind]} ${number(entry.amount)} ${units[entry.kind]}`);
      row.append(description,undo);history.append(row);
    }
    $('[data-more]').hidden=entries.length<=shown;
  }
  function refresh({profile=false}={}){
    if(!dog)return;
    try{
      const current=journal.getProfile(dog),entries=journal.entries(dog),totals=journal.today(dog);
      if(profile&&!dirty)fillProfile(current);
      renderToday(current,totals,entries);renderHistory(entries);
      lastDay=localDay(Date.now());
      if(status.dataset.error==='true')say('已重新读取此浏览器的记录。');
      return true;
    }catch(error){
      todayHost.replaceChildren();history.replaceChildren();$('[data-more]').hidden=true;
      say(`暂时无法读取此浏览器的记录：${error?.message||'储存不可用。'} 此处不显示推测数值。`,true);return false;
    }
  }
  profileForm.addEventListener('input',()=>{dirty=true;syncMaturity();});
  profileForm.addEventListener('submit',event=>{
    event.preventDefault();if(!dog||!profileForm.reportValidity())return;
    const data=new FormData(profileForm),profile={weightKg:Number(data.get('weightKg')),ageMonths:Number(data.get('ageMonths')),activity:data.get('activity'),neutered:data.get('neutered')==='true',kcalPer100g:Number(data.get('kcalPer100g')),moisturePct:Number(data.get('moisturePct'))};
    if(data.get('growing')!==''&&profile.ageMonths>=12&&profile.ageMonths<24)profile.growing=data.get('growing')==='true';
    if(profile.ageMonths>=12&&profile.ageMonths<24&&data.get('growing')===''){say('请确认生长阶段后保存。卡片仍按已保存资料计算。',true);return;}
    try{journal.setProfile(dog,profile);dirty=false;if(refresh())say(`${name}的资料已保存到此浏览器。`);}catch(error){say(errorMessage(error),true);}
  });
  logForm.elements.kind.addEventListener('change',()=>{
    const water=logForm.elements.kind.value==='water';$('[data-amount-label]').textContent=water?'本次喝下（mL）':'本次食物（g）';logForm.elements.amount.max=water?'20000':'10000';
  });
  logForm.addEventListener('submit',event=>{
    event.preventDefault();if(!dog||!logForm.reportValidity())return;
    const kind=logForm.elements.kind.value,amount=Number(logForm.elements.amount.value);
    try{journal.add(dog,kind,amount);logForm.elements.amount.value='';shown=20;if(refresh())say(`已记下：${labels[kind]} ${number(amount)} ${units[kind]}。`);}catch(error){say(errorMessage(error),true);}
  });
  history.addEventListener('click',event=>{
    const button=event.target.closest('button[data-remove]');if(!button||!dog)return;
    try{const removed=journal.remove(dog,button.dataset.remove);if(refresh())say(removed?'已撤销这一笔。':'这笔记录已在其他页面撤销。');$('[data-refresh]').focus({preventScroll:true});}catch(error){say(errorMessage(error),true);}
  });
  $('[data-refresh]').addEventListener('click',()=>{if(refresh({profile:true}))say(dirty?'记录已刷新；资料表保留你尚未保存的修改。':'已刷新此浏览器的记录。');});
  $('[data-more]').addEventListener('click',()=>{shown+=20;refresh();});
  window.addEventListener('storage',()=>refresh({profile:true}));
  window.addEventListener('focus',()=>refresh({profile:true}));
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh({profile:true});});
  // Keeps an open page's “today” aligned with the device's local midnight.
  setInterval(()=>{if(!document.hidden&&lastDay!==localDay(Date.now()))refresh();},30000);
  return {selectDog(id,dogName){dog=id;name=dogName||'狗狗';shown=20;dirty=false;say('');$('[data-name]').textContent=`${name}的饮食手账`;logForm.reset();$('[data-amount-label]').textContent='本次食物（g）';logForm.elements.amount.max='10000';profileForm.reset();fillProfile(null);refresh({profile:true});},refresh};
}
