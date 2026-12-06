const express = require('express');
const { latest, download } = require('../controllers/appRelease');
const router = express.Router();
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res)).catch(next);
router.get('/latest', wrap(latest));
router.get('/download', wrap(download));
module.exports = router;
