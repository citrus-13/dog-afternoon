// Encrypted portable snapshots. No credentials, original photos or device settings.
import {decodeSave} from './town-backup.js?v=whistle26';
import {readEntries} from './town-journal.js?v=safe20';

const utf8=new TextEncoder(),format='tail-town-vault-1';
const b64=bytes=>{
  let s='';
  for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));
  return btoa(s);
};
function bytes(s,len){
  if(typeof s!=='string'||s.length>32*1024*1024)throw Error('format');
  const raw=Uint8Array.from(atob(s),c=>c.charCodeAt(0));
  if(len&&raw.length!==len)throw Error('format');
  return raw;
}
export async function makeSeal(password,salt=crypto.getRandomValues(new Uint8Array(16))){
  if(typeof password!=='string'||password.trim().length<10||password.length>256)throw Error('password');
  const seed=await crypto.subtle.importKey('raw',utf8.encode(password),'PBKDF2',false,['deriveKey']);
  const key=await crypto.subtle.deriveKey({name:'PBKDF2',salt,hash:'SHA-256',iterations:600000},
    seed,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
  return {key,salt:b64(salt)};
}
function validate(data){
  if(!Number.isSafeInteger(data?.at)||data.at<1||data.at>8640000000000000||typeof data.letters!=='string')throw Error('format');
  decodeSave(data.text);readEntries(data.letters);
  return {at:data.at,text:data.text,letters:data.letters};
}
export async function seal(data,{key,salt}){
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const result=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:utf8.encode(format)},key,utf8.encode(JSON.stringify(validate(data))));
  return JSON.stringify({format,salt,iv:b64(iv),ciphertext:b64(new Uint8Array(result))});
}
export async function unseal(text,password){
  if(typeof text!=='string'||text.length>32*1024*1024)throw Error('format');
  const box=JSON.parse(text);
  if(box.format!==format)throw Error('format');
  const {key}=await makeSeal(password,bytes(box.salt,16));
  const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes(box.iv,12),additionalData:utf8.encode(format)},key,bytes(box.ciphertext));
  return validate(JSON.parse(new TextDecoder().decode(plain)));
}
export async function writeArchive(dest,data,day){
  if(await dest.dir.queryPermission({mode:'readwrite'})!=='granted')throw Error('permission');
  const text=await seal(data,dest.seal);
  const handle=await dest.dir.getFileHandle('尾巴镇-'+dest.tag+'-'+day+'.json',{create:true});
  // File System Access writes to a staging file until close succeeds.
  const sink=await handle.createWritable();
  try{await sink.write(text);await sink.close();}
  catch(e){await sink.abort().catch(()=>{});throw e;}
  if(await (await handle.getFile()).text()!==text)throw Error('verify');
}
