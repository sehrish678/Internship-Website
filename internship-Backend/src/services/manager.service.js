'use strict';
const { query, withTransaction } = require('../db/pool');
const ApiError = require('../utils/ApiError');
const { toPage, offsetOf, likePattern } = require('../utils/pagination');
const { writeAudit } = require('../utils/audit');
const { resolveStoragePath } = require('../utils/files');
const attendanceService = require('./attendance.service');
const taskService = require('./task.service');
const reportService = require('./report.service');
const studentProjectTaskService = require('./studentProjectTask.service');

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
const UNASSIGNED_SQL = `(sa.status = 'pending' AND NOT EXISTS (
  SELECT 1 FROM instructor_assignments ia JOIN users x ON x.id = ia.instructor_id
  WHERE ia.domain_id = sa.domain_id AND ia.status = 'active' AND x.account_status = 'active'))`;

async function getDashboard() {
  const [
    instructorApps,
    activeInstructors,
    students,
    activeDomains,
    today,
    missing,
    performance,
    taskStats,
    recentUpdates,
    recentApplications,
    monthlyApps,
  ] = await Promise.all([
    query(`SELECT COUNT(*) AS total,
             COUNT(*) FILTER (WHERE status = 'pending') AS pending,
             COUNT(*) FILTER (WHERE status = 'approved') AS approved,
             COUNT(*) FILTER (WHERE status = 'rejected') AS rejected
           FROM instructor_applications`),
    query(`SELECT COUNT(*) AS n FROM users WHERE role = 'instructor' AND account_status = 'active'`),
    query(`SELECT COUNT(*) AS total,
             COUNT(*) FILTER (WHERE sa.status = 'pending') AS pending,
             COUNT(*) FILTER (WHERE sa.status = 'selected') AS selected,
             COUNT(*) FILTER (WHERE sa.status = 'selected' AND sa.access_status = 'active') AS unblocked,
             COUNT(*) FILTER (WHERE sa.status = 'rejected') AS rejected,
             COUNT(*) FILTER (WHERE sa.access_status = 'blocked') AS blocked,
             COUNT(*) FILTER (WHERE ${UNASSIGNED_SQL}) AS unassigned
           FROM student_applications sa`),
    query('SELECT COUNT(*) AS n FROM domains WHERE is_active = true'),
    attendanceService.getTodaySummary({}),
    taskService.countMissingWork({}),
    reportService.getSummary({}),
    query(`SELECT COUNT(*) AS total_tasks,
             COUNT(*) FILTER (WHERE spt.progress >= 100 OR spt.submitted_at IS NOT NULL) AS submitted_tasks,
             COUNT(*) FILTER (WHERE spt.progress < 100 AND spt.submitted_at IS NULL AND spt.deadline < CURRENT_DATE) AS overdue_tasks,
             COALESCE(ROUND(AVG(spt.progress)), 0) AS avg_verified_progress,
             (SELECT COUNT(*) FROM student_project_task_updates u WHERE u.update_date >= CURRENT_DATE - interval '7 days') AS updates_this_week,
             (SELECT COUNT(*) FROM student_project_task_updates u WHERE u.status = 'pending') AS pending_updates_count,
             (SELECT COUNT(*) FROM student_project_task_updates u WHERE u.status = 'approved') AS approved_updates_count
           FROM student_project_tasks spt`),
    query(`SELECT u.id, u.work, u.hours, u.status, u.claimed_progress, u.approved_progress, u.created_at,
             spt.title AS task_title, usr.id AS student_id, usr.full_name AS student_name, d.name AS domain_name
           FROM student_project_task_updates u
           JOIN student_project_tasks spt ON spt.id = u.task_id
           JOIN users usr ON usr.id = spt.student_id
           JOIN domains d ON d.id = spt.domain_id
           ORDER BY u.created_at DESC
           LIMIT 5`),
    query(`SELECT sa.id, sa.student_id, u.full_name AS student_name, d.name AS domain_name, sa.status, sa.created_at
           FROM student_applications sa
           JOIN users u ON u.id = sa.student_id
           JOIN domains d ON d.id = sa.domain_id
           ORDER BY sa.created_at DESC
           LIMIT 5`),
    query(`SELECT to_char(date_trunc('month', sa.created_at), 'YYYY-MM') AS month,
             COUNT(*) AS applied,
             COUNT(*) FILTER (WHERE sa.status = 'selected' AND sa.access_status = 'active') AS enrolled
           FROM student_applications sa
           WHERE sa.created_at >= date_trunc('month', now()) - interval '11 months'
           GROUP BY 1
           ORDER BY 1`),
  ]);

  const activity = [
    ...recentUpdates.rows.map((r) => {
      const progressText = r.status === 'approved' && r.approved_progress !== null
        ? `${r.approved_progress}% verified`
        : r.claimed_progress !== null
          ? `pending review (claimed ${r.claimed_progress}%)`
          : 'pending review';
      return {
        id: `upd-${r.id}`,
        kind: 'task-update',
        title: `${r.student_name}: ${r.task_title}`,
        body: `${r.domain_name} · ${progressText} (${Number(r.hours)}h logged)`,
        createdAt: r.created_at,
        link: `/manager/students/${r.student_id}`,
      };
    }),
    ...recentApplications.rows.map((r) => ({
      id: `app-${r.id}`,
      kind: 'student-application',
      title: `${r.student_name} (${r.status === 'selected' ? 'enrolled' : r.status})`,
      body: `Applied to ${r.domain_name}`,
      createdAt: r.created_at,
      link: `/manager/students/${r.student_id}`,
    })),
  ]
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 6);

  return {
    instructors: { ...instructorApps.rows[0], active: activeInstructors.rows[0].n },
    students: students.rows[0],
    activeDomains: activeDomains.rows[0].n,
    todayAttendance: today,
    missingWorkCount: missing,
    currentMonthPerformance: performance,
    taskSummary: taskStats.rows[0],
    recentActivity: activity,
    monthlyEnrollments: monthlyApps.rows,
  };
}

