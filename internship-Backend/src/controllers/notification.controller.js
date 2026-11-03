'use strict';

const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const service = require('../services/notification.service');

exports.list = asyncHandler(async (req, res) => {
  const notifications = await service.listNotifications(req.user.id);

  return sendSuccess(res, { notifications });
});

exports.markRead = asyncHandler(async (req, res) => {
  const notification = await service.markNotificationRead(
    req.params.id,
    req.user.id
  );

  return sendSuccess(res, { notification }, 'Notification marked as read');
});

exports.markAllRead = asyncHandler(async (req, res) => {
  const result = await service.markAllNotificationsRead(req.user.id);

  return sendSuccess(res, result, 'All notifications marked as read');
});