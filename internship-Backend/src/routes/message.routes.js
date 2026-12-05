'use strict';

const router = require('express').Router();
const controller = require('../controllers/message.controller');
const { authenticate } = require('../middleware/authenticate');
const validate = require('../middleware/validateRequest');
const v = require('../validators/message.validator');

router.use(authenticate);
router.get('/', controller.list);
router.get('/:userId', validate(v.userIdParam, 'params'), controller.get);
router.post('/', validate(v.send), controller.send);

module.exports = router;
