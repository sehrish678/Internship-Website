'use strict';

const { query, withTransaction } = require('../db/pool');
const env = require('../config/env');
const ApiError = require('../utils/ApiError');
const { toPage, offsetOf, likePattern } = require('../utils/pagination');
const { writeAudit } = require('../utils/audit');

function toDateStr(value) {
  if (!value) return '';
  if (typeof value === 'string') return value.slice(0, 10);
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value).slice(0, 10);
}

function expandDateRange(fromVal, toVal) {
  const fromStr = toDateStr(fromVal);
  const toStr = toDateStr(toVal);
  if (!fromStr || !toStr || toStr < fromStr) return [];
  const start = new Date(`${fromStr}T00:00:00Z`);
  const end = new Date(`${toStr}T00:00:00Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return [];
  const days = [];
  const cur = new Date(start);
  while (cur <= end && days.length < 3660) {
    days.push(cur.toISOString().slice(0, 10));
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return days;
}

function countLeaveDays(fromVal, toVal) {
  return expandDateRange(fromVal, toVal).length || 0;
}

function computeLeaveBalance(leaves = [], maxAllowed = env.MAX_ALLOWED_LEAVES) {
  const approvedDateSet = new Set();
  let approvedCount = 0;
  let pendingCount = 0;
  let rejectedCount = 0;

  for (const row of leaves) {
    if (row.status === 'approved') {
      approvedCount += 1;
      for (const day of expandDateRange(row.from_date ?? row.fromDate ?? row.from, row.to_date ?? row.toDate ?? row.to)) {
        approvedDateSet.add(day);
      }
    } else if (row.status === 'pending') {
      pendingCount += 1;
    } else if (row.status === 'rejected') {
      rejectedCount += 1;
    }
  }

  const allowedLeaves = Number(maxAllowed) > 0 ? Number(maxAllowed) : 3;
  const approvedDays = approvedDateSet.size;
  const remainingLeaves = Math.max(0, allowedLeaves - approvedDays);
  return {
    allowedLeaves,
    approvedDays,
    remainingLeaves,
    approvedCount,
    pendingCount,
    rejectedCount,
  };
}

async function requestLeave(studentId, { from, to, reason, clientRequestId }) {
  return withTransaction(async (client) => {
    const { rows: enrollments } = await client.query(
      `SELECT sa.instructor_id, sa.domain_id, d.name AS domain_name
         FROM student_applications sa
         JOIN domains d ON d.id = sa.domain_id
        WHERE sa.student_id = $1 AND sa.status = 'selected'
          AND sa.access_status = 'active' AND sa.instructor_id IS NOT NULL`,
      [studentId]
    );
    const enrollment = enrollments[0];
    if (!enrollment) {
      throw new ApiError(403, 'An active instructor assignment is required to request leave', {
        code: 'STUDENT_NOT_ENROLLED',
      });
    }

    const values = [studentId, enrollment.instructor_id, enrollment.domain_id, from, to, reason];
    const requestIdSql = clientRequestId ? ', $7' : ', NULL';
    if (clientRequestId) values.push(clientRequestId);
    const { rows: inserted } = await client.query(
      `INSERT INTO student_leave_requests
         (student_id, instructor_id, domain_id, from_date, to_date, reason, client_request_id)
       VALUES ($1, $2, $3, $4, $5, $6${requestIdSql})
       ON CONFLICT (student_id, client_request_id) DO NOTHING
       RETURNING id, student_id, instructor_id, domain_id, from_date, to_date, reason, status, created_at`,
      values
    );

    if (!inserted[0] && clientRequestId) {
      const { rows } = await client.query(
        `SELECT id, student_id, instructor_id, domain_id, from_date, to_date, reason, status, created_at
           FROM student_leave_requests
          WHERE student_id = $1 AND client_request_id = $2`,
        [studentId, clientRequestId]
      );
      if (!rows[0]) {
        throw new ApiError(500, 'Could not load the saved leave request', { code: 'LEAVE_REQUEST_SAVE_FAILED' });
      }
      return rows[0];
    }

    const leave = inserted[0];
    await client.query(
      `INSERT INTO notifications (recipient_id, actor_id, type, title, body, metadata)
       VALUES ($1, $2, 'student_leave_request', $3, $4, $5::jsonb)`,
      [
        enrollment.instructor_id,
        studentId,
        'New leave request',
        `${from} to ${to}: ${reason}`,
        JSON.stringify({
          kind: 'student-leave-request',
          applicantId: studentId,
          domain: enrollment.domain_name,
          leaveRequestId: leave.id,
        }),
      ]
    );
    return leave;
  });
}

async function listStudentLeaveRequests(studentId) {
  const { rows } = await query(
    `SELECT slr.id, slr.student_id, slr.instructor_id, slr.domain_id,
            d.name AS domain_name, iu.full_name AS instructor_name,
            slr.from_date, slr.to_date, slr.reason, slr.status,
            slr.reviewed_at, slr.created_at
       FROM student_leave_requests slr
       LEFT JOIN domains d ON d.id = slr.domain_id
       LEFT JOIN users iu ON iu.id = slr.instructor_id
      WHERE slr.student_id = $1
      ORDER BY slr.created_at DESC`,
    [studentId]
  );
  return rows.map((row) => ({
    ...row,
    days_count: countLeaveDays(row.from_date, row.to_date),
  }));
}

async function getStudentLeaveSummary(studentId) {
  const leaves = await listStudentLeaveRequests(studentId);
  const balance = computeLeaveBalance(leaves);
  return { leaves, balance };
}

async function listStudentProfileLeaveRequests(studentId, instructorId) {
  const { rows } = await query(
    `SELECT id, from_date, to_date, reason, status, reviewed_at, created_at
       FROM student_leave_requests
      WHERE student_id = $1 AND instructor_id = $2
      ORDER BY created_at DESC`,
    [studentId, instructorId]
  );
  return rows.map((row) => ({
    ...row,
    days_count: countLeaveDays(row.from_date, row.to_date),
  }));
}

async function listInstructorLeaveRequests(instructorId, { status = 'all', search, page = 1, limit = 50 } = {}) {
  const params = [instructorId];
  const where = ['slr.instructor_id = $1'];
  if (status && status !== 'all') {
    params.push(status);
    where.push(`slr.status = $${params.length}`);
  }
  const pattern = likePattern(search);
  if (pattern) {
    params.push(pattern);
    where.push(`(u.full_name ILIKE $${params.length} OR u.email ILIKE $${params.length} OR slr.reason ILIKE $${params.length})`);
  }
  params.push(limit, offsetOf({ page, limit }));

  const { rows } = await query(
    `SELECT slr.id, slr.student_id, slr.instructor_id, slr.domain_id,
            u.full_name AS student_name, u.email AS student_email,
            d.name AS domain_name,
            slr.from_date, slr.to_date, slr.reason, slr.status,
            slr.reviewed_at, slr.created_at,
            COUNT(*) OVER() AS total
       FROM student_leave_requests slr
       JOIN users u ON u.id = slr.student_id
       JOIN domains d ON d.id = slr.domain_id
       JOIN student_applications sa ON sa.student_id = slr.student_id AND sa.domain_id = slr.domain_id
      WHERE ${where.join(' AND ')}
        AND sa.instructor_id = $1
        AND sa.status = 'selected'
      ORDER BY (slr.status = 'pending') DESC, slr.created_at DESC
      LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );

  const items = rows.map((row) => ({
    ...row,
    days_count: countLeaveDays(row.from_date, row.to_date),
  }));
  return toPage(items, { page, limit });
}

