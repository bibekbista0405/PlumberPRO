const { pool } = require('../config/db');
const { sanitizeFields } = require('../utils/sanitize');
const { saveImage, deleteByUrl } = require('../utils/imageStore');
const { ensureServiceImages } = require('../utils/featureSchema');

async function listServices(req, res, next) {
  try {
    const [rows] = await pool.query('SELECT * FROM services WHERE status = ? ORDER BY name', ['active']);
    res.json({ services: rows });
  } catch (err) { next(err); }
}

async function listAllServices(req, res, next) {
  try { const [rows] = await pool.query('SELECT * FROM services ORDER BY created_at DESC'); res.json({ services: rows }); } catch (err) { next(err); }
}

async function createService(req, res, next) {
  try {
    const clean = sanitizeFields(req.body, ['name', 'description']);
    const { name, description = '', price = 0, is_negotiable = false, icon = '🔧' } = clean;
    if (!name) return res.status(400).json({ message: 'Service name is required.' });
    const [result] = await pool.query(
      'INSERT INTO services (name, description, price, is_negotiable, icon, status) VALUES (?, ?, ?, ?, ?, ?)',
      [name.trim(), description.trim(), is_negotiable ? 0 : (Number(price) || 0), is_negotiable ? 1 : 0, icon, 'active']
    );
    const [rows] = await pool.query('SELECT * FROM services WHERE id = ?', [result.insertId]);
    res.status(201).json({ service: rows[0] });
  } catch (err) { next(err); }
}

async function updateService(req, res, next) {
  try {
    const clean = sanitizeFields(req.body, ['name', 'description']);
    const { name, description = '', price = 0, is_negotiable = false, icon = '🔧', status = 'active' } = clean;
    await pool.query(
      'UPDATE services SET name = ?, description = ?, price = ?, is_negotiable = ?, icon = ?, status = ? WHERE id = ?',
      [name, description, is_negotiable ? 0 : (Number(price) || 0), is_negotiable ? 1 : 0, icon, status, req.params.id]
    );
    const [rows] = await pool.query('SELECT * FROM services WHERE id = ?', [req.params.id]);
    if (!rows.length) return res.status(404).json({ message: 'Service not found.' });
    res.json({ service: rows[0] });
  } catch (err) { next(err); }
}

async function deleteService(req, res, next) {
  try { await pool.query('UPDATE services SET status = ? WHERE id = ?', ['inactive', req.params.id]); res.json({ message: 'Service disabled.' }); } catch (err) { next(err); }
}

// Admin-uploaded artwork for a service. The websites and the app fall back to bundled
// illustrations when image_url is empty, so this is optional.
async function uploadServiceImage(req, res, next) {
  try {
    if (!req.file) return res.status(400).json({ message: 'Choose an image to upload.' });
    await ensureServiceImages();
    const [found] = await pool.query('SELECT id, image_url FROM services WHERE id = ?', [req.params.id]);
    if (!found.length) return res.status(404).json({ message: 'Service not found.' });
    const url = await saveImage(req.file, 'service', Number(req.params.id));
    await pool.query('UPDATE services SET image_url = ? WHERE id = ?', [url, req.params.id]);
    await deleteByUrl(found[0].image_url);
    const [rows] = await pool.query('SELECT * FROM services WHERE id = ?', [req.params.id]);
    res.json({ service: rows[0] });
  } catch (err) { next(err); }
}

async function removeServiceImage(req, res, next) {
  try {
    await ensureServiceImages();
    const [found] = await pool.query('SELECT id, image_url FROM services WHERE id = ?', [req.params.id]);
    if (!found.length) return res.status(404).json({ message: 'Service not found.' });
    await pool.query('UPDATE services SET image_url = NULL WHERE id = ?', [req.params.id]);
    await deleteByUrl(found[0].image_url);
    const [rows] = await pool.query('SELECT * FROM services WHERE id = ?', [req.params.id]);
    res.json({ service: rows[0] });
  } catch (err) { next(err); }
}

module.exports = { listServices, listAllServices, createService, updateService, deleteService, uploadServiceImage, removeServiceImage };
