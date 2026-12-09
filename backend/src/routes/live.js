const express = require('express');
const rateLimit = require('express-rate-limit');
const { authenticate, authorize } = require('../middleware/auth');
const live = require('../controllers/live');

const router = express.Router();
const emergencyLimiter = rateLimit({ windowMs: 60 * 60 * 1000, limit: 6, standardHeaders: true, legacyHeaders: false, message: { message: 'Too many emergency requests. Please call support.' } });
const trackLimiter = rateLimit({ windowMs: 60 * 1000, limit: 90, standardHeaders: true, legacyHeaders: false, message: { message: 'Too many updates. Please slow down.' } });

router.post('/emergency', authenticate, authorize('customer'), emergencyLimiter, live.createEmergency);
router.get('/emergency/open', authenticate, authorize('plumber'), live.openEmergencies);
router.post('/emergency/:id/accept', authenticate, authorize('plumber'), live.acceptEmergency);
router.post('/:id/location', authenticate, authorize('plumber'), trackLimiter, live.postLocation);
router.get('/:id/tracking', authenticate, trackLimiter, live.getTracking);

module.exports = router;
