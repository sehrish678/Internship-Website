'use strict';
const env = require('../config/env');
const { query, withTransaction } = require('../db/pool');
const ApiError = require('../utils/ApiError');
const { toPage, offsetOf } = require('../utils/pagination');
const { TODAY_START_SQL, utcDay } = require('../utils/dates');
const { getEnrollmentOrThrow, resolveInstructorDomain } = require('./access.service');

const MINUTE = 60000;
const DURATION_SQL = `CASE WHEN a.checked_out_at IS NULL THEN NULL
  ELSE ROUND(EXTRACT(EPOCH FROM (a.checked_out_at - a.checked_in_at)) / 60)::int END`;

// ---------------------------------------------------------------- classes
async function createClass(instructorId, data) {
  const domainId = await resolveInstructorDomain(instructorId, data.domainId);
  const { rows } = await query(
    `INSERT INTO classes (instructor_id, domain_id, title, description, starts_at, ends_at)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
    [instructorId, domainId, data.title, data.description || null, data.startsAt, data.endsAt]
  );
  return rows[0];
}

async function updateClass(instructorId, classId, patch) {
  const columns = { title: 'title', description: 'description', startsAt: 'starts_at', endsAt: 'ends_at', isActive: 'is_active' };
  const params = [classId, instructorId];
  const sets = [];
  for (const [key, column] of Object.entries(columns)) {
    if (patch[key] !== undefined) {
      params.push(patch[key]);
      sets.push(`${column} = $${params.length}`);
    }
  }
  const { rows } = await query(`UPDATE classes SET ${sets.join(', ')} WHERE id = $1 AND instructor_id = $2 RETURNING *`, params);
  if (!rows[0]) throw new ApiError(404, 'Class not found', { code: 'CLASS_NOT_FOUND' });
  return rows[0];
}

async function listClasses(user, f) {
  const params = [];
  const cond = [];
  const add = (sql, value) => {
    params.push(value);
    cond.push(sql.replace(/\?/g, `$${params.length}`));
  };
  let studentJoin = '';
  let studentCols = '';

  if (user.role === 'instructor') {
    add('c.instructor_id = ?', user.id);
  } else if (user.role === 'student') {
    const enr = await getEnrollmentOrThrow(user.id);
    add('c.instructor_id = ?', enr.instructorId);
    add('c.domain_id = ?', enr.domainId);
    cond.push('c.is_active = true');
    params.push(user.id);
    studentJoin = `LEFT JOIN attendance a ON a.class_id = c.id AND a.student_id = $${params.length}`;
    studentCols = ', a.status AS attendance_status, a.checked_in_at, a.checked_out_at';
  } else if (f.instructorId) {
    add('c.instructor_id = ?', f.instructorId);
  }
  if (f.domainId && user.role !== 'student') add('c.domain_id = ?', f.domainId);
  if (f.from) add(`c.starts_at >= ${utcDay('?')}`, f.from);
  if (f.to) add(`c.starts_at < ${utcDay('?')} + interval '1 day'`, f.to);
  if (f.upcoming) cond.push('c.ends_at >= now()');

  params.push(f.limit, offsetOf(f));
  const { rows } = await query(
    `SELECT c.id, c.title, c.description, c.starts_at, c.ends_at, c.is_active, c.domain_id, d.name AS domain_name,
            c.instructor_id, u.full_name AS instructor_name${studentCols}, COUNT(*) OVER() AS total
     FROM classes c JOIN domains d ON d.id = c.domain_id JOIN users u ON u.id = c.instructor_id ${studentJoin}
     ${cond.length ? `WHERE ${cond.join(' AND ')}` : ''}
     ORDER BY c.starts_at ${f.upcoming ? 'ASC' : 'DESC'} LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );
  return toPage(rows, f);
}

