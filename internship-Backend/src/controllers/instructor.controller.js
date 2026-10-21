'use strict';
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const service = require('../services/instructor.service');

exports.dashboard = asyncHandler(async (req, res) => sendSuccess(res, await service.getDashboard(req.user.id)));
exports.listStudents = asyncHandler(async (req, res) => sendSuccess(res, await service.listStudents(req.user.id, req.query)));
exports.getStudent = asyncHandler(async (req, res) =>
  sendSuccess(res, { student: await service.getStudent(req.user.id, req.params.id) }));
exports.decideStudent = asyncHandler(async (req, res) => {
  const student = await service.decideStudent(req.user.id, req.params.id, req.body, req.ip);
  sendSuccess(res, { student }, `Student ${student.status}`);
});
exports.setBlocked = asyncHandler(async (req, res) => {
  const student = await service.setBlocked(req.user.id, req.params.id, req.body, req.ip);
  sendSuccess(res, { student }, req.body.blocked ? 'Student blocked' : 'Student unblocked');
});
