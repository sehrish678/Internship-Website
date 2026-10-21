'use strict';
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const service = require('../services/report.service');

exports.monthly = asyncHandler(async (req, res) => sendSuccess(res, await service.getMonthlyReport(req.user, req.query)));
exports.studentPerformance = asyncHandler(async (req, res) =>
  sendSuccess(res, await service.getPerformanceSeries(req.user, req.params.studentId, req.query)));
