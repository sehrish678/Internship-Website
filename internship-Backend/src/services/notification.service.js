
'use strict';

const { query } = require('../db/pool');
const ApiError = require('../utils/ApiError');

async function listNotifications(userId) {
  const { rows } = await query(
    `SELECT
       n.id,
       n.type,
       COALESCE(n.metadata->>'kind', n.type) AS kind,
       n.title,
       n.body,
       n.link,
       n.metadata,
       n.created_at,
       (n.read_at IS NOT NULL) AS read,
       CASE
  WHEN n.metadata->>'kind' LIKE 'instructor-%'
    THEN n.metadata->>'applicantId'
  ELSE NULL
END AS instructor_id,

CASE
  WHEN n.metadata->>'kind' LIKE 'student-%'
    THEN n.metadata->>'applicantId'
  ELSE NULL
END AS student_id,
       n.metadata->>'domain' AS domain,
       n.actor_id
     FROM notifications n
     WHERE n.recipient_id = $1
     ORDER BY n.created_at DESC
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
     RETURNING id, read_at`,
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
  const { rowCount } = await query(
    `UPDATE notifications
     SET read_at = now()
     WHERE recipient_id = $1 AND read_at IS NULL`,
    [userId]
  );

  return { updatedCount: rowCount };
}

module.exports = {
  listNotifications,
  markNotificationRead,
  markAllNotificationsRead,
};
