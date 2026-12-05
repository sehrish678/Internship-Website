'use strict';

const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const ApiError = require('../utils/ApiError');
const controller = require('../controllers/newsletter.controller');
const validate = require('../middleware/validateRequest');
const v = require('../validators/newsletter.validator');

const subscribeLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res, next) => next(new ApiError(429, 'Too many subscription attempts. Please try again later.', { code: 'RATE_LIMITED' })),
});

router.post('/', subscribeLimiter, validate(v.subscribe), controller.subscribe);

module.exports = router;