async function listDomains() {
  const { rows } = await query(`
    SELECT d.id, d.name, d.is_active,
      (SELECT COUNT(*) FROM instructor_assignments ia JOIN users u ON u.id = ia.instructor_id
        WHERE ia.domain_id = d.id AND ia.status = 'active' AND u.account_status = 'active') AS active_instructors,
      (SELECT COUNT(*) FROM student_applications sa WHERE sa.domain_id = d.id) AS students_total,
      (SELECT COUNT(*) FROM student_applications sa WHERE sa.domain_id = d.id AND sa.status = 'pending') AS students_pending,
      (SELECT COUNT(*) FROM student_applications sa WHERE sa.domain_id = d.id AND sa.status = 'selected' AND sa.access_status = 'active') AS students_selected,
      (SELECT COUNT(*) FROM student_applications sa WHERE sa.domain_id = d.id AND sa.status = 'rejected') AS students_rejected,
      (SELECT COUNT(*) FROM student_applications sa WHERE sa.domain_id = d.id AND sa.access_status = 'blocked') AS students_blocked
    FROM domains d ORDER BY d.name`);
  return rows;
}

async function listInstructorApplications({ status, domainId, search, page, limit }) {
  const params = [status || null, domainId || null, search ? likePattern(search) : null, limit, offsetOf({ page, limit })];
  const { rows } = await query(
    `SELECT ia.id, ia.status, ia.submitted_at, ia.decided_at,
            u.id AS instructor_id, u.full_name, u.email, u.account_status,
            d.id AS domain_id, d.name AS domain_name, ip.contact_number,
            COUNT(*) OVER() AS total
     FROM instructor_applications ia
     JOIN users u ON u.id = ia.instructor_id
     JOIN instructor_profiles ip ON ip.user_id = u.id
     JOIN domains d ON d.id = ia.domain_id
     WHERE ($1::text IS NULL OR ia.status = $1)
       AND ($2::uuid IS NULL OR ia.domain_id = $2)
       AND ($3::text IS NULL OR u.full_name ILIKE $3 OR u.email ILIKE $3)
     ORDER BY ia.submitted_at DESC
     LIMIT $4 OFFSET $5`,
    params
  );
  return toPage(rows, { page, limit });
}

