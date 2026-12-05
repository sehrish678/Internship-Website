'use strict';
const { query, withTransaction } = require('../db/pool');
const ApiError = require('../utils/ApiError');
const { toPage, offsetOf, likePattern } = require('../utils/pagination');
const { writeAudit } = require('../utils/audit');
const { monthBounds } = require('../utils/dates');
const attendanceService = require('./attendance.service');
const taskService = require('./task.service');
const reportService = require('./report.service');
const studentProjectTaskService = require('./studentProjectTask.service');
const leaveService = require('./leave.service');

async function insertNotification(client, {
  recipientId,
  actorId,
  type,
  kind,
  title,
  body,
  metadata = {},
  sourceKey = null,
}) {
  await client.query(
    `INSERT INTO notifications
       (recipient_id, actor_id, type, title, body, metadata, source_key)
     VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7)
     ON CONFLICT (recipient_id, source_key)
       WHERE source_key IS NOT NULL
     DO NOTHING`,
    [
      recipientId,
      actorId || null,
      type,
      title,
      body,
      JSON.stringify({ ...metadata, kind }),
      sourceKey,
    ]
  );
}
// What an instructor may see ($1 = instructor id): applications in the domains they are actively assigned to,
// and only pending ones or those they decided themselves. Other instructors' students stay invisible.
const VISIBLE = `sa.domain_id IN (SELECT ia.domain_id FROM instructor_assignments ia WHERE ia.instructor_id = $1 AND ia.status = 'active')
  AND (sa.status = 'pending' OR sa.instructor_id = $1)`;

// Static fragments only (never user input).
const TABS = {
  pending: `sa.status = 'pending'`,
  selected: `sa.status = 'selected' AND sa.access_status = 'active'`,
  rejected: `sa.status = 'rejected'`,
  blocked: `sa.access_status = 'blocked'`,
  all: 'TRUE',
};

