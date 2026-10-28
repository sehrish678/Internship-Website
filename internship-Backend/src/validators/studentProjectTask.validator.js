'use strict';
const { z } = require('zod');
const { uuid } = require('./application.validator');

const currentUtcDate = () => new Date().toISOString().slice(0, 10);
const deadline = z.string().date().refine((value) => value >= currentUtcDate(), {
  message: 'Deadline cannot be in the past',
});

module.exports = {
  taskIdParam: z.object({ id: uuid }),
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
    work: z.string().trim().min(1).max(5000),
    hours: z.coerce.number().min(0.25).max(24),
    progress: z.coerce.number().int().min(0).max(100),
  }),
  submission: z.object({}).strict(),
};
