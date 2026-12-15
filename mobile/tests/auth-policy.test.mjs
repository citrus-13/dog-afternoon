import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { readAuthPlan, nativeCSP, firebaseConnections } from '../scripts/auth-policy.mjs';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(join(root, 'package.json'));
const plist = require('plist');
function fixture(run) {
  const dir = mkdtempSync(join(tmpdir(), 'tail-town-auth-policy-'));
  const write = (name, value) => { const path = join(dir, name); writeFileSync(path, value); return path; };
  write('town-config.js', 'export const firebaseConfig={"projectId":"demo-native-config-test"};');
  try { return run(dir, write); } finally { rmSync(dir, { recursive: true, force: true }); }
}
test('default offline-capable native package leaves all social providers off', () => {
  const plan = readAuthPlan(root, root, '');
  assert.deepEqual(plan.ready, { ios: { google: false, apple: false }, android: { google: false, apple: false } });
  assert.deepEqual(plan.platforms, {});
  assert.deepEqual(nativeCSP.match(/connect-src ([^;]+);/)[1].split(' '), ["'self'", ...firebaseConnections]);
  assert.ok(!nativeCSP.includes('https:;') && !nativeCSP.includes('googleapis.com*'));
});
test('Android config must match game project, application ID and Google Web client', () => fixture((dir, write) => {
  const input = { project_info: { project_id: 'demo-native-config-test' }, client: [{
    client_info: { mobilesdk_app_id: 'test-native-app', android_client_info: { package_name: 'io.github.citrus13.tailtown' } },
    api_key: [{ current_key: 'test-only-public-config' }], oauth_client: [{ client_type: 3, client_id: 'test.apps.googleusercontent.com' }]
  }] };
  const native = write('google-services.json', JSON.stringify(input));
  const settings = write('settings.json', JSON.stringify({ android: { providers: ['google', 'apple'], firebaseConfig: native } }));
  assert.deepEqual(readAuthPlan(root, dir, settings).ready.android, { google: true, apple: true });
  input.project_info.project_id = 'demo-wrong-project'; write('google-services.json', JSON.stringify(input));
  assert.throws(() => readAuthPlan(root, dir, settings), /does not match/);
  input.project_info.project_id = 'demo-native-config-test'; input.client[0].oauth_client = []; write('google-services.json', JSON.stringify(input));
  assert.throws(() => readAuthPlan(root, dir, settings), /Web OAuth client/);
  input.client[0].client_info.android_client_info.package_name = 'unrelated.app'; write('google-services.json', JSON.stringify(input));
  assert.throws(() => readAuthPlan(root, dir, settings), /does not match/);
}));
test('iOS config must match game project, bundle ID and reversed Google callback scheme', () => fixture((dir, write) => {
  const input = { PROJECT_ID: 'demo-native-config-test', BUNDLE_ID: 'io.github.citrus13.tailtown', GOOGLE_APP_ID: 'test-ios-app', API_KEY: 'test-only-public-config', CLIENT_ID: 'test.apps.googleusercontent.com', REVERSED_CLIENT_ID: 'com.googleusercontent.apps.test' };
  const native = write('GoogleService-Info.plist', plist.build(input));
  const settings = write('settings.json', JSON.stringify({ ios: { providers: ['google', 'apple'], firebaseConfig: native } }));
  assert.deepEqual(readAuthPlan(root, dir, settings).ready.ios, { google: true, apple: true });
  input.REVERSED_CLIENT_ID = 'com.unrelated'; write('GoogleService-Info.plist', plist.build(input));
  assert.throws(() => readAuthPlan(root, dir, settings), /reversed URL scheme/);
  input.BUNDLE_ID = 'unrelated.app'; write('GoogleService-Info.plist', plist.build(input));
  assert.throws(() => readAuthPlan(root, dir, settings), /does not match/);
}));
test('unknown providers, relative config paths and service-account keys fail before packaging', () => fixture((dir, write) => {
  const settings = write('settings.json', JSON.stringify({ android: { providers: ['facebook'], firebaseConfig: 'test.json' } }));
  assert.throws(() => readAuthPlan(root, dir, settings), /provider list/);
  write('settings.json', JSON.stringify({ android: { providers: ['google'], firebaseConfig: 'test.json' } }));
  assert.throws(() => readAuthPlan(root, dir, settings), /absolute native Firebase/);
  const native = write('service-account.json', JSON.stringify({ type: 'service_account', private_key: 'test-fixture-not-a-key' }));
  write('settings.json', JSON.stringify({ android: { providers: ['google'], firebaseConfig: native } }));
  assert.throws(() => readAuthPlan(root, dir, settings), /service-account key/);
}));
