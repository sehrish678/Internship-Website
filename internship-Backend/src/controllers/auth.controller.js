'use strict';
const env = require('../config/env');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const { withFileCleanup } = require('../utils/files');
const ApiError = require('../utils/ApiError');
const service = require('../services/auth.service');
const { AUTH_COOKIE, CSRF_COOKIE, extractToken, verifyToken } = require('../middleware/authenticate');

const cookieBase = { secure: env.cookieSecure, sameSite: env.COOKIE_SAMESITE, domain: env.COOKIE_DOMAIN, path: '/' };

exports.listDomains = asyncHandler(async (req, res) => sendSuccess(res, { domains: await service.listDomains() }));

exports.registerStudent = asyncHandler(async (req, res) => {
  const result = await service.registerStudent(req.body);
  sendSuccess(res, result, 'Registration successful. Log in to see your application status.', 201);
});

exports.registerInstructor = asyncHandler(async (req, res) => {
  const result = await withFileCleanup(req.file, () => service.registerInstructor(req.body, req.file));
  sendSuccess(res, result, 'Application submitted. You can log in once the manager approves it.', 201);
});

exports.login = asyncHandler(async (req, res) => {
  const { token, csrfToken, user } = await service.login(req.body.email, req.body.password);
  // HttpOnly cookie holds the session; the CSRF token is readable so the SPA can echo it in X-CSRF-Token.
  res.cookie(AUTH_COOKIE, token, { ...cookieBase, httpOnly: true, maxAge: env.jwtExpiresMs });
  res.cookie(CSRF_COOKIE, csrfToken, { ...cookieBase, httpOnly: false, maxAge: env.jwtExpiresMs });
  const data = { user, csrfToken, expiresInSeconds: Math.floor(env.jwtExpiresMs / 1000) };
  if (!env.isProduction) data.token = token; // convenience for Postman/tests; never returned in production
  sendSuccess(res, data, 'Login successful');
});

exports.logout = asyncHandler(async (req, res) => {
  const found = extractToken(req);
  const payload = found && verifyToken(found.token);
  if (payload) await service.logout(payload.sub, payload.tv);
  res.clearCookie(AUTH_COOKIE, cookieBase);
  res.clearCookie(CSRF_COOKIE, cookieBase);
  sendSuccess(res, {}, 'Logged out');
});

exports.me = asyncHandler(async (req, res) => {
  const user = await service.getCurrentUser(req.user.id);
  if (!user) throw new ApiError(401, 'Invalid or expired session', { code: 'INVALID_TOKEN' });
  sendSuccess(res, { user });
});