async function decideLeaveRequest(instructorId, leaveId, { decision }, ip) {
  const nextStatus = decision === 'approve' ? 'approved' : 'rejected';
  return withTransaction(async (client) => {
    const { rows } = await client.query(
      `SELECT slr.id, slr.student_id, slr.instructor_id, slr.domain_id,
              slr.from_date, slr.to_date, slr.reason, slr.status, slr.created_at,
              d.name AS domain_name, u.full_name AS student_name, u.email AS student_email
         FROM student_leave_requests slr
         JOIN domains d ON d.id = slr.domain_id
         JOIN users u ON u.id = slr.student_id
        WHERE slr.id = $1
        FOR UPDATE OF slr`,
      [leaveId]
    );
    const current = rows[0];
    if (!current) {
      throw new ApiError(404, 'Leave request not found', { code: 'LEAVE_REQUEST_NOT_FOUND' });
    }
    if (current.instructor_id !== instructorId) {
      throw new ApiError(403, 'You are not authorized to review this leave request', {
        code: 'LEAVE_REQUEST_FORBIDDEN',
      });
    }
    if (current.status !== 'pending') {
      throw new ApiError(409, `Leave request has already been ${current.status}`, {
        code: 'LEAVE_REQUEST_ALREADY_DECIDED',
      });
    }

    const { rows: updated } = await client.query(
      `UPDATE student_leave_requests
          SET status = $2, reviewed_at = now()
        WHERE id = $1
        RETURNING id, student_id, instructor_id, domain_id, from_date, to_date, reason, status, reviewed_at, created_at`,
      [leaveId, nextStatus]
    );

    const fromStr = toDateStr(current.from_date);
    const toStr = toDateStr(current.to_date);
    await writeAudit(client, {
      actorId: instructorId,
      action: `student.leave.${nextStatus}`,
      entityType: 'student_leave_request',
      entityId: leaveId,
      ip,
    });

    await client.query(
      `INSERT INTO notifications (recipient_id, actor_id, type, title, body, metadata)
       VALUES ($1, $2, 'student_leave_decision', $3, $4, $5::jsonb)`,
      [
        current.student_id,
        instructorId,
        nextStatus === 'approved' ? 'Leave request approved' : 'Leave request rejected',
        `Your leave request from ${fromStr} to ${toStr} was ${nextStatus}.`,
        JSON.stringify({
          kind: 'student-leave-decision',
          applicantId: current.student_id,
          studentId: current.student_id,
          domain: current.domain_name,
          leaveRequestId: leaveId,
          status: nextStatus,
        }),
      ]
    );

    return {
      ...updated[0],
      domain_name: current.domain_name,
      student_name: current.student_name,
      student_email: current.student_email,
      days_count: countLeaveDays(updated[0].from_date, updated[0].to_date),
    };
  });
}

module.exports = {
  requestLeave,
  listStudentLeaveRequests,
  getStudentLeaveSummary,
  listStudentProfileLeaveRequests,
  listInstructorLeaveRequests,
  decideLeaveRequest,
  computeLeaveBalance,
  countLeaveDays,
};
