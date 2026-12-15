import {readFileSync as read, writeFileSync as write,mkdirSync,realpathSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {nativeCSP} from '../../scripts/auth-policy.mjs';

const platform=process.argv[2],android=platform==='android';
assert.ok(android||platform==='ios');
assert.equal(process.env.TOWN_DEMO,'loopback');
assert.equal(process.env.RUNNER_ENVIRONMENT,'github-hosted');
const root=realpathSync(process.cwd());
assert.ok(root.startsWith(realpathSync(process.env.RUNNER_TEMP)+'/'));
const app=android?'android/app/src/main/assets':'ios/App/App',pub=app+'/public';
const assets=JSON.parse(read('evidence/bundle-manifest.json')).files;
for(const {path} of assets)assert.ok(read(pub+'/'+path).equals(read('www/'+path)),path);
assert.ok(read(pub+'/index.html').equals(read('www/index.html')));
const demo=nativeCSP.replace(/connect-src [^;]+;/,"connect-src 'self' http://127.0.0.1:19099 http://127.0.0.1:18088;");
for(const path of ['index.html','town.html']){
  const file=pub+'/'+path;
  const html=read(file,'utf8');
  assert.ok(html.includes(nativeCSP));
  const content=html.replace(nativeCSP,demo).replaceAll('town.html?app=1','town.html?app=1&emulator=1&place=account').replace('src="./town.js"','src="./probe.js"');
  assert.ok(content.includes(path==='index.html'?'emulator=1':'src="./probe.js"'));
  write(file,content);
}
// Fail closed even if the simulator query parameter is lost.
write(pub+'/town-config.js','export const firebaseConfig=null;\n');
assert.ok(['android','ios'].includes(process.env.TOWN_SOURCE));
const probe=read(resolve(dirname(fileURLToPath(import.meta.url)),'probe.js'),'utf8');
write(pub+'/probe.js',probe.replace('__SOURCE_OS__',process.env.TOWN_SOURCE));
if(android){
  const debug='android/app/src/debug';
  mkdirSync(debug+'/res/xml',{recursive:true});
  write(debug+'/res/xml/demo_network.xml','<network-security-config><base-config cleartextTrafficPermitted="false"/><domain-config cleartextTrafficPermitted="true"><domain>127.0.0.1</domain></domain-config></network-security-config>');
  write(debug+'/AndroidManifest.xml','<manifest xmlns:android="http://schemas.android.com/apk/res/android"><application android:networkSecurityConfig="@xml/demo_network" /></manifest>');
  const config=JSON.parse(read(app+'/capacitor.config.json'));
  config.android.allowMixedContent=true;
  write(app+'/capacitor.config.json',JSON.stringify(config));
}else{
  const path=app+'/Info.plist';
  const plist=read(path,'utf8');assert.ok(!plist.includes('NSAppTransportSecurity'));
  write(path,plist.replace('<dict>','<dict><key>NSAppTransportSecurity</key><dict><key>NSAllowsLocalNetworking</key><true/></dict>'));
}
console.log('Verified production resources before staging test-only entry, limited to isolated emulator ports.');
