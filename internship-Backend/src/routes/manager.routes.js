'use strict';
const router = require('express').Router();
const ctrl = require('../controllers/manager.controller');
const taskCtrl = require('../controllers/task.controller');
const { authenticate } = require('../middleware/authenticate');
const { authorizeRole } = require('../middleware/authorizeRole');
const validate = require('../middleware/validateRequest');
const v = require('../validators/application.validator');
const tv = require('../validators/task.validator');
const sptV = require('../validators/studentProjectTask.validator');

router.use(authenticate, authorizeRole('manager'));

router.get('/dashboard', ctrl.dashboard);
router.get('/domains', ctrl.domains);
router.get('/instructor-applications', validate(v.listInstructorApplications, 'query'), ctrl.listInstructorApplications);
router.get('/instructors', ctrl.listActiveInstructors);
router.get('/instructors/:id', validate(v.idParam, 'params'), ctrl.getInstructorProfile);
router.get('/instructor-applications/:id', validate(v.idParam, 'params'), ctrl.getInstructorApplication);
router.get('/instructor-applications/:id/cv', validate(v.idParam, 'params'), ctrl.downloadCv);
router.patch('/instructor-applications/:id/decision', validate(v.idParam, 'params'), validate(v.instructorDecision), ctrl.decideInstructorApplication);
router.patch('/instructors/:id/status', validate(v.idParam, 'params'), validate(v.instructorStatus), ctrl.setInstructorStatus);
router.get('/instructors/:id/students', validate(v.idParam, 'params'), validate(v.pageQuery, 'query'), ctrl.listInstructorStudents);
router.get('/instructors/:id/pending-students', validate(v.idParam, 'params'), validate(v.pageQuery, 'query'), ctrl.listInstructorPendingStudents);
router.get('/students', validate(v.managerStudents, 'query'), ctrl.listStudents);
router.get('/students/:id', validate(v.idParam, 'params'), ctrl.getStudent);
router.get('/progress', ctrl.getVerifiedProgress);
router.get('/daily-updates/:updateId/evidence', validate(sptV.updateIdParam, 'params'), ctrl.getDailyUpdateEvidence);
router.get('/missing-work', validate(tv.missingWork, 'query'), taskCtrl.missingWork);

module.exports = router;
