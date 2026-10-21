'use strict';
const env = require('../config/env');
const ApiError = require('../utils/ApiError');

// Single place where every error becomes the standard failure response.
// Internal details (stack traces, SQL, constraint names) are logged, never returned.
// eslint-disable-next-line no-unused-vars
module.exports = (err, req, res, next) => {
  if (res.headersSent) return next(err);

  let status = 500;
  let message = 'Internal server error';
  let code = 'INTERNAL_ERROR';
  let errors = [];

  if (err instanceof ApiError) {
    ({ statusCode: status, message, code, errors } = err);
  } else if (err.type === 'entity.parse.failed') {
    status = 400; message = 'Request body is not valid JSON'; code = 'INVALID_JSON';
  } else if (err.type === 'entity.too.large') {
    status = 413; message = 'Request body is too large'; code = 'PAYLOAD_TOO_LARGE';
  } else if (err.name === 'MulterError') {
    if (err.code === 'LIMIT_FILE_SIZE') {
      status = 413; message = 'Uploaded file is too large'; code = 'FILE_TOO_LARGE';
    } else {
      status = 400; message = 'Invalid file upload'; code = 'INVALID_UPLOAD';
      errors = [{ field: err.field || 'file', message: 'Unexpected or invalid file field' }];
    }
  } else if (err.code === '23505') {
    status = 409; message = 'A record with the same unique value already exists'; code = 'DUPLICATE_RECORD';
  } else if (err.code === '23503') {
    status = 409; message = 'The operation conflicts with related records'; code = 'RELATED_RECORD_CONFLICT';
  } else if (err.code === '23514' || err.code === '22P02' || err.code === '22007' || err.code === '22008') {
    status = 422; message = 'One or more values are invalid'; code = 'INVALID_VALUE';
  }

  if (status >= 500 && !env.isTest) console.error(err);

  return res.status(status).json({ success: false, message, code, errors });
};
