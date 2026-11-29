const express = require('express');
const { getImage } = require('../utils/imageStore');

const router = express.Router();

// Public by design (like the previous /uploads files): the URL contains an
// unguessable token. Must be embeddable from the separately hosted frontend.
router.get('/:token', async (req, res, next) => {
  try {
    const image = await getImage(req.params.token);
    if (!image) return res.status(404).json({ message: 'Image not found.' });
    res.set({
      'Content-Type': image.mime_type,
      'Cache-Control': 'public, max-age=31536000, immutable',
      'Cross-Origin-Resource-Policy': 'cross-origin',
      'X-Content-Type-Options': 'nosniff',
    });
    res.send(image.data);
  } catch (err) { next(err); }
});

module.exports = router;
