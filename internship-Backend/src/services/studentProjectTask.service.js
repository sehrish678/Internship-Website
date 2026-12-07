'use strict';
const fs = require('fs');
const path = require('path');
const env = require('../config/env');
const { query, withTransaction } = require('../db/pool');
const ApiError = require('../utils/ApiError');
const { writeAudit } = require('../utils/audit');
const { likePattern } = require('../utils/pagination');

const taskColumns = `t.id, t.student_id, t.title, t.details, t.deadline, t.progress, t.submitted_at,
  t.original_filename, t.mime_type, t.size_bytes, t.created_at, d.name AS domain,
  CASE WHEN t.progress >= 100 THEN 'completed'
       WHEN t.submitted_at IS NOT NULL THEN 'submitted'
       WHEN t.progress > 0 THEN 'in progress'
       ELSE 'todo' END AS status`;

const updateSelectColumns = `u.id, u.task_id, u.update_date AS date, u.work, u.hours,
  u.claimed_progress, u.approved_progress, u.previous_approved_progress, u.status,
  u.evidence_url, u.evidence_filename, u.evidence_mime_type, u.evidence_size_bytes,
  u.instructor_feedback, u.reviewed_by, ru.full_name AS reviewer_name,
  u.reviewed_at, u.created_at AS timestamp, u.updated_at`;

function evidenceFileUrl(updateId, viewerRole = 'student') {
  if (viewerRole === 'manager') return `/api/manager/daily-updates/${updateId}/evidence`;
  if (viewerRole === 'instructor') return `/api/instructor/daily-updates/${updateId}/evidence`;
  return `/api/student/project-tasks/updates/${updateId}/evidence`;
}

function mapUpdate(row, viewerRole = 'student') {
  const status = row.status || 'pending';
  const claimedProgress = row.claimed_progress !== null && row.claimed_progress !== undefined
    ? Number(row.claimed_progress)
    : null;
  const approvedProgress = row.approved_progress !== null && row.approved_progress !== undefined
    ? Number(row.approved_progress)
    : null;

  return {
    id: row.id,
    taskId: row.task_id,
    date: row.date,
    work: row.work,
    hours: Number(row.hours),
    claimedProgress,
    approvedProgress,
    previousApprovedProgress: Number(row.previous_approved_progress || 0),
    // Never treat unapproved claims as actual progress
    progress: status === 'approved' && approvedProgress !== null ? approvedProgress : null,
    status,
    evidenceUrl: row.evidence_url || null,
    evidenceFile: row.evidence_filename
      ? {
          name: row.evidence_filename,
          type: row.evidence_mime_type,
          size: Number(row.evidence_size_bytes || 0),
          url: evidenceFileUrl(row.id, viewerRole),
        }
      : null,
    instructorFeedback: row.instructor_feedback || null,
    reviewedBy: row.reviewed_by || null,
    reviewerName: row.reviewer_name || null,
    reviewedAt: row.reviewed_at || null,
    timestamp: row.timestamp,
    updatedAt: row.updated_at || row.timestamp,
  };
}

function mapHistory(row) {
  return {
    id: row.id,
    taskId: row.task_id,
    updateId: row.update_id || null,
    actorId: row.actor_id,
    actorName: row.actor_name || null,
    actorRole: row.actor_role || null,
    action: row.action,
    previousProgress: Number(row.previous_progress || 0),
    claimedProgress: row.claimed_progress !== null && row.claimed_progress !== undefined
      ? Number(row.claimed_progress)
      : null,
    newProgress: Number(row.new_progress || 0),
    comment: row.comment || null,
    createdAt: row.created_at,
  };
}

function mapTask(row, updates = [], deadlineHistory = [], progressHistory = []) {
  const hasFile = Boolean(row.original_filename);
  const fileUrl = hasFile && row.storage_key ? `/api/student/project-tasks/${row.id}/file` : null;
  const approvedProgress = Number(row.progress || 0);
  const pendingUpdates = updates.filter((u) => u.status === 'pending');
  const approvedUpdates = updates.filter((u) => u.status === 'approved');
  const rejectedUpdates = updates.filter((u) => u.status === 'rejected');
  const revisionUpdates = updates.filter((u) => u.status === 'revision_requested');
  const latestPendingClaim = pendingUpdates.find((u) => u.claimedProgress !== null)?.claimedProgress ?? null;

  return {
    id: row.id,
    studentId: row.student_id,
    title: row.title,
    details: row.details,
    deadline: row.deadline,
    domain: row.domain,
    progress: approvedProgress,
    approvedProgress,
    pendingClaimedProgress: latestPendingClaim,
    approvedUpdatesCount: approvedUpdates.length,
    pendingUpdatesCount: pendingUpdates.length,
    rejectedUpdatesCount: rejectedUpdates.length,
    revisionUpdatesCount: revisionUpdates.length,
    status: row.status,
    submittedAt: row.submitted_at,
    files: hasFile
      ? [{ name: row.original_filename, size: row.size_bytes, type: row.mime_type, url: fileUrl }]
      : [],
    updates,
    deadlineHistory,
    progressHistory,
    createdAt: row.created_at,
  };
}

