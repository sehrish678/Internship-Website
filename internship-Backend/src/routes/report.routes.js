'use strict';
const router = require('express').Router();
const ctrl = require('../controllers/report.controller');
const { authenticate } = require('../middleware/authenticate');
const { authorizeRole } = require('../middleware/authorizeRole');
const validate = require('../middleware/validateRequest');
const v = require('../validators/report.validator');

router.use(authenticate);

// Scope is decided by the role: manager = everyone, instructor = own students, student = self.
router.get('/monthly', authorizeRole('manager', 'instructor', 'student'), validate(v.monthly, 'query'), ctrl.monthly);
router.get('/students/:studentId/performance', authorizeRole('manager', 'instructor'),
  validate(v.studentIdParam, 'params'), validate(v.performance, 'query'), ctrl.studentPerformance);

module.exports = router;
