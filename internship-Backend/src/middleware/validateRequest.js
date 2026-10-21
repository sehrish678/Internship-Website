'use strict';
const fs = require('fs');
const ApiError = require('../utils/ApiError');

// Validates and replaces req[source] with the parsed (trimmed, coerced, stripped) value.
module.exports = (schema, source = 'body') => (req, res, next) => {
  const result = schema.safeParse(req[source]);
  if (!result.success) {
    if (req.file) fs.unlink(req.file.path, () => {}); // do not keep an upload for a rejected request
    return next(
      new ApiError(422, 'Validation failed', {
        code: 'VALIDATION_ERROR',
        errors: result.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message })),
      })
    );
  }
  req[source] = result.data;
  return next();
};
