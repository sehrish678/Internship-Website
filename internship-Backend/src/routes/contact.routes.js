'use strict';

const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const ApiError = require('../utils/ApiError');
const controller = require('../controllers/contact.controller');
const validate = require('../middleware/validateRequest');
const v = require('../validators/contact.validator');

const submitLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res, next) => next(new ApiError(429, 'Too many contact requests. Please try again later.', { code: 'RATE_LIMITED' })),
});

router.post('/', submitLimiter, validate(v.submit), controller.submit);

module.exports = router;
