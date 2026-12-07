'use strict';
const env = require('../config/env');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const { withFileCleanup } = require('../utils/files');
const { resolveStoragePath } = require('../utils/files');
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

exports.updateProfile = asyncHandler(async (req, res) => {
  const user = await service.updateAccountProfile(req.user.id, req.user.role, req.body);
  sendSuccess(res, { user }, 'Account details updated');
});

exports.changePassword = asyncHandler(async (req, res) => {
  if (typeof req.body.currentPassword !== 'string' || typeof req.body.newPassword !== 'string' || req.body.newPassword.length < 8) {
    throw new ApiError(422, 'Enter your current password and a new password with at least 8 characters');
  }
  await service.changePassword(req.user.id, req.body.currentPassword, req.body.newPassword);
  sendSuccess(res, {}, 'Password updated');
});

exports.uploadAvatar = asyncHandler(async (req, res) => {
  if (!req.file) throw new ApiError(422, 'Choose a profile picture to upload');
  const result = await withFileCleanup(req.file, () => service.setAvatar(req.user.id, req.file));
  sendSuccess(res, result, 'Profile picture updated');
});

exports.avatar = asyncHandler(async (req, res, next) => {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(req.params.id)) {
    throw new ApiError(404, 'Profile picture not found');
  }
  const key = await service.getAvatarKey(req.params.id);
  const fullPath = resolveStoragePath(key);
  res.setHeader('Cache-Control', 'private, max-age=300');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-site');
  res.type(key.split('.').pop());
  res.sendFile(fullPath, (error) => {
    if (error && !res.headersSent) next(error);
  });
});
