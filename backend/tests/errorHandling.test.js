const path = require('path');
process.env.PGSSL = 'false';
const { isTransientDbError } = require('../src/config/db');
const { errorHandler } = require('../src/middleware/error');

function run(err) {
  const res = { headers: {}, headersSent: false, set(k, v) { this.headers[k] = v; return this; }, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; } };
  const orig = console.error; console.error = () => {};
  try { errorHandler(err, { method: 'GET', originalUrl: '/x' }, res, () => {}); } finally { console.error = orig; }
  return res;
}

test('connection slot exhaustion is transient and shown as a friendly 503', () => {
  const err = Object.assign(new Error('remaining connection slots are reserved for roles with the SUPERUSER attribute'), { code: '53300' });
  expect(isTransientDbError(err)).toBe(true);
  const res = run(err);
  expect(res.code).toBe(503);
  expect(res.body.retryable).toBe(true);
  expect(JSON.stringify(res.body)).not.toMatch(/SUPERUSER|slots/i);
  expect(res.headers['Retry-After']).toBe('3');
});

test('pool acquire timeout is transient', () => {
  expect(isTransientDbError(new Error('timeout exceeded when trying to connect'))).toBe(true);
});

test('unexpected 500 hides internals', () => {
  const res = run(new Error('relation "bookings" does not exist'));
  expect(res.code).toBe(500);
  expect(res.body.message).not.toMatch(/relation/);
});

test('4xx user messages are kept', () => {
  const res = run(Object.assign(new Error('Selected plumber is invalid.'), { status: 400 }));
  expect(res.code).toBe(400);
  expect(res.body.message).toBe('Selected plumber is invalid.');
});

test('validation SQL errors are not transient', () => {
  expect(isTransientDbError(Object.assign(new Error('duplicate key'), { code: '23505' }))).toBe(false);
});