// ---------------------------------------------------------------- check-in / check-out
// All times come from the database clock, never from the client. The check-in window is
// [start - ATTENDANCE_EARLY_MINUTES, end). A check-in after start + ATTENDANCE_LATE_MINUTES is "late".
async function checkIn(studentId, classId) {
  const enrollment = await getEnrollmentOrThrow(studentId);
  return withTransaction(async (client) => {
    const { rows } = await client.query('SELECT id, instructor_id, domain_id, starts_at, ends_at, is_active FROM classes WHERE id = $1', [classId]);
    const cls = rows[0];
    if (!cls) throw new ApiError(404, 'Class not found', { code: 'CLASS_NOT_FOUND' });
    if (cls.instructor_id !== enrollment.instructorId || cls.domain_id !== enrollment.domainId) {
      throw new ApiError(403, 'You are not enrolled in this class', { code: 'CLASS_NOT_AUTHORIZED' });
    }
    if (!cls.is_active) throw new ApiError(409, 'This class has been cancelled', { code: 'CLASS_CANCELLED' });

    const now = (await client.query('SELECT now() AS now')).rows[0].now;
    if (now >= cls.ends_at) throw new ApiError(409, 'This class has already ended', { code: 'CLASS_ENDED' });
    if (now < new Date(cls.starts_at.getTime() - env.ATTENDANCE_EARLY_MINUTES * MINUTE)) {
      throw new ApiError(409, 'Check-in is not open yet for this class', { code: 'CHECKIN_NOT_OPEN' });
    }
    const status = now > new Date(cls.starts_at.getTime() + env.ATTENDANCE_LATE_MINUTES * MINUTE) ? 'late' : 'present';

    // The unique (student_id, class_id) constraint makes duplicate check-ins impossible, even under races.
    const inserted = await client.query(
      `INSERT INTO attendance (student_id, class_id, class_date, checked_in_at, status)
       VALUES ($1, $2, ($3::timestamptz AT TIME ZONE 'UTC')::date, $4, $5)
       ON CONFLICT (student_id, class_id) DO NOTHING
       RETURNING id, class_id, class_date, checked_in_at, status, verification_status`,
      [studentId, classId, cls.starts_at, now, status]
    );
    if (!inserted.rows[0]) throw new ApiError(409, 'You have already checked in to this class', { code: 'ALREADY_CHECKED_IN' });
    return inserted.rows[0];
  });
}

async function checkOut(studentId, classId) {
  await getEnrollmentOrThrow(studentId);
  return withTransaction(async (client) => {
    const { rows } = await client.query(
      `SELECT a.id, a.checked_out_at, c.ends_at
       FROM attendance a JOIN classes c ON c.id = a.class_id
       WHERE a.student_id = $1 AND a.class_id = $2 FOR UPDATE OF a`,
      [studentId, classId]
    );
    const record = rows[0];
    if (!record) throw new ApiError(409, 'You have not checked in to this class', { code: 'NOT_CHECKED_IN' });
    if (record.checked_out_at) throw new ApiError(409, 'You have already checked out of this class', { code: 'ALREADY_CHECKED_OUT' });
    const now = (await client.query('SELECT now() AS now')).rows[0].now;
    if (now > new Date(record.ends_at.getTime() + env.CHECKOUT_GRACE_MINUTES * MINUTE)) {
      throw new ApiError(409, 'The check-out window for this class has closed', { code: 'CHECKOUT_WINDOW_CLOSED' });
    }
    const updated = await client.query(
      `UPDATE attendance a SET checked_out_at = $2 WHERE a.id = $1
       RETURNING a.id, a.class_id, a.class_date, a.checked_in_at, a.checked_out_at, a.status, ${DURATION_SQL} AS duration_minutes`,
      [record.id, now]
    );
    return updated.rows[0];
  });
}

