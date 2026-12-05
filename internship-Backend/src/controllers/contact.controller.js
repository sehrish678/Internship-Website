'use strict';

const { sendSuccess } = require('../utils/response');
const service = require('../services/contact.service');

async function submit(req, res) {
  const message = await service.submit(req.body);
  return sendSuccess(res, { message }, 'Your message has been sent', 201);
}

module.exports = { submit };
