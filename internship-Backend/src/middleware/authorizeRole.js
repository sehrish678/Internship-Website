'use strict';
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { getEnrollmentOrThrow } = require('../services/access.service');

// Allows only the listed roles. Instructors must additionally be approved (account_status = active),
// so pending and rejected instructors can log in to see their status but reach no instructor endpoint.
function authorizeRole(...roles) {
  return (req, res, next) => {
    if (!req.user) return next(new ApiError(401, 'Authentication required', { code: 'AUTH_REQUIRED' }));
    if (!roles.includes(req.user.role)) {
      return next(new ApiError(403, 'You do not have permission to access this resource', { code: 'FORBIDDEN_ROLE' }));
    }
    if (req.user.role === 'instructor' && req.user.accountStatus !== 'active') {
      return next(new ApiError(403, 'Your instructor account has not been approved', { code: 'INSTRUCTOR_NOT_APPROVED' }));
    }
    return next();
  };
}

// For student endpoints that need an accepted, unblocked enrollment.
const requireEnrolledStudent = asyncHandler(async (req, res, next) => {
  req.enrollment = await getEnrollmentOrThrow(req.user.id);
  next();
});

module.exports = { authorizeRole, requireEnrolledStudent };
