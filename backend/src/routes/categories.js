const express = require('express');
const router = express.Router();
const path = require('path');
const crypto = require('crypto');
const fs = require('fs');
const multer = require('multer');
const categoryController = require('../controllers/categoryController');
const { authenticateToken, requireAdmin } = require('../middleware/auth');

const uploadDir = path.join(__dirname, '..', '..', 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

function detectImageExtension(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return null;
  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return '.jpg';
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47 &&
    buffer[4] === 0x0d && buffer[5] === 0x0a && buffer[6] === 0x1a && buffer[7] === 0x0a
  ) return '.png';
  // GIF: 47 49 46 38 (37|39) 61
  if (
    buffer[0] === 0x47 && buffer[1] === 0x49 && buffer[2] === 0x46 && buffer[3] === 0x38 &&
    (buffer[4] === 0x37 || buffer[4] === 0x39) && buffer[5] === 0x61
  ) return '.gif';
  // WEBP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) return '.webp';
  return null;
}

const fileFilter = (req, file, cb) => {
  const allowedMimeTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
  const allowedExtensions = ['.jpg', '.jpeg', '.png', '.webp', '.gif'];
  const ext = path.extname(file.originalname || '').toLowerCase();

  if (allowedMimeTypes.includes(file.mimetype) && allowedExtensions.includes(ext)) {
    cb(null, true);
  } else {
    cb(new Error('Invalid file type. Only JPEG, PNG, WEBP, and GIF images are permitted.'), false);
  }
};

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 2 * 1024 * 1024, // 2MB max
    files: 1,
  },
  fileFilter,
});

function verifyAndPersistImage(req, res, next) {
  if (!req.file) return next();
  const detectedExt = detectImageExtension(req.file.buffer);
  if (!detectedExt) {
    return res.status(400).json({ error: 'Uploaded file content is not a valid JPEG, PNG, GIF, or WEBP image.' });
  }
  const safeName = `${Date.now()}-${crypto.randomBytes(16).toString('hex')}${detectedExt}`;
  const fullPath = path.join(uploadDir, safeName);
  fs.writeFileSync(fullPath, req.file.buffer, { flag: 'wx' });
  req.file.filename = safeName;
  req.file.path = fullPath;
  return next();
}

// GET /api/categories - Public
router.get('/', categoryController.getCategories);

// POST /api/categories - Protected admin only with magic-byte verification
router.post(
  '/',
  authenticateToken,
  requireAdmin,
  upload.single('image'),
  verifyAndPersistImage,
  categoryController.createCategory
);

module.exports = router;
