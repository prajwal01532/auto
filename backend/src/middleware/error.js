import multer from 'multer';
import { env } from '../config/env.js';

export function notFound(req, res) {
  res.status(404).json({ success: false, message: `Route not found: ${req.method} ${req.originalUrl}` });
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, _req, res, _next) {
  let status = err.status || 500;
  let message = err.message || 'Server error';
  if (err instanceof multer.MulterError) {
    status = 400;
    if (err.code === 'LIMIT_FILE_SIZE') message = `File too large (max ${Math.round(env.maxFileSize / 1048576)} MB)`;
  } else if (err.name === 'CastError') {
    status = 400; message = 'Invalid id';
  } else if (err.name === 'ValidationError') {
    status = 400; message = Object.values(err.errors).map((e) => e.message).join(', ');
  } else if (err.code === 11000) {
    status = 409; message = 'Duplicate entry';
  }
  if (status >= 500) console.error(err);
  res.status(status).json({ success: false, message: status >= 500 && env.nodeEnv === 'production' ? 'Server error' : message, details: err.details });
}
