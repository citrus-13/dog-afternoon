import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { nativeProviderReady, nativeCredential, shareNativeFile } from '../town-native-auth.js';

afterEach(() => {
  delete globalThis.Capacitor;
  delete globalThis.__TAIL_TOWN_NATIVE__;
  delete globalThis.__TAIL_TOWN_NATIVE_AUTH__;
});
function setup(platform = 'ios', plugins = {}) {
  globalThis.__TAIL_TOWN_NATIVE__ = true;
  globalThis.__TAIL_TOWN_NATIVE_AUTH__ = { [platform]: { google: true, apple: true } };
  globalThis.Capacitor = {
    isNativePlatform: () => true, getPlatform: () => platform,
    isPluginAvailable: name => !!plugins[name], Plugins: plugins
  };
}
const sdk = {
  GoogleAuthProvider: { credential: (idToken, accessToken) => ({ providerId: 'google.com', idToken, accessToken }) },
  OAuthProvider: class { constructor(providerId) { this.providerId = providerId; } credential(value) { return { providerId: this.providerId, ...value }; } }
};
test('native provider readiness requires native runtime, packaged platform flags and plugin', async () => {
  assert.equal(nativeProviderReady('google'), false);
  setup('ios'); assert.equal(nativeProviderReady('google'), false);
  setup('ios', { FirebaseAuthentication: { signInWithGoogle() {} } });
  assert.equal(nativeProviderReady('google'), true);
  assert.equal(nativeProviderReady('apple'), false);
  assert.equal(nativeProviderReady('constructor'), false);
  globalThis.__TAIL_TOWN_NATIVE_AUTH__.ios.google = false;
  assert.equal(nativeProviderReady('google'), false);
  await assert.rejects(nativeCredential('google', sdk), { code: 'auth/native-provider-unavailable' });
  globalThis.__TAIL_TOWN_NATIVE_AUTH__.ios.google = true;
  globalThis.Capacitor.isNativePlatform = () => false;
  assert.equal(nativeProviderReady('google'), false);
});
test('Google credentials use the provider ID token and keep Web SDK as session owner', async () => {
  for (const platform of ['ios', 'android']) {
    const calls = [];
    setup(platform, { FirebaseAuthentication: { signInWithGoogle: async options => {
      calls.push(options); return { credential: { providerId: 'google.com', idToken: 'test-id-token', accessToken: 'test-access-token' } };
    } } });
    assert.deepEqual(await nativeCredential('google', sdk), { providerId: 'google.com', idToken: 'test-id-token', accessToken: 'test-access-token' });
    assert.deepEqual(calls, [{ skipNativeAuth: true }]);
  }
});
test('Apple credentials bind the native nonce and clear Android temporary native auth', async () => {
  for (const platform of ['ios', 'android']) {
    let signedOut = 0;
    setup(platform, { FirebaseAuthentication: {
      signInWithApple: async () => ({ credential: { providerId: 'apple.com', idToken: 'test-apple-token', nonce: 'test-request-nonce' } }),
      signOut: async () => { signedOut++; }
    } });
    assert.deepEqual(await nativeCredential('apple', sdk), { providerId: 'apple.com', idToken: 'test-apple-token', rawNonce: 'test-request-nonce' });
    assert.equal(signedOut, platform === 'android' ? 1 : 0);
  }
});
test('invalid provider output, missing nonce and native cleanup failure never return a credential', async () => {
  for (const credential of [undefined, {}, { idToken: '' }, { idToken: 'test', providerId: 'facebook.com' }]) {
    setup('ios', { FirebaseAuthentication: { signInWithGoogle: async () => ({ credential }) } });
    await assert.rejects(nativeCredential('google', sdk), { code: 'auth/invalid-credential' });
  }
  let signedOut = 0;
  setup('android', { FirebaseAuthentication: {
    signInWithApple: async () => ({ credential: { idToken: 'test-token' } }), signOut: async () => { signedOut++; }
  } });
  await assert.rejects(nativeCredential('apple', sdk), { code: 'auth/missing-or-invalid-nonce' });
  assert.equal(signedOut, 1);
  globalThis.Capacitor.Plugins.FirebaseAuthentication.signOut = async () => { throw Error('cleanup failed'); };
  await assert.rejects(nativeCredential('apple', sdk), /cleanup failed/);
});
test('native provider cancellation propagates without changing Web SDK auth', async () => {
  const cancellation = Object.assign(new Error('cancelled'), { code: 'auth/cancelled-popup-request' });
  setup('ios', { FirebaseAuthentication: { signInWithGoogle: async () => { throw cancellation; } } });
  await assert.rejects(nativeCredential('google', sdk), error => error === cancellation);
});
test('native file sharing uses UTF-8 cache files and retains current file for asynchronous recipients', async () => {
  const calls = [], old = Date.now() - 172800000;
  setup('android', {
    Filesystem: {
      readdir: async () => ({ files: [{ type: 'directory', name: 'old-share', mtime: old }, { type: 'directory', name: 'recent-share', mtime: Date.now() }] }),
      rmdir: async options => { calls.push(['remove', options]); },
      writeFile: async options => { calls.push(['write', options]); return { uri: 'file:///cache/export.html' }; }
    },
    Share: { share: async options => { calls.push(['share', options]); return { activityType: '' }; } }
  });
  await shareNativeFile({ filename: '尾巴镇日记.html', text: '<p>今天</p>' });
  assert.equal(calls.length, 3);
  assert.deepEqual(calls[0], ['remove', { path: 'tail-town-share/old-share', directory: 'CACHE', recursive: true }]);
  assert.match(calls[1][1].path, /^tail-town-share\/[a-z\d-]+\/尾巴镇日记\.html$/i);
  assert.equal(calls[1][1].data, '<p>今天</p>');
  assert.equal(calls[1][1].encoding, 'utf8');
  assert.deepEqual(calls[2][1].files, ['file:///cache/export.html']);
  await assert.rejects(shareNativeFile({ filename: '../export.json', text: '{}' }), { code: 'native/invalid-file' });
  globalThis.__TAIL_TOWN_NATIVE__ = false;
  await assert.rejects(shareNativeFile({ filename: 'export.json', text: '{}' }), { code: 'native/share-unavailable' });
});
