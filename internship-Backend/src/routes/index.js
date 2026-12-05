'use strict';
const router = require('express').Router();
const authController = require('../controllers/auth.controller');

router.use('/health', require('./health.routes'));
router.get('/domains', authController.listDomains); // public: needed by the registration forms
router.use('/auth', require('./auth.routes'));
router.use('/manager', require('./manager.routes'));
router.use('/instructor', require('./instructor.routes'));
router.use('/student/project-tasks', require('./studentProjectTask.routes'));
router.use('/student', require('./student.routes'));
router.use('/attendance', require('./attendance.routes'));
router.use('/tasks', require('./task.routes'));
router.use('/reports', require('./report.routes'));
router.use('/notifications', require('./notification.routes'));
router.use('/messages', require('./message.routes'));
router.use('/newsletter', require('./newsletter.routes'));
router.use('/contact', require('./contact.routes'));
module.exports = router;
