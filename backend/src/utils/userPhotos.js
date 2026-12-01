const { pool } = require('../config/db');

// Customers (and admins) keep their profile photo on the users row. The column is created on first
// use so no manual migration is needed (database-migration-v10-user-photo.sql does the same by hand).
let ready = null;
function ensureUserPhotoColumn() {
  if (!ready) {
    ready = pool.query('ALTER TABLE users ADD COLUMN IF NOT EXISTS photo_url VARCHAR(255) DEFAULT NULL')
      .then(() => true)
      .catch((err) => { ready = null; throw err; });
  }
  return ready;
}

module.exports = { ensureUserPhotoColumn };
