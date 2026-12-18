import multer from 'multer';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

const allowed = /^(image\/(jpeg|png|webp|heic)|application\/pdf|audio\/(webm|ogg|mpeg|mp4|wav|x-m4a|aac))$/;

export const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.maxFileSize, files: 8 },
  fileFilter: (_req, file, cb) =>
    allowed.test(file.mimetype) ? cb(null, true) : cb(ApiError.badRequest(`Unsupported file type: ${file.mimetype}`)),
});
