'use strict';
const router = require('express').Router();
const ctrl = require('../controllers/instructor.controller');
const reportCtrl = require('../controllers/report.controller');
const { authenticate } = require('../middleware/authenticate');
const { authorizeRole } = require('../middleware/authorizeRole');
const validate = require('../middleware/validateRequest');
const v = require('../validators/application.validator');
const rv = require('../validators/report.validator');

router.use(authenticate, authorizeRole('instructor'));

router.get('/dashboard', ctrl.dashboard);
router.get('/students', validate(v.instructorStudents, 'query'), ctrl.listStudents);
router.get('/students/:id', validate(v.idParam, 'params'), ctrl.getStudent);
router.patch('/students/:id/decision', validate(v.idParam, 'params'), validate(v.studentDecision), ctrl.decideStudent);
router.patch('/students/:id/block', validate(v.idParam, 'params'), validate(v.studentBlock), ctrl.setBlocked);
router.get('/performance', validate(rv.monthly, 'query'), reportCtrl.monthly);

module.exports = router;
