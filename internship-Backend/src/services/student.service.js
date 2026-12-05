'use strict';
const { query } = require('../db/pool');
const { toPage, offsetOf } = require('../utils/pagination');
const { monthBounds, addMonths } = require('../utils/dates');
const { getEnrollmentOrThrow } = require('./access.service');
const attendanceService = require('./attendance.service');
const taskService = require('./task.service');
const reportService = require('./report.service');
const leaveService = require('./leave.service');

async function getApplication(studentId) {
  const { rows } = await query(
    `SELECT sa.id, sa.status, sa.access_status, sa.decided_at, sa.created_at AS applied_at,
            d.id AS domain_id, d.name AS domain_name, sa.instructor_id, iu.full_name AS instructor_name, iu.email AS instructor_email
     FROM student_applications sa
     JOIN domains d ON d.id = sa.domain_id
     LEFT JOIN users iu ON iu.id = sa.instructor_id
     WHERE sa.student_id = $1`,
    [studentId]
  );
  const a = rows[0];
  if (!a) return null;
  const history = await query(
    `SELECT previous_status, new_status, created_at FROM application_status_history
     WHERE student_application_id = $1 ORDER BY created_at`,
    [a.id]
  );
  return {
    id: a.id, status: a.status, access_status: a.access_status, decided_at: a.decided_at, applied_at: a.applied_at,
    domain: { id: a.domain_id, name: a.domain_name },
    // The instructor is shown only once the student has been selected.
    instructor: a.status === 'selected' ? { id: a.instructor_id, name: a.instructor_name, email: a.instructor_email } : null,
    history: history.rows,
  };
}

async function getDashboard(studentId) {
  const application = await getApplication(studentId);
  const base = { application, access: { enrolled: false, reason: application ? application.status : 'no_application' } };
  if (!application || application.status !== 'selected') return base;
  if (application.access_status === 'blocked') return { ...base, access: { enrolled: false, reason: 'blocked' } };

  const enrollment = await getEnrollmentOrThrow(studentId);
  const { from, to } = monthBounds();
  const previous = addMonths(from, -1);
  const [upcoming, attendance, workCounts, today, feedback, thisMonth, lastMonth, leaveSummary] = await Promise.all([
    attendanceService.listClasses({ id: studentId, role: 'student' }, { upcoming: true, page: 1, limit: 5 }),
    attendanceService.getStudentSummary(studentId, enrollment),
    taskService.getStudentWorkCounts(studentId, enrollment),
    taskService.listTasks({ id: studentId, role: 'student' }, { today: true, page: 1, limit: 20 }),
    getFeedback(studentId, { page: 1, limit: 5 }),
    reportService.monthlyStats(from, to, { studentId }),
    reportService.monthlyStats(previous.from, previous.to, { studentId }),
    leaveService.getStudentLeaveSummary(studentId),
  ]);
  const current = thisMonth.rows[0] || null;
  return {
    ...base,
    access: { enrolled: true, reason: null },
    schedule: upcoming.items,
    attendance,
    workStatus: workCounts,
    todayTasks: today.items,
    recentFeedback: feedback.items,
    leaveBalance: leaveSummary.balance,
    performance: { month: current, previousMonth: lastMonth.rows[0] || null },
  };
}

async function getFeedback(studentId, { page, limit }) {
  const { rows } = await query(
    `SELECT f.id, f.marks, f.max_marks, f.comments, f.reviewed_at,
            t.id AS task_id, t.title AS task_title, s.id AS submission_id, s.submitted_at,
            iu.full_name AS instructor_name, COUNT(*) OVER() AS total
     FROM feedback f
     JOIN submissions s ON s.id = f.submission_id
     JOIN tasks t ON t.id = s.task_id
     JOIN users iu ON iu.id = f.instructor_id
     WHERE s.student_id = $1
     ORDER BY f.reviewed_at DESC LIMIT $2 OFFSET $3`,
    [studentId, limit, offsetOf({ page, limit })]
  );
  return toPage(rows, { page, limit });
}

module.exports = { getApplication, getDashboard, getFeedback };