// ---------------------------------------------------------------- history and summaries
async function listAttendance(user, f) {
  const params = [];
  const cond = [];
  const add = (sql, value) => {
    params.push(value);
    cond.push(sql.replace(/\?/g, `$${params.length}`));
  };
  if (user.role === 'student') {
    await getEnrollmentOrThrow(user.id);
    add('a.student_id = ?', user.id); // students only ever see their own records
  } else {
    if (user.role === 'instructor') add('c.instructor_id = ?', user.id);
    if (f.studentId) add('a.student_id = ?', f.studentId);
    if (f.domainId) add('c.domain_id = ?', f.domainId);
  }
  if (f.classId) add('a.class_id = ?', f.classId);
  if (f.from) add('a.class_date >= ?::date', f.from);
  if (f.to) add('a.class_date <= ?::date', f.to);

  params.push(f.limit, offsetOf(f));
  const { rows } = await query(
    `SELECT a.id, a.class_id, c.title AS class_title, c.starts_at, c.ends_at, a.class_date, a.checked_in_at, a.checked_out_at,
            a.status, a.verification_status, ${DURATION_SQL} AS duration_minutes,
            (a.checked_out_at IS NULL AND c.ends_at < now()) AS check_out_missing,
            a.student_id, u.full_name AS student_name, c.domain_id, d.name AS domain_name, COUNT(*) OVER() AS total
     FROM attendance a
     JOIN classes c ON c.id = a.class_id
     JOIN users u ON u.id = a.student_id
     JOIN domains d ON d.id = c.domain_id
     ${cond.length ? `WHERE ${cond.join(' AND ')}` : ''}
     ORDER BY a.checked_in_at DESC LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );
  return toPage(rows, f);
}

// Per-class summary. "Absent" is only reported once a class has ended: enrolled students without a record.
async function getSummary(user, f) {
  const params = [];
  const cond = [];
  const add = (sql, value) => {
    params.push(value);
    cond.push(sql.replace(/\?/g, `$${params.length}`));
  };
  if (user.role === 'instructor') add('c.instructor_id = ?', user.id);
  else if (f.instructorId) add('c.instructor_id = ?', f.instructorId);
  if (f.domainId) add('c.domain_id = ?', f.domainId);
  if (f.classId) add('c.id = ?', f.classId);
  if (f.from) add(`c.starts_at >= ${utcDay('?')}`, f.from);
  if (f.to) add(`c.starts_at < ${utcDay('?')} + interval '1 day'`, f.to);

  params.push(f.limit, offsetOf(f));
  const { rows } = await query(
    `SELECT c.id AS class_id, c.title, c.starts_at, c.ends_at, c.is_active, c.domain_id, d.name AS domain_name, u.full_name AS instructor_name,
       (SELECT COUNT(*) FROM student_applications sa WHERE sa.instructor_id = c.instructor_id AND sa.domain_id = c.domain_id
          AND sa.status = 'selected' AND sa.access_status = 'active') AS enrolled,
       (SELECT COUNT(*) FROM attendance a WHERE a.class_id = c.id) AS attended,
       (SELECT COUNT(*) FROM attendance a WHERE a.class_id = c.id AND a.status = 'late') AS late,
       (SELECT COUNT(*) FROM attendance a WHERE a.class_id = c.id AND a.checked_out_at IS NOT NULL) AS checked_out,
       (SELECT COUNT(*) FROM attendance a WHERE a.class_id = c.id AND a.verification_status = 'verified') AS verified,
       (c.ends_at < now()) AS has_ended, COUNT(*) OVER() AS total
     FROM classes c JOIN domains d ON d.id = c.domain_id JOIN users u ON u.id = c.instructor_id
     ${cond.length ? `WHERE ${cond.join(' AND ')}` : ''}
     ORDER BY c.starts_at DESC LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );
  return toPage(rows, f, (r) => ({ ...r, absent: r.has_ended ? Math.max(r.enrolled - r.attended, 0) : null }));
}

async function getTodaySummary({ instructorId } = {}) {
  const params = [];
  let scope = '';
  if (instructorId) {
    params.push(instructorId);
    scope = 'AND c.instructor_id = $1';
  }
  const dayFilter = `c.is_active AND c.starts_at >= ${TODAY_START_SQL} AND c.starts_at < ${TODAY_START_SQL} + interval '1 day' ${scope}`;
  const { rows } = await query(
    `SELECT (SELECT COUNT(*) FROM classes c WHERE ${dayFilter}) AS classes_today,
            COUNT(a.id) AS check_ins,
            COUNT(a.id) FILTER (WHERE a.status = 'late') AS late,
            COUNT(a.checked_out_at) AS check_outs
     FROM attendance a JOIN classes c ON c.id = a.class_id WHERE ${dayFilter}`,
    params
  );
  return rows[0];
}

async function getStudentSummary(studentId, enrollment) {
  const { rows } = await query(
    `SELECT COUNT(*) AS classes_held, COUNT(a.id) AS attended, COUNT(a.id) FILTER (WHERE a.status = 'late') AS late
     FROM classes c LEFT JOIN attendance a ON a.class_id = c.id AND a.student_id = $1
     WHERE c.instructor_id = $2 AND c.domain_id = $3 AND c.is_active AND c.ends_at < now() AND c.ends_at > $4`,
    [studentId, enrollment.instructorId, enrollment.domainId, enrollment.decidedAt]
  );
  const r = rows[0];
  return {
    classes_held: r.classes_held, attended: r.attended, late: r.late, absent: r.classes_held - r.attended,
    attendance_rate: r.classes_held ? Math.round((r.attended / r.classes_held) * 1000) / 10 : null,
  };
}

// Extension point for presence verification: the instructor confirms or rejects a check-in.
async function verifyAttendance(instructorId, attendanceId, verification) {
  const { rows } = await query(
    `UPDATE attendance a SET verification_status = $3, verified_by = $2, verified_at = now()
     FROM classes c WHERE a.id = $1 AND c.id = a.class_id AND c.instructor_id = $2
     RETURNING a.id, a.verification_status, a.verified_at`,
    [attendanceId, instructorId, verification]
  );
  if (!rows[0]) throw new ApiError(404, 'Attendance record not found', { code: 'ATTENDANCE_NOT_FOUND' });
  return rows[0];
}

module.exports = {
  createClass, updateClass, listClasses, checkIn, checkOut, listAttendance, getSummary,
  getTodaySummary, getStudentSummary, verifyAttendance,
};
