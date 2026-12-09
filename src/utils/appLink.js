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

const vparts = (t) => { const m = String(t || '').match(/(\d+)\.(\d+)(?:\.(\d+))?/); return m ? [+m[1], +m[2], +m[3] || 0] : null; };
const vcmp = (a, b) => { const x = vparts(a), y = vparts(b); if (!x || !y) return !x && !y ? 0 : !x ? -1 : 1; for (let i = 0; i < 3; i += 1) if (x[i] !== y[i]) return x[i] - y[i]; return 0; };

// Optional safety net: if the backend cannot answer (GITHUB_REPO missing there), the browser may ask GitHub itself
// when REACT_APP_GITHUB_REPO=owner/name is set at build time.
async function fromGithubDirect() {
  const repo = String(process.env.REACT_APP_GITHUB_REPO || '').trim();
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) return null;
  try {
    const res = await fetch(`https://api.github.com/repos/${repo}/releases?per_page=10`, { headers: { Accept: 'application/vnd.github+json' } });
    if (!res.ok) return null;
    let best = null;
    for (const rel of await res.json()) {
      if (rel.draft) continue;
      const apks = (rel.assets || []).filter((a) => /\.apk$/i.test(a.name || '') && a.browser_download_url);
      if (!apks.length) continue;
      const apk = apks.find((a) => /plumbpro/i.test(a.name)) || apks[0];
      const v = vparts(rel.tag_name) || vparts(rel.name) || vparts(apk.name);
      const d = { available: true, source: 'github-direct', version: v ? v.join('.') : null, size: apk.size, publishedAt: rel.published_at, notes: String(rel.body || '').slice(0, 1200), directUrl: apk.browser_download_url };
      if (!best || vcmp(d.version, best.version) > 0) best = d;
    }
    return best;
  } catch { return null; }
}

let memo = null;
export async function fetchLatestApp() {
  if (memo) return memo;
  let d = null;
  try { const res = await apiRequest('/app/latest'); d = (res && res.data) || res || {}; } catch { d = { available: false, error: true }; }
  if (!d.available) {
    if (d.reason) console.warn('[PlumbPro] app download unavailable:', d.reason, d.repo || ''); // eslint-disable-line no-console
    const direct = await fromGithubDirect(); if (direct) d = direct;
  }
  memo = d.available ? d : { available: false, reason: d.reason };
  return memo;
}
