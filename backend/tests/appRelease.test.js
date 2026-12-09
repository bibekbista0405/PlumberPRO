const http = require('http');
const express = require('express');
const ctl = require('../src/controllers/appRelease');
const appRoutes = require('../src/routes/app');

const rel = (tag, assets, extra = {}) => ({ tag_name: tag, name: `PlumbPro ${tag}`, published_at: '2026-12-01T00:00:00Z', html_url: `https://github.com/o/r/releases/tag/${tag}`, body: 'notes', assets, ...extra });
const apk = (name, size = 1000) => ({ name, size, browser_download_url: `https://github.com/o/r/releases/download/x/${name}` });

function call(path) {
  const app = express(); app.use('/api/app', appRoutes);
  return new Promise((resolve) => { const s = app.listen(0, () => {
    http.get({ port: s.address().port, path, headers: {} }, (res) => { let b = ''; res.on('data', (c) => (b += c)); res.on('end', () => { s.close(); resolve({ status: res.statusCode, headers: res.headers, body: b }); }); }); }); });
}

beforeEach(() => { ctl._reset(); delete process.env.GITHUB_REPO; delete process.env.APK_URL; delete process.env.APK_VERSION; });
afterEach(() => { delete global.fetch; });

test('pickApk prefers PlumbPro release builds over debug and other files', () => {
  expect(ctl.pickApk({ assets: [{ name: 'notes.txt', browser_download_url: 'x' }] })).toBeNull();
  expect(ctl.pickApk({ assets: [apk('other.apk'), apk('PlumbPro-debug.apk'), apk('PlumbPro-v1.5.0.apk')] }).name).toBe('PlumbPro-v1.5.0.apk');
});

test('not configured: reports unavailable and download is 404', async () => {
  expect(JSON.parse((await call('/api/app/latest')).body).data.available).toBe(false);
  expect((await call('/api/app/download')).status).toBe(404);
});

test('GitHub configured: newest release with an APK is offered and download redirects to it', async () => {
  process.env.GITHUB_REPO = 'o/r';
  global.fetch = jest.fn(async () => ({ ok: true, json: async () => [rel('v1.6.0', [], {}), rel('v1.5.0', [apk('PlumbPro-v1.5.0.apk', 5000)])] }));
  const r = await call('/api/app/latest'); const d = JSON.parse(r.body).data;
  expect(d.available).toBe(true); expect(d.version).toBe('1.5.0'); expect(d.size).toBe(5000); expect(d.directUrl).toBeUndefined(); expect(d.downloadPath).toBe('/api/app/download');
  const dl = await call('/api/app/download');
  expect(dl.status).toBe(302); expect(dl.headers.location).toMatch(/PlumbPro-v1.5.0.apk$/); expect(dl.headers['cache-control']).toBe('no-store');
});

test('skips drafts; falls back to APK_URL when GitHub fails', async () => {
  process.env.GITHUB_REPO = 'o/r'; process.env.APK_URL = 'https://example.com/app.apk'; process.env.APK_VERSION = '1.0.0';
  global.fetch = jest.fn(async () => { throw new Error('offline'); });
  const d = JSON.parse((await call('/api/app/latest')).body).data;
  expect(d.source).toBe('static'); expect(d.version).toBe('1.0.0');
  ctl._reset(); delete process.env.APK_URL;
  global.fetch = jest.fn(async () => ({ ok: true, json: async () => [rel('v2.0.0', [apk('PlumbPro.apk')], { draft: true }), rel('v1.9.0', [apk('PlumbPro.apk')])] }));
  expect(JSON.parse((await call('/api/app/latest')).body).data.version).toBe('1.9.0');
});

test('highest version wins and GitHub-style dotted file names work', async () => {
  process.env.GITHUB_REPO = 'o/r';
  global.fetch = jest.fn(async () => ({ ok: true, json: async () => [rel('v1.6.0', [apk('PlumbPro.v1.6.0.apk')]), rel('v1.10.0', [apk('PlumbPro.v1.10.0.apk')]), rel('v1.7.0', [apk('PlumbPro.v1.7.0.apk')])] }));
  const d = JSON.parse((await call('/api/app/latest')).body).data;
  expect(d.version).toBe('1.10.0'); expect(ctl.compareVersions('1.10.0', '1.9.9')).toBeGreaterThan(0); expect(ctl.parseVersion('PlumbPro v1.6.0.apk')).toEqual([1, 6, 0]);
});

test('unavailable answer says why', async () => {
  let d = JSON.parse((await call('/api/app/latest')).body).data; expect(d.reason).toBe('GITHUB_REPO_not_set');
  ctl._reset(); process.env.GITHUB_REPO = 'o/r'; global.fetch = jest.fn(async () => ({ ok: false, status: 404 }));
  d = JSON.parse((await call('/api/app/latest')).body).data; expect(d.reason).toBe('repo_not_found_or_private');
});

test('voice note sniffing accepts real audio containers only', () => {
  const m = require('../src/utils/mediaStore');
  expect(m.sniffAudio(Buffer.from('OggS\0\0\0\0\0\0\0\0'))).toBe('audio/ogg');
  expect(m.sniffAudio(Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0, 0, 0, 0, 0, 0, 0, 0]))).toBe('audio/webm');
  expect(m.sniffAudio(Buffer.concat([Buffer.alloc(4), Buffer.from('ftypM4A '), Buffer.alloc(4)]))).toBe('audio/mp4');
  expect(m.sniffAudio(Buffer.from('MZ\x90\x00\x03\x00\x00\x00\x04\x00\x00\x00', 'binary'))).toBeNull();
});
