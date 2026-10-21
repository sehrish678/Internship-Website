'use strict';
const { z } = require('zod');
const { uuid } = require('./auth.validator');

const optionalBool = z.enum(['true', 'false']).transform((v) => v === 'true').optional();
const paginationFields = {
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
};
const search = z.string().trim().max(100).optional();
const reason = z.string().trim().max(1000).optional();

module.exports = {
  uuid,
  optionalBool,
  paginationFields,
  search,
  idParam: z.object({ id: uuid }),
  pageQuery: z.object(paginationFields),

  listInstructorApplications: z.object({
    status: z.enum(['pending', 'approved', 'rejected']).optional(),
    domainId: uuid.optional(),
    search,
    ...paginationFields,
  }),
  instructorDecision: z
    .object({ decision: z.enum(['approve', 'reject']), note: reason })
    .refine((d) => d.decision === 'approve' || (d.note && d.note.length >= 3), {
      path: ['note'],
      message: 'A reason is required when rejecting an application',
    }),
  instructorStatus: z.object({ status: z.enum(['active', 'deactivated']), reason }),
  managerStudents: z.object({
    domainId: uuid.optional(),
    instructorId: uuid.optional(),
    status: z.enum(['pending', 'selected', 'rejected']).optional(),
    access: z.enum(['active', 'blocked']).optional(),
    unassigned: optionalBool,
    search,
    ...paginationFields,
  }),

  instructorStudents: z.object({
    status: z.enum(['pending', 'selected', 'rejected', 'blocked', 'all']).default('pending'),
    search,
    ...paginationFields,
  }),
  studentDecision: z.object({ decision: z.enum(['select', 'reject']), reason }),
  studentBlock: z.object({ blocked: z.boolean({ required_error: 'blocked (true/false) is required', invalid_type_error: 'blocked must be true or false' }), reason }),
};
