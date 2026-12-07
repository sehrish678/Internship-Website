'use strict';
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const service = require('../services/student.service');
const attendanceService = require('../services/attendance.service');
const taskService = require('../services/task.service');
const reportService = require('../services/report.service');
const leaveService = require('../services/leave.service');

exports.dashboard = asyncHandler(async (req, res) => sendSuccess(res, await service.getDashboard(req.user.id)));
exports.application = asyncHandler(async (req, res) =>
  sendSuccess(res, { application: await service.getApplication(req.user.id) }));
exports.classes = asyncHandler(async (req, res) => sendSuccess(res, await attendanceService.listClasses(req.user, req.query)));
exports.tasks = asyncHandler(async (req, res) => sendSuccess(res, await taskService.listTasks(req.user, req.query)));
exports.feedback = asyncHandler(async (req, res) => sendSuccess(res, await service.getFeedback(req.user.id, req.query)));
exports.performance = asyncHandler(async (req, res) =>
  sendSuccess(res, await reportService.getPerformanceSeries(req.user, req.user.id, req.query)));
exports.requestLeave = asyncHandler(async (req, res) => {
  const leave = await leaveService.requestLeave(req.user.id, req.body);
  const { balance } = await leaveService.getStudentLeaveSummary(req.user.id);
  sendSuccess(res, { leave, balance }, 'Leave request submitted', 201);
});
exports.listLeaveRequests = asyncHandler(async (req, res) =>
  sendSuccess(res, await leaveService.getStudentLeaveSummary(req.user.id)));
