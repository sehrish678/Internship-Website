'use strict';
const { query } = require('../db/pool');
const ApiError = require('../utils/ApiError');

// The student's current enrollment, derived from the database and never from client input.
// Throws a specific 403 for every state that must not reach student features.
async function getEnrollmentOrThrow(studentId, db = { query }) {
  const { rows } = await db.query(
    `SELECT id, status, access_status, instructor_id, domain_id, decided_at
     FROM student_applications WHERE student_id = $1`,
    [studentId]
  );
  const app = rows[0];
  if (!app) throw new ApiError(403, 'You have not applied for an internship domain', { code: 'NOT_ENROLLED' });
  if (app.status === 'pending') throw new ApiError(403, 'Your application is still pending review', { code: 'ENROLLMENT_PENDING' });
  if (app.status === 'rejected') throw new ApiError(403, 'Your application was not accepted', { code: 'APPLICATION_REJECTED' });
  if (app.access_status === 'blocked') throw new ApiError(403, 'Your access has been restricted by your instructor', { code: 'STUDENT_BLOCKED' });
  return { applicationId: app.id, instructorId: app.instructor_id, domainId: app.domain_id, decidedAt: app.decided_at };
}

async function getInstructorDomainIds(instructorId, db = { query }) {
  const { rows } = await db.query(
    `SELECT domain_id FROM instructor_assignments WHERE instructor_id = $1 AND status = 'active'`,
    [instructorId]
  );
  return rows.map((r) => r.domain_id);
}

// Picks the domain for a class/task and verifies the instructor is assigned to it.
async function resolveInstructorDomain(instructorId, requestedDomainId, db = { query }) {
  const domainIds = await getInstructorDomainIds(instructorId, db);
  if (!domainIds.length) throw new ApiError(403, 'You are not assigned to any domain', { code: 'NO_DOMAIN_ASSIGNMENT' });
  if (requestedDomainId) {
    if (!domainIds.includes(requestedDomainId)) {
      throw new ApiError(403, 'You are not authorized for this domain', { code: 'DOMAIN_NOT_AUTHORIZED' });
    }
    return requestedDomainId;
  }
  if (domainIds.length === 1) return domainIds[0];
  throw new ApiError(422, 'domainId is required because you are assigned to several domains', {
    code: 'DOMAIN_REQUIRED',
    errors: [{ field: 'domainId', message: 'Choose one of your domains' }],
  });
}

module.exports = { getEnrollmentOrThrow, getInstructorDomainIds, resolveInstructorDomain };
