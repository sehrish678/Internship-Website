'use strict';
const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const env = require('../config/env');
const ApiError = require('../utils/ApiError');
const ctrl = require('../controllers/auth.controller');
const { authenticate } = require('../middleware/authenticate');
const validate = require('../middleware/validateRequest');
const { uploadCv, uploadAvatar } = require('../middleware/upload');
const v = require('../validators/auth.validator');

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.AUTH_RATE_LIMIT_MAX,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res, next) => next(new ApiError(429, 'Too many attempts. Please try again later.', { code: 'RATE_LIMITED' })),
});

router.post('/register/student', authLimiter, validate(v.registerStudent), ctrl.registerStudent);
router.post('/register/instructor', authLimiter, ...uploadCv, validate(v.registerInstructor), ctrl.registerInstructor);
router.post('/login', authLimiter, validate(v.login), ctrl.login);
router.post('/logout', ctrl.logout);
router.get('/me', authenticate, ctrl.me);
router.patch('/profile', authenticate, ctrl.updateProfile);
router.patch('/password', authenticate, ctrl.changePassword);
router.patch('/avatar', authenticate, ...uploadAvatar, ctrl.uploadAvatar);
router.get('/avatar/:id', authenticate, ctrl.avatar);

module.exports = router;
