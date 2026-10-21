'use strict';
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { query } = require('../db/pool');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

const AUTH_COOKIE = 'ims_token';
const CSRF_COOKIE = 'ims_csrf';
const SAFE_METHODS = ['GET', 'HEAD', 'OPTIONS'];

function extractToken(req) {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) return { token: header.slice(7).trim(), source: 'header' };
  const cookie = req.cookies && req.cookies[AUTH_COOKIE];
  if (cookie) return { token: cookie, source: 'cookie' };
  return null;
}

function verifyToken(token) {
  try {
    return jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] });
  } catch (_) {
    return null;
  }
}

// Double-submit CSRF check, required only when the session came from a cookie.
function csrfValid(req) {
  const header = req.get('x-csrf-token');
  const cookie = req.cookies && req.cookies[CSRF_COOKIE];
  if (!header || !cookie) return false;
  const a = Buffer.from(header);
  const b = Buffer.from(cookie);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

// The user row is re-read on every request, so deactivation, role changes and logout
// (token_version bump) take effect immediately. The role in the JWT is never trusted.
const authenticate = asyncHandler(async (req, res, next) => {
  const found = extractToken(req);
  if (!found) throw new ApiError(401, 'Authentication required', { code: 'AUTH_REQUIRED' });
  const payload = verifyToken(found.token);
  if (!payload) throw new ApiError(401, 'Invalid or expired session', { code: 'INVALID_TOKEN' });

  if (found.source === 'cookie' && !SAFE_METHODS.includes(req.method) && !csrfValid(req)) {
    throw new ApiError(403, 'Invalid or missing CSRF token', { code: 'CSRF_FAILED' });
  }

  const { rows } = await query(
    'SELECT id, full_name, email, role, account_status, token_version FROM users WHERE id = $1',
    [payload.sub]
  );
  const user = rows[0];
  if (!user || user.token_version !== payload.tv) {
    throw new ApiError(401, 'Invalid or expired session', { code: 'INVALID_TOKEN' });
  }
  if (user.account_status === 'deactivated') {
    throw new ApiError(403, 'This account has been deactivated', { code: 'ACCOUNT_DEACTIVATED' });
  }
  req.user = { id: user.id, fullName: user.full_name, email: user.email, role: user.role, accountStatus: user.account_status };
  return next();
});

module.exports = { authenticate, extractToken, verifyToken, AUTH_COOKIE, CSRF_COOKIE };
