jest.mock('../src/config/db', () => ({ pool: { query: jest.fn() } }));
jest.mock('../src/utils/featureSchema', () => ({ ensureLiveTracking: jest.fn().mockResolvedValue() }));
jest.mock('../src/controllers/notifications', () => ({ createNotification: jest.fn().mockResolvedValue() }));
jest.mock('../src/utils/push', () => ({ sendPush: jest.fn().mockResolvedValue() }));
jest.mock('../src/config/policy', () => ({ verifiedSql: () => '' }));

const { pool } = require('../src/config/db');
const live = require('../src/controllers/live');

const mkRes = () => { const r = { code: 200 }; r.status = (c) => { r.code = c; return r; }; r.json = (b) => { r.body = b; return r; }; return r; };
beforeEach(() => pool.query.mockReset());

test('accept: plumber without an offer is refused', async () => {
  pool.query.mockResolvedValueOnce([[]]);
  const res = mkRes(); await live.acceptEmergency({ params: { id: '5' }, user: { id: 9 } }, res, jest.fn());
  expect(res.code).toBe(403);
});

test('accept: first plumber wins, second gets "taken"', async () => {
  pool.query
    .mockResolvedValueOnce([[{ id: 1 }]]).mockResolvedValueOnce([[{ available: 1 }]]).mockResolvedValueOnce([{ affectedRows: 0 }]);
  const res = mkRes(); await live.acceptEmergency({ params: { id: '5' }, user: { id: 9 } }, res, jest.fn());
  expect(res.code).toBe(409); expect(res.body.taken).toBe(true);
});

test('tracking: ETA is computed from the plumber position and the booking destination', async () => {
  pool.query
    .mockResolvedValueOnce([[{ id: 5, status: 'on_the_way', customer_id: 2, plumber_id: 9, address: 'x', latitude: 27.7061, longitude: 85.3146, is_emergency: 0, plumber_name: 'Ram' }]])
    .mockResolvedValueOnce([[{ latitude: 27.6727, longitude: 85.3250, accuracy_m: 10, speed_mps: null, heading: null, age_s: 5 }]]);
  const res = mkRes(); await live.getTracking({ params: { id: '5' }, user: { id: 2, role: 'customer' } }, res, jest.fn());
  expect(res.body.active).toBe(true); expect(res.body.eta_min).toBeGreaterThan(0); expect(res.body.plumber.stale).toBe(false);
});

test('tracking: another customer cannot read it', async () => {
  pool.query.mockResolvedValueOnce([[{ id: 5, status: 'on_the_way', customer_id: 2, plumber_id: 9 }]]);
  const res = mkRes(); await live.getTracking({ params: { id: '5' }, user: { id: 77, role: 'customer' } }, res, jest.fn());
  expect(res.code).toBe(404);
});

test('location: refused unless on the way', async () => {
  pool.query.mockResolvedValueOnce([[{ id: 5, status: 'confirmed' }]]);
  const res = mkRes(); await live.postLocation({ params: { id: '5' }, user: { id: 9 }, body: { lat: 27.7, lng: 85.3 } }, res, jest.fn());
  expect(res.code).toBe(409);
});
