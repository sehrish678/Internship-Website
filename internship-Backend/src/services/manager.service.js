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
    query(`WITH monthly_applications AS (
             SELECT date_trunc('month', sa.created_at) AS month, COUNT(*) AS applied
             FROM student_applications sa
             WHERE sa.created_at >= date_trunc('month', now()) - interval '11 months'
             GROUP BY 1
           ), monthly_enrollments AS (
             SELECT date_trunc('month', sa.decided_at) AS month, COUNT(*) AS enrolled
             FROM student_applications sa
             WHERE sa.status = 'selected' AND sa.access_status = 'active'
               AND sa.decided_at >= date_trunc('month', now()) - interval '11 months'
             GROUP BY 1
           ), months AS (
             SELECT month FROM monthly_applications
             UNION
             SELECT month FROM monthly_enrollments
           )
           SELECT to_char(months.month, 'YYYY-MM') AS month,
                  COALESCE(monthly_applications.applied, 0) AS applied,
                  COALESCE(monthly_enrollments.enrolled, 0) AS enrolled
           FROM months
           LEFT JOIN monthly_applications USING (month)
           LEFT JOIN monthly_enrollments USING (month)
           ORDER BY months.month`),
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
        title: 'Student progress update',
        body: `${r.domain_name} · ${progressText} (${Number(r.hours)}h logged)`,
        createdAt: r.created_at,
        link: '/manager/reports',
      };
    }),
    ...recentApplications.rows.map((r) => ({
      id: `app-${r.id}`,
      kind: 'student-application',
      title: 'Student application update',
      body: `Applied to ${r.domain_name}`,
      createdAt: r.created_at,
      link: '/manager/reports',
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
            u.id AS instructor_id,
            CASE WHEN ia.status = 'pending' THEN u.full_name ELSE NULL END AS full_name,
            CASE WHEN ia.status = 'pending' THEN u.email ELSE NULL END AS email,
            CASE WHEN ia.status = 'pending' THEN u.avatar_storage_key ELSE NULL END AS avatar_storage_key,
            u.account_status,
            CASE WHEN ia.status = 'pending' THEN d.id ELSE NULL END AS domain_id,
            CASE WHEN ia.status = 'pending' THEN d.name ELSE NULL END AS domain_name,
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
    `SELECT u.id, u.full_name, u.account_status, u.avatar_storage_key,
            d.id AS domain_id, d.name AS domain_name,
            ia.status AS assignment_status,
            (SELECT COUNT(*) FROM student_applications sa WHERE sa.instructor_id = u.id AND sa.status = 'selected' AND sa.access_status = 'active') AS students_count
       FROM users u
       JOIN instructor_applications app ON app.instructor_id = u.id AND app.status = 'approved'
       JOIN instructor_assignments ia ON ia.instructor_id = u.id AND ia.status = 'active'
       LEFT JOIN domains d ON d.id = ia.domain_id
      WHERE u.role = 'instructor' AND u.account_status = 'active'
      ORDER BY u.full_name`
  );
  return rows.map((row) => ({
    id: row.id,
    full_name: row.full_name,
    avatar_storage_key: row.avatar_storage_key,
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
    `SELECT u.id, u.full_name, u.email, u.account_status, u.avatar_storage_key, u.created_at AS registered_at,
            ip.father_name, ip.contact_number, ip.qualifications,
            ip.cv_original_name, ip.cv_mime_type, ip.cv_size_bytes,
            ia.id AS application_id, ia.status AS application_status,
            ia.submitted_at, ia.decided_at, ia.decision_note,
            d.id AS domain_id, d.name AS domain_name,
            (SELECT COUNT(*) FROM student_applications sa
              WHERE sa.instructor_id = u.id AND sa.status = 'selected' AND sa.access_status = 'active') AS assigned_students,
            (SELECT COUNT(*) FROM student_project_tasks t JOIN student_applications sa ON sa.student_id = t.student_id AND sa.instructor_id = u.id AND sa.status = 'selected' AND sa.access_status = 'active') AS total_tasks,
            (SELECT COUNT(*) FROM student_project_tasks t JOIN student_applications sa ON sa.student_id = t.student_id AND sa.instructor_id = u.id AND sa.status = 'selected' AND sa.access_status = 'active' WHERE COALESCE((SELECT upd.approved_progress FROM student_project_task_updates upd WHERE upd.task_id = t.id AND upd.status = 'approved' ORDER BY upd.update_date DESC, upd.created_at DESC LIMIT 1), 0) >= 100) AS completed_tasks,
            (SELECT COUNT(*) FROM student_project_tasks t JOIN student_applications sa ON sa.student_id = t.student_id AND sa.instructor_id = u.id AND sa.status = 'selected' AND sa.access_status = 'active' WHERE t.deadline < CURRENT_DATE AND COALESCE((SELECT upd.approved_progress FROM student_project_task_updates upd WHERE upd.task_id = t.id AND upd.status = 'approved' ORDER BY upd.update_date DESC, upd.created_at DESC LIMIT 1), 0) < 100) AS missed_deadlines,
            (SELECT COALESCE(ROUND(AVG(COALESCE((SELECT upd.approved_progress FROM student_project_task_updates upd WHERE upd.task_id = t.id AND upd.status = 'approved' ORDER BY upd.update_date DESC, upd.created_at DESC LIMIT 1), 0))), 0)
               FROM student_project_tasks t JOIN student_applications sa ON sa.student_id = t.student_id AND sa.instructor_id = u.id AND sa.status = 'selected' AND sa.access_status = 'active') AS approved_progress_avg
       FROM users u
       LEFT JOIN instructor_profiles ip ON ip.user_id = u.id
       JOIN instructor_applications ia ON ia.instructor_id = u.id
       LEFT JOIN domains d ON d.id = ia.domain_id
      WHERE u.id = $1 AND u.role = 'instructor'`,
    [instructorId]
  );
  if (!rows[0]) {
    throw new ApiError(404, 'Instructor not found', { code: 'INSTRUCTOR_NOT_FOUND' });
  }
  const instructor = rows[0];
  const performance = {
    id: instructor.id,
    full_name: instructor.full_name,
    avatar_url: instructor.avatar_storage_key ? `/api/auth/avatar/${instructor.id}?v=${encodeURIComponent(instructor.avatar_storage_key)}` : null,
    email: instructor.email,
    account_status: instructor.account_status,
    application_id: instructor.application_id,
    application_status: instructor.application_status,
    domain_id: instructor.domain_id,
    domain_name: instructor.domain_name,
    assigned_students: Number(instructor.assigned_students || 0),
    total_tasks: Number(instructor.total_tasks || 0),
    completed_tasks: Number(instructor.completed_tasks || 0),
    missed_deadlines: Number(instructor.missed_deadlines || 0),
    approved_progress_avg: Number(instructor.approved_progress_avg || 0),
  };
  if (instructor.application_status !== 'pending') return performance;
  return {
    ...instructor,
    ...performance,
    cv_download_path: instructor.cv_original_name && instructor.application_id
      ? `/api/manager/instructor-applications/${instructor.application_id}/cv`
      : null,
  };
}

async function getInstructorWorkload(instructorId) {
  const profile = await getInstructorProfile(instructorId);
  if (profile.application_status !== 'approved') {
    throw new ApiError(404, 'Approved instructor not found', { code: 'INSTRUCTOR_NOT_FOUND' });
  }
  const { rows } = await query(
    `SELECT u.id, u.full_name, u.email, u.avatar_storage_key
       FROM student_applications sa
       JOIN users u ON u.id = sa.student_id
      WHERE sa.instructor_id = $1
        AND sa.status = 'selected'
        AND sa.access_status = 'active'
      ORDER BY u.full_name`,
    [instructorId]
  );
  const tasks = await studentProjectTaskService.listInstructorProjectTasks(instructorId);
  const tasksByStudent = new Map(rows.map((student) => [student.id, []]));
  for (const task of tasks) {
    const studentTasks = tasksByStudent.get(task.studentId);
    if (!studentTasks) continue;
    studentTasks.push({
      ...task,
      description: task.details || '',
      updates: (task.updates || []).filter((update) => update.status === 'approved'),
    });
  }
  return {
    instructor: {
      id: profile.id,
      name: profile.full_name,
      email: profile.email,
      avatarUrl: profile.avatar_url,
      domain: profile.domain_name,
      status: profile.account_status === 'active' ? 'active' : 'blocked',
    },
    students: rows.map((student) => ({
      id: student.id,
      name: student.full_name,
      email: student.email,
      avatarUrl: student.avatar_storage_key ? `/api/auth/avatar/${student.id}?v=${encodeURIComponent(student.avatar_storage_key)}` : null,
      projects: tasksByStudent.get(student.id) || [],
    })),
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
  if (rows[0].status !== 'pending') throw new ApiError(404, 'Reviewed application details are unavailable', { code: 'APPLICATION_DETAILS_HIDDEN' });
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
    `SELECT ip.cv_storage_key, ip.cv_original_name, ip.cv_mime_type, ia.instructor_id, ia.status
     FROM instructor_applications ia JOIN instructor_profiles ip ON ip.user_id = ia.instructor_id WHERE ia.id = $1`,
    [applicationId]
  );
  if (!rows[0]) throw new ApiError(404, 'Instructor application not found', { code: 'APPLICATION_NOT_FOUND' });
  if (rows[0].status !== 'pending') throw new ApiError(404, 'Reviewed application files are unavailable', { code: 'APPLICATION_DETAILS_HIDDEN' });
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

async function getVerifiedProgressOverview({ domain } = {}) {
  const params = [];
  const domainFilter = domain && domain !== 'All domains' ? (params.push(domain), `AND d.name = $${params.length}`) : '';
  const [taskRows, updateRows] = await Promise.all([
    query(
      `WITH verified_tasks AS (
         SELECT t.id, d.name AS domain,
                COALESCE((SELECT upd.approved_progress
                            FROM student_project_task_updates upd
                           WHERE upd.task_id = t.id AND upd.status = 'approved'
                           ORDER BY upd.update_date DESC, upd.created_at DESC LIMIT 1), 0) AS progress
           FROM student_project_tasks t
           JOIN domains d ON d.id = t.domain_id
           JOIN student_applications sa ON sa.student_id = t.student_id AND sa.domain_id = t.domain_id
          WHERE sa.status = 'selected' AND sa.access_status <> 'blocked' ${domainFilter}
       )
       SELECT domain, COUNT(*) AS tasks,
              COUNT(*) FILTER (WHERE progress >= 100) AS completed,
              COALESCE(ROUND(AVG(progress)), 0) AS average_approved_progress
         FROM verified_tasks GROUP BY domain ORDER BY domain`,
      params
    ),
    query(
      `SELECT d.name AS domain,
              COUNT(*) FILTER (WHERE u.status = 'approved') AS approved_updates,
              COUNT(*) FILTER (WHERE u.status = 'pending') AS pending_updates,
              COUNT(*) FILTER (WHERE u.status = 'rejected') AS rejected_updates,
              COUNT(*) FILTER (WHERE u.status = 'revision_requested') AS revision_updates
         FROM student_project_task_updates u
         JOIN student_project_tasks t ON t.id = u.task_id
         JOIN domains d ON d.id = t.domain_id
         JOIN student_applications sa ON sa.student_id = t.student_id AND sa.domain_id = t.domain_id
        WHERE sa.status = 'selected' AND sa.access_status <> 'blocked' ${domainFilter}
        GROUP BY d.name`,
      params
    ),
  ]);
  const updatesByDomain = new Map(updateRows.rows.map((row) => [row.domain, row]));
  const domains = taskRows.rows.map((row) => {
    const updates = updatesByDomain.get(row.domain) || {};
    return {
      domain: row.domain,
      tasks: Number(row.tasks || 0),
      completed: Number(row.completed || 0),
      averageApprovedProgress: Number(row.average_approved_progress || 0),
      approvedUpdates: Number(updates.approved_updates || 0),
      pendingUpdates: Number(updates.pending_updates || 0),
      rejectedUpdates: Number(updates.rejected_updates || 0),
      revisionUpdates: Number(updates.revision_updates || 0),
    };
  });
  const sum = (key) => domains.reduce((total, row) => total + row[key], 0);
  const taskCount = sum('tasks');
  return {
    summary: {
      totalTasks: taskCount,
      avgApprovedProgress: taskCount ? Math.round(domains.reduce((total, row) => total + row.averageApprovedProgress * row.tasks, 0) / taskCount) : 0,
      completedTasks: sum('completed'),
      approvedUpdates: sum('approvedUpdates'),
      pendingUpdates: sum('pendingUpdates'),
      rejectedUpdates: sum('rejectedUpdates'),
      revisionUpdates: sum('revisionUpdates'),
    },
    domains,
  };
}

module.exports = {
  getDashboard, listDomains, listInstructorApplications, listActiveInstructors, getInstructorProfile, getInstructorWorkload, getInstructorApplication, getInstructorCv,
  decideInstructorApplication, setInstructorAccountStatus, getVerifiedProgressOverview,
};
