'use strict';
const router = require('express').Router();
const ctrl = require('../controllers/task.controller');
const { authenticate } = require('../middleware/authenticate');
const { authorizeRole } = require('../middleware/authorizeRole');
const validate = require('../middleware/validateRequest');
const { uploadSubmissionFile } = require('../middleware/upload');
const v = require('../validators/task.validator');

router.use(authenticate);

router.post('/', authorizeRole('instructor'), validate(v.createTask), ctrl.create);
router.get('/', authorizeRole('manager', 'instructor', 'student'), validate(v.listTasks, 'query'), ctrl.list);

// Fixed paths must be declared before "/:id".
router.get('/missing-work', authorizeRole('manager', 'instructor', 'student'), validate(v.missingWork, 'query'), ctrl.missingWork);
router.get('/submissions/:submissionId/file', authorizeRole('manager', 'instructor', 'student'), validate(v.submissionIdParam, 'params'), ctrl.downloadSubmission);
router.put('/submissions/:submissionId/feedback', authorizeRole('instructor'), validate(v.submissionIdParam, 'params'), validate(v.review), ctrl.review);

router.get('/:id', authorizeRole('manager', 'instructor', 'student'), validate(v.taskIdParam, 'params'), ctrl.get);
router.post('/:id/submissions', authorizeRole('student'), validate(v.taskIdParam, 'params'), ...uploadSubmissionFile, validate(v.submitWork), ctrl.submit);
router.get('/:id/submissions', authorizeRole('manager', 'instructor', 'student'), validate(v.taskIdParam, 'params'), validate(v.listSubmissions, 'query'), ctrl.listSubmissions);

module.exports = router;
