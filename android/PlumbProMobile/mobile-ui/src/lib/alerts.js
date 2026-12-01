// Live alerts: a short chime, vibration and (when the app is in the background) a system notification.
// Works with or without Firebase. Firebase push (lib/push.js) is what reaches a phone whose app is closed;
// this module covers an app that is open or recently backgrounded.
import { LocalNotifications } from '@capacitor/local-notifications';
import { isNative, haptic } from './native';

const SOUND_KEY = 'pp:sound';
export const soundEnabled = () => { try { return localStorage.getItem(SOUND_KEY) !== '0'; } catch { return true; } };
export const setSoundEnabled = (on) => { try { localStorage.setItem(SOUND_KEY, on ? '1' : '0'); } catch { /* ignore */ } };

let ctx = null;
const getCtx = () => {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (AC) { try { ctx = new AC(); } catch { ctx = null; } }
  return ctx;
};
// Browsers/WebViews only allow audio after a touch; unlock on the first one.
export function installAudioUnlock() {
  const unlock = () => { const c = getCtx(); if (c && c.state === 'suspended') c.resume().catch(() => {}); };
  ['pointerdown', 'touchstart', 'keydown'].forEach((e) => window.addEventListener(e, unlock, { passive: true }));
}

let lastChime = 0;
// kind: 'default' two-note chime, 'urgent' three-note (new job request)
export function playChime(kind = 'default') {
  if (!soundEnabled()) return false;
  const now = Date.now(); if (now - lastChime < 1500) return false; lastChime = now;
  const c = getCtx(); if (!c) return false;
  if (c.state === 'suspended') c.resume().catch(() => {});
  const notes = kind === 'urgent' ? [784, 988, 1175] : [880, 1175];
  const t0 = c.currentTime + 0.02;
  notes.forEach((f, i) => {
    const o = c.createOscillator(); const g = c.createGain();
    o.type = 'sine'; o.frequency.value = f;
    const s = t0 + i * 0.16;
    g.gain.setValueAtTime(0.0001, s); g.gain.exponentialRampToValueAtTime(0.35, s + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, s + 0.5);
    o.connect(g); g.connect(c.destination); o.start(s); o.stop(s + 0.55);
  });
  return true;
}

let channelReady = false;
async function ensureChannel() {
  if (channelReady || !isNative) return;
  try { await LocalNotifications.createChannel({ id: 'plumbpro_alerts', name: 'Live alerts', description: 'Job updates, requests and messages while the app is open', importance: 5, visibility: 1, vibration: true, lights: true }); } catch { /* older Android */ }
  channelReady = true;
}

export async function localPermission({ ask = false } = {}) {
  if (!isNative) return 'unavailable';
  try {
    let p = (await LocalNotifications.checkPermissions()).display;
    if ((p === 'prompt' || p === 'prompt-with-rationale') && ask) p = (await LocalNotifications.requestPermissions()).display;
    return p;
  } catch { return 'unavailable'; }
}

let wired = false;
export function wireLocalTaps() {
  if (wired || !isNative) return; wired = true;
  LocalNotifications.addListener('localNotificationActionPerformed', (a) => window.dispatchEvent(new CustomEvent('pp:push-open', { detail: { data: a.notification?.extra || {} } }))).catch?.(() => {});
}

export async function systemNotify({ id, title, body, extra }) {
  if (!isNative) return false;
  if ((await localPermission()) !== 'granted') return false;
  try {
    await ensureChannel();
    await LocalNotifications.schedule({ notifications: [{ id: Number(id) % 2147483000 || Date.now() % 2147483000, title, body, channelId: 'plumbpro_alerts', smallIcon: 'ic_stat_plumbpro', extra: extra || {} }] });
    return true;
  } catch { return false; }
}

// One call from the watcher: sound + haptic + (hidden app) system notification.
export async function alertUser({ id, title, body, hidden, urgent, quiet }) {
  if (hidden) { await systemNotify({ id, title, body }); return; }
  if (!quiet) { playChime(urgent ? 'urgent' : 'default'); haptic.success?.(); }
}
