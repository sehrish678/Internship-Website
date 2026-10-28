'use strict';
const { query, withTransaction } = require('../db/pool');
const ApiError = require('../utils/ApiError');

const taskColumns = `t.id, t.student_id, t.title, t.details, t.deadline, t.progress, t.submitted_at,
  t.original_filename, t.mime_type, t.size_bytes, t.created_at, d.name AS domain,
  CASE WHEN t.submitted_at IS NOT NULL THEN 'submitted'
       WHEN t.progress > 0 THEN 'in progress'
       ELSE 'todo' END AS status`;

function mapTask(row, updates = [], deadlineHistory = []) {
  return {
    id: row.id,
    studentId: row.student_id,
    title: row.title,
    details: row.details,
    deadline: row.deadline,
    domain: row.domain,
    progress: row.progress,
    status: row.status,
    submittedAt: row.submitted_at,
    files: row.original_filename
      ? [{ name: row.original_filename, size: row.size_bytes, type: row.mime_type }]
      : [],
    updates,
    deadlineHistory,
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

async function getTaskResponse(studentId, taskId) {
  const row = await getPersonalTask(studentId, taskId);
  const [updates, history] = await Promise.all([
    query(
      `SELECT id, task_id, update_date AS date, work, hours, progress, created_at AS timestamp
       FROM student_project_task_updates WHERE task_id = $1 ORDER BY update_date, created_at`,
      [taskId]
    ),
    query(
      `SELECT old_date, new_date, created_at AS timestamp
       FROM student_project_task_deadline_history WHERE task_id = $1 ORDER BY created_at`,
      [taskId]
    ),
  ]);
  return mapTask(
    row,
    updates.rows.map((update) => ({
      id: update.id,
      taskId: update.task_id,
      date: update.date,
      work: update.work,
      hours: update.hours,
      progress: update.progress,
      timestamp: update.timestamp,
    })),
    history.rows.map((item) => ({
      oldDate: item.old_date,
      newDate: item.new_date,
      timestamp: item.timestamp,
    }))
  );
}

async function listPersonalTasks(studentId) {
  const { rows } = await query(
    `SELECT ${taskColumns}
     FROM student_project_tasks t JOIN domains d ON d.id = t.domain_id
     WHERE t.student_id = $1 ORDER BY t.created_at DESC`,
    [studentId]
  );
  if (!rows.length) return [];

  const taskIds = rows.map((row) => row.id);
  const [updates, history] = await Promise.all([
    query(
      `SELECT id, task_id, update_date AS date, work, hours, progress, created_at AS timestamp
       FROM student_project_task_updates WHERE task_id = ANY($1::uuid[])
       ORDER BY update_date, created_at`,
      [taskIds]
    ),
    query(
      `SELECT task_id, old_date, new_date, created_at AS timestamp
       FROM student_project_task_deadline_history WHERE task_id = ANY($1::uuid[])
       ORDER BY created_at`,
      [taskIds]
    ),
  ]);
  const updatesByTask = new Map(taskIds.map((id) => [id, []]));
  const historyByTask = new Map(taskIds.map((id) => [id, []]));
  for (const update of updates.rows) {
    updatesByTask.get(update.task_id).push({
      id: update.id,
      taskId: update.task_id,
      date: update.date,
      work: update.work,
      hours: update.hours,
      progress: update.progress,
      timestamp: update.timestamp,
    });
  }
  for (const item of history.rows) {
    historyByTask.get(item.task_id).push({
      oldDate: item.old_date,
      newDate: item.new_date,
      timestamp: item.timestamp,
    });
  }
  return rows.map((row) => mapTask(row, updatesByTask.get(row.id), historyByTask.get(row.id)));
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
    `INSERT INTO student_project_tasks (student_id, domain_id, title, details, deadline)
     VALUES ($1, $2, $3, $4, $5) RETURNING id`,
    [studentId, applications[0].domain_id, title, details, deadline]
  );
  return getTaskResponse(studentId, rows[0].id);
}

async function updatePersonalTask(studentId, taskId, changes) {
  await withTransaction(async (client) => {
    const task = await getPersonalTask(studentId, taskId, client, true);
    if (task.submitted_at) {
      throw new ApiError(409, 'Submitted tasks cannot be edited', { code: 'TASK_ALREADY_SUBMITTED' });
    }
    if (changes.deadline && changes.deadline !== task.deadline) {
      await client.query(
        `INSERT INTO student_project_task_deadline_history (task_id, old_date, new_date)
         VALUES ($1, $2, $3)`,
        [taskId, task.deadline, changes.deadline]
      );
    }
    await client.query(
      `UPDATE student_project_tasks
       SET title = COALESCE($3, title), details = COALESCE($4, details), deadline = COALESCE($5, deadline)
       WHERE student_id = $1 AND id = $2`,
      [studentId, taskId, changes.title ?? null, changes.details ?? null, changes.deadline ?? null]
    );
  });
  return getTaskResponse(studentId, taskId);
}

async function deletePersonalTask(studentId, taskId) {
  await withTransaction(async (client) => {
    const task = await getPersonalTask(studentId, taskId, client, true);
    if (task.submitted_at) {
      throw new ApiError(409, 'Submitted tasks cannot be deleted', { code: 'TASK_ALREADY_SUBMITTED' });
    }
    await client.query(
      'DELETE FROM student_project_tasks WHERE student_id = $1 AND id = $2',
      [studentId, taskId]
    );
  });
}

async function addPersonalTaskUpdate(studentId, taskId, update) {
  await withTransaction(async (client) => {
    const task = await getPersonalTask(studentId, taskId, client, true);
    if (task.submitted_at) {
      throw new ApiError(409, 'Submitted tasks cannot be updated', { code: 'TASK_ALREADY_SUBMITTED' });
    }
    await client.query(
      `INSERT INTO student_project_task_updates (task_id, update_date, work, hours, progress)
       VALUES ($1, $2, $3, $4, $5)`,
      [taskId, update.date, update.work, update.hours, update.progress]
    );
    await client.query(
      'UPDATE student_project_tasks SET progress = LEAST(99, $3) WHERE student_id = $1 AND id = $2',
      [studentId, taskId, update.progress]
    );
  });
  return getTaskResponse(studentId, taskId);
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
    await client.query(
      `UPDATE student_project_tasks
       SET progress = 100, submitted_at = now(), storage_key = $3, original_filename = $4,
           mime_type = $5, size_bytes = $6
       WHERE student_id = $1 AND id = $2`,
      [studentId, taskId, `submissions/${file.filename}`, file.safeOriginalName, file.mimetype, file.size]
    );
  });
  return getTaskResponse(studentId, taskId);
}

module.exports = {
  listPersonalTasks,
  createPersonalTask,
  updatePersonalTask,
  deletePersonalTask,
  addPersonalTaskUpdate,
  submitPersonalTask,
};