async function listActiveInstructors() {
  const { rows } = await query(
    `SELECT u.id, u.full_name, u.email, u.account_status,
            d.id AS domain_id, d.name AS domain_name,
            ia.status AS assignment_status,
            (SELECT COUNT(*) FROM student_applications sa WHERE sa.instructor_id = u.id AND sa.status = 'selected') AS students_count
       FROM users u
       LEFT JOIN instructor_assignments ia
         ON ia.instructor_id = u.id AND ia.status = 'active'
       LEFT JOIN domains d ON d.id = ia.domain_id
      WHERE u.role = 'instructor' AND u.account_status = 'active'
      ORDER BY u.full_name`
  );
  return rows.map((row) => ({
    id: row.id,
    full_name: row.full_name,
    email: row.email,
    account_status: row.account_status,
    domain_id: row.domain_id,
    domain_name: row.domain_name,
    students_count: Number(row.students_count || 0),
    status: 'active',
  }));
}

async function getInstructorProfile(instructorId) {
  const { rows } = await query(
    `SELECT u.id, u.full_name, u.email, u.account_status, u.created_at AS registered_at,
            ip.father_name, ip.contact_number, ip.qualifications,
            ip.cv_original_name, ip.cv_mime_type, ip.cv_size_bytes,
            ia.id AS application_id, ia.status AS application_status,
            ia.submitted_at, ia.decided_at, ia.decision_note,
            d.id AS domain_id, d.name AS domain_name,
            (SELECT COUNT(*) FROM student_applications sa
              WHERE sa.instructor_id = u.id AND sa.status = 'selected') AS assigned_students
       FROM users u
       LEFT JOIN instructor_profiles ip ON ip.user_id = u.id
       LEFT JOIN instructor_applications ia ON ia.instructor_id = u.id
       LEFT JOIN domains d ON d.id = ia.domain_id
      WHERE u.id = $1 AND u.role = 'instructor'`,
    [instructorId]
  );
  if (!rows[0]) {
    throw new ApiError(404, 'Instructor not found', { code: 'INSTRUCTOR_NOT_FOUND' });
  }
  const instructor = rows[0];
  return {
    ...instructor,
    cv_download_path: instructor.cv_original_name && instructor.application_id
      ? `/api/manager/instructor-applications/${instructor.application_id}/cv`
      : null,
  };
}

async function getInstructorApplication(id) {
  const { rows } = await query(
    `SELECT ia.id, ia.status, ia.submitted_at, ia.decided_at, ia.decision_note, ia.decided_by, dm.full_name AS decided_by_name,
            u.id AS instructor_id, u.full_name, u.email, u.account_status, u.created_at AS registered_at,
            d.id AS domain_id, d.name AS domain_name,
            ip.father_name, ip.contact_number, ip.qualifications, ip.cv_original_name, ip.cv_mime_type, ip.cv_size_bytes
     FROM instructor_applications ia
     JOIN users u ON u.id = ia.instructor_id
     JOIN instructor_profiles ip ON ip.user_id = u.id
     JOIN domains d ON d.id = ia.domain_id
     LEFT JOIN users dm ON dm.id = ia.decided_by
     WHERE ia.id = $1`,
    [id]
  );
  if (!rows[0]) throw new ApiError(404, 'Instructor application not found', { code: 'APPLICATION_NOT_FOUND' });
  const [history, students] = await Promise.all([
    query(
      `SELECT h.previous_status, h.new_status, h.reason, h.created_at, a.full_name AS actor_name
       FROM application_status_history h LEFT JOIN users a ON a.id = h.actor_id
       WHERE h.instructor_application_id = $1 ORDER BY h.created_at`,
      [id]
    ),
    query(`SELECT COUNT(*) AS n FROM student_applications WHERE instructor_id = $1 AND status = 'selected'`, [rows[0].instructor_id]),
  ]);
  return { ...rows[0], cv_download_path: rows[0].cv_original_name ? `/api/manager/instructor-applications/${id}/cv` : null, history: history.rows, assigned_students: students.rows[0].n };
}

