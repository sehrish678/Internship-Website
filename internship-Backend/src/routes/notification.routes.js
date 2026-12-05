
'use strict';

const router = require('express').Router();
const { z } = require('zod');

const controller = require('../controllers/notification.controller');
const { authenticate } = require('../middleware/authenticate');
const validate = require('../middleware/validateRequest');

router.use(authenticate);

// Get logged-in user's notifications.
router.get('/', controller.list);

// Mark all notifications as read.
router.patch('/read-all', controller.markAllRead);

// Mark one notification as read.
router.patch(
  '/:id/read',
  validate(z.object({ id: z.string().uuid() }), 'params'),
  controller.markRead
);

module.exports = router;
