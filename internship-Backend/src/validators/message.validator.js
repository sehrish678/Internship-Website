'use strict';

const { z } = require('zod');

const idParam = z.object({ id: z.string().uuid() });
const userIdParam = z.object({ userId: z.string().uuid() });
const send = z.object({
  recipientId: z.string().uuid(),
  body: z.string().trim().min(1).max(1000),
  kind: z.string().trim().min(1).max(30).optional(),
});

module.exports = { idParam, userIdParam, send };
