'use strict';
const { z } = require('zod');
const { uuid, optionalBool, paginationFields } = require('./application.validator');

const isoDateTime = z.string().datetime({ offset: true, message: 'Use an ISO 8601 date-time, e.g. 2027-01-05T09:00:00Z' });
const dateOnly = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD');
const MAX_CLASS_HOURS = 12;

const endsAfterStarts = [
  (d) => !(d.startsAt && d.endsAt) || new Date(d.endsAt) > new Date(d.startsAt),
  { path: ['endsAt'], message: 'endsAt must be after startsAt' },
];
const reasonableLength = [
  (d) => !(d.startsAt && d.endsAt) || new Date(d.endsAt) - new Date(d.startsAt) <= MAX_CLASS_HOURS * 3600 * 1000,
  { path: ['endsAt'], message: `A class cannot be longer than ${MAX_CLASS_HOURS} hours` },
];

module.exports = {
  createClass: z
    .object({
      title: z.string().trim().min(2).max(150),
      description: z.string().trim().max(2000).optional(),
      domainId: uuid.optional(),
      startsAt: isoDateTime,
      endsAt: isoDateTime,
    })
    .refine(...endsAfterStarts)
    .refine(...reasonableLength),
  updateClass: z
    .object({
      title: z.string().trim().min(2).max(150).optional(),
      description: z.string().trim().max(2000).optional(),
      startsAt: isoDateTime.optional(),
      endsAt: isoDateTime.optional(),
      isActive: z.boolean().optional(),
    })
    .refine((d) => Object.keys(d).length > 0, { message: 'Provide at least one field to update' })
    .refine(...endsAfterStarts),
  classAction: z.object({ classId: uuid }),
  verify: z.object({ verification: z.enum(['verified', 'rejected']) }),
  classesQuery: z.object({
    domainId: uuid.optional(),
    instructorId: uuid.optional(),
    from: dateOnly.optional(),
    to: dateOnly.optional(),
    upcoming: optionalBool,
    ...paginationFields,
  }),
  historyQuery: z.object({
    classId: uuid.optional(),
    studentId: uuid.optional(),
    domainId: uuid.optional(),
    from: dateOnly.optional(),
    to: dateOnly.optional(),
    ...paginationFields,
  }),
  summaryQuery: z.object({
    classId: uuid.optional(),
    domainId: uuid.optional(),
    instructorId: uuid.optional(),
    from: dateOnly.optional(),
    to: dateOnly.optional(),
    ...paginationFields,
  }),
};
