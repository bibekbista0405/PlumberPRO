// Over-the-air updates. A new web bundle (the whole app UI) is downloaded in the background and applied the
// next time the app is closed or sent to the background, so the person never has to install an APK for normal changes.
// Changes that need a new APK (new permission, new native plugin) show an "Update available" card instead.
import { Capacitor, CapacitorHttp } from '@capacitor/core';
import { App } from '@capacitor/app';
import { CapacitorUpdater } from '@capgo/capacitor-updater';
import { decide, shouldCheck } from './updateLogic';

const OTA = typeof __OTA_URL__ !== 'undefined' ? __OTA_URL__ : '';
const RUNNING = { version: typeof __BUNDLE_VERSION__ !== 'undefined' ? __BUNDLE_VERSION__ : 'dev', builtIso: typeof __BUILD_ISO__ !== 'undefined' ? __BUILD_ISO__ : '', nativeCode: typeof __NATIVE_CODE__ !== 'undefined' ? __NATIVE_CODE__ : 0 };
const KEY = 'pp:ota';
const native = Capacitor.isNativePlatform();

let status = { state: 'idle', message: '', apk: null, version: RUNNING.version };
const subs = new Set();
const set = (s) => { status = { ...status, ...s }; subs.forEach((f) => f(status)); };
export const getUpdateStatus = () => status;
export const onUpdateStatus = (f) => { subs.add(f); return () => subs.delete(f); };
export const otaEnabled = () => native && !!OTA;
export const runningVersion = () => RUNNING;

const mem = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; } };
const save = (o) => { try { localStorage.setItem(KEY, JSON.stringify({ ...mem(), ...o })); } catch { /* ignore */ } };

// Call once the UI is on screen. If the new bundle crashes before this runs, the plugin rolls back by itself.
export async function markReady() {
  if (!native) return;
  try { await CapacitorUpdater.notifyAppReady(); } catch { /* plugin missing in this build */ }
}

async function fetchManifest() {
  const url = `${OTA}/ota/android/latest.json?t=${Date.now()}`;
  const res = await CapacitorHttp.get({ url, headers: { 'Cache-Control': 'no-cache' }, responseType: 'json', connectTimeout: 10000, readTimeout: 10000 });
  if (res.status !== 200) throw new Error(`manifest ${res.status}`);
  return typeof res.data === 'string' ? JSON.parse(res.data) : res.data;
}

async function cleanup(keepIds) {
  try { const { bundles } = await CapacitorUpdater.list(); for (const b of bundles) if (!keepIds.includes(b.id) && b.id !== 'builtin') await CapacitorUpdater.delete({ id: b.id }).catch(() => {}); } catch { /* ignore */ }
}

export async function checkForUpdate({ force = false } = {}) {
  if (!otaEnabled()) { if (force) set({ state: 'off', message: 'Updates are managed through the installed app.' }); return status; }
  if (!shouldCheck(mem().lastCheck, Date.now(), force) || status.state === 'checking' || status.state === 'downloading') return status;
  set({ state: 'checking', message: '' });
  try {
    const manifest = await fetchManifest(); save({ lastCheck: Date.now() });
    let nativeCode = RUNNING.nativeCode; try { nativeCode = Number((await App.getInfo()).build) || nativeCode; } catch { /* keep baked value */ }
    const d = decide(manifest, RUNNING, { nativeCode });
    if (d.apk) set({ apk: d.apk });
    if (d.action === 'needs-apk') { set({ state: 'needs-apk', message: 'A new version of the app is available to install.' }); return status; }
    if (d.action !== 'download') { set({ state: 'current', message: 'You’re up to date.' }); return status; }

    const b = d.bundle;
    const failed = mem().failed || [];
    if (failed.includes(b.version)) { set({ state: 'current', message: 'You’re up to date.' }); return status; }  // this bundle already failed on this phone
    set({ state: 'downloading', message: `Downloading ${b.version}…` });
    let info = null;
    try { info = (await CapacitorUpdater.list()).bundles.find((x) => x.version === b.version && x.status !== 'error'); } catch { /* ignore */ }
    if (!info) {
      try { info = await CapacitorUpdater.download({ url: b.url, version: b.version, checksum: b.sha256 }); }
      catch (e) { save({ failed: [...failed, b.version].slice(-5) }); throw e; }
    }
    if (b.mandatory) { set({ state: 'applying', message: 'Installing update…' }); await CapacitorUpdater.set({ id: info.id }); return status; }
    await CapacitorUpdater.next({ id: info.id });
    save({ pending: b.version });
    set({ state: 'ready', message: 'Update ready. It installs the next time you reopen the app.', bundle: { version: b.version, notes: b.notes || [], id: info.id } });
    cleanup([info.id]);
  } catch (e) {
    set({ state: 'error', message: 'Couldn’t check for updates. We’ll try again later.' });
  }
  return status;
}

export async function applyNow() {
  const id = status.bundle?.id; if (!id) return;
  try { await CapacitorUpdater.set({ id }); } catch { set({ state: 'error', message: 'Couldn’t install the update. It will retry on next launch.' }); }
}

export function startUpdates() {
  if (!otaEnabled()) return;
  setTimeout(() => checkForUpdate(), 6000);
  App.addListener('appStateChange', ({ isActive }) => { if (isActive) checkForUpdate(); }).catch?.(() => {});
}
