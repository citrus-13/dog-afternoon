import { readFileSync, realpathSync } from 'node:fs';
import { isAbsolute, join } from 'node:path';
import { createRequire } from 'node:module';

export const authPlugin = '@capacitor-firebase/authentication';
export const basePlugins = ['@capacitor/haptics', '@capacitor/share', '@capacitor/filesystem'];
export const nativeConfigPaths = {
  ios: 'ios/App/App/capacitor.config.json',
  android: 'android/app/src/main/assets/capacitor.config.json'
};
export function nativeProviderIds(ready) {
  if (!ready || typeof ready.google !== 'boolean' || typeof ready.apple !== 'boolean') throw Error('Invalid native provider gates.');
  return ['google', 'apple'].filter(provider => ready[provider]).map(provider => provider + '.com');
}
export function scopeNativeAuthConfig(config, ready) {
  const providers = nativeProviderIds(ready);
  if (!providers.length && !config.plugins?.FirebaseAuthentication) return config;
  const scoped = { ...config, plugins: { ...config.plugins } };
  if (providers.length) scoped.plugins.FirebaseAuthentication = {
    ...config.plugins?.FirebaseAuthentication, skipNativeAuth: true, providers
  };
  else delete scoped.plugins.FirebaseAuthentication;
  return scoped;
}
export const firebaseConnections = ['https://identitytoolkit.googleapis.com', 'https://securetoken.googleapis.com', 'https://firestore.googleapis.com'];
export const nativeCSP = `default-src 'self'; base-uri 'self'; object-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' ${firebaseConnections.join(' ')}; frame-src 'none'; worker-src 'none'; form-action 'none'`;
export function readAuthPlan(root, source, requested = process.env.TAIL_TOWN_NATIVE_AUTH_CONFIG) {
  const ready = { ios: { google: false, apple: false }, android: { google: false, apple: false } };
  const plan = { ready, platforms: {}, projectId: null };
  if (!requested) return plan;
  if (!isAbsolute(requested)) throw Error('TAIL_TOWN_NATIVE_AUTH_CONFIG must be an absolute local path.');
  const settings = JSON.parse(readFileSync(realpathSync(requested), 'utf8'));
  for (const key of Object.keys(settings)) if (!['ios', 'android'].includes(key)) throw Error('Unknown native auth platform.');
  const appId = JSON.parse(readFileSync(join(root, 'capacitor.config.json'), 'utf8')).appId;
  const webText = readFileSync(join(source, 'town-config.js'), 'utf8');
  const match = webText.match(/export\s+const\s+firebaseConfig\s*=\s*(\{[\s\S]*?\}|null)\s*;/);
  const web = match && JSON.parse(match[1]);
  for (const platform of ['ios', 'android']) {
    const entry = settings[platform];
    if (!entry) continue;
    if (!Array.isArray(entry.providers) || entry.providers.some(p => !['google', 'apple'].includes(p))) throw Error(`Invalid ${platform} provider list.`);
    if (!entry.providers.length) continue;
    if (!web?.projectId) throw Error('A real Web Firebase project must be configured before native providers.');
    if (typeof entry.firebaseConfig !== 'string' || !isAbsolute(entry.firebaseConfig)) throw Error(`${platform} requires an absolute native Firebase configuration path.`);
    const configPath = realpathSync(entry.firebaseConfig);
    const input = readFileSync(configPath, 'utf8');
    if (/PRIVATE KEY|"private_key"|"type"\s*:\s*"service_account"/.test(input)) throw Error('Native client configuration must never contain a service-account key.');
    let config;
    if (platform === 'ios') {
      const require = createRequire(join(root, 'package.json'));
      config = require('plist').parse(input);
      if (config.PROJECT_ID !== web.projectId || config.BUNDLE_ID !== appId || !config.GOOGLE_APP_ID || !config.API_KEY) throw Error('iOS Firebase project or bundle ID does not match the game.');
      if (entry.providers.includes('google') && (!config.CLIENT_ID?.endsWith('.apps.googleusercontent.com')
        || config.REVERSED_CLIENT_ID !== config.CLIENT_ID.split('.').reverse().join('.'))) throw Error('iOS Google Sign-In requires matching client ID and reversed URL scheme.');
    } else {
      config = JSON.parse(input);
      const client = config.client?.find(c => c.client_info?.android_client_info?.package_name === appId);
      if (config.project_info?.project_id !== web.projectId || !client?.client_info?.mobilesdk_app_id || !client.api_key?.some(k => k.current_key)) throw Error('Android Firebase project or application ID does not match the game.');
      if (entry.providers.includes('google') && !client.oauth_client?.some(c => c.client_type === 3 && c.client_id?.endsWith('.apps.googleusercontent.com'))) throw Error('Android Google Sign-In requires the Web OAuth client in google-services.json.');
    }
    for (const provider of entry.providers) ready[platform][provider] = true;
    plan.platforms[platform] = { configPath, config };
    plan.projectId = web.projectId;
  }
  return plan;
}
