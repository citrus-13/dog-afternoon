// Standalone recovery. Reuse the game's parsers and artwork without creating
// a game account, opening its storage, or trusting HTML from an input file.
import {unseal} from '../town-archive.js';
import {decodeSave} from '../town-backup.js';
import {readEntries} from '../town-journal.js';
import {letterMemoirHTML} from '../town-letters-ui.js';

export async function recover(file,password) {
  if(!file || file.size>32*1024*1024)throw Error('size');
  const data=await unseal(await file.text(),password);
  const {town}=decodeSave(data.text), dog=town.life.pet;
  const entries=readEntries(data.letters).sort((a,b)=>a.day.localeCompare(b.day));
  const summary={at:data.at,name:dog.name,count:entries.length,latest:entries.at(-1)?.text || ''};
  return {
    ...summary,
    progress:()=>data.text,
    diary:()=>data.letters,
    memoir:year=>letterMemoirHTML(entries.filter(e=>e.day.startsWith(year)),{dog}),
    years:[...new Set(entries.map(e=>e.day.slice(0,4)))].reverse()
  };
}

export function start(){
  const $=id=>document.getElementById(id);
  const input=$('input'),pass=$('pass'),note=$('note'),open=$('open'),year=$('year');
  let unlocked=null,epoch=0;
  function reset(){
    epoch++;unlocked=null;pass.value='';input.disabled=pass.disabled=open.disabled=false;
    $('answer').hidden=true;$('lock').hidden=false;
    note.textContent=$('summary').textContent=$('line').textContent='';
    year.replaceChildren();
  }
  input.onchange=reset;
  $('close').onclick=()=>{input.value='';reset();input.focus();};
  window.addEventListener('pagehide',()=>{input.value='';reset();});
  pass.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing&&!open.disabled)open.click();};
  open.onclick=async()=>{
    if(!input.files.length){note.textContent='请先选择加密的 JSON 备份。';return;}
    if(!pass.value){note.textContent='请输入保存这份备份时的口令。';return;}
    input.disabled=pass.disabled=open.disabled=true;
    const id=++epoch;
    note.textContent='正在本机核对备份…';
    try{
      const data=await recover(input.files[0],pass.value);
      if(epoch!==id)return;
      unlocked=data;note.textContent='';
      $('summary').textContent=data.name+' · '+data.count+' 篇日记';
      $('line').textContent=data.latest?'“'+data.latest+'”':'这份备份还没有日记。';
      $('dated').textContent=new Date(data.at).toLocaleString('zh-CN');
      $('lock').hidden=true;$('answer').hidden=false;
      $('pages').hidden=!data.count;
      if(data.count<=366)year.add(new Option('整本回忆册',''));
      for(const y of data.years)year.add(new Option(y+' 年',y));
      year.hidden=year.length<2;
      $('progress').focus();
    }catch(error){
      if(epoch!==id)return;
      note.textContent=error.message==='size'?'请选用 32 MB 以内的尾巴镇加密备份。':'无法打开，请核对备份文件与口令。';
    }finally{
      pass.value='';
      if(epoch===id)input.disabled=pass.disabled=open.disabled=false;
    }
  };
  for (const [action,name] of [['progress','进度.json'],['diary','日记.json'],['memoir','回忆册.html']]){
    $(action).onclick=()=>{
      if(!unlocked)return;
      try{
        const text=unlocked[action](year.value);
        const url=URL.createObjectURL(new Blob([text],{type:action==='memoir'?'text/html;charset=utf-8':'application/json'}));
        const link=document.createElement('a');
        link.href=url;link.download='尾巴镇-'+(action==='memoir'&&year.value?year.value+'-':'')+name;
        document.body.append(link);link.click();link.remove();
        setTimeout(()=>URL.revokeObjectURL(url),60000);
      }catch{note.textContent='导出失败，请保留加密原件并重新打开。';}
    };
  }
}
