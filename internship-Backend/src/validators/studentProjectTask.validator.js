'use strict';
const { z } = require('zod');
const { uuid } = require('./application.validator');

const currentUtcDate = () => new Date().toISOString().slice(0, 10);
const deadline = z.string().date().refine((value) => value >= currentUtcDate(), {
  message: 'Deadline cannot be in the past',
});

const optionalPercent = z.preprocess(
  (value) => (value === '' || value === undefined || value === null ? null : value),
  z.coerce.number().int().min(0).max(100).nullable()
);

const optionalEvidenceUrl = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? null : value),
  z
    .string()
    .trim()
    .url('Provide a valid http or https evidence URL')
    .refine((value) => /^https?:\/\//i.test(value), 'Evidence URL must start with http:// or https://')
    .max(1000)
    .nullable()
);

module.exports = {
  taskIdParam: z.object({ id: uuid }),
  updateIdParam: z.object({ updateId: uuid }),
  instructorDeadline: z.object({ deadline }),
  createTask: z.object({
    title: z.string().trim().min(1).max(100),
    details: z.string().trim().min(1).max(5000),
    deadline,
  }),
  updateTask: z
    .object({
      title: z.string().trim().min(1).max(100).optional(),
      details: z.string().trim().min(1).max(5000).optional(),
      deadline,
    })
    .partial()
    .refine((value) => Object.keys(value).length > 0, {
      message: 'Provide at least one task field to update',
    }),
  dailyUpdate: z.object({
    date: z.string().date().refine((value) => value <= currentUtcDate(), {
      message: 'Update date cannot be in the future',
    }),
    work: z.string().trim().min(5, 'Describe the completed work in at least 5 characters').max(5000),
    hours: z.coerce.number().min(0.25).max(24),
    claimedProgress: optionalPercent.optional(),
    progress: optionalPercent.optional(),
    evidenceUrl: optionalEvidenceUrl.optional(),
  }),
  instructorUpdatesQuery: z.object({
    status: z.enum(['all', 'pending', 'approved', 'rejected', 'revision_requested']).default('all'),
    studentId: uuid.optional(),
    taskId: uuid.optional(),
    fromDate: z.string().date().optional(),
    toDate: z.string().date().optional(),
    search: z.string().trim().max(120).optional(),
  }),
  reviewDailyUpdate: z
    .object({
      decision: z.enum(['approve', 'reject', 'request_revision']),
      approvedProgress: z.preprocess(
        (value) => (value === '' || value === undefined || value === null ? undefined : value),
        z.coerce.number().int().min(0).max(100).optional()
      ),
      feedback: z.preprocess(
        (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
        z.string().trim().max(2000).optional()
      ),
    })
    .superRefine((value, ctx) => {
      if (value.decision === 'approve' && value.approvedProgress === undefined) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['approvedProgress'],
          message: 'Verified progress percentage (0-100) is required when approving',
        });
      }
      if ((value.decision === 'reject' || value.decision === 'request_revision') && (!value.feedback || value.feedback.length < 5)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['feedback'],
          message: 'Please provide instructor feedback (at least 5 characters) explaining why',
        });
      }
    }),
  correctProgress: z.object({
    newProgress: z.coerce.number().int().min(0).max(100),
    reason: z.string().trim().min(10, 'Provide a reason of at least 10 characters').max(2000),
  }),
  submission: z.object({}).strict(),
};
