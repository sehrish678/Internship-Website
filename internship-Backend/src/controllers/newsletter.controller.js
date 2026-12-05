'use strict';

const { sendSuccess } = require('../utils/response');
const service = require('../services/newsletter.service');

async function subscribe(req, res) {
  await service.subscribe(req.body.email);
  return sendSuccess(res, { subscribed: true }, 'Thanks for subscribing', 201);
}

module.exports = { subscribe };
