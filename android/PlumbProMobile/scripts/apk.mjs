// One command: build the mobile UI, sync it into the Android project, then assemble the debug APK.
import { spawnSync } from 'node:child_process';
import { existsSync, rmSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const win = process.platform === 'win32';
const run = (cmd, args, cwd = root) => {
  const r = spawnSync(cmd, args, { cwd, stdio: 'inherit', shell: win });
  if (r.status !== 0) { console.error(`\nFailed: ${cmd} ${args.join(' ')}`); process.exit(r.status || 1); }
};

// Remove any previously bundled web assets so an old website build can never ship by accident.
rmSync(resolve(root, 'android/app/src/main/assets/public'), { recursive: true, force: true });
run('node', ['scripts/build-web.mjs']);
run('npx', ['cap', 'sync', 'android']);
run(win ? 'gradlew.bat' : './gradlew', ['assembleDebug'], resolve(root, 'android'));
const apk = resolve(root, 'android/app/build/outputs/apk/debug/app-debug.apk');
console.log(existsSync(apk) ? `\nAPK ready: ${apk}` : '\nBuild finished, but the APK was not found at the expected path.');
