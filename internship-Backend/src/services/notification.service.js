'use strict';

const { query } = require('../db/pool');
const ApiError = require('../utils/ApiError');

async function listNotifications(userId) {
  const { rows } = await query(
    `SELECT
       id,
       COALESCE(metadata->>'kind', type) AS kind,
       title,
       body,
       created_at,
       (read_at IS NOT NULL) AS read,
       metadata->>'instructorId' AS instructor_id,
       metadata->>'domain' AS domain,
       link,
       actor_id
     FROM notifications
     WHERE recipient_id = $1
     ORDER BY created_at DESC
     LIMIT 100`,
    [userId]
  );

  return rows;
}

async function markNotificationRead(notificationId, userId) {
  const { rows } = await query(
    `UPDATE notifications
     SET read_at = COALESCE(read_at, now())
     WHERE id = $1 AND recipient_id = $2
     RETURNING
       id,
       COALESCE(metadata->>'kind', type) AS kind,
       title,
       body,
       created_at,
       (read_at IS NOT NULL) AS read,
       metadata->>'instructorId' AS instructor_id,
       metadata->>'domain' AS domain,
       link`,
    [notificationId, userId]
  );

  if (!rows[0]) {
    throw new ApiError(404, 'Notification not found', {
      code: 'NOTIFICATION_NOT_FOUND',
    });
  }

  return rows[0];
}

async function markAllNotificationsRead(userId) {
  const result = await query(
    `UPDATE notifications
     SET read_at = now()
     WHERE recipient_id = $1 AND read_at IS NULL`,
    [userId]
  );

  return { updated: result.rowCount };
}

module.exports = {
  listNotifications,
  markNotificationRead,
  markAllNotificationsRead,
};