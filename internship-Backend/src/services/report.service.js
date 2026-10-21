'use strict';
const { query } = require('../db/pool');
const ApiError = require('../utils/ApiError');
const { toPage, offsetOf } = require('../utils/pagination');
const { monthBounds, addMonths, weekBounds, DAY_MS } = require('../utils/dates');

const round1 = (n) => (n === null || n === undefined ? null : Math.round(n * 10) / 10);
const pct = (part, whole) => (whole > 0 ? round1((part / whole) * 100) : null);
const delta = (current, previous) => (current === null || previous === null || current === undefined || previous === undefined ? null : round1(current - previous));

function shapeRow(r) {
  return {
    studentId: r.student_id,
    studentName: r.student_name,
    domain: { id: r.domain_id, name: r.domain_name },
    instructor: { id: r.instructor_id, name: r.instructor_name },
    tasks: {
      assigned: r.tasks_assigned,
      submitted: r.tasks_submitted,
      onTime: r.tasks_on_time,
      late: r.tasks_late,
      missing: r.tasks_missing,
      // Transparent definition: on-time submissions / (tasks submitted + tasks missing). Tasks not yet due are ignored.
      onTimeRate: pct(r.tasks_on_time, r.tasks_submitted + r.tasks_missing),
      averageMarksPercent: round1(r.avg_marks_pct),
    },
    attendance: {
      classesHeld: r.classes_held,
      attended: r.attended,
      late: r.attended_late,
      absent: r.classes_held - r.attended,
      attendanceRate: pct(r.attended, r.classes_held),
    },
  };
}

// All statistics come from live records for [from, to). Tasks belong to the window by deadline,
// classes by start time. Only tasks/classes set after the student was selected are counted.
async function monthlyStats(from, to, scope = {}, paging = null) {
  const params = [from, to];
  const cond = [];
  const add = (sql, value) => {
    params.push(value);
    cond.push(sql.replace('?', `$${params.length}`));
  };
  if (scope.studentId) add('sa.student_id = ?', scope.studentId);
  if (scope.studentIds) add('sa.student_id = ANY(?::uuid[])', scope.studentIds);
  if (scope.instructorId) add('sa.instructor_id = ?', scope.instructorId);
  if (scope.domainId) add('sa.domain_id = ?', scope.domainId);
  let limitSql = '';
  if (paging) {
    params.push(paging.limit, paging.offset);
    limitSql = ` LIMIT $${params.length - 1} OFFSET $${params.length}`;
  }

  const { rows } = await query(
    `WITH scoped AS (
       SELECT sa.student_id, sa.instructor_id, sa.domain_id, sa.decided_at
       FROM student_applications sa
       WHERE sa.status = 'selected' ${cond.length ? `AND ${cond.join(' AND ')}` : ''}
     ), task_rows AS (
       SELECT sc.student_id, t.deadline, fs.first_submitted_at, fb.pct
       FROM scoped sc
       JOIN tasks t ON t.instructor_id = sc.instructor_id AND t.domain_id = sc.domain_id
                   AND t.deadline >= $1 AND t.deadline < $2 AND t.deadline > sc.decided_at
       LEFT JOIN LATERAL (SELECT MIN(s.submitted_at) AS first_submitted_at FROM submissions s
                          WHERE s.task_id = t.id AND s.student_id = sc.student_id) fs ON true
       LEFT JOIN LATERAL (SELECT AVG(f.marks / f.max_marks * 100) AS pct FROM feedback f JOIN submissions s ON s.id = f.submission_id
                          WHERE s.task_id = t.id AND s.student_id = sc.student_id) fb ON true
     ), task_agg AS (
       SELECT student_id,
              COUNT(*) AS assigned,
              COUNT(*) FILTER (WHERE first_submitted_at IS NOT NULL) AS submitted,
              COUNT(*) FILTER (WHERE first_submitted_at IS NOT NULL AND first_submitted_at <= deadline) AS on_time,
              COUNT(*) FILTER (WHERE first_submitted_at > deadline) AS late,
              COUNT(*) FILTER (WHERE first_submitted_at IS NULL AND deadline < now()) AS missing,
              AVG(pct) AS avg_marks_pct
       FROM task_rows GROUP BY student_id
     ), class_rows AS (
       SELECT sc.student_id, a.id AS attendance_id, a.status AS attendance_status
       FROM scoped sc
       JOIN classes c ON c.instructor_id = sc.instructor_id AND c.domain_id = sc.domain_id AND c.is_active
                     AND c.starts_at >= $1 AND c.starts_at < $2 AND c.ends_at < now() AND c.ends_at > sc.decided_at
       LEFT JOIN attendance a ON a.class_id = c.id AND a.student_id = sc.student_id
     ), att_agg AS (
       SELECT student_id, COUNT(*) AS held, COUNT(attendance_id) AS attended,
              COUNT(*) FILTER (WHERE attendance_status = 'late') AS late
       FROM class_rows GROUP BY student_id
     )
     SELECT sc.student_id, u.full_name AS student_name, d.id AS domain_id, d.name AS domain_name,
            sc.instructor_id, iu.full_name AS instructor_name,
            COALESCE(ta.assigned, 0) AS tasks_assigned, COALESCE(ta.submitted, 0) AS tasks_submitted,
            COALESCE(ta.on_time, 0) AS tasks_on_time, COALESCE(ta.late, 0) AS tasks_late,
            COALESCE(ta.missing, 0) AS tasks_missing, ta.avg_marks_pct,
            COALESCE(aa.held, 0) AS classes_held, COALESCE(aa.attended, 0) AS attended, COALESCE(aa.late, 0) AS attended_late,
            COUNT(*) OVER() AS total
     FROM scoped sc
     JOIN users u ON u.id = sc.student_id
     JOIN users iu ON iu.id = sc.instructor_id
     JOIN domains d ON d.id = sc.domain_id
     LEFT JOIN task_agg ta ON ta.student_id = sc.student_id
     LEFT JOIN att_agg aa ON aa.student_id = sc.student_id
     ORDER BY u.full_name${limitSql}`,
    params
  );
  return { rows: rows.map(shapeRow), total: rows.length ? rows[0].total : 0 };
}

