'use strict';
const fs = require('fs');
const path = require('path');
const env = require('../config/env');
const ApiError = require('./ApiError');

function sanitizeFilename(name) {
  const base = path.basename(String(name || 'file')).replace(/[\u0000-\u001f\u007f<>:"/\\|?*]/g, '_').trim();
  return base.slice(0, 200) || 'file';
}

// Storage keys are always relative to STORAGE_DIR. Reject anything that escapes it.
function resolveStoragePath(key) {
  if (!key || typeof key !== 'string') throw new ApiError(404, 'File not found', { code: 'FILE_NOT_FOUND' });
  const root = env.storageRoot.endsWith(path.sep) ? env.storageRoot : env.storageRoot + path.sep;
  const full = path.resolve(env.storageRoot, key);
  if (!full.startsWith(root)) throw new ApiError(400, 'Invalid storage key', { code: 'INVALID_STORAGE_KEY' });
  return full;
}

const removeFile = (filePath) => (filePath ? fs.promises.unlink(filePath).catch(() => {}) : Promise.resolve());

// Deletes an uploaded file again if the work that used it failed.
async function withFileCleanup(file, fn) {
  try {
    return await fn();
  } catch (err) {
    if (file) await removeFile(file.path);
    throw err;
  }
}

// Streams a private file as a download. Never use express.static for storage.
function sendPrivateFile(res, next, { fullPath, filename, mime }) {
  res.setHeader('Cache-Control', 'private, no-store');
  if (mime) res.type(mime);
  res.download(fullPath, filename, (err) => {
    if (err && !res.headersSent) {
      next(err.code === 'ENOENT' ? new ApiError(404, 'File not found', { code: 'FILE_NOT_FOUND' }) : err);
    }
  });
}

module.exports = { sanitizeFilename, resolveStoragePath, removeFile, withFileCleanup, sendPrivateFile };
