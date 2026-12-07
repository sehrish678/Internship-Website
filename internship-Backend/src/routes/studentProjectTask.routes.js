'use strict';
const router = require('express').Router();
const ctrl = require('../controllers/studentProjectTask.controller');
const { authenticate } = require('../middleware/authenticate');
const { authorizeRole } = require('../middleware/authorizeRole');
const validate = require('../middleware/validateRequest');
const { uploadSubmissionFile, uploadEvidenceFile } = require('../middleware/upload');
const v = require('../validators/studentProjectTask.validator');

router.use(authenticate, authorizeRole('student'));

router.get('/', ctrl.list);
router.get('/updates/:updateId/evidence', validate(v.updateIdParam, 'params'), ctrl.getEvidenceFile);
router.get('/:id/file', validate(v.taskIdParam, 'params'), ctrl.getFile);
router.post('/', validate(v.createTask), ctrl.create);
router.patch('/:id', validate(v.taskIdParam, 'params'), validate(v.updateTask), ctrl.update);
router.delete('/:id', validate(v.taskIdParam, 'params'), ctrl.remove);
router.post('/:id/updates', validate(v.taskIdParam, 'params'), ...uploadEvidenceFile, validate(v.dailyUpdate), ctrl.addUpdate);
router.patch('/updates/:updateId/resubmit', validate(v.updateIdParam, 'params'), ...uploadEvidenceFile, validate(v.dailyUpdate), ctrl.resubmitUpdate);
router.post('/:id/submission', validate(v.taskIdParam, 'params'), ...uploadSubmissionFile, validate(v.submission), ctrl.submit);

module.exports = router;
