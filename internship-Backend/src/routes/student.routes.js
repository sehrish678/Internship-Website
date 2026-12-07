'use strict';
const router = require('express').Router();
const ctrl = require('../controllers/student.controller');
const { authenticate } = require('../middleware/authenticate');
const { authorizeRole, requireEnrolledStudent } = require('../middleware/authorizeRole');
const validate = require('../middleware/validateRequest');
const v = require('../validators/application.validator');
const tv = require('../validators/task.validator');
const rv = require('../validators/report.validator');
const av = require('../validators/attendance.validator');

router.use(authenticate, authorizeRole('student'));

// Available while the application is pending, rejected or the student is blocked:
router.get('/dashboard', ctrl.dashboard);
router.get('/application', ctrl.application);
router.get('/leave-requests', ctrl.listLeaveRequests);
router.post('/leave-requests', validate(v.leaveRequest), ctrl.requestLeave);

// Require an accepted, unblocked enrollment:
router.get('/classes', requireEnrolledStudent, validate(av.classesQuery, 'query'), ctrl.classes);
router.get('/tasks', requireEnrolledStudent, validate(tv.listTasks, 'query'), ctrl.tasks);
router.get('/feedback', requireEnrolledStudent, validate(v.pageQuery, 'query'), ctrl.feedback);
router.get('/performance', requireEnrolledStudent, validate(rv.performance, 'query'), ctrl.performance);

module.exports = router;
