'use strict';
const router = require('express').Router();
const ctrl = require('../controllers/instructor.controller');
const reportCtrl = require('../controllers/report.controller');
const { authenticate } = require('../middleware/authenticate');
const { authorizeRole } = require('../middleware/authorizeRole');
const validate = require('../middleware/validateRequest');
const v = require('../validators/application.validator');
const rv = require('../validators/report.validator');
const taskV = require('../validators/studentProjectTask.validator');

router.use(authenticate, authorizeRole('instructor'));

router.get('/dashboard', ctrl.dashboard);
router.get('/profile', ctrl.getOwnProfile);
router.patch('/profile', ctrl.updateOwnProfile);
router.patch('/students/:id/profile', validate(v.idParam, 'params'), ctrl.updateStudentProfile);
router.get('/students', validate(v.instructorStudents, 'query'), ctrl.listStudents);
router.get('/students/:id', validate(v.idParam, 'params'), ctrl.getStudent);
router.patch('/students/:id/decision', validate(v.idParam, 'params'), validate(v.studentDecision), ctrl.decideStudent);
router.patch('/students/:id/block', validate(v.idParam, 'params'), validate(v.studentBlock), ctrl.setBlocked);
router.get('/performance', validate(rv.monthly, 'query'), reportCtrl.monthly);
router.patch('/student-project-tasks/:id/deadline', validate(taskV.taskIdParam, 'params'), validate(taskV.instructorDeadline), ctrl.updateTaskDeadline);
router.patch('/student-project-tasks/:id/progress-correction', validate(taskV.taskIdParam, 'params'), validate(taskV.correctProgress), ctrl.correctTaskProgress);
router.get('/student-project-tasks', ctrl.listProjectTasks);
router.get('/daily-updates', validate(taskV.instructorUpdatesQuery, 'query'), ctrl.listDailyUpdates);
router.get('/daily-updates/:updateId/evidence', validate(taskV.updateIdParam, 'params'), ctrl.getDailyUpdateEvidence);
router.patch('/daily-updates/:updateId/review', validate(taskV.updateIdParam, 'params'), validate(taskV.reviewDailyUpdate), ctrl.reviewDailyUpdate);
router.get('/leave-requests', validate(v.instructorLeaveRequests, 'query'), ctrl.listLeaveRequests);
router.patch('/leave-requests/:id/decision', validate(v.idParam, 'params'), validate(v.leaveDecision), ctrl.decideLeaveRequest);

module.exports = router;
