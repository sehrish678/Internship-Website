'use strict';
const ApiError = require('../utils/ApiError');

module.exports = (req, res, next) =>
  next(new ApiError(404, `Route ${req.method} ${req.originalUrl.split('?')[0]} not found`, { code: 'ROUTE_NOT_FOUND' }));
