// Pure decision logic for over-the-air updates (no Capacitor imports, so it can be tested anywhere).
// manifest: { schema, bundle?: { version, url, sha256, nativeCode, published, mandatory, notes[] },
//             apk?: { versionName, versionCode, url, notes[] } }
// running : { version, builtIso, nativeCode }      what this JS bundle is
// device  : { nativeCode }                          the installed APK (versionCode)

const t = (iso) => { const n = Date.parse(iso || ''); return Number.isFinite(n) ? n : 0; };

export function decide(manifest, running, device) {
  if (!manifest || manifest.schema !== 1) return { action: 'none', reason: 'bad-manifest' };
  const out = { action: 'none', reason: 'up-to-date', apk: null };

  // A newer APK is announced separately: web bundles cannot add native plugins or permissions.
  const apk = manifest.apk;
  if (apk && Number(apk.versionCode) > Number(device.nativeCode || 0) && /^https:\/\//i.test(apk.url || '')) out.apk = { versionName: apk.versionName, versionCode: Number(apk.versionCode), url: apk.url, notes: apk.notes || [] };

  const b = manifest.bundle;
  if (!b || !b.version || !/^https:\/\//i.test(b.url || '') || !/^[0-9a-f]{64}$/i.test(b.sha256 || '')) return out;
  if (b.version === running.version) return out;
  if (t(b.published) <= t(running.builtIso)) return out;                     // never go back to an older bundle (e.g. after installing a newer APK)
  if (Number(b.nativeCode || 0) > Number(device.nativeCode || 0)) return { ...out, action: 'needs-apk', reason: 'bundle-needs-newer-apk', bundle: b };
  return { ...out, action: 'download', reason: 'newer-bundle', bundle: b };
}

export const COOLDOWN_MS = 6 * 3600 * 1000;
export const shouldCheck = (lastCheck, now, force) => !!force || !lastCheck || now - lastCheck > COOLDOWN_MS;
