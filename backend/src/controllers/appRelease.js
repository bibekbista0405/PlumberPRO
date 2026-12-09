// Public "latest Android app" lookup. The newest GitHub Release that carries an .apk asset is found
// automatically, so a new upload there is what the website offers - no website redeploy needed.
//   GITHUB_REPO   owner/name of the repository that publishes the releases (required for auto-detect)
//   GITHUB_TOKEN  optional, raises the GitHub API rate limit (read-only token is enough)
//   APK_URL       optional fixed fallback link used when GitHub is not configured or unreachable
//   APK_VERSION   optional version label for APK_URL
const TTL_MS = 5 * 60 * 1000;
const STALE_MS = 6 * 60 * 60 * 1000;
let cache = { at: 0, value: null };
let lastReason = 'no_repo';

const repoOf = () => { const r = String(process.env.GITHUB_REPO || '').trim(); return /^[\w.-]+\/[\w.-]+$/.test(r) ? r : ''; };

// Pure: "v1.6.0", "1.6", "PlumbPro v1.6.0.apk" -> [1,6,0]; unknown -> null
function parseVersion(text) {
  const m = String(text || '').match(/(\d+)\.(\d+)(?:\.(\d+))?/);
  return m ? [Number(m[1]), Number(m[2]), Number(m[3] || 0)] : null;
}
function compareVersions(a, b) {
  const x = parseVersion(a), y = parseVersion(b);
  if (!x && !y) return 0; if (!x) return -1; if (!y) return 1;
  for (let i = 0; i < 3; i += 1) if (x[i] !== y[i]) return x[i] - y[i];
  return 0;
}

// Pure: choose the APK asset of a release. Prefers names containing "plumbpro", then release builds over debug.
function pickApk(release) {
  const assets = Array.isArray(release && release.assets) ? release.assets : [];
  const apks = assets.filter((a) => a && /\.apk$/i.test(a.name || '') && a.browser_download_url && a.state !== 'starter');
  if (!apks.length) return null;
  const score = (a) => (/plumbpro/i.test(a.name) ? 2 : 0) + (/debug/i.test(a.name) ? -1 : 0);
  return apks.slice().sort((x, y) => score(y) - score(x))[0];
}

function describe(release, apk) {
  const tag = String(release.tag_name || '').trim();
  const v = parseVersion(tag) || parseVersion(release.name) || parseVersion(apk.name);
  return {
    available: true, source: 'github', version: v ? v.join('.') : (tag.replace(/^v/i, '') || null), tag,
    name: release.name || tag, fileName: apk.name, size: Number(apk.size) || null,
    publishedAt: release.published_at || null, notes: String(release.body || '').slice(0, 1200),
    directUrl: apk.browser_download_url, releaseUrl: release.html_url || null,
  };
}

async function fromGithub(repo) {
  const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'plumbpro-site' };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 7000);
  try {
    const res = await fetch(`https://api.github.com/repos/${repo}/releases?per_page=10`, { headers, signal: ctl.signal });
    if (!res.ok) { lastReason = res.status === 404 ? 'repo_not_found_or_private' : res.status === 403 ? 'github_rate_limited' : `github_${res.status}`; throw new Error(`github ${res.status}`); }
    const list = await res.json();
    // Highest version wins (ties: newest first). Drafts and releases without an APK are skipped, so a name like
    // "PlumbPro v1.6.0.apk" (GitHub turns the spaces into dots) and any future "PlumbPro v1.7.0.apk" are found.
    let best = null;
    for (const rel of Array.isArray(list) ? list : []) {
      if (rel.draft) continue; const apk = pickApk(rel); if (!apk) continue;
      const d = describe(rel, apk);
      if (!best || compareVersions(d.version, best.version) > 0) best = d;
    }
    lastReason = best ? 'ok' : 'no_apk_in_recent_releases';
    return best;
  } finally { clearTimeout(t); }
}

async function resolveLatest() {
  const now = Date.now();
  if (cache.value && now - cache.at < TTL_MS) return cache.value;
  let value = null; const repo = repoOf();
  if (!repo) lastReason = 'GITHUB_REPO_not_set';
  if (repo) { try { value = await fromGithub(repo); } catch (e) { if (lastReason === 'ok' || lastReason === 'no_repo') lastReason = 'github_unreachable'; if (cache.value && now - cache.at < STALE_MS) return cache.value; } }
  if (!value && /^https:\/\//i.test(process.env.APK_URL || '')) {
    value = { available: true, source: 'static', version: process.env.APK_VERSION || null, tag: null, name: 'PlumbPro', fileName: null, size: null, publishedAt: null, notes: '', directUrl: process.env.APK_URL, releaseUrl: null };
  }
  if (!value) value = { available: false, reason: lastReason, repo: repo || null };
  cache = { at: now, value };
  return value;
}

async function latest(req, res) {
  const v = await resolveLatest();
  res.set('Cache-Control', 'public, max-age=60');
  if (!v.available) return res.json({ success: true, data: { available: false, reason: v.reason, repo: v.repo } });
  const { directUrl, ...pub } = v; // the browser always goes through /download so the newest file is used
  res.json({ success: true, data: { ...pub, downloadPath: '/api/app/download' } });
}

const BOT_UA = /bot|crawl|spider|preview|facebookexternalhit|slack|whatsapp|telegram|discord|curl|wget|python-requests|headless/i;
const SOURCES = new Set(['site', 'banner', 'qr', 'app']);

// Counts one real download request (not link-preview bots) in analytics_events. Best effort: the
// redirect never waits more than a moment for it and never fails because of it.
async function countDownload(req, version) {
  const ua = String(req.get('user-agent') || '');
  if (BOT_UA.test(ua)) return;
  const src = SOURCES.has(String(req.query.src || '')) ? String(req.query.src) : 'direct';
  const meta = JSON.stringify({ version: version || null, src, android: /android/i.test(ua), mobile: /mobile|android|iphone/i.test(ua) });
  try {
    const { pool } = require('../config/db');
    await Promise.race([
      pool.query('INSERT INTO analytics_events (event_name, user_id, metadata) VALUES (?, ?, ?)', ['app_download', null, meta]),
      new Promise((r) => setTimeout(r, 1200)),
    ]);
  } catch { /* analytics must never block a download */ }
}

async function download(req, res) {
  const v = await resolveLatest();
  res.set('Cache-Control', 'no-store');
  if (!v.available) return res.status(404).json({ success: false, message: 'The app download is not available yet.' });
  await countDownload(req, v.version);
  res.redirect(302, v.directUrl);
}

module.exports = { latest, download, countDownload, BOT_UA, pickApk, parseVersion, compareVersions, resolveLatest, _reset: () => { cache = { at: 0, value: null }; } };
