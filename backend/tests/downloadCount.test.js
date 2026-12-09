jest.mock('../src/config/db', () => ({ pool: { query: jest.fn().mockResolvedValue([{}]) } }));
const { pool } = require('../src/config/db');
const { countDownload, BOT_UA } = require('../src/controllers/appRelease');
const req = (ua, src) => ({ get: () => ua, query: src ? { src } : {} });
beforeEach(() => pool.query.mockClear());
test('real Android browser is counted with version and source', async () => {
  await countDownload(req('Mozilla/5.0 (Linux; Android 14) Chrome/120 Mobile', 'site'), '1.6.0');
  expect(pool.query).toHaveBeenCalledTimes(1);
  const [sql, params] = pool.query.mock.calls[0]; expect(sql).toMatch(/analytics_events/); expect(params[0]).toBe('app_download');
  expect(JSON.parse(params[2])).toMatchObject({ version: '1.6.0', src: 'site', android: true });
});
test('link-preview and script clients are not counted', async () => {
  for (const ua of ['WhatsApp/2.23', 'facebookexternalhit/1.1', 'Slackbot-LinkExpanding', 'curl/8.0', 'Googlebot/2.1']) { await countDownload(req(ua), '1.6.0'); expect(BOT_UA.test(ua)).toBe(true); }
  expect(pool.query).not.toHaveBeenCalled();
});
test('unknown src values are stored as direct, and a failing insert never throws', async () => {
  pool.query.mockRejectedValueOnce(new Error('db down'));
  await expect(countDownload(req('Mozilla/5.0 Android', '<script>'), '1.6.0')).resolves.toBeUndefined();
  expect(JSON.parse(pool.query.mock.calls[0][1][2]).src).toBe('direct');
});
