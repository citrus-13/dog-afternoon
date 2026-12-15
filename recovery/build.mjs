// node recovery/build.mjs /path/to/esbuild /local/output.html
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';

const [tool,output]=process.argv.slice(2);
if(!tool||!output?.endsWith('.html'))throw Error('Supply esbuild and a fresh output HTML path.');
const cwd=fileURLToPath(new URL('../',import.meta.url));
const script=execFileSync(tool,['--bundle','--minify','--target=es2022','--platform=browser','--format=iife','--legal-comments=none'],{
  cwd,input:'import {start} from "./recovery/reader.js"; start();',encoding:'utf8'
}).trimEnd();
if(/<\/script/i.test(script))throw Error('Unsafe inline script.');
const hash=createHash('sha256').update(script).digest('base64');
const icon=readFileSync(resolve(cwd,'assets/town-192.png')).toString('base64');
const html=readFileSync(resolve(cwd,'recovery/reader.template'),'utf8').replace('__HASH__',hash).replace('__ICON__',icon).replace('__SCRIPT__',()=>script);
writeFileSync(output,html,{flag:'wx',mode:0o600});
console.log('Standalone recovery HTML',Buffer.byteLength(html),'bytes, SHA-256',createHash('sha256').update(html).digest('hex'));
