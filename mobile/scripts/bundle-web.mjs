import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, extname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { nativeCSP as csp, readAuthPlan } from './auth-policy.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const arg = process.argv.indexOf('--source');
const requested = arg >= 0 ? process.argv[arg + 1] : process.env.TAIL_TOWN_SOURCE;
if (!requested) throw Error('Pass --source /absolute/path/to/dog-afternoon (or TAIL_TOWN_SOURCE).');
const source = realpathSync(requested);
if (source === root || source.startsWith(root + sep)) throw Error('Use the separate authoritative web checkout as the source.');
const cache = readFileSync(join(source, 'town-cache.js'), 'utf8');
const filesMatch = cache.match(/^const TOWN_FILES=(\{[\s\S]*?^\});/m);
const releaseMatch = cache.match(/^const TOWN_RELEASE=("[^"]+");/m);
if (!filesMatch || !releaseMatch) throw Error('Unexpected town-cache.js format; regenerate the web cache.');
const entries = Object.entries(JSON.parse(filesMatch[1]));
const release = JSON.parse(releaseMatch[1]);
const digest = value => createHash('sha256').update(value).digest('hex');
const manifest = { appId: 'io.github.citrus13.tailtown', version: '1.10.0', generatedAt: new Date().toISOString(), source, sourceCacheRelease: release, sourceCacheSha256: digest(cache), entry: 'town.html?app=1', files: [], staleCacheEntries: [] };
const authPlan = readAuthPlan(root, source);
manifest.nativeAuth = { providers: authPlan.ready, configurationMatched: Object.keys(authPlan.platforms), realSignInTested: false };
const staged = join(root, '.tmp', 'www-next');
mkdirSync(join(root, '.tmp'), { recursive: true });
rmSync(staged, { recursive: true, force: true });
mkdirSync(staged, { recursive: true });
const copied = new Set();
const local = spec => spec.split(/[?#]/)[0];
for (const [urlPath, expectedHash] of entries) {
  if (/^[a-z][a-z\d+.-]*:|^\/\//i.test(urlPath)) throw Error(`Remote cache entry: ${urlPath}`);
  const path = local(urlPath);
  if (!path || isAbsolute(path) || path.split(/[\\/]/).includes('..')) throw Error(`Unsafe cache path: ${urlPath}`);
  const from = realpathSync(join(source, path));
  if (relative(source, from).startsWith('..' + sep) || isAbsolute(relative(source, from))) throw Error(`Cache entry escapes source: ${path}`);
  const input = readFileSync(from);
  if (digest(input) !== expectedHash) manifest.staleCacheEntries.push(urlPath);
  if (copied.has(path)) continue;
  copied.add(path);
  let output = input;
  if (extname(path) === '.js') {
    output = Buffer.from(String(input).replace(/((?:from\s*|import\s*\(?\s*)['"])(\.?\.?\/[^'"]+)(['"])/g, (_, before, spec, after) => before + local(spec) + after));
  } else if (path === 'town.html') {
    let html = String(input).replace(/((?:src|href)=["'])(\.\/[^"']+)(["'])/g, (all, before, spec, after) => /\.(?:js|css|png|jpg|webmanifest)(?:\?|$)/i.test(spec) ? before + local(spec) + after : all);
    html = html.replace(/<meta\s+property="og:image"[^>]+>/, '<meta property="og:image" content="./assets/town-512.png">');
    const native = `<meta http-equiv="Content-Security-Policy" content="${csp}">\n  <script id="tail-town-native">window.__TAIL_TOWN_NATIVE__=true;window.__TAIL_TOWN_NATIVE_AUTH__=${JSON.stringify(authPlan.ready)};</script>`;
    if (!/<head\b[^>]*>/.test(html)) throw Error('town.html has no head element.');
    html = html.replace(/<head\b[^>]*>/, match => match + '\n  ' + native);
    output = Buffer.from(html);
  }
  const target = join(staged, path);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, output);
  manifest.files.push({ path, sourceSha256: digest(input), packagedSha256: digest(output), bytes: output.length });
}
if (!copied.has('town.html') || !copied.has('town.js')) throw Error('The cache must include town.html and town.js.');
for (const path of ['vendor/town-firebase.js', 'town-native-auth.js']) if (!copied.has(path)) throw Error(`The cache must include the local authentication dependency ${path}.`);
if (manifest.staleCacheEntries.length && !process.argv.includes('--allow-stale-cache')) {
  throw Error(`Web cache is stale for ${manifest.staleCacheEntries.join(', ')}. Run node build-town-cache.mjs in the web checkout first.`);
}
// Capacitor starts at index.html; the local redirect preserves the explicit app entry.
writeFileSync(join(staged, 'index.html'), `<!doctype html>\n<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><meta http-equiv="Content-Security-Policy" content="${csp}"><title>尾巴镇</title><script>window.__TAIL_TOWN_NATIVE__=true;location.replace('./town.html?app=1');</script></head><body><a href="./town.html?app=1">进入尾巴镇</a></body></html>\n`);
// Fail if a relative static module import or required HTML resource is missing.
for (const { path } of manifest.files) {
  const text = readFileSync(join(staged, path), 'utf8');
  const refs = path.endsWith('.js') ? [...text.matchAll(/(?:from\s*|import\s*\(?\s*)['"](\.?\.?\/[^'"]+)['"]/g)].map(m => m[1]) : path === 'town.html' ? [...text.matchAll(/(?:src|href)="(\.\/[^\"]+)"/g)].map(m => m[1]) : [];
  for (const spec of refs) {
    const target = resolve(dirname(join(staged, path)), local(spec));
    if (!target.startsWith(staged + sep) || !existsSync(target)) throw Error(`Bundled dependency missing: ${path} -> ${spec}`);
  }
}
const www = join(root, 'www');
const previous = join(root, '.tmp', 'www-previous');
rmSync(previous, { recursive: true, force: true });
if (existsSync(www)) renameSync(www, previous);
renameSync(staged, www);
mkdirSync(join(root, 'evidence'), { recursive: true });
writeFileSync(join(root, 'evidence', 'bundle-manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
console.log(`Bundled ${copied.size} local assets (${release}) for ${manifest.entry}. Cache mismatches: ${manifest.staleCacheEntries.length}.`);