async function getPersonalTask(studentId, taskId, db = { query }, lock = false) {
  const { rows } = await db.query(
    `SELECT ${taskColumns}
     FROM student_project_tasks t JOIN domains d ON d.id = t.domain_id
     WHERE t.student_id = $1 AND t.id = $2${lock ? ' FOR UPDATE OF t' : ''}`,
    [studentId, taskId]
  );
  const task = rows[0];
  if (!task) throw new ApiError(404, 'Task not found', { code: 'TASK_NOT_FOUND' });
  return task;
}

async function getTaskResponse(studentId, taskId, viewerRole = 'student') {
  const row = await getPersonalTask(studentId, taskId);
  const [updates, history, progressHistory] = await Promise.all([
    query(
      `SELECT ${updateSelectColumns}
       FROM student_project_task_updates u
       LEFT JOIN users ru ON ru.id = u.reviewed_by
       WHERE u.task_id = $1
       ORDER BY u.update_date DESC, u.created_at DESC`,
      [taskId]
    ),
    query(
      `SELECT old_date, new_date, created_at AS timestamp
       FROM student_project_task_deadline_history WHERE task_id = $1 ORDER BY created_at`,
      [taskId]
    ),
    query(
      `SELECT h.*, au.full_name AS actor_name, au.role AS actor_role
       FROM student_project_task_progress_history h
       LEFT JOIN users au ON au.id = h.actor_id
       WHERE h.task_id = $1
       ORDER BY h.created_at DESC`,
      [taskId]
    ),
  ]);
  return mapTask(
    row,
    updates.rows.map((u) => mapUpdate(u, viewerRole)),
    history.rows.map((item) => ({
      oldDate: item.old_date,
      newDate: item.new_date,
      timestamp: item.timestamp,
    })),
    progressHistory.rows.map(mapHistory)
  );
}

