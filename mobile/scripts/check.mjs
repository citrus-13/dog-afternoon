import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { authPlugin, basePlugins, nativeCSP, firebaseConnections, nativeConfigPaths, nativeProviderIds } from './auth-policy.mjs';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = path => readFileSync(join(root, path), 'utf8');
const json = path => JSON.parse(read(path));
const digest = value => createHash('sha256').update(value).digest('hex');
const checks = [];
const check = (name, fn) => { fn(); checks.push(name); console.log(`PASS ${name}`); };
const walk = dir => readdirSync(dir).flatMap(name => { const path = join(dir, name); return statSync(path).isDirectory() ? walk(path) : [path]; });
const config = json('capacitor.config.json');
const manifest = json('evidence/bundle-manifest.json');
check('offline configuration and provisional application ID', () => {
  assert.equal(config.appId, 'io.github.citrus13.tailtown');
  assert.equal(config.webDir, 'www');
  assert.ok(!config.server.url);
  assert.equal(config.server.hostname, 'localhost');
  assert.deepEqual(config.server.allowNavigation, []);
  assert.equal(config.android.allowMixedContent, false);
  assert.equal(config.plugins.SystemBars.insetsHandling, 'native');
  assert.equal(config.plugins.SystemBars.initialViewportFitValueHint, 'cover');
});
check('local entry and native marker precede every game module', () => {
  assert.match(read('www/index.html'), /location\.replace\('\.\/town\.html\?app=1'\)/);
  const html = read('www/town.html');
  const marker = html.indexOf('window.__TAIL_TOWN_NATIVE__=true;');
  assert.ok(marker >= 0 && marker < html.indexOf('<script type="module"'));
  assert.ok(html.includes(`content="${nativeCSP}"`));
  assert.deepEqual(nativeCSP.match(/connect-src ([^;]+);/)[1].split(' '), ["'self'", ...firebaseConnections]);
  assert.match(html, /frame-src 'none';/);
  assert.match(html, /worker-src 'none';/);
  const flags = html.match(/window\.__TAIL_TOWN_NATIVE_AUTH__=(\{[^;]+\});/);
  assert.ok(flags, 'Packaged native provider configuration is explicit.');
  assert.deepEqual(JSON.parse(flags[1]), manifest.nativeAuth.providers);
  assert.doesNotMatch(html, /<(?:script|img|link)\b[^>]*(?:src|href)=["']https?:/i);
});
check('source cache is current and all packaged assets match recorded hashes', () => {
  assert.deepEqual(manifest.staleCacheEntries, [], 'Regenerate source cache, then refresh the package.');
  assert.ok(manifest.files.length >= 38);
  for (const required of ['vendor/town-firebase.js', 'town-native-auth.js']) assert.ok(manifest.files.some(f => f.path === required), required);
  for (const file of manifest.files) {
    assert.ok(!/[?#]/.test(file.path));
    assert.equal(digest(readFileSync(join(root, 'www', file.path))), file.packagedSha256, file.path);
  }
});
check('both native platform bundles contain identical web assets', () => {
  for (const base of ['ios/App/App/public', 'android/app/src/main/assets/public']) {
    for (const file of [...manifest.files.map(file => file.path), 'index.html']) {
      assert.equal(digest(readFileSync(join(root, base, file))), digest(readFileSync(join(root, 'www', file))), `${base}/${file}`);
    }
    const nativeConfig = json(base.startsWith('ios') ? 'ios/App/App/capacitor.config.json' : 'android/app/src/main/assets/capacitor.config.json');
    assert.equal(nativeConfig.appId, config.appId);
    assert.ok(!nativeConfig.server.url);
    assert.deepEqual(nativeConfig.server.allowNavigation, []);
  }
});
check('relative static resource graph is complete with query-free imports', () => {
  for (const file of manifest.files) {
    const text = read('www/' + file.path);
    const refs = file.path.endsWith('.js') ? [...text.matchAll(/(?:from\s*|import\s*\(?\s*)['"](\.?\.?\/[^'"]+)['"]/g)].map(m => m[1]) : file.path === 'town.html' ? [...text.matchAll(/(?:src|href)="(\.\/[^\"]+)"/g)].map(m => m[1]) : [];
    for (const ref of refs) {
      assert.ok(!/[?#]/.test(ref), `${file.path} -> ${ref}`);
      assert.ok(existsSync(resolve(root, 'www', dirname(file.path), ref)), `${file.path} -> ${ref}`);
    }
  }
});
check('native identifiers and version are consistent', () => {
  const pbx = read('ios/App/App.xcodeproj/project.pbxproj');
  assert.equal([...pbx.matchAll(/PRODUCT_BUNDLE_IDENTIFIER = io\.github\.citrus13\.tailtown;/g)].length, 2);
  assert.equal([...pbx.matchAll(/MARKETING_VERSION = 1\.10\.0;/g)].length, 2);
  assert.equal([...pbx.matchAll(/CURRENT_PROJECT_VERSION = 16;/g)].length, 2);
  assert.match(read('android/app/build.gradle'), /versionCode 16\b/);
  assert.match(read('android/app/build.gradle'), /applicationId "io\.github\.citrus13\.tailtown"/);
  assert.match(read('android/app/build.gradle'), /versionName "1\.10\.0"/);
  assert.match(read('android/app/src/main/java/io/github/citrus13/tailtown/MainActivity.java'), /package io\.github\.citrus13\.tailtown;/);
  assert.match(read('ios/App/CapApp-SPM/Package.swift'), /exact: "8\.7\.1"/);
  assert.equal(json('package.json').dependencies['@capacitor/core'], '8.7.1');
});
check('Haptics, Share and Filesystem are registered on iOS and Android', () => {
  const ios = json('ios/App/App/capacitor.config.json');
  for (const name of ['HapticsPlugin', 'SharePlugin', 'FilesystemPlugin']) assert.ok(ios.packageClassList.includes(name), name);
  const android = json('android/app/src/main/assets/capacitor.plugins.json');
  assert.ok(android.some(plugin => plugin.pkg === '@capacitor/haptics' && plugin.classpath === 'com.capacitorjs.plugins.haptics.HapticsPlugin'));
  assert.ok(android.some(plugin => plugin.pkg === '@capacitor/share' && plugin.classpath === 'com.capacitorjs.plugins.share.SharePlugin'));
  assert.ok(android.some(plugin => plugin.pkg === '@capacitor/filesystem' && plugin.classpath === 'com.capacitorjs.plugins.filesystem.FilesystemPlugin'));
  for (const name of ['CapacitorHaptics', 'CapacitorShare', 'CapacitorFilesystem']) assert.match(read('ios/App/CapApp-SPM/Package.swift'), new RegExp(name));
  assert.match(read('android/capacitor.settings.gradle'), /capacitor-haptics/);
  assert.match(read('android/capacitor.settings.gradle'), /capacitor-share/);
  assert.match(read('android/capacitor.settings.gradle'), /capacitor-filesystem/);
  assert.match(read('ios/App/App/PrivacyInfo.xcprivacy'), /NSPrivacyAccessedAPICategoryFileTimestamp/);
  assert.match(read('ios/App/App/PrivacyInfo.xcprivacy'), /C617\.1/);
  assert.match(read('ios/App/App.xcodeproj/project.pbxproj'), /PrivacyInfo\.xcprivacy in Resources/);
});
check('native social providers require matching packaged client configuration', () => {
  const proof = json('evidence/native-auth.json');
  assert.deepEqual(proof.providers, manifest.nativeAuth.providers);
  const ios = json('ios/App/App/capacitor.config.json');
  const android = json('android/app/src/main/assets/capacitor.plugins.json');
  for (const platform of ['ios', 'android']) {
    const expectedProviders = nativeProviderIds(proof.providers[platform]);
    const enabled = expectedProviders.length > 0;
    const nativeConfig = json(nativeConfigPaths[platform]);
    assert.deepEqual(config[platform].includePlugins, [...basePlugins, ...(enabled ? [authPlugin] : [])]);
    assert.equal(platform === 'ios' ? ios.packageClassList.includes('FirebaseAuthenticationPlugin')
      : android.some(p => p.pkg === authPlugin), enabled);
    const path = platform === 'ios' ? 'ios/App/App/GoogleService-Info.plist' : 'android/app/google-services.json';
    assert.equal(existsSync(join(root, path)), enabled, path);
    if (enabled) {
      assert.equal(config.plugins.FirebaseAuthentication.skipNativeAuth, true);
      assert.equal(nativeConfig.plugins.FirebaseAuthentication?.skipNativeAuth, true);
      assert.deepEqual(nativeConfig.plugins.FirebaseAuthentication?.providers, expectedProviders,
        `${platform}: run configure-auth.mjs finalize after every Capacitor sync.`);
    } else assert.ok(!nativeConfig.plugins?.FirebaseAuthentication, `${platform}: unused auth providers must not be copied from the other platform.`);
  }
  if (proof.providers.ios.google) {
    assert.match(read('ios/App/App/Info.plist'), /com\.googleusercontent\.apps\./);
    assert.match(read('ios/App/CapApp-SPM/Package.swift'), /traits: \["Google"\]/);
    assert.match(read('ios/App/App/SceneDelegate.swift'), /GIDSignIn\.sharedInstance\.handle\(\$0\.url\)/);
    assert.match(read('ios/App/App/AppDelegate.swift'), /GIDSignIn\.sharedInstance\.handle\(url\)/);
  }
  if (proof.providers.ios.apple) assert.match(read('ios/App/App/TailTown.entitlements'), /com\.apple\.developer\.applesignin/);
  assert.equal(/rgcfaIncludeGoogle\s*=\s*true/.test(read('android/variables.gradle')), proof.providers.android.google);
});
check('platform icon sizes and Android wrapper are valid', () => {
  const png = (path, size) => { const data = readFileSync(join(root, path)); assert.equal(data.subarray(1, 4).toString(), 'PNG'); assert.equal(data.readUInt32BE(16), size, path); assert.equal(data.readUInt32BE(20), size, path); };
  png('ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png', 1024);
  for (const [density, size] of Object.entries({ mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 })) png(`android/app/src/main/res/mipmap-${density}/ic_launcher.png`, size);
  assert.ok(statSync(join(root, 'android/gradle/wrapper/gradle-wrapper.jar')).size > 10000);
  assert.ok(statSync(join(root, 'android/gradlew')).mode & 0o111);
});
check('no private credentials or local SDK paths are packaged', () => {
  assert.ok(!existsSync(join(root, 'android/local.properties')));
  for (const directory of ['ios', 'android']) for (const path of walk(join(root, directory))) assert.doesNotMatch(path, /\.(?:p12|p8|mobileprovision|keystore|jks)$/i);
  for (const path of ['android/app/google-services.json', 'ios/App/App/GoogleService-Info.plist']) if (existsSync(join(root, path))) assert.doesNotMatch(read(path), /PRIVATE KEY|"private_key"|"type"\s*:\s*"service_account"/);
});
if (process.platform === 'darwin') {
  check('Xcode project and Info.plist pass plutil syntax validation', () => {
    const result = spawnSync('/usr/bin/plutil', ['-lint', 'ios/App/App.xcodeproj/project.pbxproj', 'ios/App/App/Info.plist'], { cwd: root, encoding: 'utf8' });
    assert.equal(result.status, 0, result.stdout + result.stderr);
  });
}
const result = { checkedAt: new Date().toISOString(), status: 'passed', checks, assetCount: manifest.files.length, sourceCacheRelease: manifest.sourceCacheRelease, appId: config.appId, version: '1.10.0', nativeCompilation: 'separate build step, not checked by this script', deviceRuntime: 'not tested', sourcePath: manifest.source };
writeFileSync(join(root, 'evidence/check-report.json'), JSON.stringify(result, null, 2) + '\n');
console.log(`Passed ${checks.length} structural/bundle checks; this does not assert native compilation or device runtime.`);