async function getInstructorCv(applicationId, actor, ip) {
  const { rows } = await query(
    `SELECT ip.cv_storage_key, ip.cv_original_name, ip.cv_mime_type, ia.instructor_id
     FROM instructor_applications ia JOIN instructor_profiles ip ON ip.user_id = ia.instructor_id WHERE ia.id = $1`,
    [applicationId]
  );
  if (!rows[0]) throw new ApiError(404, 'Instructor application not found', { code: 'APPLICATION_NOT_FOUND' });
  if (!rows[0].cv_storage_key) throw new ApiError(404, 'Instructor CV not found', { code: 'FILE_NOT_FOUND' });
  await writeAudit({ query }, { actorId: actor.id, action: 'instructor.cv.download', entityType: 'user', entityId: rows[0].instructor_id, ip });
  return { fullPath: resolveStoragePath(rows[0].cv_storage_key), filename: rows[0].cv_original_name, mime: rows[0].cv_mime_type };
}

// Application decision, account status, assignment, history and audit log succeed or fail together.
async function decideInstructorApplication(id, { decision, note }, actor, ip) {
  await withTransaction(async (client) => {
    const { rows } = await client.query(
      `SELECT ia.id, ia.instructor_id, ia.domain_id, ia.status,
              d.name AS domain_name
       FROM instructor_applications ia
       JOIN domains d ON d.id = ia.domain_id
       WHERE ia.id = $1
       FOR UPDATE OF ia`,
      [id]
    );

    const app = rows[0];

    if (!app) {
      throw new ApiError(404, 'Instructor application not found', {
        code: 'APPLICATION_NOT_FOUND',
      });
    }

    if (app.status !== 'pending') {
      throw new ApiError(409, `This application was already ${app.status}`, {
        code: 'ALREADY_DECIDED',
      });
    }

    const approved = decision === 'approve';
    const newStatus = approved ? 'approved' : 'rejected';

    await client.query(
      `UPDATE instructor_applications
       SET status = $2, decided_by = $3, decision_note = $4, decided_at = now()
       WHERE id = $1`,
      [id, newStatus, actor.id, note || null]
    );

    await client.query(
      'UPDATE users SET account_status = $2 WHERE id = $1',
      [app.instructor_id, approved ? 'active' : 'rejected']
    );

    if (approved) {
      await client.query(
        `INSERT INTO instructor_assignments (instructor_id, domain_id, status)
         VALUES ($1, $2, 'active')
         ON CONFLICT (instructor_id, domain_id)
         DO UPDATE SET status = 'active'`,
        [app.instructor_id, app.domain_id]
      );
    }

    await client.query(
      `INSERT INTO application_status_history
         (instructor_application_id, previous_status, new_status, actor_id, reason)
       VALUES ($1, 'pending', $2, $3, $4)`,
      [id, newStatus, actor.id, note || null]
    );

    await writeAudit(client, {
      actorId: actor.id,
      action: `instructor.application.${newStatus}`,
      entityType: 'instructor_application',
      entityId: id,
      metadata: { instructorId: app.instructor_id },
      ip,
    });

    // Notify the instructor who submitted this application.
    await insertNotification(client, {
      recipientId: app.instructor_id,
      actorId: actor.id,
      type: `instructor_application_${newStatus}`,
      kind: approved ? 'application-approved' : 'application-rejected',
      title: approved ? 'Application approved' : 'Application rejected',
      body: approved
        ? `Your instructor application for ${app.domain_name} has been approved.`
        : `Your instructor application for ${app.domain_name} has been rejected.${note ? ` Reason: ${note}` : ''}`,
      metadata: {
        instructorId: app.instructor_id,
        domain: app.domain_name,
        applicationId: app.id,
      },
      sourceKey: `instructor-application:${app.id}:${newStatus}`,
    });
  });

  return getInstructorApplication(id);
}

