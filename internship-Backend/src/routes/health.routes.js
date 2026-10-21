'use strict';
const router = require('express').Router();
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const { query } = require('../db/pool');

router.get('/', (req, res) => sendSuccess(res, { status: 'ok', time: new Date().toISOString() }, 'Service is running'));
router.get('/db', asyncHandler(async (req, res) => {
  await query('SELECT 1');
  sendSuccess(res, { database: 'connected' }, 'Database connection is healthy');
}));

module.exports = router;
