'use strict';
const { query, withTransaction } = require('../db/pool');
const ApiError = require('../utils/ApiError');
const { toPage, offsetOf } = require('../utils/pagination');
const { TODAY_START_SQL } = require('../utils/dates');
const { getEnrollmentOrThrow, resolveInstructorDomain } = require('./access.service');
const { resolveStoragePath } = require('../utils/files');

// Work status of one task for one student, derived from the deadline and the latest submission:
//   no submission + deadline in the future -> pending   (never "missing" before the deadline)
//   no submission + deadline passed        -> missing   (computed, not stored)
//   latest submission reviewed             -> reviewed
//   latest submission after the deadline   -> late
//   otherwise                              -> submitted
const WORK_STATUS_SQL = `CASE
  WHEN ls.id IS NULL THEN CASE WHEN t.deadline < now() THEN 'missing' ELSE 'pending' END
  WHEN ls.status = 'reviewed' THEN 'reviewed'
  WHEN ls.status = 'late' THEN 'late'
  ELSE 'submitted' END`;

const INDICATORS = { submitted: 'green', missing: 'red', late: 'orange', reviewed: 'blue', pending: 'gray' };
const withIndicator = (row) => ({ ...row, indicator: row.work_status ? INDICATORS[row.work_status] : undefined });

const LATEST_SUBMISSION_JOIN = `LEFT JOIN LATERAL (
  SELECT s.id, s.status, s.submitted_at, s.repository_url, s.original_filename, f.marks, f.max_marks AS feedback_max_marks, f.comments
  FROM submissions s LEFT JOIN feedback f ON f.submission_id = s.id
  WHERE s.task_id = t.id AND s.student_id = $1
  ORDER BY s.submitted_at DESC LIMIT 1) ls ON true`;

