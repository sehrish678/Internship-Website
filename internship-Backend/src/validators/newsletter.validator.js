'use strict';

const { z } = require('zod');

const subscribe = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
});

module.exports = { subscribe };
