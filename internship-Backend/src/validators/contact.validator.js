'use strict';

const { z } = require('zod');

const submit = z.object({
  name: z.string().trim().min(2).max(150),
  email: z.string().trim().toLowerCase().email().max(254),
  topic: z.string().trim().min(2).max(100),
  message: z.string().trim().min(10).max(500),
});

module.exports = { submit };