async function createTask(instructorId, data) {
  const domainId = await resolveInstructorDomain(instructorId, data.domainId);
  const { rows } = await query(
    `INSERT INTO tasks (instructor_id, domain_id, title, description, instructions, max_marks, deadline)
     VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
    [instructorId, domainId, data.title, data.description, data.instructions || null, data.maxMarks, data.deadline]
  );
  return rows[0];
}

// One listing for all roles; the WHERE clause is what enforces who sees what.
//   student    -> only tasks of their own instructor + domain (and only while enrolled and not blocked)
//   instructor -> only their own tasks
//   manager    -> everything, optionally filtered
async function listTasks(user, f) {
  const params = [];
  const cond = [];
  const add = (sql, value) => {
    params.push(value);
    cond.push(sql.replace(/\?/g, `$${params.length}`));
  };

  if (user.role === 'student') {
    const enr = await getEnrollmentOrThrow(user.id);
    params.push(user.id); // $1 is used by LATEST_SUBMISSION_JOIN
    add('t.instructor_id = ?', enr.instructorId);
    add('t.domain_id = ?', enr.domainId);
    if (f.id) add('t.id = ?', f.id);
    if (f.status === 'open') cond.push('t.deadline >= now()');
    if (f.status === 'closed') cond.push('t.deadline < now()');
    if (f.today) {
      cond.push(`((t.assigned_at >= ${TODAY_START_SQL} AND t.assigned_at < ${TODAY_START_SQL} + interval '1 day')
        OR (t.deadline >= ${TODAY_START_SQL} AND t.deadline < ${TODAY_START_SQL} + interval '1 day'))`);
    }
    const outer = f.workStatus ? (params.push(f.workStatus), `WHERE work_status = $${params.length}`) : '';
    params.push(f.limit, offsetOf(f));
    const { rows } = await query(
      `WITH task_view AS (
         SELECT t.id, t.title, t.description, t.instructions, t.assigned_at, t.deadline, t.max_marks,
                t.domain_id, d.name AS domain_name, t.instructor_id, iu.full_name AS instructor_name,
                ls.id AS submission_id, ls.submitted_at, ls.repository_url, ls.original_filename,
                ls.marks, ls.feedback_max_marks, ls.comments AS feedback_comments,
                (ls.submitted_at > t.deadline) AS is_late, ${WORK_STATUS_SQL} AS work_status
         FROM tasks t JOIN domains d ON d.id = t.domain_id JOIN users iu ON iu.id = t.instructor_id
         ${LATEST_SUBMISSION_JOIN}
         WHERE ${cond.join(' AND ')})
       SELECT *, COUNT(*) OVER() AS total FROM task_view ${outer}
       ORDER BY deadline DESC LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params
    );
    return toPage(rows, f, withIndicator);
  }

  if (user.role === 'instructor') add('t.instructor_id = ?', user.id);
  else if (f.instructorId) add('t.instructor_id = ?', f.instructorId);
  if (f.domainId) add('t.domain_id = ?', f.domainId);
  if (f.id) add('t.id = ?', f.id);
  if (f.status === 'open') cond.push('t.deadline >= now()');
  if (f.status === 'closed') cond.push('t.deadline < now()');
  params.push(f.limit, offsetOf(f));
  const { rows } = await query(
    `SELECT t.id, t.title, t.description, t.instructions, t.assigned_at, t.deadline, t.max_marks,
            t.domain_id, d.name AS domain_name, t.instructor_id, iu.full_name AS instructor_name,
            (SELECT COUNT(DISTINCT s.student_id) FROM submissions s WHERE s.task_id = t.id) AS students_submitted,
            (SELECT COUNT(*) FROM student_applications sa WHERE sa.instructor_id = t.instructor_id AND sa.domain_id = t.domain_id
               AND sa.status = 'selected' AND sa.decided_at < t.deadline) AS students_expected,
            COUNT(*) OVER() AS total
     FROM tasks t JOIN domains d ON d.id = t.domain_id JOIN users iu ON iu.id = t.instructor_id
     ${cond.length ? `WHERE ${cond.join(' AND ')}` : ''}
     ORDER BY t.deadline DESC LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );
  return toPage(rows, f);
}

async function getTask(user, taskId) {
  const { items } = await listTasks(user, { id: taskId, page: 1, limit: 1 });
  if (!items[0]) throw new ApiError(404, 'Task not found', { code: 'TASK_NOT_FOUND' });
  return items[0];
}

// ---------------------------------------------------------------- submissions
async function submitWork(studentId, taskId, { repositoryUrl }, file) {
  const hasFile = Boolean(file);
  const hasLink = Boolean(repositoryUrl);
  if (hasFile === hasLink) {
    throw new ApiError(422, 'Provide either a file or a repository link', {
      code: 'SUBMISSION_CONTENT_REQUIRED',
      errors: [{ field: 'file', message: 'Send exactly one of: file upload, repositoryUrl' }],
    });
  }
  const enrollment = await getEnrollmentOrThrow(studentId);

  return withTransaction(async (client) => {
    const { rows } = await client.query(
      'SELECT id, instructor_id, domain_id, deadline FROM tasks WHERE id = $1 FOR SHARE',
      [taskId]
    );
    const task = rows[0];
    // A task of another instructor or domain is reported as not found.
    if (!task || task.instructor_id !== enrollment.instructorId || task.domain_id !== enrollment.domainId) {
      throw new ApiError(404, 'Task not found', { code: 'TASK_NOT_FOUND' });
    }
    const latest = await client.query(
      'SELECT status FROM submissions WHERE task_id = $1 AND student_id = $2 ORDER BY submitted_at DESC LIMIT 1',
      [taskId, studentId]
    );
    if (latest.rows[0] && latest.rows[0].status === 'reviewed') {
      throw new ApiError(409, 'This submission was already reviewed and can no longer be replaced', { code: 'ALREADY_REVIEWED' });
    }
    const now = (await client.query('SELECT now() AS now')).rows[0].now;
    const status = now > task.deadline ? 'late' : 'submitted';
    const inserted = await client.query(
      `INSERT INTO submissions (task_id, student_id, storage_key, original_filename, mime_type, size_bytes, repository_url, submitted_at, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING id, task_id, status, submitted_at, original_filename, repository_url`,
      [taskId, studentId, hasFile ? `submissions/${file.filename}` : null, hasFile ? file.safeOriginalName : null,
        hasFile ? file.mimetype : null, hasFile ? file.size : null, hasLink ? repositoryUrl : null, now, status]
    );
    return inserted.rows[0];
  });
}

async function listSubmissions(user, taskId, { studentId, page, limit }) {
  const params = [taskId];
  let scope = '';
  if (user.role === 'student') {
    await getEnrollmentOrThrow(user.id);
    params.push(user.id);
    scope = `AND s.student_id = $${params.length} AND t.instructor_id = (SELECT instructor_id FROM student_applications WHERE student_id = $${params.length})`;
  } else {
    if (user.role === 'instructor') {
      params.push(user.id);
      scope += ` AND t.instructor_id = $${params.length}`;
    }
    if (studentId) {
      params.push(studentId);
      scope += ` AND s.student_id = $${params.length}`;
    }
  }
  params.push(limit, offsetOf({ page, limit }));
  const { rows } = await query(
    `SELECT s.id, s.task_id, s.student_id, u.full_name AS student_name, s.submitted_at, s.status,
            s.original_filename, s.repository_url, (s.storage_key IS NOT NULL) AS has_file,
            f.marks, f.max_marks, f.comments, f.reviewed_at, COUNT(*) OVER() AS total
     FROM submissions s
     JOIN tasks t ON t.id = s.task_id
     JOIN users u ON u.id = s.student_id
     LEFT JOIN feedback f ON f.submission_id = s.id
     WHERE s.task_id = $1 ${scope}
     ORDER BY s.submitted_at DESC LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );
  return toPage(rows, { page, limit });
}