async function listPersonalTasks(studentId, viewerRole = 'student') {
  const { rows } = await query(
    `SELECT ${taskColumns}, t.storage_key
     FROM student_project_tasks t JOIN domains d ON d.id = t.domain_id
     WHERE t.student_id = $1 ORDER BY t.created_at DESC`,
    [studentId]
  );
  if (!rows.length) return [];

  const taskIds = rows.map((row) => row.id);
  const [updates, history, progressHistory] = await Promise.all([
    query(
      `SELECT ${updateSelectColumns}
       FROM student_project_task_updates u
       LEFT JOIN users ru ON ru.id = u.reviewed_by
       WHERE u.task_id = ANY($1::uuid[])
       ORDER BY u.update_date DESC, u.created_at DESC`,
      [taskIds]
    ),
    query(
      `SELECT task_id, old_date, new_date, created_at AS timestamp
       FROM student_project_task_deadline_history WHERE task_id = ANY($1::uuid[])
       ORDER BY created_at`,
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
  const progressByTask = new Map(taskIds.map((id) => [id, []]));
  for (const update of updates.rows) {
    updatesByTask.get(update.task_id).push(mapUpdate(update, viewerRole));
  }
  for (const item of history.rows) {
    historyByTask.get(item.task_id).push({
      oldDate: item.old_date,
      newDate: item.new_date,
      timestamp: item.timestamp,
    });
  }
  for (const item of progressHistory.rows) {
    progressByTask.get(item.task_id).push(mapHistory(item));
  }
  return rows.map((row) =>
    mapTask(row, updatesByTask.get(row.id), historyByTask.get(row.id), progressByTask.get(row.id))
  );
}

async function createPersonalTask(studentId, { title, details, deadline }) {
  const { rows: applications } = await query(
    `SELECT domain_id FROM student_applications WHERE student_id = $1`,
    [studentId]
  );
  if (!applications[0]) {
    throw new ApiError(403, 'You must have a student application with a selected domain to create a task', {
      code: 'STUDENT_DOMAIN_REQUIRED',
    });
  }
  const { rows } = await query(
    `INSERT INTO student_project_tasks (student_id, domain_id, title, details, deadline, progress)
     VALUES ($1, $2, $3, $4, $5, 0) RETURNING id`,
    [studentId, applications[0].domain_id, title, details, deadline]
  );
  return getTaskResponse(studentId, rows[0].id);
}

async function updatePersonalTask() {
  throw new ApiError(403, 'Students cannot edit tasks or modify verified progress directly. Submit a daily update with evidence instead.', {
    code: 'STUDENT_TASK_EDIT_FORBIDDEN',
  });
}

async function updateInstructorDeadline(instructorId, taskId, deadline) {
  const studentId = await withTransaction(async (client) => {
    const { rows } = await client.query(
      `SELECT t.id, t.student_id, t.deadline, t.title, t.progress, u.full_name AS student_name, d.name AS domain_name
       FROM student_project_tasks t
       JOIN student_applications sa ON sa.student_id = t.student_id AND sa.domain_id = t.domain_id
       JOIN instructor_assignments ia ON ia.instructor_id = $1 AND ia.domain_id = t.domain_id AND ia.status = 'active'
       JOIN users u ON u.id = t.student_id
       JOIN domains d ON d.id = t.domain_id
       WHERE t.id = $2 AND sa.instructor_id = $1 AND sa.status = 'selected'
       FOR UPDATE OF t`,
      [instructorId, taskId]
    );
    const task = rows[0];
    if (!task) throw new ApiError(404, 'Task not found for an assigned student', { code: 'TASK_NOT_FOUND' });
    if (Number(task.progress) >= 100) {
      throw new ApiError(409, 'Completed tasks cannot have their deadline edited.', { code: 'COMPLETED_TASK_DEADLINE_LOCKED' });
    }
    if (String(task.deadline).slice(0, 10) === deadline) return task.student_id;
    await client.query(`INSERT INTO student_project_task_deadline_history (task_id, old_date, new_date) VALUES ($1, $2, $3)`, [taskId, task.deadline, deadline]);
    await client.query(`UPDATE student_project_tasks SET deadline = $2 WHERE id = $1`, [taskId, deadline]);
    await client.query(
      `INSERT INTO notifications (recipient_id, actor_id, type, title, body, metadata, source_key)
       VALUES ($1, $2, 'task_deadline_updated', 'Task deadline updated', $3, $4::jsonb, $5)
       ON CONFLICT (recipient_id, source_key) WHERE source_key IS NOT NULL DO NOTHING`,
      [task.student_id, instructorId, `${task.title} deadline changed to ${deadline}.`, JSON.stringify({ kind: 'task-deadline-updated', taskId, studentId: task.student_id, instructorId, domain: task.domain_name }), `task-deadline:${taskId}:${deadline}`]
    );
    return task.student_id;
  });
  return getTaskResponse(studentId, taskId, 'instructor');
}

async function listInstructorProjectTasks(instructorId) {
  const { rows } = await query(
    `SELECT ${taskColumns}, t.storage_key, u.full_name AS student_name
     FROM student_project_tasks t
     JOIN student_applications sa ON sa.student_id = t.student_id AND sa.domain_id = t.domain_id
     JOIN instructor_assignments ia ON ia.instructor_id = $1 AND ia.domain_id = t.domain_id AND ia.status = 'active'
     JOIN users u ON u.id = t.student_id JOIN domains d ON d.id = t.domain_id
     WHERE sa.instructor_id = $1 AND sa.status = 'selected' AND sa.access_status = 'active'
     ORDER BY t.deadline ASC`,
    [instructorId]
  );
  if (!rows.length) return [];
  const taskIds = rows.map((r) => r.id);
  const { rows: updateRows } = await query(
    `SELECT ${updateSelectColumns}
       FROM student_project_task_updates u
       LEFT JOIN users ru ON ru.id = u.reviewed_by
      WHERE u.task_id = ANY($1::uuid[])
      ORDER BY u.update_date DESC, u.created_at DESC`,
    [taskIds]
  );
  const byTask = new Map(taskIds.map((id) => [id, []]));
  for (const u of updateRows) byTask.get(u.task_id).push(mapUpdate(u, 'instructor'));
  return rows.map((row) => ({ ...mapTask(row, byTask.get(row.id)), studentName: row.student_name }));
}

async function deletePersonalTask() {
  throw new ApiError(403, 'Students cannot delete tasks after creation.', { code: 'STUDENT_TASK_DELETE_FORBIDDEN' });
}

async function addPersonalTaskUpdate(studentId, taskId, update, file = null) {
  const claimed = update.claimedProgress ?? update.progress ?? null;
  const evidenceUrl = update.evidenceUrl || null;
  if (!file && !evidenceUrl) {
    throw new ApiError(422, 'Work evidence is required. Attach a screenshot/file or provide an evidence link.', {
      code: 'EVIDENCE_REQUIRED',
      errors: [{ field: 'evidence', message: 'Attach a screenshot/file or provide an evidence link' }],
    });
  }

  await withTransaction(async (client) => {
    const task = await getPersonalTask(studentId, taskId, client, true);
    if (task.progress >= 100) {
      throw new ApiError(409, 'This task has already reached 100% instructor-verified completion', {
        code: 'TASK_ALREADY_COMPLETED',
      });
    }

    const storageKey = file ? `updates/${file.filename}` : null;
    const { rows: inserted } = await client.query(
      `INSERT INTO student_project_task_updates (
         task_id, update_date, work, hours, progress,
         claimed_progress, approved_progress, previous_approved_progress, status,
         evidence_url, evidence_storage_key, evidence_filename, evidence_mime_type, evidence_size_bytes
       )
       VALUES ($1, $2, $3, $4, NULL, $5, NULL, $6, 'pending', $7, $8, $9, $10, $11)
       RETURNING id`,
      [
        taskId,
        update.date,
        update.work,
        update.hours,
        claimed,
        task.progress,
        evidenceUrl,
        storageKey,
        file ? file.safeOriginalName : null,
        file ? file.mimetype : null,
        file ? file.size : null,
      ]
    );
    const updateId = inserted[0].id;

    // Record submission history without modifying official task progress
    await client.query(
      `INSERT INTO student_project_task_progress_history
         (task_id, update_id, actor_id, action, previous_progress, claimed_progress, new_progress, comment)
       VALUES ($1, $2, $3, 'submitted', $4, $5, $4, $6)`,
      [taskId, updateId, studentId, task.progress, claimed, update.work.slice(0, 300)]
    );

    const { rows: apps } = await client.query(
      `SELECT sa.instructor_id, d.name AS domain_name, u.full_name AS student_name
         FROM student_applications sa
         JOIN domains d ON d.id = sa.domain_id
         JOIN users u ON u.id = sa.student_id
        WHERE sa.student_id = $1 AND sa.status = 'selected'
          AND sa.access_status = 'active' AND sa.instructor_id IS NOT NULL`,
      [studentId]
    );
    if (apps[0]) {
      await client.query(
        `INSERT INTO notifications (recipient_id, actor_id, type, title, body, metadata)
         VALUES ($1, $2, 'daily_update_submitted', $3, $4, $5::jsonb)`,
        [
          apps[0].instructor_id,
          studentId,
          'Daily update awaiting verification',
          `${apps[0].student_name} submitted a daily update for "${task.title}"${claimed !== null ? ` (claimed ${claimed}%)` : ''}.`,
          JSON.stringify({
            kind: 'daily-update-submitted',
            studentId,
            taskId,
            updateId,
            domain: apps[0].domain_name,
          }),
        ]
      );
    }
  });
  return getTaskResponse(studentId, taskId, 'student');
}

async function resubmitPersonalTaskUpdate(studentId, updateId, update, file = null) {
  let targetTaskId = null;
  await withTransaction(async (client) => {
    const { rows } = await client.query(
      `SELECT u.*, t.student_id, t.progress AS task_progress, t.title AS task_title
         FROM student_project_task_updates u
         JOIN student_project_tasks t ON t.id = u.task_id
        WHERE u.id = $1 AND t.student_id = $2
        FOR UPDATE OF u, t`,
      [updateId, studentId]
    );
    const current = rows[0];
    if (!current) {
      throw new ApiError(404, 'Daily update not found', { code: 'UPDATE_NOT_FOUND' });
    }
    if (current.status !== 'revision_requested') {
      throw new ApiError(409, 'Only updates with Revision Requested status can be resubmitted', {
        code: 'UPDATE_NOT_REVISION_REQUESTED',
      });
    }

    const nextEvidenceUrl = update.evidenceUrl !== undefined ? update.evidenceUrl : current.evidence_url;
    const hasFile = Boolean(file || current.evidence_storage_key);
    if (!hasFile && !nextEvidenceUrl) {
      throw new ApiError(422, 'Work evidence is required. Attach a screenshot/file or provide an evidence link.', {
        code: 'EVIDENCE_REQUIRED',
      });
    }

    const claimed = update.claimedProgress !== undefined
      ? update.claimedProgress
      : (update.progress !== undefined ? update.progress : current.claimed_progress);

    await client.query(
      `UPDATE student_project_task_updates
          SET update_date = $2,
              work = $3,
              hours = $4,
              claimed_progress = $5,
              previous_approved_progress = $6,
              status = 'pending',
              approved_progress = NULL,
              instructor_feedback = NULL,
              reviewed_by = NULL,
              reviewed_at = NULL,
              evidence_url = $7,
              evidence_storage_key = COALESCE($8, evidence_storage_key),
              evidence_filename = COALESCE($9, evidence_filename),
              evidence_mime_type = COALESCE($10, evidence_mime_type),
              evidence_size_bytes = COALESCE($11, evidence_size_bytes)
        WHERE id = $1`,
      [
        updateId,
        update.date,
        update.work,
        update.hours,
        claimed,
        current.task_progress,
        nextEvidenceUrl,
        file ? `updates/${file.filename}` : null,
        file ? file.safeOriginalName : null,
        file ? file.mimetype : null,
        file ? file.size : null,
      ]
    );

    await client.query(
      `INSERT INTO student_project_task_progress_history
         (task_id, update_id, actor_id, action, previous_progress, claimed_progress, new_progress, comment)
       VALUES ($1, $2, $3, 'resubmitted', $4, $5, $4, $6)`,
      [current.task_id, updateId, studentId, current.task_progress, claimed, update.work.slice(0, 300)]
    );

    targetTaskId = current.task_id;
  });
  return getTaskResponse(studentId, targetTaskId, 'student');
}

async function listInstructorDailyUpdates(instructorId, { status = 'all', studentId, taskId, fromDate, toDate, search } = {}) {
  const params = [instructorId];
  const baseWhere = [
    `sa.instructor_id = $1`,
    `sa.status = 'selected'`,
    `sa.access_status = 'active'`,
    `ia.status = 'active'`,
  ];
  const where = [...baseWhere];

  if (status && status !== 'all') {
    params.push(status);
    where.push(`u.status = $${params.length}`);
  }
  if (studentId) {
    params.push(studentId);
    where.push(`t.student_id = $${params.length}`);
  }
  if (taskId) {
    params.push(taskId);
    where.push(`u.task_id = $${params.length}`);
  }
  if (fromDate) {
    params.push(fromDate);
    where.push(`u.update_date >= $${params.length}`);
  }
  if (toDate) {
    params.push(toDate);
    where.push(`u.update_date <= $${params.length}`);
  }
  const pattern = typeof search === 'string' && search.trim() ? likePattern(search.trim()) : null;
  if (pattern) {
    params.push(pattern);
    where.push(`(su.full_name ILIKE $${params.length} OR t.title ILIKE $${params.length} OR u.work ILIKE $${params.length})`);
  }

  const [countResult, result] = await Promise.all([
    query(
      `SELECT COUNT(*)::int AS total,
              COUNT(*) FILTER (WHERE u.status = 'pending')::int AS pending,
              COUNT(*) FILTER (WHERE u.status = 'approved')::int AS approved,
              COUNT(*) FILTER (WHERE u.status = 'rejected')::int AS rejected,
              COUNT(*) FILTER (WHERE u.status = 'revision_requested')::int AS revision_requested
         FROM student_project_task_updates u
         JOIN student_project_tasks t ON t.id = u.task_id
         JOIN student_applications sa ON sa.student_id = t.student_id AND sa.domain_id = t.domain_id
         JOIN instructor_assignments ia ON ia.instructor_id = $1 AND ia.domain_id = t.domain_id
        WHERE ${baseWhere.join(' AND ')}`,
      [instructorId]
    ),
    query(
    `SELECT ${updateSelectColumns},
            t.student_id, t.title AS task_title, t.details AS task_details,
            t.deadline AS task_deadline, t.progress AS task_approved_progress,
            su.full_name AS student_name, su.email AS student_email,
            d.name AS domain_name
       FROM student_project_task_updates u
       JOIN student_project_tasks t ON t.id = u.task_id
       JOIN users su ON su.id = t.student_id
       JOIN domains d ON d.id = t.domain_id
       JOIN student_applications sa ON sa.student_id = t.student_id AND sa.domain_id = t.domain_id
       JOIN instructor_assignments ia ON ia.instructor_id = $1 AND ia.domain_id = t.domain_id
       LEFT JOIN users ru ON ru.id = u.reviewed_by
      WHERE ${where.join(' AND ')}
      ORDER BY (u.status = 'pending') DESC, u.update_date DESC, u.created_at DESC
      LIMIT 250`,
    params
    ),
  ]);
  const counts = countResult.rows[0];
  const rows = result.rows;

  if (!rows.length) return { updates: [], counts };

  const taskIds = [...new Set(rows.map((r) => r.task_id))];
  const [approvedRows, historyRows] = await Promise.all([
    query(
      `SELECT ${updateSelectColumns}
         FROM student_project_task_updates u
         LEFT JOIN users ru ON ru.id = u.reviewed_by
        WHERE u.task_id = ANY($1::uuid[]) AND u.status = 'approved'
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

  const approvedByTask = new Map(taskIds.map((id) => [id, []]));
  const historyByTask = new Map(taskIds.map((id) => [id, []]));
  for (const row of approvedRows.rows) approvedByTask.get(row.task_id).push(mapUpdate(row, 'instructor'));
  for (const row of historyRows.rows) historyByTask.get(row.task_id).push(mapHistory(row));

  const updates = rows.map((row) => ({
    ...mapUpdate(row, 'instructor'),
    studentId: row.student_id,
    studentName: row.student_name,
    studentEmail: row.student_email,
    domain: row.domain_name,
    taskTitle: row.task_title,
    taskDetails: row.task_details,
    taskDeadline: row.task_deadline,
    taskApprovedProgress: Number(row.task_approved_progress || 0),
    previousApprovedUpdates: approvedByTask.get(row.task_id) || [],
    taskVerificationHistory: historyByTask.get(row.task_id) || [],
  }));
  return { updates, counts };
}

async function reviewDailyUpdate(instructorId, updateId, { decision, approvedProgress, feedback }, ip) {
  return withTransaction(async (client) => {
    const { rows } = await client.query(
      `SELECT u.*, t.id AS task_id, t.student_id, t.title AS task_title, t.progress AS current_task_progress,
              sa.instructor_id AS assigned_instructor_id, sa.status AS app_status, sa.access_status,
              d.name AS domain_name, ia.status AS assignment_status
         FROM student_project_task_updates u
         JOIN student_project_tasks t ON t.id = u.task_id
         JOIN domains d ON d.id = t.domain_id
         LEFT JOIN student_applications sa ON sa.student_id = t.student_id AND sa.domain_id = t.domain_id
         LEFT JOIN instructor_assignments ia ON ia.instructor_id = $2 AND ia.domain_id = t.domain_id AND ia.status = 'active'
        WHERE u.id = $1
        FOR UPDATE OF u, t`,
      [updateId, instructorId]
    );
    const current = rows[0];
    if (!current) {
      throw new ApiError(404, 'Daily update not found', { code: 'UPDATE_NOT_FOUND' });
    }
    if (
      current.assigned_instructor_id !== instructorId ||
      current.app_status !== 'selected' ||
      current.access_status !== 'active' ||
      current.assignment_status !== 'active'
    ) {
      throw new ApiError(403, 'You are not authorized to review this student update', {
        code: 'UPDATE_REVIEW_FORBIDDEN',
      });
    }
    if (current.status !== 'pending') {
      throw new ApiError(409, `This daily update has already been reviewed (${current.status})`, {
        code: 'UPDATE_ALREADY_REVIEWED',
      });
    }

    const prevProgress = Number(current.current_task_progress || 0);
    let nextStatus;
    let nextTaskProgress = prevProgress;
    let storedApprovedProgress = null;
    let historyAction;

    if (decision === 'approve') {
      const targetProgress = Number(approvedProgress);
      if (targetProgress < prevProgress) {
        throw new ApiError(
          422,
          `Approved progress (${targetProgress}%) cannot be lower than current verified progress (${prevProgress}%). Use Controlled Progress Correction with a documented reason if lowering is required.`,
          { code: 'PROGRESS_DECREASE_REQUIRES_CORRECTION' }
        );
      }
      nextStatus = 'approved';
      nextTaskProgress = targetProgress;
      storedApprovedProgress = targetProgress;
      historyAction = 'approved';

      await client.query(
        `UPDATE student_project_tasks SET progress = $2 WHERE id = $1`,
        [current.task_id, nextTaskProgress]
      );
    } else if (decision === 'reject') {
      nextStatus = 'rejected';
      historyAction = 'rejected';
    } else {
      nextStatus = 'revision_requested';
      historyAction = 'revision_requested';
    }

    await client.query(
      `UPDATE student_project_task_updates
          SET status = $2,
              approved_progress = $3,
              progress = COALESCE($3, progress),
              previous_approved_progress = $4,
              instructor_feedback = $5,
              reviewed_by = $6,
              reviewed_at = now()
        WHERE id = $1`,
      [updateId, nextStatus, storedApprovedProgress, prevProgress, feedback || null, instructorId]
    );

    await client.query(
      `INSERT INTO student_project_task_progress_history
         (task_id, update_id, actor_id, action, previous_progress, claimed_progress, new_progress, comment)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [
        current.task_id,
        updateId,
        instructorId,
        historyAction,
        prevProgress,
        current.claimed_progress,
        nextTaskProgress,
        feedback || null,
      ]
    );

    await writeAudit(client, {
      actorId: instructorId,
      action: `task_update.${historyAction}`,
      entityType: 'student_project_task_update',
      entityId: updateId,
      metadata: {
        taskId: current.task_id,
        previousProgress: prevProgress,
        claimedProgress: current.claimed_progress,
        newProgress: nextTaskProgress,
      },
      ip,
    });

    const titleMap = {
      approved: 'Daily update approved',
      rejected: 'Daily update rejected',
      revision_requested: 'Revision requested on daily update',
    };
    const bodyMap = {
      approved: `"${current.task_title}" verified progress is now ${nextTaskProgress}%.${feedback ? ` Feedback: ${feedback}` : ''}`,
      rejected: `Your update for "${current.task_title}" was rejected.${feedback ? ` Reason: ${feedback}` : ''}`,
      revision_requested: `Revision requested on "${current.task_title}".${feedback ? ` Note: ${feedback}` : ''}`,
    };

    await client.query(
      `INSERT INTO notifications (recipient_id, actor_id, type, title, body, metadata)
       VALUES ($1, $2, $3, $4, $5, $6::jsonb)`,
      [
        current.student_id,
        instructorId,
        `daily_update_${historyAction}`,
        titleMap[historyAction],
        bodyMap[historyAction],
        JSON.stringify({
          kind: `daily-update-${historyAction}`,
          studentId: current.student_id,
          taskId: current.task_id,
          updateId,
          domain: current.domain_name,
          approvedProgress: nextTaskProgress,
        }),
      ]
    );

    const { rows: refreshed } = await client.query(
      `SELECT ${updateSelectColumns}
         FROM student_project_task_updates u
         LEFT JOIN users ru ON ru.id = u.reviewed_by
        WHERE u.id = $1`,
      [updateId]
    );
    return {
      ...mapUpdate(refreshed[0], 'instructor'),
      taskApprovedProgress: nextTaskProgress,
    };
  });
}

async function correctTaskProgress(instructorId, taskId, { newProgress, reason }, ip) {
  return withTransaction(async (client) => {
    const { rows } = await client.query(
      `SELECT t.id, t.student_id, t.title, t.progress,
              sa.instructor_id AS assigned_instructor_id, sa.status AS app_status, sa.access_status,
              ia.status AS assignment_status, d.name AS domain_name
         FROM student_project_tasks t
         JOIN domains d ON d.id = t.domain_id
         LEFT JOIN student_applications sa ON sa.student_id = t.student_id AND sa.domain_id = t.domain_id
         LEFT JOIN instructor_assignments ia ON ia.instructor_id = $2 AND ia.domain_id = t.domain_id AND ia.status = 'active'
        WHERE t.id = $1
        FOR UPDATE OF t`,
      [taskId, instructorId]
    );
    const task = rows[0];
    if (!task) {
      throw new ApiError(404, 'Task not found', { code: 'TASK_NOT_FOUND' });
    }
    if (
      task.assigned_instructor_id !== instructorId ||
      task.app_status !== 'selected' ||
      task.access_status !== 'active' ||
      task.assignment_status !== 'active'
    ) {
      throw new ApiError(403, 'You are not authorized to adjust progress for this task', {
        code: 'TASK_CORRECTION_FORBIDDEN',
      });
    }

    const prev = Number(task.progress || 0);
    const next = Number(newProgress);
    if (prev === next) {
      throw new ApiError(422, `Verified progress is already ${next}%`, { code: 'NO_PROGRESS_CHANGE' });
    }

    await client.query(`UPDATE student_project_tasks SET progress = $2 WHERE id = $1`, [taskId, next]);
    await client.query(
      `INSERT INTO student_project_task_progress_history
         (task_id, update_id, actor_id, action, previous_progress, claimed_progress, new_progress, comment)
       VALUES ($1, NULL, $2, 'corrected', $3, NULL, $4, $5)`,
      [taskId, instructorId, prev, next, reason]
    );

    await writeAudit(client, {
      actorId: instructorId,
      action: 'task.progress.corrected',
      entityType: 'student_project_task',
      entityId: taskId,
      metadata: { previousProgress: prev, newProgress: next, reason },
      ip,
    });

    await client.query(
      `INSERT INTO notifications (recipient_id, actor_id, type, title, body, metadata)
       VALUES ($1, $2, 'task_progress_corrected', 'Task progress corrected', $3, $4::jsonb)`,
      [
        task.student_id,
        instructorId,
        `Instructor adjusted "${task.title}" verified progress from ${prev}% to ${next}%. Reason: ${reason}`,
        JSON.stringify({
          kind: 'task-progress-corrected',
          studentId: task.student_id,
          taskId,
          domain: task.domain_name,
        }),
      ]
    );

    return getTaskResponse(task.student_id, taskId, 'instructor');
  });
}

async function submitPersonalTask(studentId, taskId, file) {
  if (!file) {
    throw new ApiError(422, 'Attach a file to submit this task', {
      code: 'SUBMISSION_FILE_REQUIRED',
      errors: [{ field: 'file', message: 'A submission file is required' }],
    });
  }
  await withTransaction(async (client) => {
    const task = await getPersonalTask(studentId, taskId, client, true);
    if (task.submitted_at) {
      throw new ApiError(409, 'This task has already been submitted', { code: 'TASK_ALREADY_SUBMITTED' });
    }
    // Keep official progress under instructor control (never self-promote to 100%)
    await client.query(
      `UPDATE student_project_tasks
       SET submitted_at = now(), storage_key = $3, original_filename = $4,
           mime_type = $5, size_bytes = $6
       WHERE student_id = $1 AND id = $2`,
      [studentId, taskId, `submissions/${file.filename}`, file.safeOriginalName, file.mimetype, file.size]
    );
  });
  return getTaskResponse(studentId, taskId, 'student');
}

async function getPersonalTaskFile(studentId, taskId) {
  const task = await getPersonalTask(studentId, taskId);
  if (!task.storage_key) {
    throw new ApiError(404, 'No attachment found for this task', { code: 'TASK_FILE_NOT_FOUND' });
  }
  const absPath = path.resolve(env.storageRoot, task.storage_key);
  const rootPrefix = env.storageRoot.endsWith(path.sep) ? env.storageRoot : `${env.storageRoot}${path.sep}`;
  if (!absPath.startsWith(rootPrefix) || !fs.existsSync(absPath)) {
    throw new ApiError(404, 'Task attachment file is unavailable', { code: 'TASK_FILE_MISSING' });
  }
  return {
    filePath: absPath,
    mimeType: task.mime_type || 'application/octet-stream',
    filename: task.original_filename || 'attachment',
  };
}

async function getUpdateEvidenceFile(actor, updateId) {
  const { rows } = await query(
    `SELECT u.id, u.evidence_storage_key, u.evidence_filename, u.evidence_mime_type,
            t.student_id, sa.instructor_id
       FROM student_project_task_updates u
       JOIN student_project_tasks t ON t.id = u.task_id
       LEFT JOIN student_applications sa ON sa.student_id = t.student_id AND sa.domain_id = t.domain_id
      WHERE u.id = $1`,
    [updateId]
  );
  const row = rows[0];
  if (!row || !row.evidence_storage_key) {
    throw new ApiError(404, 'Evidence file not found', { code: 'EVIDENCE_FILE_NOT_FOUND' });
  }
  if (actor.role === 'student' && row.student_id !== actor.id) {
    throw new ApiError(403, 'Not authorized to access this evidence file', { code: 'FORBIDDEN' });
  }
  if (actor.role === 'instructor' && row.instructor_id !== actor.id) {
    throw new ApiError(403, 'Not authorized to access this student evidence file', { code: 'FORBIDDEN' });
  }
  const absPath = path.resolve(env.storageRoot, row.evidence_storage_key);
  const rootPrefix = env.storageRoot.endsWith(path.sep) ? env.storageRoot : `${env.storageRoot}${path.sep}`;
  if (!absPath.startsWith(rootPrefix) || !fs.existsSync(absPath)) {
    throw new ApiError(404, 'Evidence file is missing from storage', { code: 'EVIDENCE_FILE_MISSING' });
  }
  return {
    filePath: absPath,
    mimeType: row.evidence_mime_type || 'application/octet-stream',
    filename: row.evidence_filename || 'evidence',
  };
}

module.exports = {
  listPersonalTasks,
  createPersonalTask,
  updatePersonalTask,
  updateInstructorDeadline,
  listInstructorProjectTasks,
  deletePersonalTask,
  addPersonalTaskUpdate,
  resubmitPersonalTaskUpdate,
  listInstructorDailyUpdates,
  reviewDailyUpdate,
  correctTaskProgress,
  submitPersonalTask,
  getPersonalTaskFile,
  getUpdateEvidenceFile,
  mapUpdate,
  mapHistory,
};