async function listStudents(instructorId, { status, search, page, limit }) {
  const params = [instructorId];
  // Rejected applicants are removed from the operational roster; blocked learners remain visible for unblocking.
  let where = `${VISIBLE} AND sa.status <> 'rejected' AND ${TABS[status]}`;
  if (search) {
    params.push(likePattern(search));
    where += ` AND (u.full_name ILIKE $${params.length} OR u.email ILIKE $${params.length})`;
  }
  params.push(limit, offsetOf({ page, limit }));
  const { rows } = await query(
    `SELECT sa.id AS application_id, u.id AS student_id, u.full_name, u.email, u.avatar_storage_key, sp.contact_number,
            d.id AS domain_id, d.name AS domain_name, sa.status, sa.access_status, sa.decided_at,
            sa.created_at AS applied_at, COUNT(*) OVER() AS total
     FROM student_applications sa
     JOIN users u ON u.id = sa.student_id
     JOIN student_profiles sp ON sp.user_id = u.id
     JOIN domains d ON d.id = sa.domain_id
     WHERE ${where}
     ORDER BY sa.created_at DESC LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );
  return toPage(rows, { page, limit });
}

async function getStudent(instructorId, studentId) {
  const { rows } = await query(
    `SELECT sa.id AS application_id, u.id AS student_id, u.full_name, u.email, u.avatar_storage_key, sp.father_name, sp.contact_number, sp.education,
            d.id AS domain_id, d.name AS domain_name, sa.status, sa.access_status, sa.decision_reason, sa.decided_at,
            sa.blocked_at, sa.created_at AS applied_at
     FROM student_applications sa
     JOIN users u ON u.id = sa.student_id
     JOIN student_profiles sp ON sp.user_id = u.id
     JOIN domains d ON d.id = sa.domain_id
     WHERE ${VISIBLE} AND sa.status <> 'rejected' AND sa.access_status <> 'blocked' AND sa.student_id = $2`,
    [instructorId, studentId]
  );
  if (!rows[0]) throw new ApiError(404, 'Student not found', { code: 'STUDENT_NOT_FOUND' });
  const student = rows[0];
  const history = await query(
    `SELECT h.previous_status, h.new_status, h.reason, h.created_at, a.full_name AS actor_name
     FROM application_status_history h LEFT JOIN users a ON a.id = h.actor_id
     WHERE h.student_application_id = $1 ORDER BY h.created_at`,
    [student.application_id]
  );
  let performance = null;
  if (student.status === 'selected') {
    const { from, to } = monthBounds();
    performance = (await reportService.monthlyStats(from, to, { studentId, instructorId })).rows[0] || null;
  }
  const [tasks, leaves] = await Promise.all([
    studentProjectTaskService.listPersonalTasks(studentId, 'instructor'),
    leaveService.listStudentProfileLeaveRequests(studentId, instructorId),
  ]);
  return { ...student, history: history.rows, current_month_performance: performance, tasks, leaves };
}

async function updateOwnProfile(instructorId, data) {
  const fields = [];
  const values = [];
  if (data.contactNumber !== undefined) {
    const contactNumber = String(data.contactNumber).trim();
    if (!contactNumber) throw new ApiError(422, 'Contact number is required');
    values.push(contactNumber); fields.push(`contact_number = $${values.length}`);
  }
  if (data.qualifications !== undefined) { values.push(String(data.qualifications).trim() || null); fields.push(`qualifications = $${values.length}`); }
  if (!fields.length) throw new ApiError(422, 'Provide profile details to update');
  values.push(instructorId);
  await query(`UPDATE instructor_profiles SET ${fields.join(', ')} WHERE user_id = $${values.length}`, values);
  const { rows } = await query(
    `SELECT u.full_name AS "fullName", u.email, ip.contact_number AS "contactNumber", ip.qualifications,
            d.name AS domain
     FROM users u JOIN instructor_profiles ip ON ip.user_id = u.id
     LEFT JOIN instructor_applications ia ON ia.instructor_id = u.id
     LEFT JOIN domains d ON d.id = ia.domain_id WHERE u.id = $1`, [instructorId]
  );
  return rows[0];
}

async function getOwnProfile(instructorId) {
  const { rows } = await query(
    `SELECT u.full_name AS "fullName", u.email, ip.contact_number AS "contactNumber", ip.qualifications,
            d.name AS domain
     FROM users u JOIN instructor_profiles ip ON ip.user_id = u.id
     LEFT JOIN instructor_applications ia ON ia.instructor_id = u.id
     LEFT JOIN domains d ON d.id = ia.domain_id WHERE u.id = $1`, [instructorId]
  );
  if (!rows[0]) throw new ApiError(404, 'Instructor profile not found');
  return rows[0];
}

async function updateStudentProfile(instructorId, studentId, data) {
  const { rows } = await query(
    `SELECT sa.id FROM student_applications sa
     WHERE ${VISIBLE} AND sa.student_id = $2 AND sa.status = 'selected' AND sa.access_status = 'active' LIMIT 1`,
    [instructorId, studentId]
  );
  if (!rows[0]) throw new ApiError(404, 'Enrolled student not found');
  const userFields = [];
  const userValues = [];
  if (data.fullName !== undefined) { userValues.push(String(data.fullName).trim()); userFields.push(`full_name = $${userValues.length}`); }
  if (data.email !== undefined) { userValues.push(String(data.email).trim().toLowerCase()); userFields.push(`email = $${userValues.length}`); }
  if (userValues.some((value) => !value)) throw new ApiError(422, 'Name and email cannot be blank');
  if (data.fullName !== undefined && String(data.fullName).trim().length < 2) throw new ApiError(422, 'Student name must contain at least 2 characters');
  if (data.email !== undefined && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) throw new ApiError(422, 'Enter a valid student email');
  if (userFields.length) {
    userValues.push(studentId);
    try { await query(`UPDATE users SET ${userFields.join(', ')} WHERE id = $${userValues.length}`, userValues); }
    catch (error) { if (error.code === '23505') throw new ApiError(409, 'An account with this email already exists'); throw error; }
  }
  const profileFields = [];
  const profileValues = [];
  for (const [key, column] of [['fatherName', 'father_name'], ['contactNumber', 'contact_number'], ['education', 'education']]) {
    if (data[key] !== undefined) {
      const value = String(data[key]).trim();
      if (key !== 'education' && !value) throw new ApiError(422, `${key === 'fatherName' ? "Father's name" : 'Contact number'} is required`);
      profileValues.push(value || null); profileFields.push(`${column} = $${profileValues.length}`);
    }
  }
  if (profileFields.length) {
    profileValues.push(studentId);
    await query(`UPDATE student_profiles SET ${profileFields.join(', ')} WHERE user_id = $${profileValues.length}`, profileValues);
  }
  return getStudent(instructorId, studentId);
}

async function lockAuthorizedApplication(client, instructorId, studentId) {
  const { rows } = await client.query(
    `SELECT sa.id, sa.status, sa.access_status, sa.instructor_id,
            u.full_name AS student_name,
            d.name AS domain_name
     FROM student_applications sa
     JOIN users u ON u.id = sa.student_id
     JOIN domains d ON d.id = sa.domain_id
     WHERE ${VISIBLE} AND sa.student_id = $2
     FOR UPDATE OF sa`,
    [instructorId, studentId]
  );

  if (!rows[0]) {
    throw new ApiError(404, 'Student not found', {
      code: 'STUDENT_NOT_FOUND',
    });
  }

  return rows[0];
}

const recordHistory = (client, applicationId, previous, next, actorId, reason) =>
  client.query(
    `INSERT INTO application_status_history (student_application_id, previous_status, new_status, actor_id, reason)
     VALUES ($1, $2, $3, $4, $5)`,
    [applicationId, previous, next, actorId, reason || null]
  );

async function decideStudent(instructorId, studentId, { decision, reason }, ip) {
  return withTransaction(async (client) => {
    const app = await lockAuthorizedApplication(client, instructorId, studentId);

    if (app.status !== 'pending') {
      throw new ApiError(409, `This application was already ${app.status}`, {
        code: 'ALREADY_DECIDED',
      });
    }

    const newStatus = decision === 'select' ? 'selected' : 'rejected';

    await client.query(
      `UPDATE student_applications
       SET status = $2, instructor_id = $3,
           decision_reason = $4, decided_at = now()
       WHERE id = $1`,
      [app.id, newStatus, instructorId, reason || null]
    );

    await recordHistory(client, app.id, 'pending', newStatus, instructorId, reason);

    await writeAudit(client, {
      actorId: instructorId,
      action: `student.application.${newStatus}`,
      entityType: 'student_application',
      entityId: app.id,
      ip,
    });

    await insertNotification(client, {
      recipientId: studentId,
      actorId: instructorId,
      type: `student_application_${newStatus}`,
      kind: newStatus === 'selected' ? 'application-approved' : 'application-rejected',
      title: newStatus === 'selected' ? 'Student application approved' : 'Student application rejected',
      body: newStatus === 'selected'
        ? `Your application for ${app.domain_name} has been approved.`
        : `Your application for ${app.domain_name} has been rejected.${reason ? ` Reason: ${reason}` : ''}`,
      metadata: {
        domain: app.domain_name,
        studentId,
        applicationId: app.id,
      },
      sourceKey: `student-application:${app.id}:${newStatus}`,
    });

    return {
      student_id: studentId,
      status: newStatus,
      access_status: 'active',
    };
  });
}

// Blocking only restricts access. It leaves status = 'selected' and the whole history untouched,
// so unblocking restores exactly the previous enrollment.
async function setBlocked(instructorId, studentId, { blocked, reason }, ip) {
  return withTransaction(async (client) => {
    const app = await lockAuthorizedApplication(client, instructorId, studentId);

    if (app.status !== 'selected') {
      throw new ApiError(409, 'Only selected students can be blocked or unblocked', {
        code: 'NOT_SELECTED',
      });
    }

    const isBlocked = app.access_status === 'blocked';

    if (blocked && isBlocked) {
      throw new ApiError(409, 'This student is already blocked', {
        code: 'ALREADY_BLOCKED',
      });
    }

    if (!blocked && !isBlocked) {
      throw new ApiError(409, 'This student is not blocked', {
        code: 'NOT_BLOCKED',
      });
    }

    const nextAccessStatus = blocked ? 'blocked' : 'active';

    await client.query(
      `UPDATE student_applications
       SET access_status = $2::text,
           blocked_at = CASE WHEN $2::text = 'blocked' THEN now() ELSE NULL END
       WHERE id = $1`,
      [app.id, nextAccessStatus]
    );

    await recordHistory(
      client,
      app.id,
      blocked ? 'selected' : 'blocked',
      blocked ? 'blocked' : 'selected',
      instructorId,
      reason
    );

    await writeAudit(client, {
      actorId: instructorId,
      action: blocked ? 'student.block' : 'student.unblock',
      entityType: 'student_application',
      entityId: app.id,
      ip,
    });

    await insertNotification(client, {
  recipientId: studentId,
  actorId: instructorId,
  type: blocked ? 'student_access_blocked' : 'student_access_restored',
  kind: blocked ? 'access-blocked' : 'access-restored',
  title: blocked ? 'Student access restricted' : 'Student access restored',
  body: blocked
    ? `Your access has been blocked.${reason ? ` Reason: ${reason}` : ''}`
    : 'Your student access has been restored.',
  metadata: {
    domain: app.domain_name,
    studentId,
    applicationId: app.id,
    instructorId,
  },
});

    return {
      student_id: studentId,
      status: 'selected',
      access_status: nextAccessStatus,
    };
  });
}

async function getDashboard(instructorId) {
  const [counts, domains, today, missing, performance] = await Promise.all([
    query(
      `SELECT COUNT(*) AS total_applications,
              COUNT(*) FILTER (WHERE sa.status = 'pending') AS pending,
              COUNT(*) FILTER (WHERE sa.status = 'selected' AND sa.instructor_id = $1) AS selected,
              COUNT(*) FILTER (WHERE sa.status = 'selected' AND sa.access_status = 'active' AND sa.instructor_id = $1) AS unblocked,
              COUNT(*) FILTER (WHERE sa.status = 'rejected' AND sa.instructor_id = $1) AS rejected,
              COUNT(*) FILTER (WHERE sa.access_status = 'blocked' AND sa.instructor_id = $1) AS blocked
       FROM student_applications sa WHERE ${VISIBLE}`,
      [instructorId]
    ),
    query(
      `SELECT d.id, d.name FROM instructor_assignments ia JOIN domains d ON d.id = ia.domain_id
       WHERE ia.instructor_id = $1 AND ia.status = 'active' ORDER BY d.name`,
      [instructorId]
    ),
    attendanceService.getTodaySummary({ instructorId }),
    taskService.countMissingWork({ instructorId }),
    reportService.getSummary({ instructorId }),
  ]);
  return { students: counts.rows[0], domains: domains.rows, todayAttendance: today, missingWorkCount: missing, currentMonthPerformance: performance };
}

module.exports = { listStudents, getStudent, getOwnProfile, updateOwnProfile, updateStudentProfile, decideStudent, setBlocked, getDashboard };
