
'use strict';

const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const notificationService = require('../services/notification.service');

const list = asyncHandler(async (req, res) => {
  const notifications = await notificationService.listNotifications(req.user.id);

  return sendSuccess(
    res,
    { notifications },
    'Notifications retrieved successfully'
  );
});

const markRead = asyncHandler(async (req, res) => {
  const result = await notificationService.markNotificationRead(
    req.params.id,
    req.user.id
  );

  return sendSuccess(res, result, 'Notification marked as read');
});

const markAllRead = asyncHandler(async (req, res) => {
  const result = await notificationService.markAllNotificationsRead(
    req.user.id
  );

  return sendSuccess(res, result, 'All notifications marked as read');
});

module.exports = {
  list,
  markRead,
  markAllRead,
};
