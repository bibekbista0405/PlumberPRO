// One command: build the mobile UI, sync it into the Android project, then assemble the debug APK.
// It first checks the machine (JDK 21 and the Android SDK) so a missing tool fails in seconds with a clear
// message instead of after a long build.
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const androidDir = resolve(root, 'android');
const win = process.platform === 'win32';
const run = (cmd, args, cwd = root) => {
  const r = spawnSync(cmd, args, { cwd, stdio: 'inherit', shell: win });
  if (r.status !== 0) { console.error(`\nFailed: ${cmd} ${args.join(' ')}`); process.exit(r.status || 1); }
};
const stop = (lines) => { console.error(`\n${lines.join('\n')}\n`); process.exit(1); };

// ---- 0. Dependencies: a new project copy can need `npm install` (the build then silently misses plugins) ----
{
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  const missing = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies }).filter((d) => !existsSync(join(root, 'node_modules', ...d.split('/'), 'package.json')));
  if (missing.length) { console.log(`Installing missing packages: ${missing.join(', ')}`); run('npm', ['install']); }
}

// ---- 1. JDK ----
{
  const r = spawnSync('java', ['-version'], { encoding: 'utf8', shell: win });
  const out = `${r.stderr || ''}${r.stdout || ''}`;
  const m = out.match(/version "(\d+)(?:\.(\d+))?/);
  const major = m ? (m[1] === '1' ? Number(m[2]) : Number(m[1])) : 0;
  if (!m) stop(['Java (JDK) was not found.', 'Install JDK 21 (for example Temurin 21 from https://adoptium.net) and reopen the terminal, or install Android Studio, which bundles one.']);
  if (major < 21) stop([`Your Java is version ${major}, but this project needs JDK 21 or newer (Capacitor 8).`, 'Install JDK 21 and set JAVA_HOME to it, or point Gradle at Android Studio\'s JDK ("jbr" folder).']);
}

// ---- 2. Android SDK ----
const looksLikeSdk = (p) => !!p && existsSync(p) && (existsSync(join(p, 'platforms')) || existsSync(join(p, 'platform-tools')) || existsSync(join(p, 'cmdline-tools')));
function findSdk() {
  const candidates = [process.env.ANDROID_HOME, process.env.ANDROID_SDK_ROOT];
  const lp = join(androidDir, 'local.properties');
  if (existsSync(lp)) { const m = readFileSync(lp, 'utf8').match(/^\s*sdk\.dir\s*=\s*(.+)$/m); if (m) candidates.unshift(m[1].trim().replace(/\\\\/g, '\\').replace(/\\:/g, ':')); }
  if (win) candidates.push(join(process.env.LOCALAPPDATA || join(homedir(), 'AppData', 'Local'), 'Android', 'Sdk'), 'C:\\Android\\Sdk', 'C:\\Android', join(process.env.ProgramFiles || 'C:\\Program Files', 'Android', 'Sdk'));
  else if (process.platform === 'darwin') candidates.push(join(homedir(), 'Library', 'Android', 'sdk'));
  else candidates.push(join(homedir(), 'Android', 'Sdk'), join(homedir(), 'android-sdk'), '/opt/android-sdk', '/usr/lib/android-sdk');
  return candidates.find(looksLikeSdk) || null;
}
const sdk = findSdk();
if (!sdk) {
  stop([
    'The Android SDK was not found, so Gradle cannot build the APK. (This is a setup step on your computer, not a code problem.)',
    '',
    'Fix, pick one:',
    '  A) Install Android Studio (https://developer.android.com/studio), open it once and let it finish the first-time setup.',
    '     It installs the SDK to  C:\\Users\\<you>\\AppData\\Local\\Android\\Sdk  and this script will find it automatically.',
    '  B) If the SDK is somewhere else, set the folder once and reopen the terminal:',
    '       PowerShell:  setx ANDROID_HOME "D:\\path\\to\\Android\\Sdk"',
    '     or create android\\local.properties containing:   sdk.dir=D\\:\\\\path\\\\to\\\\Android\\\\Sdk',
    '',
    'Then accept the SDK licenses once (needed for the first build):',
    '       "%ANDROID_HOME%\\cmdline-tools\\latest\\bin\\sdkmanager" --licenses      (answer y to all)',
    'and run  npm run apk  again.',
  ]);
}
{
  // Gradle reads android/local.properties; write it so the build works from any terminal. It is machine specific and git-ignored.
  const lp = join(androidDir, 'local.properties');
  const want = `sdk.dir=${sdk.replace(/\\/g, '\\\\').replace(/:/g, '\\:')}\n`;
  if (!existsSync(lp) || !/^\s*sdk\.dir\s*=/m.test(readFileSync(lp, 'utf8'))) { writeFileSync(lp, want); console.log(`Android SDK: ${sdk} (saved to android/local.properties)`); }
  else console.log(`Android SDK: ${sdk}`);
  process.env.ANDROID_HOME = sdk; process.env.ANDROID_SDK_ROOT = sdk;
  const lic = join(sdk, 'licenses');
  if (!existsSync(lic) || !readdirSync(lic).length) console.warn('Note: no accepted SDK licenses found. If Gradle stops asking about licenses, run:  sdkmanager --licenses  and answer y.');
}

// Remove any previously bundled web assets so an old website build can never ship by accident.
rmSync(resolve(root, 'android/app/src/main/assets/public'), { recursive: true, force: true });
run('node', ['scripts/build-web.mjs']);
run('npx', ['cap', 'sync', 'android']);
run(win ? 'gradlew.bat' : './gradlew', ['assembleDebug'], androidDir);
const apk = resolve(root, 'android/app/build/outputs/apk/debug/app-debug.apk');
console.log(existsSync(apk) ? `\nAPK ready: ${apk}` : '\nBuild finished, but the APK was not found at the expected path.');
