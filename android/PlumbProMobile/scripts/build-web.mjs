// Builds the PlumbPro mobile UI (./mobile-ui, Vite + React) into ./www for the Android shell.
// The backend URL comes from MOBILE_API_URL or .env.mobile and is baked into the build.
// It must be https://: the app runs on https://localhost inside the WebView and Android
// blocks plain-http calls from it.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const mobileDir = resolve(here, '..');

// Windows PowerShell 5.1 "echo ... > file" writes UTF-16; decode that as well as UTF-8.
function readText(file) {
  const buf = readFileSync(file);
  if (buf[0] === 0xff && buf[1] === 0xfe) return buf.toString('utf16le').replace(/^﻿/, '');
  return buf.toString('utf8').replace(/^﻿/, '');
}
function readEnvFile() {
  const file = resolve(mobileDir, '.env.mobile');
  if (!existsSync(file)) return {};
  return Object.fromEntries(
    readText(file).split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('#') && l.includes('='))
      .map((l) => { const i = l.indexOf('='); return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^["']|["']$/g, '')]; })
  );
}

if (!existsSync(resolve(mobileDir, 'node_modules/vite')) || !existsSync(resolve(mobileDir, 'node_modules/@vitejs/plugin-react'))) {
  console.error('Dependencies are not installed. In android/PlumbProMobile (not the android subfolder) run: npm install');
  process.exit(1);
}

const apiUrl = (process.env.MOBILE_API_URL || readEnvFile().MOBILE_API_URL || '').trim();
if (!apiUrl) {
  console.error('MOBILE_API_URL is not set. Create android/PlumbProMobile/.env.mobile containing: MOBILE_API_URL=https://your-backend-host');
  process.exit(1);
}
if (!/^https:\/\//i.test(apiUrl)) {
  console.error(`MOBILE_API_URL must start with https:// (got "${apiUrl}").`);
  process.exit(1);
}
if (/YOUR-?(REAL-?)?BACKEND|your-backend\.vercel\.app/i.test(apiUrl)) {
  console.error(`MOBILE_API_URL still holds the placeholder (${apiUrl}). Put your real deployed backend URL in .env.mobile.`);
  process.exit(1);
}

const otaUrl = (process.env.OTA_BASE_URL || readEnvFile().OTA_BASE_URL || '').trim().replace(/\/+$/, '');
if (otaUrl && !/^https:\/\//i.test(otaUrl)) { console.error(`OTA_BASE_URL must start with https:// (got "${otaUrl}").`); process.exit(1); }
console.log(otaUrl ? `Over-the-air updates: ON (${otaUrl}/ota/android/latest.json)` : 'Over-the-air updates: OFF (add OTA_BASE_URL=https://your-website to .env.mobile; see OTA_UPDATES.md)');

const servicesFile = resolve(mobileDir, 'android/app/google-services.json');
const pushOn = existsSync(servicesFile) && readFileSync(servicesFile, 'utf8').trim().length > 20;
console.log(pushOn ? 'Push notifications: ON (google-services.json found)' : 'Push notifications: OFF (add android/app/google-services.json to enable; see PUSH_SETUP.md)');
console.log(`Building the PlumbPro mobile UI (API: ${apiUrl})`);
const r = spawnSync('npx', ['vite', 'build', '--config', 'mobile-ui/vite.config.js'], {
  cwd: mobileDir, stdio: 'inherit', shell: process.platform === 'win32',
  env: { ...process.env, MOBILE_API_URL: apiUrl, MOBILE_PUSH: pushOn ? '1' : '0', MOBILE_OTA_URL: otaUrl },
});
if (r.status !== 0) process.exit(r.status || 1);
console.log('Mobile UI ready in android/PlumbProMobile/www');
