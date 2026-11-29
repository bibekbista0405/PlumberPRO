const multer = require('multer');
const path = require('path');
const fs = require('fs');
const os = require('os');

// Vercel's deployed application directory is not a writable persistent disk.
// Use its writable temporary directory for request-time uploads. For local
// deployments, keep uploads inside backend/uploads as before.
const uploadRoot = process.env.VERCEL
  ? path.join(os.tmpdir(), 'plumberpro-uploads')
  : path.resolve(__dirname, '../../uploads');

const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

// Files are kept in memory and written to PostgreSQL by utils/imageStore, so
// uploads survive serverless deployments. The browser resizes photos before
// upload; the 4MB cap stays under Vercel's ~4.5MB request body limit.
function makeUploader() {
  return multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 4 * 1024 * 1024, files: 1 },
    fileFilter: (req, file, cb) => {
      if (!ALLOWED_TYPES.has(file.mimetype)) return cb(new Error('Only JPG, PNG, or WEBP images are allowed.'));
      cb(null, true);
    },
  });
}

const plumberPhotos = makeUploader();
const bookingPhotos = makeUploader();

module.exports = {
  uploadRoot,
  photoUpload: plumberPhotos,
  bookingPhotoUpload: bookingPhotos,
};
