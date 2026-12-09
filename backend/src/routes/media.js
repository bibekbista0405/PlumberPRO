const express = require('express');
const rateLimit = require('express-rate-limit');
const { authenticate } = require('../middleware/auth');
const { photoUpload } = require('../middleware/upload');
const { saveImage } = require('../utils/imageStore');
const media = require('../utils/mediaStore');

const router = express.Router();
const limiter = rateLimit({ windowMs: 10 * 60 * 1000, limit: 60, standardHeaders: true, legacyHeaders: false, message: { message: 'Too many uploads. Please wait a few minutes.' } });

// Streams stored videos with Range support. Public like images: the URL holds an unguessable token.
router.get('/:token', async (req, res, next) => {
  try {
    const r = await media.readRange(req.params.token, req.headers.range);
    if (!r) return res.status(404).json({ message: 'Media not found.' });
    res.set({ 'Accept-Ranges': 'bytes', 'Cache-Control': 'public, max-age=31536000, immutable', 'Cross-Origin-Resource-Policy': 'cross-origin', 'X-Content-Type-Options': 'nosniff' });
    if (r.unsatisfiable) return res.status(416).set('Content-Range', `bytes */${r.size}`).end();
    res.set({ 'Content-Type': r.mime, 'Content-Length': r.data.length });
    if (r.partial) { res.status(206).set('Content-Range', `bytes ${r.start}-${r.end}/${r.size}`); }
    res.end(r.data);
  } catch (err) { next(err); }
});

// Same as POST /image but the picture is sent as raw bytes (no multipart), a second transport the app falls back to.
router.put('/image', authenticate, limiter, express.raw({ type: '*/*', limit: '4mb' }), async (req, res, next) => {
  try {
    if (!Buffer.isBuffer(req.body) || !req.body.length) return res.status(400).json({ message: 'No image was uploaded.' });
    res.status(201).json({ url: await saveImage({ buffer: req.body }, 'chat', req.user.id), type: 'image' });
  } catch (err) { next(err); }
});

router.post('/image', authenticate, limiter, photoUpload.single('photo'), async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ message: 'No image was uploaded.' });
    res.status(201).json({ url: await saveImage(req.file, 'chat', req.user.id), type: 'image' });
  } catch (err) { next(err); }
});

router.post('/audio/init', authenticate, limiter, async (req, res, next) => {
  try { res.status(201).json(await media.initVideo(req.user.id, req.body?.size, 'audio')); } catch (err) { next(err); }
});
router.put('/audio/:token/:index', authenticate, express.raw({ type: '*/*', limit: '4mb' }), async (req, res, next) => {
  try { res.json(await media.putChunk(req.user.id, req.params.token, Number(req.params.index), req.body)); } catch (err) { next(err); }
});
router.post('/audio/:token/complete', authenticate, async (req, res, next) => {
  try { res.json(await media.completeVideo(req.user.id, req.params.token)); } catch (err) { next(err); }
});

router.post('/video/init', authenticate, limiter, async (req, res, next) => {
  try { res.status(201).json(await media.initVideo(req.user.id, req.body?.size)); } catch (err) { next(err); }
});
router.put('/video/:token/:index', authenticate, express.raw({ type: '*/*', limit: '4mb' }), async (req, res, next) => {
  try { res.json(await media.putChunk(req.user.id, req.params.token, Number(req.params.index), req.body)); } catch (err) { next(err); }
});
router.post('/video/:token/complete', authenticate, async (req, res, next) => {
  try { res.json({ ...(await media.completeVideo(req.user.id, req.params.token)), type: 'video' }); } catch (err) { next(err); }
});

module.exports = router;
