// Installs the built debug APK on a USB-connected phone and explains any failure in plain words.
//   npm run apk:install            install / update in place (keeps app data)
//   npm run apk:install -- --clean uninstall the old copy first (use when the error says the signature differs)
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const apk = join(root, 'android/app/build/outputs/apk/debug/app-debug.apk');
const PKG = 'com.plumbpro.app';
const sdk = [process.env.ANDROID_HOME, process.env.ANDROID_SDK_ROOT, process.env.LOCALAPPDATA && join(process.env.LOCALAPPDATA, 'Android', 'Sdk'), process.env.HOME && join(process.env.HOME, 'Android', 'Sdk'), process.env.HOME && join(process.env.HOME, 'Library/Android/sdk')].filter(Boolean).find((p) => existsSync(join(p, 'platform-tools')));
const adb = sdk ? join(sdk, 'platform-tools', process.platform === 'win32' ? 'adb.exe' : 'adb') : 'adb';
const run = (args) => spawnSync(adb, args, { encoding: 'utf8' });
const die = (m) => { console.error(`\n${m}\n`); process.exit(1); };

if (!existsSync(apk)) die('No APK yet. Run  npm run apk  first.');
const dev = run(['devices']);
if (dev.error) die(`Could not run adb (${dev.error.message}). Install "Android SDK Platform-Tools" in Android Studio → SDK Manager.`);
const list = dev.stdout.split('\n').slice(1).map((l) => l.trim().split(/\s+/)).filter((p) => p[0]);
const ready = list.filter((p) => p[1] === 'device');
if (!ready.length) die(list.length
  ? `Phone found but not usable (${list.map((p) => p.join(' ')).join('; ')}). Unlock it and accept the "Allow USB debugging" prompt.`
  : 'No phone found. Enable Developer options → USB debugging, connect the cable, choose "File transfer" mode.');

if (process.argv.includes('--clean')) { console.log('Uninstalling the old copy (its local data is removed)…'); console.log(run(['uninstall', PKG]).stdout.trim()); }
console.log(`Installing on ${ready[0][0]} …`);
const r = run(['install', '-r', '-d', apk]);
const out = `${r.stdout}\n${r.stderr}`;
if (/Success/.test(out)) { console.log('Installed. Open PlumbPro on the phone.'); process.exit(0); }

const code = (out.match(/INSTALL_[A-Z_]+/) || ['UNKNOWN'])[0];
const why = {
  INSTALL_FAILED_UPDATE_INCOMPATIBLE: 'The phone has a PlumbPro that was signed with a different key (for example built on another computer or downloaded from GitHub).\n  Fix: run  npm run apk:install -- --clean  (removes the old app and its local data), or uninstall PlumbPro on the phone by hand.',
  INSTALL_FAILED_VERSION_DOWNGRADE: 'The phone already has a NEWER versionCode. Uninstall PlumbPro first, or raise versionCode in android/app/build.gradle.',
  INSTALL_FAILED_INSUFFICIENT_STORAGE: 'Not enough free storage on the phone.',
  INSTALL_FAILED_OLDER_SDK: 'The phone runs an Android older than 7.0 (API 24), which the app does not support.',
  INSTALL_FAILED_NO_MATCHING_ABIS: 'The phone CPU type is not supported by this build.',
  INSTALL_FAILED_USER_RESTRICTED: 'The phone blocks USB installs. Developer options → enable "Install via USB" (Xiaomi/Oppo/Vivo), then retry.',
  INSTALL_PARSE_FAILED_NO_CERTIFICATES: 'The APK is unsigned or damaged. Rebuild with  npm run apk.',
  INSTALL_FAILED_DUPLICATE_PERMISSION: 'Another app on the phone already declares a permission this app declares. Remove the older conflicting app.',
}[code] || 'See the line above for the exact adb message.';
die(`Install failed: ${code}\n${out.trim()}\n\n${why}`);
