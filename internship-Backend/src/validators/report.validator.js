'use strict';
const { z } = require('zod');
const { uuid, paginationFields } = require('./application.validator');

const month = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Use YYYY-MM');

module.exports = {
  studentIdParam: z.object({ studentId: uuid }),
  monthly: z.object({
    month: month.optional(),
    domainId: uuid.optional(),
    instructorId: uuid.optional(),
    studentId: uuid.optional(),
    ...paginationFields,
  }),
  performance: z.object({
    period: z.enum(['weekly', 'monthly']).default('monthly'),
    count: z.coerce.number().int().min(1).max(12).default(6),
  }),
};