// Owner student, the task's instructor, or the manager. Everyone else gets 404.
async function getSubmissionFile(user, submissionId) {
  const { rows } = await query(
    `SELECT s.storage_key, s.original_filename, s.mime_type, s.student_id, t.instructor_id
     FROM submissions s JOIN tasks t ON t.id = s.task_id WHERE s.id = $1`,
    [submissionId]
  );
  const s = rows[0];
  const allowed = s && (user.role === 'manager' || (user.role === 'instructor' && s.instructor_id === user.id) || (user.role === 'student' && s.student_id === user.id));
  if (!allowed) throw new ApiError(404, 'Submission not found', { code: 'SUBMISSION_NOT_FOUND' });
  if (!s.storage_key) throw new ApiError(400, 'This submission is a repository link, not a file', { code: 'NOT_A_FILE_SUBMISSION' });
  return { fullPath: resolveStoragePath(s.storage_key), filename: s.original_filename, mime: s.mime_type };
}

async function reviewSubmission(instructorId, submissionId, { marks, maxMarks, comments }) {
  return withTransaction(async (client) => {
    const { rows } = await client.query(
      `SELECT s.id, s.task_id, s.student_id, s.submitted_at, t.max_marks AS task_max_marks
       FROM submissions s JOIN tasks t ON t.id = s.task_id
       WHERE s.id = $1 AND t.instructor_id = $2 FOR UPDATE OF s`,
      [submissionId, instructorId]
    );
    const sub = rows[0];
    if (!sub) throw new ApiError(404, 'Submission not found', { code: 'SUBMISSION_NOT_FOUND' });
    const newer = await client.query(
      'SELECT 1 FROM submissions WHERE task_id = $1 AND student_id = $2 AND submitted_at > $3 LIMIT 1',
      [sub.task_id, sub.student_id, sub.submitted_at]
    );
    if (newer.rows[0]) throw new ApiError(409, 'A newer submission exists; review the latest one', { code: 'NOT_LATEST_SUBMISSION' });

    const max = maxMarks || sub.task_max_marks;
    if (marks > max) {
      throw new ApiError(422, 'Marks cannot exceed the maximum marks', { code: 'MARKS_EXCEED_MAX', errors: [{ field: 'marks', message: `Marks must be between 0 and ${max}` }] });
    }
    const feedback = await client.query(
      `INSERT INTO feedback (submission_id, instructor_id, marks, max_marks, comments)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (submission_id) DO UPDATE
         SET marks = EXCLUDED.marks, max_marks = EXCLUDED.max_marks, comments = EXCLUDED.comments,
             instructor_id = EXCLUDED.instructor_id, reviewed_at = now()
       RETURNING id, submission_id, marks, max_marks, comments, reviewed_at`,
      [submissionId, instructorId, marks, max, comments || null]
    );
    await client.query(`UPDATE submissions SET status = 'reviewed' WHERE id = $1`, [submissionId]);
    return feedback.rows[0];
  });
}