async function setInstructorAccountStatus(instructorId, { status, reason }, actor, ip) {
  return withTransaction(async (client) => {
    const { rows } = await client.query(
      `SELECT u.id, u.account_status,
              ia.status AS application_status,
              d.name AS domain_name
       FROM users u
       JOIN instructor_applications ia ON ia.instructor_id = u.id
       JOIN domains d ON d.id = ia.domain_id
       WHERE u.id = $1 AND u.role = 'instructor'
       FOR UPDATE OF u`,
      [instructorId]
    );

    const instructor = rows[0];

    if (!instructor) {
      throw new ApiError(404, 'Instructor not found', {
        code: 'INSTRUCTOR_NOT_FOUND',
      });
    }

    if (instructor.application_status !== 'approved') {
      throw new ApiError(409, 'Only approved instructors can be activated or deactivated', {
        code: 'INSTRUCTOR_NOT_APPROVED',
      });
    }

    const previousStatus = instructor.account_status;

    await client.query(
      `UPDATE users
       SET account_status = $2::text,
           token_version = token_version +
             CASE WHEN $2::text = 'deactivated' THEN 1 ELSE 0 END
       WHERE id = $1`,
      [instructorId, status]
    );

    await client.query(
      `UPDATE instructor_assignments
       SET status = $2
       WHERE instructor_id = $1`,
      [instructorId, status === 'active' ? 'active' : 'inactive']
    );

    await writeAudit(client, {
      actorId: actor.id,
      action: `instructor.account.${status}`,
      entityType: 'user',
      entityId: instructorId,
      metadata: { reason: reason || null },
      ip,
    });

    // Create a notification only when the status actually changes.
    if (previousStatus !== status) {
      await insertNotification(client, {
        recipientId: instructorId,
        actorId: actor.id,
        type: `instructor_account_${status}`,
        kind: status === 'active' ? 'account-activated' : 'account-deactivated',
        title: status === 'active' ? 'Account activated' : 'Account deactivated',
        body: status === 'active'
          ? 'Your instructor account has been activated.'
          : `Your instructor account has been deactivated.${reason ? ` Reason: ${reason}` : ''}`,
        metadata: {
          instructorId,
          domain: instructor.domain_name,
        },
      });
    }

    return { id: instructorId, account_status: status };
  });
}

async function listInstructorStudents(instructorId, { page, limit }) {
  const instructor = await query(`SELECT 1 FROM users WHERE id = $1 AND role = 'instructor'`, [instructorId]);
  if (!instructor.rows[0]) throw new ApiError(404, 'Instructor not found', { code: 'INSTRUCTOR_NOT_FOUND' });
  const { rows } = await query(
    `SELECT sa.id AS application_id, u.id AS student_id, u.full_name, u.email, sa.status, sa.access_status, sa.decided_at,
            (SELECT COUNT(*) FROM student_project_tasks t WHERE t.student_id = u.id) AS tasks_total,
            (SELECT COUNT(*) FROM student_project_tasks t WHERE t.student_id = u.id AND t.submitted_at IS NOT NULL) AS tasks_completed,
            (SELECT COUNT(*) FROM student_project_tasks t WHERE t.student_id = u.id AND t.submitted_at IS NULL AND t.progress > 0 AND t.deadline >= CURRENT_DATE) AS tasks_in_progress,
            (SELECT COUNT(*) FROM student_project_tasks t WHERE t.student_id = u.id AND t.submitted_at IS NULL AND t.deadline < CURRENT_DATE) AS tasks_overdue,
            (SELECT COUNT(*) FROM student_project_tasks t WHERE t.student_id = u.id AND t.submitted_at IS NULL AND t.progress = 0 AND t.deadline >= CURRENT_DATE) AS tasks_todo,
            COUNT(*) OVER() AS total
     FROM student_applications sa JOIN users u ON u.id = sa.student_id
       WHERE sa.instructor_id = $1 AND sa.status = 'selected' AND sa.status <> 'rejected' ORDER BY u.full_name LIMIT $2 OFFSET $3`,
    [instructorId, limit, offsetOf({ page, limit })]
  );
  return toPage(rows, { page, limit });
}

