'use strict';

const { sendSuccess } = require('../utils/response');
const service = require('../services/message.service');

async function list(req, res) {
  return sendSuccess(res, { threads: await service.listThreads(req.user.id) });
}

async function get(req, res) {
  return sendSuccess(res, await service.getMessages(req.user.id, req.params.userId));
}

async function send(req, res) {
  return sendSuccess(res, { message: await service.sendMessage(
    req.user.id,
    req.body.recipientId,
    req.body.body,
    req.body.kind
  ) }, 'Message sent', 201);
}

module.exports = { list, get, send };
