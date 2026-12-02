const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');
const backendRoot = path.resolve(__dirname, '../..');
require('dotenv').config({ path: path.join(backendRoot, '.env') });

const sslEnabled = String(process.env.PGSSL ?? 'true').toLowerCase() !== 'false';
const rejectUnauthorized = String(process.env.PGSSL_REJECT_UNAUTHORIZED ?? 'true').toLowerCase() !== 'false';
// Resolve the CA relative to the backend package, not Vercel's process.cwd().
// Default to the Aiven CA shipped with this project so production cannot
// silently fall back to Node's public system trust store when the file is missing.
const caPath = path.resolve(
  backendRoot,
  process.env.PGSSL_CA_FILE || './certs/aiven-ca.pem'
);

let ssl = false;
if (sslEnabled) {
  if (rejectUnauthorized) {
    if (!fs.existsSync(caPath)) {
      throw new Error(
        `PostgreSQL SSL CA certificate was not found at ${caPath}. ` +
        'Ensure backend/certs/aiven-ca.pem is committed and deployed, or set PGSSL_CA_FILE to its path.'
      );
    }
    const ca = fs.readFileSync(caPath, 'utf8');
    if (!ca.includes('-----BEGIN CERTIFICATE-----')) {
      throw new Error(`PostgreSQL SSL CA file is not a valid PEM certificate: ${caPath}`);
    }
    console.info(`PostgreSQL SSL CA certificate loaded from ${caPath}`);
    ssl = { rejectUnauthorized: true, ca };
  } else {
    // Explicit opt-out is retained for local diagnostics only. Production
    // should keep PGSSL_REJECT_UNAUTHORIZED=true and provide the Aiven CA.
    ssl = { rejectUnauthorized: false };
  }
}

// Serverless platforms (Vercel) start many short-lived instances, each with its own pool.
// A pool of 10 per instance quickly exhausts a small managed database ("remaining connection
// slots are reserved for roles with the SUPERUSER attribute"), so default to a tiny pool there.
const onServerless = !!(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
const poolMax = Math.max(1, Number(process.env.PGPOOL_MAX || (onServerless ? 1 : 10)));

const pgPool = new Pool({
  host: process.env.PGHOST,
  port: Number(process.env.PGPORT || 5432),
  user: process.env.PGUSER,
  password: process.env.PGPASSWORD,
  database: process.env.PGDATABASE,
  ssl,
  max: poolMax,
  // release idle connections quickly on serverless so frozen instances don't hold slots
  idleTimeoutMillis: Number(process.env.PGIDLE_TIMEOUT_MS || (onServerless ? 5000 : 30000)),
  connectionTimeoutMillis: Number(process.env.PGCONNECT_TIMEOUT_MS || (onServerless ? 8000 : 15000)),
  allowExitOnIdle: onServerless,
  application_name: 'PlumbPro API',
});

// Errors that mean "the database is momentarily unavailable / full", not "your request is wrong".
const TRANSIENT_CODES = new Set(['53300', '53400', '57P01', '57P02', '57P03', '08000', '08001', '08003', '08004', '08006', '08P01', 'ECONNRESET', 'ECONNREFUSED', 'ETIMEDOUT', 'EPIPE', 'ENOTFOUND', 'EAI_AGAIN']);
function isTransientDbError(err) {
  if (!err) return false;
  if (err.transient) return true;
  if (TRANSIENT_CODES.has(err.code)) return true;
  return /remaining connection slots|too many (clients|connections)|timeout exceeded when trying to connect|connection terminated|Connection terminated|server closed the connection|the database system is (starting up|shutting down)|ECONNRESET/i.test(err.message || '');
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Getting a connection is always safe to retry (nothing has been sent yet). Back off with a little jitter.
async function acquire() {
  const attempts = Number(process.env.PGACQUIRE_RETRIES || 4);
  let lastErr;
  for (let i = 0; i < attempts; i++) {
    try { return await pgPool.connect(); }
    catch (err) {
      lastErr = err;
      if (!isTransientDbError(err) || i === attempts - 1) break;
      await sleep(150 * 2 ** i + Math.random() * 120);
    }
  }
  if (isTransientDbError(lastErr)) lastErr.transient = true;
  throw lastErr;
}

function toPostgres(sql, values = []) {
  let index = 0;
  // Project SQL uses mysql2's positional ? placeholders. Convert them in order.
  const text = sql.replace(/\?/g, () => `$${++index}`);
  if (index !== values.length) {
    throw new Error(`SQL placeholder mismatch: expected ${index} values, received ${values.length}.`);
  }
  return { text, values: values.map(value => typeof value === 'boolean' ? (value ? 1 : 0) : value) };
}

function wrapClient(client) {
  return {
    async query(sql, values = []) {
      const statement = toPostgres(sql, values);
      const isInsert = /^\s*INSERT\s/i.test(statement.text);
      // Preserve the existing controller contract (mysql2-style [rows]/[result])
      // while using PostgreSQL underneath. All app tables have an id primary key.
      if (isInsert && !/\bRETURNING\b/i.test(statement.text)) {
        statement.text = `${statement.text.trim().replace(/;$/, '')} RETURNING id`;
      }
      const result = await client.query(statement.text, statement.values);
      if (isInsert) {
        return [{ insertId: result.rows[0]?.id ?? null, affectedRows: result.rowCount }];
      }
      if (/^\s*(UPDATE|DELETE)\s/i.test(statement.text)) {
        return [{ affectedRows: result.rowCount, rowCount: result.rowCount }];
      }
      return [result.rows, result.fields];
    },
    async beginTransaction() { await client.query('BEGIN'); },
    async commit() { await client.query('COMMIT'); },
    async rollback() { await client.query('ROLLBACK'); },
    release() { if (typeof client.release === 'function') client.release(); },
  };
}

const pool = {
  async query(sql, values = []) {
    const client = await acquire();
    try { return await wrapClient(client).query(sql, values); }
    catch (err) { if (isTransientDbError(err)) err.transient = true; throw err; }
    finally { client.release(); }
  },
  async getConnection() { return wrapClient(await acquire()); },
  async end() { await pgPool.end(); },
};

async function testConnection() {
  const result = await pgPool.query('SELECT current_database() AS database, version() AS version');
  return result.rows[0];
}

module.exports = { pool, testConnection, isTransientDbError };
