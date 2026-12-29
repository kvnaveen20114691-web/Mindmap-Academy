const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const AppError = require('../utils/AppError');

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
]);

const ALLOWED_EXTENSIONS = new Set(['.pdf', '.png', '.jpg', '.jpeg', '.webp']);

const getUploadDir = () => {
  const relDir = process.env.UPLOAD_DIR || 'src/uploads';
  return path.resolve(__dirname, '../..', relDir);
};

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = getUploadDir();
    fs.mkdirSync(uploadDir, { recursive: true });
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    // Generate a safe UUID filename to prevent collisions and path traversal
    const ext = path.extname(file.originalname || '').toLowerCase();
    const safeExt = ALLOWED_EXTENSIONS.has(ext) ? ext : '';
    cb(null, `${crypto.randomUUID()}${safeExt}`);
  },
});

const fileFilter = (req, file, cb) => {
  const ext = path.extname(file.originalname || '').toLowerCase();
  if (!ALLOWED_MIME_TYPES.has(file.mimetype) || !ALLOWED_EXTENSIONS.has(ext)) {
    return cb(
      new AppError('Invalid file type. Only PDF, PNG, JPG, and WEBP files are allowed.', 422),
      false
    );
  }
  return cb(null, true);
};

const maxFileSizeBytes = (Number(process.env.MAX_FILE_SIZE_MB) || 10) * 1024 * 1024;

const uploader = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: maxFileSizeBytes,
  },
});

/**
 * Wraps multer's single-file middleware to forward clean AppErrors to errorMiddleware.
 */
const uploadSingleResource = (req, res, next) => {
  uploader.single('file')(req, res, (err) => {
    if (!err) return next();

    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return next(
          new AppError(
            `File too large. Maximum allowed size is ${Number(process.env.MAX_FILE_SIZE_MB) || 10} MB.`,
            400
          )
        );
      }
      return next(new AppError(`File upload error: ${err.message}`, 400));
    }

    return next(err);
  });
};

module.exports = {
  uploadSingleResource,
  getUploadDir,
};
