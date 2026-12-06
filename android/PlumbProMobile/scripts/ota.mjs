// Publish an over-the-air update:  npm run ota -- --notes "Fixed chat; faster start"
// It builds the mobile UI, zips it, writes  <website>/public/ota/android/<version>.zip  and latest.json.
// Commit and push the website repo and Vercel serves the files; installed apps pick them up automatically.
//
//   npm run ota -- --notes "a; b"            publish a new bundle (patch number is incremented automatically)
//   npm run ota -- --notes "..." --mandatory  install immediately instead of on next app start
//   npm run ota -- --apk-version 1.5.0 --apk-code 6 --apk-url https://github.com/<you>/<repo>/releases/latest --notes "..."
//                                             announce a NEW APK (for native changes); apps show an "Update available" card
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import AdmZip from 'adm-zip';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const flag = (n) => argv.includes(`--${n}`);
const val = (n) => { const i = argv.indexOf(`--${n}`); return i >= 0 ? argv[i + 1] : undefined; };
const die = (m) => { console.error(`\n${m}\n`); process.exit(1); };

const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const gradle = readFileSync(join(root, 'android/app/build.gradle'), 'utf8');
const nativeCode = Number((gradle.match(/versionCode\s+(\d+)/) || [])[1]);
if (!nativeCode) die('Could not read versionCode from android/app/build.gradle.');

const siteRoot = resolve(root, val('site') || '../..');                 // the website project (has public/ and package.json)
const outDir = join(siteRoot, 'public', 'ota', 'android');
if (!existsSync(join(siteRoot, 'public'))) die(`Website public/ folder not found at ${siteRoot}. Use --site <path to website project>.`);
mkdirSync(outDir, { recursive: true });
const manifestPath = join(outDir, 'latest.json');
const manifest = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')) : { schema: 1 };
manifest.schema = 1;
const notes = (val('notes') || '').split(';').map((s) => s.trim()).filter(Boolean);

// ---- announce a new APK only ----
if (val('apk-version')) {
  const code = Number(val('apk-code')); const url = val('apk-url');
  if (!code || !url || !/^https:\/\//i.test(url)) die('Use: --apk-version 1.5.0 --apk-code 6 --apk-url https://… (code is the new versionCode).');
  manifest.apk = { versionName: val('apk-version'), versionCode: code, url, notes };
  writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
  console.log(`Announced APK ${val('apk-version')} (code ${code}). Commit and push ${manifestPath}`);
  process.exit(0);
}

// ---- publish a web bundle ----
const base = (process.env.OTA_BASE_URL || (existsSync(join(root, '.env.mobile')) ? (readFileSync(join(root, '.env.mobile'), 'utf8').match(/^\s*OTA_BASE_URL\s*=\s*(\S+)/m) || [])[1] : '') || '').replace(/["']/g, '').replace(/\/+$/, '');
if (!/^https:\/\//i.test(base)) die('Set OTA_BASE_URL=https://<your website domain> in android/PlumbProMobile/.env.mobile (the site that serves /ota/android/latest.json).');

const prev = manifest.bundle?.version || '';
const m = prev.match(new RegExp(`^${pkg.version.replace(/\./g, '\\.')}-ota\\.(\\d+)$`));
const n = m ? Number(m[1]) + 1 : 1;
const version = val('version') || `${pkg.version}-ota.${n}`;
const publishedIso = new Date().toISOString();

console.log(`Publishing bundle ${version} (built for native code ${nativeCode})`);
const env = { ...process.env, MOBILE_BUNDLE_VERSION: version, MOBILE_BUILD_ISO: publishedIso, OTA_BASE_URL: base };
const r = spawnSync('node', ['scripts/build-web.mjs'], { cwd: root, stdio: 'inherit', env });
if (r.status !== 0) die('Web build failed; nothing was published.');

const www = join(root, 'www');
if (!existsSync(join(www, 'index.html'))) die('www/index.html missing after build.');
const zip = new AdmZip(); zip.addLocalFolder(www, '');                    // index.html at the zip root, as the updater requires
const file = join(outDir, `${version}.zip`); zip.writeZip(file);
const sha256 = createHash('sha256').update(readFileSync(file)).digest('hex');

manifest.bundle = { version, url: `${base}/ota/android/${version}.zip`, sha256, size: statSync(file).size, nativeCode, published: publishedIso, mandatory: flag('mandatory'), notes };
writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');

// keep the 3 newest zips
const zips = readdirSync(outDir).filter((f) => f.endsWith('.zip')).map((f) => ({ f, t: statSync(join(outDir, f)).mtimeMs })).sort((a, b) => b.t - a.t);
zips.slice(3).forEach((z) => rmSync(join(outDir, z.f)));

console.log(`\nBundle ready: ${file} (${(statSync(file).size / 1024).toFixed(0)} KB)\nsha256: ${sha256}\n`);
console.log('Now publish it: commit and push the website project, for example\n  git add public/ota && git commit -m "OTA ' + version + '" && git push\nVercel redeploys the site; installed apps download the update on their next check (within a few hours, or when opened).');
