'use strict';

const { query, withTransaction } = require('../db/pool');
const ApiError = require('../utils/ApiError');

async function participant(userId) {
  const { rows } = await query(
    `SELECT u.id, u.full_name, u.role, u.account_status,
            ia.domain_id AS instructor_domain_id,
            sa.domain_id AS student_domain_id,
            sa.instructor_id AS assigned_instructor_id,
            sa.status AS student_application_status,
            sa.access_status AS student_access_status
       FROM users u
       LEFT JOIN instructor_assignments ia
         ON ia.instructor_id = u.id AND ia.status = 'active'
       LEFT JOIN student_applications sa ON sa.student_id = u.id
      WHERE u.id = $1`,
    [userId]
  );
  return rows[0] || null;
}

async function canMessage(sender, recipient) {
  if (!recipient || recipient.account_status !== 'active') return false;
  if (sender.role === 'manager') return recipient.role === 'instructor';
  if (sender.role === 'instructor') {
    if (recipient.role === 'manager') return true;
    return recipient.role === 'student' &&
      recipient.assigned_instructor_id === sender.id &&
      recipient.student_application_status === 'selected' &&
      recipient.student_access_status === 'active';
  }
  if (sender.role === 'student') {
    return recipient.role === 'instructor' &&
      sender.assigned_instructor_id === recipient.id &&
      sender.student_application_status === 'selected' &&
      sender.student_access_status === 'active';
  }
  return false;
}

function otherName(row) {
  return row.other_full_name;
}

async function listThreads(userId) {
  const user = await participant(userId);
  if (!user) throw new ApiError(404, 'User not found');
  const { rows } = await query(
    `WITH visible AS (
       SELECT DISTINCT ON (
         CASE WHEN m.sender_id = $1 THEN m.recipient_id ELSE m.sender_id END
       )
         CASE WHEN m.sender_id = $1 THEN m.recipient_id ELSE m.sender_id END AS other_id,
         m.id, m.body, m.created_at, m.sender_id,
         (m.recipient_id = $1 AND m.read_at IS NULL) AS unread
       FROM messages m
       JOIN users other
         ON other.id = CASE WHEN m.sender_id = $1 THEN m.recipient_id ELSE m.sender_id END
      WHERE (m.sender_id = $1 OR m.recipient_id = $1)
        AND other.account_status = 'active'
      ORDER BY CASE WHEN m.sender_id = $1 THEN m.recipient_id ELSE m.sender_id END,
               m.created_at DESC
     )
     SELECT v.other_id, u.full_name AS other_full_name, u.role AS other_role, u.avatar_storage_key,
            v.body, v.created_at, v.sender_id, v.unread,
            (SELECT count(*)::int FROM messages unread
              WHERE unread.sender_id = v.other_id
                AND unread.recipient_id = $1
                AND unread.read_at IS NULL) AS unread_count
       FROM visible v
       JOIN users u ON u.id = v.other_id
      ORDER BY v.created_at DESC`,
    [userId]
  );
  const result = [];
  for (const row of rows) {
    const recipient = await participant(row.other_id);
    if (await canMessage(user, recipient) || await canMessage(recipient, user)) {
      result.push({
        otherId: row.other_id,
        otherName: otherName(row),
        otherRole: row.other_role,
        avatarUrl: row.avatar_storage_key ? `/api/auth/avatar/${row.other_id}?v=${encodeURIComponent(row.avatar_storage_key)}` : null,
        lastMessage: { text: row.body, timestamp: row.created_at, fromSelf: row.sender_id === userId },
        unreadCount: row.unread_count,
      });
    }
  }
  return result;
}

async function getMessages(userId, otherId) {
  const user = await participant(userId);
  const other = await participant(otherId);
  const managerInstructorPair =
    user?.account_status === 'active' &&
    other?.account_status === 'active' &&
    ((user.role === 'manager' && other.role === 'instructor') ||
      (user.role === 'instructor' && other.role === 'manager'));
  if (!user || !other || (!managerInstructorPair && !(await canMessage(user, other) || await canMessage(other, user)))) {
    throw new ApiError(403, 'You are not allowed to message this user');
  }
  const result = await withTransaction(async (client) => {
    const { rows } = await client.query(
      `UPDATE messages SET read_at = now()
        WHERE sender_id = $1 AND recipient_id = $2 AND read_at IS NULL`,
      [otherId, userId]
    );
    void rows;
    const messages = await client.query(
      `SELECT id, sender_id, recipient_id, body, kind, created_at, read_at
         FROM messages
        WHERE (sender_id = $1 AND recipient_id = $2)
           OR (sender_id = $2 AND recipient_id = $1)
        ORDER BY created_at ASC`,
      [userId, otherId]
    );
    return messages.rows;
  });
  return {
    other: { id: other.id, name: other.full_name, role: other.role, status: other.account_status },
    messages: result,
  };
}

async function sendMessage(senderId, recipientId, body, kind = 'normal') {
  const sender = await participant(senderId);
  const recipient = await participant(recipientId);
  if (!sender || !recipient || !(await canMessage(sender, recipient))) {
    throw new ApiError(403, 'You are not allowed to message this user');
  }
  return withTransaction(async (client) => {
    const message = await client.query(
      `INSERT INTO messages (sender_id, recipient_id, body, kind)
       VALUES ($1, $2, $3, $4)
       RETURNING id, sender_id, recipient_id, body, kind, created_at, read_at`,
      [senderId, recipientId, body, kind]
    );
    await client.query(
      `INSERT INTO notifications
         (recipient_id, actor_id, type, title, body, metadata)
       VALUES ($1, $2, 'message', $3, $4, $5)`,
      [
        recipientId,
        senderId,
        `New message from ${sender.full_name}`,
        body.length > 60 ? `${body.slice(0, 57)}…` : body,
        JSON.stringify({ kind: 'message', chatFromId: senderId, chatToId: recipientId }),
      ]
    );
    return message.rows[0];
  });
}

module.exports = { listThreads, getMessages, sendMessage };