// ---------------------------------------------------------------- missing work
// Missing = a selected student, either an instructor task or a student project task whose deadline
// has passed without a submission.
function missingWorkParts(scope) {
  const params = [];
  const taskCond = [];
  const projectCond = [];
  const add = (sqlTask, sqlProj, value) => {
    params.push(value);
    const idx = `$${params.length}`;
    taskCond.push(sqlTask.replace('?', idx));
    projectCond.push(sqlProj.replace('?', idx));
  };
  if (scope.instructorId) add('sa.instructor_id = ?', 'sa.instructor_id = ?', scope.instructorId);
  if (scope.studentId) add('sa.student_id = ?', 'sa.student_id = ?', scope.studentId);
  if (scope.domainId) add('sa.domain_id = ?', 'spt.domain_id = ?', scope.domainId);

  const unionSql = `(
    SELECT t.id AS task_id, t.title AS task_title, t.deadline::timestamptz AS deadline,
           u.id AS student_id, u.full_name AS student_name,
           d.id AS domain_id, d.name AS domain_name
      FROM student_applications sa
      JOIN tasks t ON t.instructor_id = sa.instructor_id AND t.domain_id = sa.domain_id
      JOIN users u ON u.id = sa.student_id
      JOIN domains d ON d.id = t.domain_id
     WHERE sa.status = 'selected' AND sa.access_status = 'active' AND t.deadline < now() AND t.deadline > sa.decided_at
       AND NOT EXISTS (SELECT 1 FROM submissions s WHERE s.task_id = t.id AND s.student_id = sa.student_id)
       ${taskCond.length ? `AND ${taskCond.join(' AND ')}` : ''}
    UNION ALL
    SELECT spt.id AS task_id, spt.title AS task_title, spt.deadline::timestamptz AS deadline,
           u.id AS student_id, u.full_name AS student_name,
           d.id AS domain_id, d.name AS domain_name
      FROM student_project_tasks spt
      JOIN student_applications sa ON sa.student_id = spt.student_id
      JOIN users u ON u.id = spt.student_id
      JOIN domains d ON d.id = spt.domain_id
     WHERE sa.status = 'selected' AND sa.access_status = 'active' AND spt.submitted_at IS NULL AND spt.deadline < CURRENT_DATE
       ${projectCond.length ? `AND ${projectCond.join(' AND ')}` : ''}
  ) mw`;
  return { unionSql, params };
}

async function countMissingWork(scope) {
  const { unionSql, params } = missingWorkParts(scope);
  const { rows } = await query(`SELECT COUNT(*) AS n FROM ${unionSql}`, params);
  return rows[0].n;
}

async function listMissingWork(scope, { page, limit }) {
  const { unionSql, params } = missingWorkParts(scope);
  params.push(limit, offsetOf({ page, limit }));
  const { rows } = await query(
    `SELECT task_id, task_title, deadline, student_id, student_name, domain_id, domain_name,
            COUNT(*) OVER() AS total
       FROM ${unionSql}
      ORDER BY deadline DESC, student_name
      LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );
  return toPage(rows, { page, limit }, (r) => ({ ...r, indicator: INDICATORS.missing }));
}

async function getStudentWorkCounts(studentId, enrollment) {
  const { rows } = await query(
    `WITH task_view AS (
       SELECT ${WORK_STATUS_SQL} AS work_status
       FROM tasks t ${LATEST_SUBMISSION_JOIN}
       WHERE t.instructor_id = $2 AND t.domain_id = $3 AND t.deadline > $4)
     SELECT COUNT(*) FILTER (WHERE work_status = 'pending') AS pending,
            COUNT(*) FILTER (WHERE work_status = 'submitted') AS submitted,
            COUNT(*) FILTER (WHERE work_status = 'late') AS late,
            COUNT(*) FILTER (WHERE work_status = 'missing') AS missing,
            COUNT(*) FILTER (WHERE work_status = 'reviewed') AS reviewed
     FROM task_view`,
    [studentId, enrollment.instructorId, enrollment.domainId, enrollment.decidedAt]
  );
  return rows[0];
}

module.exports = {
  createTask, listTasks, getTask, submitWork, listSubmissions, getSubmissionFile, reviewSubmission,
  countMissingWork, listMissingWork, getStudentWorkCounts,
};
