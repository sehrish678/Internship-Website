'use strict';
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const { withFileCleanup } = require('../utils/files');
const service = require('../services/studentProjectTask.service');

exports.list = asyncHandler(async (req, res) =>
  sendSuccess(res, { tasks: await service.listPersonalTasks(req.user.id, 'student') }));

exports.create = asyncHandler(async (req, res) =>
  sendSuccess(res, { task: await service.createPersonalTask(req.user.id, req.body) }, 'Task created', 201));

exports.update = asyncHandler(async (req, res) =>
  sendSuccess(res, { task: await service.updatePersonalTask(req.user.id, req.params.id, req.body) }, 'Task updated'));

exports.remove = asyncHandler(async (req, res) => {
  await service.deletePersonalTask(req.user.id, req.params.id);
  sendSuccess(res, {}, 'Task deleted');
});

exports.addUpdate = asyncHandler(async (req, res) => {
  const task = await withFileCleanup(req.file, () =>
    service.addPersonalTaskUpdate(req.user.id, req.params.id, req.body, req.file));
  sendSuccess(res, { task }, 'Daily update submitted for instructor verification', 201);
});

exports.resubmitUpdate = asyncHandler(async (req, res) => {
  const task = await withFileCleanup(req.file, () =>
    service.resubmitPersonalTaskUpdate(req.user.id, req.params.updateId, req.body, req.file));
  sendSuccess(res, { task }, 'Daily update resubmitted for instructor verification');
});

exports.submit = asyncHandler(async (req, res) => {
  const task = await withFileCleanup(req.file, () =>
    service.submitPersonalTask(req.user.id, req.params.id, req.file));
  sendSuccess(res, { task }, 'Task deliverable submitted', 201);
});

exports.getFile = asyncHandler(async (req, res) => {
  const file = await service.getPersonalTaskFile(req.user.id, req.params.id);
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  res.setHeader('Content-Type', file.mimeType);
  res.setHeader('Content-Disposition', `inline; filename="${file.filename.replace(/"/g, '')}"`);
  res.sendFile(file.filePath);
});

exports.getEvidenceFile = asyncHandler(async (req, res) => {
  const file = await service.getUpdateEvidenceFile(req.user, req.params.updateId);
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  res.setHeader('Content-Type', file.mimeType);
  res.setHeader('Content-Disposition', `inline; filename="${file.filename.replace(/"/g, '')}"`);
  res.sendFile(file.filePath);
});
