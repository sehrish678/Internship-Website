'use strict';
const router = require('express').Router();
const ctrl = require('../controllers/studentProjectTask.controller');
const { authenticate } = require('../middleware/authenticate');
const { authorizeRole } = require('../middleware/authorizeRole');
const validate = require('../middleware/validateRequest');
const { uploadSubmissionFile } = require('../middleware/upload');
const v = require('../validators/studentProjectTask.validator');

router.use(authenticate, authorizeRole('student'));

router.get('/', ctrl.list);
router.post('/', validate(v.createTask), ctrl.create);
router.patch('/:id', validate(v.taskIdParam, 'params'), validate(v.updateTask), ctrl.update);
router.delete('/:id', validate(v.taskIdParam, 'params'), ctrl.remove);
router.post('/:id/updates', validate(v.taskIdParam, 'params'), validate(v.dailyUpdate), ctrl.addUpdate);
router.post('/:id/submission', validate(v.taskIdParam, 'params'), ...uploadSubmissionFile, validate(v.submission), ctrl.submit);

module.exports = router;
