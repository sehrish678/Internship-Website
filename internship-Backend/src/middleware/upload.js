'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const env = require('../config/env');
const ApiError = require('../utils/ApiError');
const { removeFile, sanitizeFilename } = require('../utils/files');

const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const AVATAR_TYPES = {
  '.png': ['image/png'],
  '.jpg': ['image/jpeg'],
  '.jpeg': ['image/jpeg'],
  '.webp': ['image/webp'],
};

// Explicit allowlists: extension -> accepted MIME types.
const CV_TYPES = { '.pdf': ['application/pdf'], '.doc': ['application/msword'], '.docx': [DOCX] };
const SUBMISSION_TYPES = {
  '.pdf': ['application/pdf'],
  '.docx': [DOCX],
  '.zip': ['application/zip', 'application/x-zip-compressed'],
  '.png': ['image/png'],
  '.jpg': ['image/jpeg'],
  '.jpeg': ['image/jpeg'],
  '.txt': ['text/plain'],
};

// First bytes of each format. The extension and the browser-supplied MIME type are not trusted alone.
const ZIP = [Buffer.from([0x50, 0x4b, 0x03, 0x04]), Buffer.from([0x50, 0x4b, 0x05, 0x06])];
const JPEG = [Buffer.from([0xff, 0xd8, 0xff])];
const WEBP = [Buffer.from('RIFF')];
const SIGNATURES = {
  '.pdf': [Buffer.from('%PDF-')],
  '.docx': ZIP,
  '.zip': ZIP,
  '.doc': [Buffer.from([0xd0, 0xcf, 0x11, 0xe0])],
  '.png': [Buffer.from([0x89, 0x50, 0x4e, 0x47])],
  '.jpg': JPEG,
  '.jpeg': JPEG,
  '.webp': WEBP,
};

function verifyContent() {
  return async (req, res, next) => {
    if (!req.file) return next();
    try {
      const ext = path.extname(req.file.filename).toLowerCase();
      const handle = await fs.promises.open(req.file.path, 'r');
      const buffer = Buffer.alloc(1024);
      const { bytesRead } = await handle.read(buffer, 0, 1024, 0);
      await handle.close();
      const head = buffer.subarray(0, bytesRead);
      const signatures = SIGNATURES[ext];
      const ok = ext === '.webp'
        ? head.subarray(0, 4).equals(Buffer.from('RIFF')) && head.subarray(8, 12).equals(Buffer.from('WEBP'))
        : signatures ? signatures.some((sig) => head.subarray(0, sig.length).equals(sig)) : !head.includes(0); // .txt: no binary bytes
      if (!ok || bytesRead === 0) {
        await removeFile(req.file.path);
        return next(new ApiError(422, 'File content does not match its type', { code: 'INVALID_FILE_CONTENT', errors: [{ field: req.file.fieldname, message: 'The file is corrupt or not the type it claims to be' }] }));
      }
      req.file.safeOriginalName = sanitizeFilename(req.file.originalname); // metadata only, never used as a path
      return next();
    } catch (err) {
      await removeFile(req.file && req.file.path);
      return next(err);
    }
  };
}

function singleUpload({ subdir, field, allowed, maxMb }) {
  const dir = path.join(env.storageRoot, subdir);
  fs.mkdirSync(dir, { recursive: true });
  const upload = multer({
    storage: multer.diskStorage({
      destination: (req, file, cb) => cb(null, dir),
      // Server-generated name. Only the allowlisted extension is reused, so the name can never contain user input.
      filename: (req, file, cb) => cb(null, crypto.randomUUID() + path.extname(file.originalname).toLowerCase()),
    }),
    limits: { fileSize: maxMb * 1024 * 1024, files: 1, fields: 20 },
    fileFilter: (req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      if (!allowed[ext] || !allowed[ext].includes(file.mimetype)) {
        return cb(new ApiError(422, 'Unsupported file type', { code: 'INVALID_FILE_TYPE', errors: [{ field: file.fieldname, message: `Allowed types: ${Object.keys(allowed).join(', ')}` }] }));
      }
      return cb(null, true);
    },
  });
  return [upload.single(field), verifyContent()];
}

const uploadCv = singleUpload({ subdir: 'cvs', field: 'cv', allowed: CV_TYPES, maxMb: env.MAX_CV_MB });
const uploadSubmissionFile = singleUpload({ subdir: 'submissions', field: 'file', allowed: SUBMISSION_TYPES, maxMb: env.MAX_UPLOAD_MB });
const uploadEvidenceFile = singleUpload({ subdir: 'updates', field: 'evidence', allowed: SUBMISSION_TYPES, maxMb: env.MAX_UPLOAD_MB });
const uploadAvatar = singleUpload({ subdir: 'avatars', field: 'avatar', allowed: AVATAR_TYPES, maxMb: 2 });

module.exports = { uploadCv, uploadSubmissionFile, uploadEvidenceFile, uploadAvatar };
