'use strict';
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const { sendPrivateFile } = require('../utils/files');
const service = require('../services/manager.service');
const studentProjectTaskService = require('../services/studentProjectTask.service');

exports.dashboard = asyncHandler(async (req, res) => sendSuccess(res, await service.getDashboard()));
exports.domains = asyncHandler(async (req, res) => sendSuccess(res, { domains: await service.listDomains() }));
exports.listInstructorApplications = asyncHandler(async (req, res) =>
  sendSuccess(res, await service.listInstructorApplications(req.query)));
exports.listActiveInstructors = asyncHandler(async (req, res) =>
  sendSuccess(res, { instructors: await service.listActiveInstructors() }));
exports.getInstructorProfile = asyncHandler(async (req, res) =>
  sendSuccess(res, { instructor: await service.getInstructorProfile(req.params.id) }));
exports.getInstructorApplication = asyncHandler(async (req, res) =>
  sendSuccess(res, { application: await service.getInstructorApplication(req.params.id) }));
exports.downloadCv = asyncHandler(async (req, res, next) =>
  sendPrivateFile(res, next, await service.getInstructorCv(req.params.id, req.user, req.ip)));
exports.decideInstructorApplication = asyncHandler(async (req, res) => {
  const application = await service.decideInstructorApplication(req.params.id, req.body, req.user, req.ip);
  sendSuccess(res, { application }, `Application ${application.status}`);
});
exports.setInstructorStatus = asyncHandler(async (req, res) => {
  const instructor = await service.setInstructorAccountStatus(req.params.id, req.body, req.user, req.ip);
  sendSuccess(res, { instructor }, `Instructor account ${req.body.status === 'active' ? 'activated' : 'deactivated'}`);
});
exports.listInstructorStudents = asyncHandler(async (req, res) =>
  sendSuccess(res, await service.listInstructorStudents(req.params.id, req.query)));
exports.listInstructorPendingStudents = asyncHandler(async (req, res) =>
  sendSuccess(res, await service.listInstructorPendingStudents(req.params.id, req.query)));
exports.listStudents = asyncHandler(async (req, res) => sendSuccess(res, await service.listStudents(req.query)));
exports.getStudent = asyncHandler(async (req, res) =>
  sendSuccess(res, { student: await service.getStudent(req.params.id) }));
exports.getVerifiedProgress = asyncHandler(async (req, res) =>
  sendSuccess(res, await service.getVerifiedProgressOverview(req.query)));
exports.getDailyUpdateEvidence = asyncHandler(async (req, res) => {
  const file = await studentProjectTaskService.getUpdateEvidenceFile(req.user, req.params.updateId);
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  res.setHeader('Content-Type', file.mimeType);
  res.setHeader('Content-Disposition', `inline; filename="${file.filename.replace(/"/g, '')}"`);
  res.sendFile(file.filePath);
});