function summarize(items) {
  const avg = (pick) => {
    const values = items.map(pick).filter((v) => v !== null && v !== undefined);
    return values.length ? round1(values.reduce((a, b) => a + b, 0) / values.length) : null;
  };
  return {
    students: items.length,
    averageOnTimeRate: avg((i) => i.tasks.onTimeRate),
    averageMarksPercent: avg((i) => i.tasks.averageMarksPercent),
    averageAttendanceRate: avg((i) => i.attendance.attendanceRate),
    totalMissingTasks: items.reduce((sum, i) => sum + i.tasks.missing, 0),
    totalLateSubmissions: items.reduce((sum, i) => sum + i.tasks.late, 0),
  };
}

// Current-month summary for dashboards.
async function getSummary(scope) {
  const { from, to } = monthBounds();
  const { rows } = await monthlyStats(from, to, scope);
  return summarize(rows);
}

// Monthly report. Scope is derived from the logged-in role; client filters can only narrow it.
async function getMonthlyReport(user, f) {
  const { from, to, label } = monthBounds(f.month);
  const previous = addMonths(from, -1);
  const scope = {};
  if (user.role === 'student') {
    scope.studentId = user.id;
  } else {
    if (user.role === 'instructor') scope.instructorId = user.id;
    else if (f.instructorId) scope.instructorId = f.instructorId;
    if (f.studentId) scope.studentId = f.studentId;
    if (f.domainId) scope.domainId = f.domainId;
  }

  const { rows, total } = await monthlyStats(from, to, scope, { limit: f.limit, offset: offsetOf(f) });
  const ids = rows.map((r) => r.studentId);
  const previousRows = ids.length ? (await monthlyStats(previous.from, previous.to, { studentIds: ids })).rows : [];
  const previousById = new Map(previousRows.map((r) => [r.studentId, r]));

  const items = rows.map((r) => {
    const p = previousById.get(r.studentId);
    return {
      ...r,
      improvement: {
        onTimeRate: delta(r.tasks.onTimeRate, p && p.tasks.onTimeRate),
        averageMarksPercent: delta(r.tasks.averageMarksPercent, p && p.tasks.averageMarksPercent),
        attendanceRate: delta(r.attendance.attendanceRate, p && p.attendance.attendanceRate),
      },
    };
  });
  const page = toPage(items.map((i) => ({ ...i, total })), f);
  return { month: label, previousMonth: previous.label, ...page };
}

// Weekly or monthly time series for graphs. One point per period, oldest first.
async function getPerformanceSeries(user, studentId, { period, count }) {
  if (user.role === 'student' && studentId !== user.id) throw new ApiError(404, 'Student not found', { code: 'STUDENT_NOT_FOUND' });
  if (user.role === 'instructor') {
    const own = await query(
      `SELECT 1 FROM student_applications WHERE student_id = $1 AND instructor_id = $2 AND status = 'selected'`,
      [studentId, user.id]
    );
    if (!own.rows[0]) throw new ApiError(404, 'Student not found', { code: 'STUDENT_NOT_FOUND' });
  }

  const windows = [];
  if (period === 'weekly') {
    const current = weekBounds(new Date()).from;
    for (let i = count - 1; i >= 0; i -= 1) {
      const from = new Date(current.getTime() - i * 7 * DAY_MS);
      windows.push({ label: from.toISOString().slice(0, 10), from, to: new Date(from.getTime() + 7 * DAY_MS) });
    }
  } else {
    const current = monthBounds().from;
    for (let i = count - 1; i >= 0; i -= 1) windows.push(addMonths(current, -i));
  }

  const results = await Promise.all(windows.map((w) => monthlyStats(w.from, w.to, { studentId })));
  const points = windows.map((w, i) => {
    const r = results[i].rows[0];
    return {
      label: w.label,
      from: w.from,
      to: w.to,
      tasks: r ? r.tasks : { assigned: 0, submitted: 0, onTime: 0, late: 0, missing: 0, onTimeRate: null, averageMarksPercent: null },
      attendance: r ? r.attendance : { classesHeld: 0, attended: 0, late: 0, absent: 0, attendanceRate: null },
    };
  });
  return { studentId, period, points };
}

module.exports = { monthlyStats, getSummary, getMonthlyReport, getPerformanceSeries };
