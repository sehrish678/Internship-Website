'use strict';
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const service = require('../services/attendance.service');

exports.createClass = asyncHandler(async (req, res) =>
  sendSuccess(res, { class: await service.createClass(req.user.id, req.body) }, 'Class created', 201));
exports.updateClass = asyncHandler(async (req, res) =>
  sendSuccess(res, { class: await service.updateClass(req.user.id, req.params.id, req.body) }, 'Class updated'));
exports.listClasses = asyncHandler(async (req, res) => sendSuccess(res, await service.listClasses(req.user, req.query)));
exports.checkIn = asyncHandler(async (req, res) =>
  sendSuccess(res, { attendance: await service.checkIn(req.user.id, req.body.classId) }, 'Checked in', 201));
exports.checkOut = asyncHandler(async (req, res) =>
  sendSuccess(res, { attendance: await service.checkOut(req.user.id, req.body.classId) }, 'Checked out'));
exports.list = asyncHandler(async (req, res) => sendSuccess(res, await service.listAttendance(req.user, req.query)));
exports.summary = asyncHandler(async (req, res) => sendSuccess(res, await service.getSummary(req.user, req.query)));
exports.verify = asyncHandler(async (req, res) =>
  sendSuccess(res, { attendance: await service.verifyAttendance(req.user.id, req.params.id, req.body.verification) }, 'Attendance updated'));
