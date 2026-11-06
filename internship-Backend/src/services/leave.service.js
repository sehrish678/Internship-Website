'use strict';

const { query, withTransaction } = require('../db/pool');
const ApiError = require('../utils/ApiError');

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
    `SELECT id, student_id, instructor_id, domain_id, from_date, to_date, reason, status, created_at
       FROM student_leave_requests
      WHERE student_id = $1
      ORDER BY created_at DESC`,
    [studentId]
  );
  return rows;
}

async function listStudentProfileLeaveRequests(studentId, instructorId) {
  const { rows } = await query(
    `SELECT id, from_date, to_date, reason, status, created_at
       FROM student_leave_requests
      WHERE student_id = $1 AND instructor_id = $2
      ORDER BY created_at DESC`,
    [studentId, instructorId]
  );
  return rows;
}

module.exports = {
  requestLeave,
  listStudentLeaveRequests,
  listStudentProfileLeaveRequests,
};
