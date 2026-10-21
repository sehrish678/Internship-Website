'use strict';
const { z } = require('zod');
const { uuid, optionalBool, paginationFields } = require('./application.validator');

const emptyToUndefined = (v) => (v === '' ? undefined : v);

module.exports = {
  taskIdParam: z.object({ id: uuid }),
  submissionIdParam: z.object({ submissionId: uuid }),
  createTask: z
    .object({
      title: z.string().trim().min(2).max(200),
      description: z.string().trim().min(1).max(5000),
      instructions: z.string().trim().max(5000).optional(),
      deadline: z.string().datetime({ offset: true, message: 'Use an ISO 8601 date-time, e.g. 2027-01-05T18:00:00Z' }),
      maxMarks: z.coerce.number().positive().max(1000).default(100),
      domainId: uuid.optional(),
    })
    .refine((d) => new Date(d.deadline) > new Date(), { path: ['deadline'], message: 'Deadline must be in the future' }),
  listTasks: z.object({
    status: z.enum(['open', 'closed']).optional(),
    workStatus: z.enum(['pending', 'submitted', 'late', 'missing', 'reviewed']).optional(),
    domainId: uuid.optional(),
    instructorId: uuid.optional(),
    today: optionalBool,
    ...paginationFields,
  }),
  // A submission is either an uploaded file (multipart field "file") or a repository link, never both.
  submitWork: z.object({
    repositoryUrl: z.preprocess(
      emptyToUndefined,
      z
        .string()
        .trim()
        .max(500)
        .url('Enter a valid link')
        .refine((u) => /^https?:\/\//i.test(u), 'Repository link must start with http:// or https://')
        .optional()
    ),
  }),
  review: z.object({
    marks: z.coerce.number().min(0, 'Marks cannot be negative'),
    maxMarks: z.coerce.number().positive().max(1000).optional(),
    comments: z.string().trim().max(5000).optional(),
  }),
  listSubmissions: z.object({ studentId: uuid.optional(), ...paginationFields }),
  missingWork: z.object({ domainId: uuid.optional(), studentId: uuid.optional(), ...paginationFields }),
};
