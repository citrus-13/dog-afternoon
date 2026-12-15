// Apply only to the fresh generated mobile workspace, never to an existing app.
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { authPlugin, basePlugins, readAuthPlan, nativeConfigPaths, scopeNativeAuthConfig } from './auth-policy.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const arg = process.argv.indexOf('--source');
if (arg < 0 || !process.argv[arg + 1]) throw Error('Pass --source /absolute/path/to/dog-afternoon.');
const source = resolve(process.argv[arg + 1]);
const plan = readAuthPlan(root, source);
const read = path => readFileSync(join(root, path), 'utf8');
const write = (path, text) => writeFileSync(join(root, path), text);
const require = createRequire(join(root, 'package.json'));
const plist = require('plist');
if (process.argv[2] === 'plan') {
  const config = JSON.parse(read('capacitor.config.json'));
  config.includePlugins = basePlugins;
  const providers = new Set();
  for (const platform of ['ios', 'android']) {
    config[platform].includePlugins = [...basePlugins, ...(plan.platforms[platform] ? [authPlugin] : [])];
    for (const provider of ['google', 'apple']) if (plan.ready[platform][provider]) providers.add(provider + '.com');
  }
  if (providers.size) config.plugins.FirebaseAuthentication = { skipNativeAuth: true, providers: [...providers] };
  else delete config.plugins.FirebaseAuthentication;
  if (plan.platforms.ios) config.experimental = { ...config.experimental, ios: { spm: {
    swiftToolsVersion: '6.1', packageTraits: { [authPlugin]: plan.ready.ios.google ? ['Google'] : ['Lite'] }
  } } };
  write('capacitor.config.json', JSON.stringify(config, null, 2) + '\n');
  console.log('Prepared native provider gates: ' + JSON.stringify(plan.ready));
} else if (process.argv[2] === 'apply') {
  const xcode = require('xcode');
  const projectPath = join(root, 'ios/App/App.xcodeproj/project.pbxproj');
  const project = xcode.project(projectPath);
  project.parseSync();
  const group = project.findPBXGroupKey({ path: 'App' });
  if (!group) throw Error('Generated iOS App group not found.');
  const target = project.getFirstTarget().uuid;
  // This helper inspects only its own cached export timestamps.
  const privacyPath = 'ios/App/App/PrivacyInfo.xcprivacy';
  const privacy = existsSync(join(root, privacyPath)) ? plist.parse(read(privacyPath)) : {};
  privacy.NSPrivacyAccessedAPITypes ??= [];
  if (!privacy.NSPrivacyAccessedAPITypes.some(p => p.NSPrivacyAccessedAPIType === 'NSPrivacyAccessedAPICategoryFileTimestamp')) {
    privacy.NSPrivacyAccessedAPITypes.push({ NSPrivacyAccessedAPIType: 'NSPrivacyAccessedAPICategoryFileTimestamp', NSPrivacyAccessedAPITypeReasons: ['C617.1'] });
  }
  write(privacyPath, plist.build(privacy) + '\n');
  project.addResourceFile('PrivacyInfo.xcprivacy', { target }, group);
  if (plan.platforms.ios) {
    const native = plan.platforms.ios.config;
    copyFileSync(plan.platforms.ios.configPath, join(root, 'ios/App/App/GoogleService-Info.plist'));
    project.addResourceFile('GoogleService-Info.plist', { target }, group);
    const info = plist.parse(read('ios/App/App/Info.plist'));
    if (plan.ready.ios.google) {
      info.CFBundleURLTypes ??= [];
      if (!info.CFBundleURLTypes.some(t => t.CFBundleURLSchemes?.includes(native.REVERSED_CLIENT_ID))) info.CFBundleURLTypes.push({ CFBundleURLSchemes: [native.REVERSED_CLIENT_ID] });
      // Capacitor 8.7 uses UIScene. Forward Google callbacks explicitly, and keep
      // the Capacitor proxy for every URL that Google does not consume.
      const scenePath = 'ios/App/App/SceneDelegate.swift';
      const callback = 'SceneDelegateProxy.shared.scene(scene, openURLContexts: URLContexts)';
      let scene = read(scenePath);
      if (!scene.includes(callback)) throw Error('Unsupported iOS scene callback template.');
      scene = scene.replace('import Capacitor', 'import Capacitor\nimport GoogleSignIn');
      scene = scene.replace(callback, `let remaining = Set(URLContexts.filter { !GIDSignIn.sharedInstance.handle($0.url) })
        if !remaining.isEmpty { SceneDelegateProxy.shared.scene(scene, openURLContexts: remaining) }`);
      write(scenePath, scene);
      const appDelegatePath = 'ios/App/App/AppDelegate.swift';
      let appDelegate = read(appDelegatePath).replace('import Capacitor', 'import Capacitor\nimport GoogleSignIn');
      appDelegate = appDelegate.replace(/\}\s*$/, `    func application(_ app: UIApplication, open url: URL, options: [UIApplication.OpenURLOptionsKey: Any] = [:]) -> Bool {
        if GIDSignIn.sharedInstance.handle(url) { return true }
        return ApplicationDelegateProxy.shared.application(app, open: url, options: options)
    }
}
`);
      write(appDelegatePath, appDelegate);
    }
    write('ios/App/App/Info.plist', plist.build(info) + '\n');
    if (plan.ready.ios.apple) {
      write('ios/App/App/TailTown.entitlements', plist.build({ 'com.apple.developer.applesignin': ['Default'] }) + '\n');
      project.addBuildProperty('CODE_SIGN_ENTITLEMENTS', 'App/TailTown.entitlements');
    }
  }
  writeFileSync(projectPath, project.writeSync());
  if (plan.platforms.android) {
    copyFileSync(plan.platforms.android.configPath, join(root, 'android/app/google-services.json'));
    if (plan.ready.android.google) {
      const path = 'android/variables.gradle';
      write(path, read(path).replace(/ext\s*\{/, 'ext {\n    rgcfaIncludeGoogle = true'));
    }
  }
  mkdirSync(join(root, 'evidence'), { recursive: true });
  write('evidence/native-auth.json', JSON.stringify({ providers: plan.ready, projectId: plan.projectId,
    configurationMatched: Object.keys(plan.platforms), realSignInTested: false }, null, 2) + '\n');
  console.log('Applied local native configuration; real account login is not tested.');
} else if (process.argv[2] === 'finalize') {
  const proof = JSON.parse(read('evidence/native-auth.json'));
  if (JSON.stringify(proof.providers) !== JSON.stringify(plan.ready)) throw Error('Native provider settings changed; regenerate a fresh project with the same configuration.');
  // Capacitor sync copies the global plugin options into both platforms. A
  // platform must not initialize a provider whose optional SDK is not linked.
  // Read both files before writing, and preserve the provider-disabled package.
  const scoped = Object.entries(nativeConfigPaths).map(([platform, path]) => {
    const config = JSON.parse(read(path));
    return { path, config, next: scopeNativeAuthConfig(config, plan.ready[platform]) };
  });
  for (const { path, config, next } of scoped) {
    if (JSON.stringify(next) !== JSON.stringify(config)) write(path, JSON.stringify(next, null, 2) + '\n');
  }
  console.log('Scoped native provider configuration after Capacitor sync.');
} else throw Error('Use plan, apply or finalize.');
