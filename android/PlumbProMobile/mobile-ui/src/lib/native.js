import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { StatusBar, Style } from '@capacitor/status-bar';
import { SplashScreen } from '@capacitor/splash-screen';
import { Geolocation } from '@capacitor/geolocation';
import { Keyboard } from '@capacitor/keyboard';

export const isNative = Capacitor.isNativePlatform();

const safe = (fn) => { try { const r = fn(); if (r && r.catch) r.catch(() => {}); } catch { /* not available on web */ } };

export const haptic = {
  tap: () => safe(() => Haptics.impact({ style: ImpactStyle.Light })),
  press: () => safe(() => Haptics.impact({ style: ImpactStyle.Medium })),
  select: () => safe(() => Haptics.selectionStart().then(() => Haptics.selectionEnd())),
  success: () => safe(() => Haptics.notification({ type: NotificationType.Success })),
  warn: () => safe(() => Haptics.notification({ type: NotificationType.Warning })),
  error: () => safe(() => Haptics.notification({ type: NotificationType.Error })),
};

export function setStatusBar(isDark) {
  if (!isNative) return;
  safe(() => StatusBar.setStyle({ style: isDark ? Style.Dark : Style.Light }));
  safe(() => StatusBar.setBackgroundColor({ color: isDark ? '#07130f' : '#f4f7f6' }));
}
export const hideSplash = () => safe(() => SplashScreen.hide({ fadeOutDuration: 250 }));

// handler returns true if it consumed the back press
export function onBackButton(handler) {
  if (!isNative) return () => {};
  let remove = () => {};
  CapApp.addListener('backButton', () => { if (!handler()) CapApp.exitApp(); }).then((h) => { remove = () => h.remove(); }).catch(() => {});
  return () => remove();
}

// ---- Location -------------------------------------------------------------
export class LocationError extends Error { constructor(code, message) { super(message); this.code = code; } }

const locMsg = (e) => {
  const m = String(e?.message || '').toLowerCase();
  if (e?.code === 1 || m.includes('denied') || m.includes('permission')) return 'Location permission is off. Turn it on in Settings > Apps > PlumbPro > Permissions.';
  if (e?.code === 2 || m.includes('unavailable')) return 'Your phone could not work out where you are. Turn on GPS and try again.';
  if (e?.code === 3 || m.includes('timeout')) return 'Finding your location took too long. Move near a window and try again.';
  return 'Could not get your location.';
};

// Watches for a better fix instead of trusting the first (often coarse) reading.
export async function getBestPosition({ goodAccuracy = 60, timeoutMs = 12000, onProgress } = {}) {
  if (isNative) {
    try {
      const perm = await Geolocation.requestPermissions();
      if (perm.location === 'denied' && perm.coarseLocation === 'denied') throw new LocationError(1, locMsg({ code: 1 }));
    } catch (e) { if (e instanceof LocationError) throw e; }
  }
  return new Promise((resolve, reject) => {
    let best = null; let done = false; let watchId = null; let lastErr = null;
    const result = (p) => ({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: Math.round(p.coords.accuracy || 0) });
    const finish = (fn) => {
      if (done) return; done = true; clearTimeout(timer);
      if (watchId !== null) Geolocation.clearWatch({ id: watchId }).catch(() => {});
      fn();
    };
    const timer = setTimeout(async () => {
      if (best) return finish(() => resolve(result(best)));
      if (lastErr && (lastErr.code === 1 || /denied/i.test(lastErr.message || ''))) return finish(() => reject(new LocationError(1, locMsg(lastErr))));
      try {
        const p = await Geolocation.getCurrentPosition({ enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 });
        finish(() => resolve(result(p)));
      } catch (e) { finish(() => reject(new LocationError(e?.code || 0, locMsg(e)))); }
    }, timeoutMs);
    Geolocation.watchPosition({ enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 0 }, (p, err) => {
      if (err) { lastErr = err; if (err.code === 1 || /denied/i.test(err.message || '')) finish(() => reject(new LocationError(1, locMsg(err)))); return; }
      if (!p || Date.now() - p.timestamp > 60000) return;
      if (!best || p.coords.accuracy < best.coords.accuracy) { best = p; onProgress?.(result(p)); }
      if (best.coords.accuracy <= goodAccuracy) finish(() => resolve(result(best)));
    }).then((id) => { watchId = id; if (done) Geolocation.clearWatch({ id }).catch(() => {}); }).catch((e) => finish(() => reject(new LocationError(e?.code || 0, locMsg(e)))));
  });
}

