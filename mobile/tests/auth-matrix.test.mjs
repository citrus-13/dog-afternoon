import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nativeProviderIds, scopeNativeAuthConfig } from '../scripts/auth-policy.mjs';

const options = [
  { google: false, apple: false }, { google: true, apple: false },
  { google: false, apple: true }, { google: true, apple: true }
];
const ids = ready => [ready.google && 'google.com', ready.apple && 'apple.com'].filter(Boolean);
test('all 16 iOS/Android provider combinations stay isolated after Capacitor sync', () => {
  for (const ios of options) for (const android of options) {
    const union = [...new Set([...ids(ios), ...ids(android)])];
    const copied = {
      appId: 'io.github.citrus13.tailtown', server: { hostname: 'localhost', allowNavigation: [] },
      plugins: { SystemBars: { insetsHandling: 'native' }, ...(union.length ? {
        FirebaseAuthentication: { skipNativeAuth: true, providers: union }
      } : {}) }
    };
    const before = structuredClone(copied);
    for (const [platform, ready] of Object.entries({ ios, android })) {
      const scoped = scopeNativeAuthConfig(copied, ready);
      assert.deepEqual(scoped.plugins.FirebaseAuthentication?.providers ?? [], ids(ready), platform);
      if (ids(ready).length) assert.equal(scoped.plugins.FirebaseAuthentication.skipNativeAuth, true);
      else assert.ok(!Object.hasOwn(scoped.plugins, 'FirebaseAuthentication'));
      assert.deepEqual(scoped.plugins.SystemBars, before.plugins.SystemBars);
      assert.deepEqual(scoped.server, before.server);
      assert.deepEqual(scopeNativeAuthConfig(scoped, ready), scoped, 'finalizing twice is idempotent');
    }
    assert.deepEqual(copied, before, 'scoping one platform cannot mutate the next platform input');
  }
});
test('iOS Google cannot initialize an unlinked Google provider on Android Apple-only', () => {
  const synced = { plugins: { FirebaseAuthentication: {
    skipNativeAuth: true, providers: ['google.com', 'apple.com'], authDomain: 'example.invalid'
  } } };
  const android = scopeNativeAuthConfig(synced, { google: false, apple: true });
  assert.deepEqual(android.plugins.FirebaseAuthentication, {
    skipNativeAuth: true, providers: ['apple.com'], authDomain: 'example.invalid'
  });
});
test('provider-disabled native configuration is preserved without adding plugin options', () => {
  const original = { appId: 'io.github.citrus13.tailtown', plugins: { SystemBars: { insetsHandling: 'native' } } };
  assert.equal(scopeNativeAuthConfig(original, { google: false, apple: false }), original);
  assert.equal(scopeNativeAuthConfig(original, { google: false, apple: false }).plugins, original.plugins);
});
test('invalid provider gates fail closed before platform configuration is changed', () => {
  for (const ready of [null, {}, { google: true }, { google: 'true', apple: false }]) {
    assert.throws(() => nativeProviderIds(ready), /Invalid native provider gates/);
    assert.throws(() => scopeNativeAuthConfig({}, ready), /Invalid native provider gates/);
  }
});
