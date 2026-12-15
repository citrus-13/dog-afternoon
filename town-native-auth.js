// Native providers supply credentials; the Web SDK owns the game's Firebase session.
// These flags are injected by mobile/scripts/bundle-web.mjs after configuration checks.
const methods = { google: 'signInWithGoogle', apple: 'signInWithApple' };
function fail(code) { throw Object.assign(new Error(code), { code }); }
function nativeBridge() {
  const bridge = globalThis.Capacitor;
  return globalThis.__TAIL_TOWN_NATIVE__ === true && bridge?.isNativePlatform?.() === true ? bridge : null;
}
function plugin(name) {
  const bridge = nativeBridge();
  if (!bridge?.isPluginAvailable?.(name)) return null;
  return bridge.Plugins?.[name] || bridge.registerPlugin?.(name) || null;
}
export function nativeProviderReady(provider) {
  if (!Object.hasOwn(methods, provider)) return false;
  const bridge = nativeBridge(), platform = bridge?.getPlatform?.();
  if (!['ios', 'android'].includes(platform)) return false;
  if (globalThis.__TAIL_TOWN_NATIVE_AUTH__?.[platform]?.[provider] !== true) return false;
  const auth = plugin('FirebaseAuthentication');
  return typeof auth?.[methods[provider]] === 'function'
    && (provider !== 'apple' || platform !== 'android' || typeof auth.signOut === 'function');
}
export async function nativeCredential(provider, sdk) {
  if (!nativeProviderReady(provider)) fail('auth/native-provider-unavailable');
  const auth = plugin('FirebaseAuthentication');
  const androidApple = provider === 'apple' && nativeBridge().getPlatform() === 'android';
  let credential;
  try {
    const result = await auth[methods[provider]]({ skipNativeAuth: true });
    const native = result?.credential;
    if (native?.providerId && native.providerId !== provider + '.com') fail('auth/invalid-credential');
    if (typeof native?.idToken !== 'string' || !native.idToken.trim()) fail('auth/invalid-credential');
    if (provider === 'google') {
      credential = sdk.GoogleAuthProvider.credential(native.idToken,
        typeof native.accessToken === 'string' && native.accessToken ? native.accessToken : undefined);
    } else {
      // Do not accept a missing nonce, including a resumed Android result whose
      // original request was lost. A fresh request is needed to bind this token.
      if (typeof native.nonce !== 'string' || !native.nonce) fail('auth/missing-or-invalid-nonce');
      credential = new sdk.OAuthProvider('apple.com').credential({ idToken: native.idToken, rawNonce: native.nonce });
    }
  } finally {
    // The pinned plugin's Android Apple flow authenticates natively even when
    // skipNativeAuth is true. Never leave a second Firebase account session there.
    if (androidApple) await auth.signOut();
  }
  return credential;
}

export async function shareNativeFile({ filename, text }) {
  const files = plugin('Filesystem'), share = plugin('Share');
  if (!files || !share) fail('native/share-unavailable');
  if (typeof filename !== 'string' || filename.length > 160 || /[\\/\u0000-\u001f]/.test(filename)
    || !/^[^.].*\.(?:html|json)$/i.test(filename) || typeof text !== 'string') fail('native/invalid-file');
  const base = 'tail-town-share', directory = 'CACHE';
  // Keep the new file after the sheet closes: Android recipients can read it
  // asynchronously. Expire only this helper's older cache directories next time.
  try {
    const previous = await files.readdir({ path: base, directory });
    for (const entry of previous.files || []) {
      if (entry.type === 'directory' && /^[a-z0-9-]+$/i.test(entry.name)
        && Number.isFinite(entry.mtime) && entry.mtime < Date.now() - 86400000) {
        await files.rmdir({ path: base + '/' + entry.name, directory, recursive: true });
      }
    }
  } catch { /* The cache may not exist yet or may have been cleared by the OS. */ }
  const id = globalThis.crypto?.randomUUID?.() || Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
  const { uri } = await files.writeFile({ path: `${base}/${id}/${filename}`, data: text, directory, encoding: 'utf8', recursive: true });
  if (typeof uri !== 'string' || !uri.startsWith('file://')) fail('native/invalid-file');
  return share.share({ title: '尾巴镇', dialogTitle: '保存或分享日记', files: [uri] });
}
