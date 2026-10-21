'use strict';
const router = require('express').Router();
const ctrl = require('../controllers/attendance.controller');
const { authenticate } = require('../middleware/authenticate');
const { authorizeRole } = require('../middleware/authorizeRole');
const validate = require('../middleware/validateRequest');
const v = require('../validators/attendance.validator');
const { idParam } = require('../validators/application.validator');

router.use(authenticate);

router.post('/classes', authorizeRole('instructor'), validate(v.createClass), ctrl.createClass);
router.patch('/classes/:id', authorizeRole('instructor'), validate(idParam, 'params'), validate(v.updateClass), ctrl.updateClass);
router.get('/classes', authorizeRole('manager', 'instructor', 'student'), validate(v.classesQuery, 'query'), ctrl.listClasses);

router.post('/check-in', authorizeRole('student'), validate(v.classAction), ctrl.checkIn);
router.post('/check-out', authorizeRole('student'), validate(v.classAction), ctrl.checkOut);

router.get('/summary', authorizeRole('manager', 'instructor'), validate(v.summaryQuery, 'query'), ctrl.summary);
router.patch('/:id/verify', authorizeRole('instructor'), validate(idParam, 'params'), validate(v.verify), ctrl.verify);
router.get('/', authorizeRole('manager', 'instructor', 'student'), validate(v.historyQuery, 'query'), ctrl.list);

module.exports = router;
