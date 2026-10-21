'use strict';
const camelize = require('./camelize');

function sendSuccess(res, data = {}, message = 'Request completed successfully', status = 200) {
  return res.status(status).json({ success: true, message, data: camelize(data) });
}

module.exports = { sendSuccess };
