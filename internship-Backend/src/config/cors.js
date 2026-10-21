'use strict';
const env = require('./env');

// Only origins listed in FRONTEND_URL may call the API from a browser.
// Requests without an Origin header (curl, server-to-server, tests) are allowed;
// they cannot ride on a victim's cookies, and cookie-authenticated writes also need a CSRF token.
module.exports = {
  origin(origin, callback) {
    if (!origin || env.frontendOrigins.includes(origin)) return callback(null, true);
    return callback(null, false);
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-CSRF-Token'],
  maxAge: 600,
};