async function listInstructorPendingStudents(instructorId, { page, limit }) {
  const instructor = await query(`SELECT 1 FROM users WHERE id = $1 AND role = 'instructor'`, [instructorId]);
  if (!instructor.rows[0]) throw new ApiError(404, 'Instructor not found', { code: 'INSTRUCTOR_NOT_FOUND' });
  const { rows } = await query(
    `SELECT sa.id AS application_id, u.id AS student_id, u.full_name, u.email,
            d.name AS domain_name, sa.status, sa.access_status, sa.created_at AS applied_at,
            COUNT(*) OVER() AS total
       FROM student_applications sa
       JOIN users u ON u.id = sa.student_id
       JOIN domains d ON d.id = sa.domain_id
      WHERE sa.status = 'pending'
        AND sa.domain_id IN (
          SELECT ia.domain_id FROM instructor_assignments ia
           WHERE ia.instructor_id = $1 AND ia.status = 'active'
        )
      ORDER BY sa.created_at DESC
      LIMIT $2 OFFSET $3`,
    [instructorId, limit, offsetOf({ page, limit })]
  );
  return toPage(rows, { page, limit });
}

async function listStudents({ domainId, instructorId, status, access, unassigned, search, page, limit }) {
  const params = [];
  const cond = ["status <> 'rejected'"];
  const add = (sql, value) => {
    params.push(value);
    cond.push(sql.replace('?', `$${params.length}`));
  };
  if (domainId) add('domain_id = ?', domainId);
  if (instructorId) add('instructor_id = ?', instructorId);
  if (status) add('status = ?', status);
  if (access) add('access_status = ?', access);
  if (unassigned) cond.push('is_unassigned = true');
  if (search) {
    params.push(likePattern(search));
    cond.push(`(full_name ILIKE $${params.length} OR email ILIKE $${params.length})`);
  }
  params.push(limit, offsetOf({ page, limit }));
  const { rows } = await query(
    `WITH base AS (
       SELECT sa.id AS application_id, u.id AS student_id, u.full_name, u.email, sp.contact_number,
              d.id AS domain_id, d.name AS domain_name, sa.status, sa.access_status,
              sa.instructor_id, iu.full_name AS instructor_name, sa.decided_at, sa.created_at AS applied_at,
              ${UNASSIGNED_SQL} AS is_unassigned
       FROM student_applications sa
       JOIN users u ON u.id = sa.student_id
       JOIN student_profiles sp ON sp.user_id = u.id
       JOIN domains d ON d.id = sa.domain_id
       LEFT JOIN users iu ON iu.id = sa.instructor_id)
     SELECT *, COUNT(*) OVER() AS total FROM base
     ${cond.length ? `WHERE ${cond.join(' AND ')}` : ''}
     ORDER BY full_name LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );
  return toPage(rows, { page, limit });
}

async function getStudent(studentId) {
  const { rows } = await query(
    `SELECT sa.id AS application_id, u.id AS student_id, u.full_name, u.email,
            sp.father_name, sp.contact_number, sp.education,
            u.created_at AS registered_at,
            d.name AS domain_name, sa.status, sa.access_status,
            sa.decided_at, sa.created_at AS applied_at,
            iu.full_name AS instructor_name, sa.instructor_id,
            (SELECT COUNT(*) FROM student_project_tasks t WHERE t.student_id = u.id) AS tasks_total,
            (SELECT COUNT(*) FROM student_project_tasks t WHERE t.student_id = u.id AND (t.progress >= 100 OR t.submitted_at IS NOT NULL)) AS tasks_completed,
            (SELECT COUNT(*) FROM student_project_tasks t WHERE t.student_id = u.id AND t.progress < 100 AND t.submitted_at IS NULL AND t.progress > 0 AND t.deadline >= CURRENT_DATE) AS tasks_in_progress,
            (SELECT COUNT(*) FROM student_project_tasks t WHERE t.student_id = u.id AND t.progress < 100 AND t.submitted_at IS NULL AND t.deadline < CURRENT_DATE) AS tasks_overdue,
            (SELECT COUNT(*) FROM student_project_tasks t WHERE t.student_id = u.id AND t.progress = 0 AND t.submitted_at IS NULL AND t.deadline >= CURRENT_DATE) AS tasks_todo,
            (SELECT COUNT(*) FROM student_project_task_updates upd JOIN student_project_tasks t ON t.id = upd.task_id WHERE t.student_id = u.id AND upd.status = 'approved') AS approved_updates_count,
            (SELECT COUNT(*) FROM student_project_task_updates upd JOIN student_project_tasks t ON t.id = upd.task_id WHERE t.student_id = u.id AND upd.status = 'pending') AS pending_updates_count,
            (SELECT COUNT(*) FROM student_project_task_updates upd JOIN student_project_tasks t ON t.id = upd.task_id WHERE t.student_id = u.id AND upd.status = 'rejected') AS rejected_updates_count,
            (SELECT COUNT(*) FROM student_project_task_updates upd JOIN student_project_tasks t ON t.id = upd.task_id WHERE t.student_id = u.id AND upd.status = 'revision_requested') AS revision_updates_count,
            COALESCE((SELECT ROUND(AVG(t.progress)) FROM student_project_tasks t WHERE t.student_id = u.id), 0) AS overall_progress
       FROM student_applications sa
       JOIN users u ON u.id = sa.student_id
       JOIN student_profiles sp ON sp.user_id = u.id
       JOIN domains d ON d.id = sa.domain_id
       LEFT JOIN users iu ON iu.id = sa.instructor_id
      WHERE sa.student_id = $1 AND sa.access_status <> 'blocked' AND sa.status <> 'rejected'`,
    [studentId]
  );
  if (!rows[0]) throw new ApiError(404, 'Student not found', { code: 'STUDENT_NOT_FOUND' });
  const tasks = await studentProjectTaskService.listPersonalTasks(studentId, 'manager');
  return { ...rows[0], tasks };
}

async function getVerifiedProgressOverview({ domain, search } = {}) {
  const params = [];
  const where = [`sa.status = 'selected'`, `sa.access_status <> 'blocked'`];
  if (domain && domain !== 'All') {
    params.push(domain);
    where.push(`d.name = $${params.length}`);
  }
  const pattern = likePattern(search);
  if (pattern) {
    params.push(pattern);
    where.push(`(su.full_name ILIKE $${params.length} OR t.title ILIKE $${params.length} OR iu.full_name ILIKE $${params.length})`);
  }

  const { rows: taskRows } = await query(
    `SELECT t.id, t.student_id, t.title, t.details, t.deadline, t.progress, t.submitted_at, t.created_at,
            CASE WHEN t.progress >= 100 THEN 'completed'
                 WHEN t.submitted_at IS NOT NULL THEN 'submitted'
                 WHEN t.progress > 0 THEN 'in progress'
                 ELSE 'todo' END AS status,
            su.full_name AS student_name, su.email AS student_email,
            d.name AS domain_name,
            iu.full_name AS instructor_name
       FROM student_project_tasks t
       JOIN users su ON su.id = t.student_id
       JOIN domains d ON d.id = t.domain_id
       JOIN student_applications sa ON sa.student_id = t.student_id AND sa.domain_id = t.domain_id
       LEFT JOIN users iu ON iu.id = sa.instructor_id
      WHERE ${where.join(' AND ')}
      ORDER BY t.created_at DESC`,
    params
  );

  if (!taskRows.length) {
    return {
      summary: {
        totalTasks: 0,
        avgApprovedProgress: 0,
        completedTasks: 0,
        approvedUpdates: 0,
        pendingUpdates: 0,
        rejectedUpdates: 0,
        revisionUpdates: 0,
      },
      tasks: [],
    };
  }

  const taskIds = taskRows.map((r) => r.id);
  const [updateRows, historyRows] = await Promise.all([
    query(
      `SELECT u.id, u.task_id, u.update_date AS date, u.work, u.hours,
              u.claimed_progress, u.approved_progress, u.previous_approved_progress, u.status,
              u.evidence_url, u.evidence_filename, u.evidence_mime_type, u.evidence_size_bytes,
              u.instructor_feedback, u.reviewed_by, ru.full_name AS reviewer_name,
              u.reviewed_at, u.created_at AS timestamp, u.updated_at
         FROM student_project_task_updates u
         LEFT JOIN users ru ON ru.id = u.reviewed_by
        WHERE u.task_id = ANY($1::uuid[])
        ORDER BY u.update_date DESC, u.created_at DESC`,
      [taskIds]
    ),
    query(
      `SELECT h.*, au.full_name AS actor_name, au.role AS actor_role
         FROM student_project_task_progress_history h
         LEFT JOIN users au ON au.id = h.actor_id
        WHERE h.task_id = ANY($1::uuid[])
        ORDER BY h.created_at DESC`,
      [taskIds]
    ),
  ]);

  const updatesByTask = new Map(taskIds.map((id) => [id, []]));
  const historyByTask = new Map(taskIds.map((id) => [id, []]));
  let approvedUpdates = 0;
  let pendingUpdates = 0;
  let rejectedUpdates = 0;
  let revisionUpdates = 0;

  for (const row of updateRows.rows) {
    const mapped = studentProjectTaskService.mapUpdate(row, 'manager');
    updatesByTask.get(row.task_id).push(mapped);
    if (mapped.status === 'approved') approvedUpdates += 1;
    else if (mapped.status === 'pending') pendingUpdates += 1;
    else if (mapped.status === 'rejected') rejectedUpdates += 1;
    else if (mapped.status === 'revision_requested') revisionUpdates += 1;
  }
  for (const row of historyRows.rows) {
    historyByTask.get(row.task_id).push(studentProjectTaskService.mapHistory(row));
  }

  const tasks = taskRows.map((row) => {
    const updates = updatesByTask.get(row.id) || [];
    const history = historyByTask.get(row.id) || [];
    const pending = updates.filter((u) => u.status === 'pending');
    const approved = updates.filter((u) => u.status === 'approved');
    const rejected = updates.filter((u) => u.status === 'rejected');
    const revision = updates.filter((u) => u.status === 'revision_requested');
    return {
      id: row.id,
      studentId: row.student_id,
      studentName: row.student_name,
      studentEmail: row.student_email,
      domain: row.domain_name,
      instructorName: row.instructor_name || 'Unassigned',
      title: row.title,
      details: row.details,
      deadline: row.deadline,
      status: row.status,
      approvedProgress: Number(row.progress || 0),
      latestPendingClaim: pending.find((u) => u.claimedProgress !== null)?.claimedProgress ?? null,
      approvedUpdatesCount: approved.length,
      pendingUpdatesCount: pending.length,
      rejectedUpdatesCount: rejected.length,
      revisionUpdatesCount: revision.length,
      updates,
      progressHistory: history,
    };
  });

  const avgApprovedProgress = tasks.length
    ? Math.round(tasks.reduce((sum, t) => sum + t.approvedProgress, 0) / tasks.length)
    : 0;
  const completedTasks = tasks.filter((t) => t.approvedProgress >= 100).length;

  return {
    summary: {
      totalTasks: tasks.length,
      avgApprovedProgress,
      completedTasks,
      approvedUpdates,
      pendingUpdates,
      rejectedUpdates,
      revisionUpdates,
    },
    tasks,
  };
}

module.exports = {
  getDashboard, listDomains, listInstructorApplications, listActiveInstructors, getInstructorProfile, getInstructorApplication, getInstructorCv,
  decideInstructorApplication, setInstructorAccountStatus, listInstructorStudents, listInstructorPendingStudents, listStudents, getStudent, getVerifiedProgressOverview,
};
