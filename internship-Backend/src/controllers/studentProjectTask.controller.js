'use strict';
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const { withFileCleanup } = require('../utils/files');
const service = require('../services/studentProjectTask.service');

exports.list = asyncHandler(async (req, res) =>
  sendSuccess(res, { tasks: await service.listPersonalTasks(req.user.id) }));
exports.create = asyncHandler(async (req, res) =>
  sendSuccess(res, { task: await service.createPersonalTask(req.user.id, req.body) }, 'Task created', 201));
exports.update = asyncHandler(async (req, res) =>
  sendSuccess(res, { task: await service.updatePersonalTask(req.user.id, req.params.id, req.body) }, 'Task updated'));
exports.remove = asyncHandler(async (req, res) => {
  await service.deletePersonalTask(req.user.id, req.params.id);
  sendSuccess(res, {}, 'Task deleted');
});
exports.addUpdate = asyncHandler(async (req, res) =>
  sendSuccess(res, { task: await service.addPersonalTaskUpdate(req.user.id, req.params.id, req.body) }, 'Daily update saved'));
exports.submit = asyncHandler(async (req, res) => {
  const task = await withFileCleanup(req.file, () =>
    service.submitPersonalTask(req.user.id, req.params.id, req.file));
  sendSuccess(res, { task }, 'Task submitted', 201);
});
