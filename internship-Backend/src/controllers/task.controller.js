'use strict';
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const { withFileCleanup, sendPrivateFile } = require('../utils/files');
const service = require('../services/task.service');

exports.create = asyncHandler(async (req, res) =>
  sendSuccess(res, { task: await service.createTask(req.user.id, req.body) }, 'Task created', 201));
exports.list = asyncHandler(async (req, res) => sendSuccess(res, await service.listTasks(req.user, req.query)));
exports.get = asyncHandler(async (req, res) => sendSuccess(res, { task: await service.getTask(req.user, req.params.id) }));
exports.submit = asyncHandler(async (req, res) => {
  const submission = await withFileCleanup(req.file, () => service.submitWork(req.user.id, req.params.id, req.body, req.file));
  sendSuccess(res, { submission }, submission.status === 'late' ? 'Work submitted after the deadline' : 'Work submitted', 201);
});
exports.listSubmissions = asyncHandler(async (req, res) =>
  sendSuccess(res, await service.listSubmissions(req.user, req.params.id, req.query)));
exports.downloadSubmission = asyncHandler(async (req, res, next) =>
  sendPrivateFile(res, next, await service.getSubmissionFile(req.user, req.params.submissionId)));
exports.review = asyncHandler(async (req, res) =>
  sendSuccess(res, { feedback: await service.reviewSubmission(req.user.id, req.params.submissionId, req.body) }, 'Feedback saved'));
exports.missingWork = asyncHandler(async (req, res) => {
  const scope = { domainId: req.query.domainId, studentId: req.query.studentId };
  if (req.user.role === 'instructor') scope.instructorId = req.user.id;
  if (req.user.role === 'student') scope.studentId = req.user.id; // a student can only ever query themselves
  sendSuccess(res, await service.listMissingWork(scope, req.query));
});
