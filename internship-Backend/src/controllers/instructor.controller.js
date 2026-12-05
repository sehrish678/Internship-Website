'use strict';
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const service = require('../services/instructor.service');
const studentProjectTaskService = require('../services/studentProjectTask.service');
const leaveService = require('../services/leave.service');

exports.dashboard = asyncHandler(async (req, res) => sendSuccess(res, await service.getDashboard(req.user.id)));
exports.getOwnProfile = asyncHandler(async (req, res) => sendSuccess(res, { profile: await service.getOwnProfile(req.user.id) }));
exports.updateOwnProfile = asyncHandler(async (req, res) => sendSuccess(res, { profile: await service.updateOwnProfile(req.user.id, req.body) }, 'Profile updated'));
exports.updateStudentProfile = asyncHandler(async (req, res) => sendSuccess(res, { student: await service.updateStudentProfile(req.user.id, req.params.id, req.body) }, 'Student details updated'));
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
exports.updateTaskDeadline = asyncHandler(async (req, res) =>
  sendSuccess(res, { task: await studentProjectTaskService.updateInstructorDeadline(req.user.id, req.params.id, req.body.deadline) }, 'Task deadline updated'));
exports.listProjectTasks = asyncHandler(async (req, res) =>
  sendSuccess(res, { tasks: await studentProjectTaskService.listInstructorProjectTasks(req.user.id) }));
exports.listLeaveRequests = asyncHandler(async (req, res) =>
  sendSuccess(res, await leaveService.listInstructorLeaveRequests(req.user.id, req.query)));
exports.decideLeaveRequest = asyncHandler(async (req, res) => {
  const leave = await leaveService.decideLeaveRequest(req.user.id, req.params.id, req.body, req.ip);
  sendSuccess(res, { leave }, `Leave request ${leave.status}`);
});
exports.listDailyUpdates = asyncHandler(async (req, res) =>
  sendSuccess(res, await studentProjectTaskService.listInstructorDailyUpdates(req.user.id, req.query)));
exports.reviewDailyUpdate = asyncHandler(async (req, res) => {
  const update = await studentProjectTaskService.reviewDailyUpdate(req.user.id, req.params.updateId, req.body, req.ip);
  sendSuccess(res, { update }, `Daily update ${update.status.replace('_', ' ')}`);
});
exports.correctTaskProgress = asyncHandler(async (req, res) => {
  const task = await studentProjectTaskService.correctTaskProgress(req.user.id, req.params.id, req.body, req.ip);
  sendSuccess(res, { task }, 'Verified task progress updated');
});
exports.getDailyUpdateEvidence = asyncHandler(async (req, res) => {
  const file = await studentProjectTaskService.getUpdateEvidenceFile(req.user, req.params.updateId);
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  res.setHeader('Content-Type', file.mimeType);
  res.setHeader('Content-Disposition', `inline; filename="${file.filename.replace(/"/g, '')}"`);
  res.sendFile(file.filePath);
});
