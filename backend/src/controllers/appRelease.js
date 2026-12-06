// Public "latest Android app" lookup. The newest GitHub Release that carries an .apk asset is found
// automatically, so a new upload there is what the website offers - no website redeploy needed.
//   GITHUB_REPO   owner/name of the repository that publishes the releases (required for auto-detect)
//   GITHUB_TOKEN  optional, raises the GitHub API rate limit (read-only token is enough)
//   APK_URL       optional fixed fallback link used when GitHub is not configured or unreachable
//   APK_VERSION   optional version label for APK_URL
const TTL_MS = 5 * 60 * 1000;
const STALE_MS = 6 * 60 * 60 * 1000;
let cache = { at: 0, value: null };

const repoOf = () => { const r = String(process.env.GITHUB_REPO || '').trim(); return /^[\w.-]+\/[\w.-]+$/.test(r) ? r : ''; };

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
  return {
    available: true, source: 'github', version: tag.replace(/^v/i, '') || null, tag,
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
    if (!res.ok) throw new Error(`github ${res.status}`);
    const list = await res.json();
    for (const rel of Array.isArray(list) ? list : []) { // newest first; skip drafts and releases without an APK
      if (rel.draft) continue; const apk = pickApk(rel); if (apk) return describe(rel, apk);
    }
    return null;
  } finally { clearTimeout(t); }
}

async function resolveLatest() {
  const now = Date.now();
  if (cache.value && now - cache.at < TTL_MS) return cache.value;
  let value = null; const repo = repoOf();
  if (repo) { try { value = await fromGithub(repo); } catch (e) { if (cache.value && now - cache.at < STALE_MS) return cache.value; } }
  if (!value && /^https:\/\//i.test(process.env.APK_URL || '')) {
    value = { available: true, source: 'static', version: process.env.APK_VERSION || null, tag: null, name: 'PlumbPro', fileName: null, size: null, publishedAt: null, notes: '', directUrl: process.env.APK_URL, releaseUrl: null };
  }
  if (!value) value = { available: false };
  cache = { at: now, value };
  return value;
}

async function latest(req, res) {
  const v = await resolveLatest();
  res.set('Cache-Control', 'public, max-age=60');
  if (!v.available) return res.json({ success: true, data: { available: false } });
  const { directUrl, ...pub } = v; // the browser always goes through /download so the newest file is used
  res.json({ success: true, data: { ...pub, downloadPath: '/api/app/download' } });
}

async function download(req, res) {
  const v = await resolveLatest();
  res.set('Cache-Control', 'no-store');
  if (!v.available) return res.status(404).json({ success: false, message: 'The app download is not available yet.' });
  res.redirect(302, v.directUrl);
}

module.exports = { latest, download, pickApk, resolveLatest, _reset: () => { cache = { at: 0, value: null }; } };