export async function reverseGeocode(lat, lng) {
  try {
    const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=16&lat=${lat}&lon=${lng}`, { headers: { Accept: 'application/json' } });
    if (!r.ok) return null;
    const a = (await r.json()).address || {};
    const parts = [a.suburb || a.neighbourhood || a.village || a.hamlet, a.city || a.town || a.municipality || a.county, a.state].filter(Boolean);
    const areas = [...new Set(parts)].slice(0, 5);
    return areas.length ? { label: areas.join(', '), areas } : null;
  } catch { return null; }
}

// Keeps the UI above the soft keyboard whether or not Android resizes the window itself.
export function watchKeyboard() {
  const root = document.documentElement;
  const baseH = window.innerHeight;
  const set = (h) => root.style.setProperty('--kb', `${h}px`);
  if (isNative) {
    safe(() => Keyboard.addListener('keyboardDidShow', (info) => {
      const h = Math.round(info?.keyboardHeight || 0);
      setTimeout(() => { const resized = window.innerHeight < baseH - h * 0.6; set(resized ? 0 : h); root.classList.add('kb'); scrollFocused(); }, 120);
    }));
    safe(() => Keyboard.addListener('keyboardDidHide', () => { set(0); root.classList.remove('kb'); }));
  } else if (window.visualViewport) {
    const vv = window.visualViewport;
    vv.addEventListener('resize', () => { const h = Math.max(0, Math.round(window.innerHeight - vv.height)); set(h > 120 ? h : 0); root.classList.toggle('kb', h > 120); if (h > 120) scrollFocused(); });
  }
}
function scrollFocused() {
  const el = document.activeElement;
  if (el && /INPUT|TEXTAREA/.test(el.tagName)) setTimeout(() => el.scrollIntoView({ block: 'center', behavior: 'smooth' }), 80);
}

// Asks for location permission once (used by onboarding). Resolves 'granted' | 'denied' | 'unavailable'.
export async function askLocationPermission() {
  try {
    if (isNative) { const r = await Geolocation.requestPermissions(); return r.location === 'granted' || r.coarseLocation === 'granted' ? 'granted' : 'denied'; }
    if (!navigator.geolocation) return 'unavailable';
    return await new Promise((res) => { const t = setTimeout(() => res('denied'), 8000); navigator.geolocation.getCurrentPosition(() => { clearTimeout(t); res('granted'); }, () => { clearTimeout(t); res('denied'); }, { timeout: 7000 }); });
  } catch { return 'unavailable'; }
}

// Foreground position stream for live tracking. Returns a stop() function; onError gets a LocationError.
export function watchPositionStream(onFix, onError) {
  let stopped = false; let id = null;
  const fix = (p) => { if (!stopped && p?.coords) onFix({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: Math.round(p.coords.accuracy || 0), speed: p.coords.speed, heading: p.coords.heading }); };
  const fail = (e) => { if (!stopped) onError?.(new LocationError(e?.code || 0, locMsg(e))); };
  Geolocation.watchPosition({ enableHighAccuracy: true, timeout: 20000, maximumAge: 5000 }, (p, err) => { if (err) fail(err); else fix(p); })
    .then((wid) => { id = wid; if (stopped) Geolocation.clearWatch({ id: wid }).catch(() => {}); }).catch(fail);
  return () => { stopped = true; if (id !== null) Geolocation.clearWatch({ id }).catch(() => {}); };
}
