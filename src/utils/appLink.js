import { apiRequest } from '../api/apiClient';

export const APP_SCHEME = 'plumbpro';
export const APP_PACKAGE = 'com.plumbpro.app';

const ua = () => (typeof navigator !== 'undefined' ? navigator.userAgent || '' : '');
export const isAndroid = () => /Android/i.test(ua());
export const isIOS = () => /iPhone|iPad|iPod/i.test(ua()) || (typeof navigator !== 'undefined' && navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const isMobileWeb = () => isAndroid() || isIOS();
// Chrome/Chromium on Android understands intent: links; Firefox and in-app browsers (Facebook, Instagram...) often do not.
export const supportsIntent = () => isAndroid() && /Chrome\//i.test(ua()) && !/(FBAN|FBAV|Instagram|Line\/|; wv\))/i.test(ua());

export const installedAsPwa = () => typeof window !== 'undefined' && (window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true);

export function formatBytes(n) { if (!n) return ''; const mb = n / 1048576; return `${mb >= 10 ? Math.round(mb) : mb.toFixed(1)} MB`; }
export function formatDate(iso) { if (!iso) return ''; const d = new Date(iso); return Number.isNaN(+d) ? '' : d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }); }

// Always the backend's /download endpoint: it redirects to whatever the newest uploaded APK is at that moment.
export function downloadUrl(apiBase) { return `${apiBase}/app/download`; }

// Intent URL: Chrome opens the app if installed, otherwise goes to the fallback page (our download page).
export function intentUrl(path = '', fallback = `${window.location.origin}/app?missing=1`) {
  return `intent://open${path}#Intent;scheme=${APP_SCHEME};package=${APP_PACKAGE};S.browser_fallback_url=${encodeURIComponent(fallback)};end`;
}

// Tries to open the app and reports whether the page lost focus (a sign that the app opened).
// Resolves 'opened' or 'missing'. Never throws.
export function tryOpenApp(path = '') {
  return new Promise((resolve) => {
    let left = false;
    const mark = () => { if (document.visibilityState === 'hidden') left = true; };
    const onBlur = () => { left = true; };
    document.addEventListener('visibilitychange', mark); window.addEventListener('pagehide', onBlur); window.addEventListener('blur', onBlur);
    const finish = () => { document.removeEventListener('visibilitychange', mark); window.removeEventListener('pagehide', onBlur); window.removeEventListener('blur', onBlur); resolve(left ? 'opened' : 'missing'); };
    try {
      if (supportsIntent()) window.location.href = intentUrl(path);
      else window.location.href = `${APP_SCHEME}://open${path}`;
    } catch { return resolve('missing'); }
    setTimeout(finish, 2200);
  });
}

let memo = null;
export async function fetchLatestApp() {
  if (memo) return memo;
  try {
    const res = await apiRequest('/app/latest');
    const d = (res && res.data) || res || {};
    memo = d.available ? d : { available: false };
  } catch { return { available: false, error: true }; }
  return memo;
}
