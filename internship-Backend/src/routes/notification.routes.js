'use strict';

const router = require('express').Router();
const controller = require('../controllers/notification.controller');
const { authenticate } = require('../middleware/authenticate');
const { uuid } = require('../validators/auth.validator');
const validate = require('../middleware/validateRequest');
const { z } = require('zod');

router.use(authenticate);

router.get('/', controller.list);

router.patch(
  '/:id/read',
  validate(z.object({ id: uuid }), 'params'),
  controller.markRead
);

router.patch('/read-all', controller.markAllRead);

module.exports = router;