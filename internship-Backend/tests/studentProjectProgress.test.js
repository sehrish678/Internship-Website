'use strict';
const { app, request, query, auth, resetDb, createManager, createInstructor, createEnrolledStudent } = require('./helpers');

const today = () => new Date().toISOString().slice(0, 10);
const futureDate = () => {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + 30);
  return date.toISOString().slice(0, 10);
};

describe('instructor-verified student project progress', () => {
  let manager;
  let instructor;
  let student;
  let taskId;

  beforeEach(async () => {
    await resetDb();
    manager = await createManager();
    instructor = await createInstructor(manager.token);
    student = await createEnrolledStudent(instructor.token);
    const created = await request(app)
      .post('/api/student/project-tasks')
      .set(auth(student.token))
      .send({ title: 'Progress verification task', details: 'Demonstrate verified completion tracking', deadline: futureDate() });
    expect(created.status).toBe(201);
    taskId = created.body.data.task.id;
    expect(created.body.data.task.progress).toBe(0);
  });

  afterAll(async () => {
    const { pool } = require('../src/db/pool');
    await pool.end();
  });

  async function submit(claimedProgress, work = 'Completed the assigned implementation and documented the result.') {
    const response = await request(app)
      .post(`/api/student/project-tasks/${taskId}/updates`)
      .set(auth(student.token))
      .send({ date: today(), work, hours: 2, claimedProgress, evidenceUrl: 'https://example.com/evidence' });
    expect(response.status).toBe(201);
    expect(response.body.data.task.progress).toBeGreaterThanOrEqual(0);
    return response.body.data.task.updates.find((item) => item.status === 'pending');
  }

  async function officialProgress() {
    const result = await query('SELECT progress FROM student_project_tasks WHERE id = $1', [taskId]);
    return result.rows[0].progress;
  }

  test('claims stay pending; instructor approval sets official progress, rejection and revision do not', async () => {
    const first = await submit(30);
    expect(first.status).toBe('pending');
    expect(first.claimedProgress).toBe(30);
    expect(await officialProgress()).toBe(0);

    const inbox = await request(app).get('/api/instructor/daily-updates').set(auth(instructor.token));
    expect(inbox.status).toBe(200);
    expect(inbox.body.data.updates.map((item) => item.id)).toContain(first.id);
    expect(inbox.body.data.counts).toMatchObject({ total: 1, pending: 1, approved: 0, rejected: 0 });
    const filtered = await request(app)
      .get(`/api/instructor/daily-updates?status=pending&studentId=${student.id}&taskId=${taskId}&fromDate=${today()}&toDate=${today()}&search=implementation`)
      .set(auth(instructor.token));
    expect(filtered.status).toBe(200);
    expect(filtered.body.data.updates.map((item) => item.id)).toContain(first.id);

    const reviewed = await request(app)
      .patch(`/api/instructor/daily-updates/${first.id}/review`)
      .set(auth(instructor.token))
      .send({ decision: 'approve', approvedProgress: 20, feedback: 'Verified against the submitted evidence.' });
    expect(reviewed.status).toBe(200);
    expect(reviewed.body.data.update.approvedProgress).toBe(20);
    expect(await officialProgress()).toBe(20);

    const second = await submit(50);
    expect(await officialProgress()).toBe(20);
    const rejected = await request(app)
      .patch(`/api/instructor/daily-updates/${second.id}/review`)
      .set(auth(instructor.token))
      .send({ decision: 'reject', feedback: 'Evidence does not support this progress claim.' });
    expect(rejected.status).toBe(200);
    expect(await officialProgress()).toBe(20);

    const third = await submit(100);
    const revision = await request(app)
      .patch(`/api/instructor/daily-updates/${third.id}/review`)
      .set(auth(instructor.token))
      .send({ decision: 'request_revision', feedback: 'Please attach a clearer demonstration.' });
    expect(revision.status).toBe(200);
    expect(revision.body.data.update.status).toBe('revision_requested');
    expect(await officialProgress()).toBe(20);

    const resubmitted = await request(app)
      .patch(`/api/student/project-tasks/updates/${third.id}/resubmit`)
      .set(auth(student.token))
      .send({ date: today(), work: 'Added a detailed demonstration for verification.', hours: 1.5, claimedProgress: 100, evidenceUrl: 'https://example.com/updated-evidence' });
    expect(resubmitted.status).toBe(200);
    expect(await officialProgress()).toBe(20);

    const approved100 = await request(app)
      .patch(`/api/instructor/daily-updates/${third.id}/review`)
      .set(auth(instructor.token))
      .send({ decision: 'approve', approvedProgress: 100, feedback: 'Evidence now verifies completion.' });
    expect(approved100.status).toBe(200);
    expect(await officialProgress()).toBe(100);

    const managerProgress = await request(app).get('/api/manager/progress').set(auth(manager.token));
    expect(managerProgress.status).toBe(200);
    expect(managerProgress.body.data.tasks.find((item) => item.id === taskId).approvedProgress).toBe(100);
    expect(managerProgress.body.data.tasks.find((item) => item.id === taskId).rejectedUpdatesCount).toBe(1);
    expect(managerProgress.body.data.tasks.find((item) => item.id === taskId).pendingUpdatesCount).toBe(0);
  });

  test('students cannot review updates and instructors cannot review unassigned students', async () => {
    const update = await submit(80);
    const selfReview = await request(app)
      .patch(`/api/instructor/daily-updates/${update.id}/review`)
      .set(auth(student.token))
      .send({ decision: 'approve', approvedProgress: 80 });
    expect(selfReview.status).toBe(403);
    expect(await officialProgress()).toBe(0);

    const duplicate = await request(app)
      .patch(`/api/instructor/daily-updates/${update.id}/review`)
      .set(auth(instructor.token))
      .send({ decision: 'approve', approvedProgress: 80 });
    expect(duplicate.status).toBe(200);
    const secondReview = await request(app)
      .patch(`/api/instructor/daily-updates/${update.id}/review`)
      .set(auth(instructor.token))
      .send({ decision: 'approve', approvedProgress: 90 });
    expect(secondReview.status).toBe(409);
    expect(await officialProgress()).toBe(80);

    const decreaseClaim = await submit(90);
    const accidentalDecrease = await request(app)
      .patch(`/api/instructor/daily-updates/${decreaseClaim.id}/review`)
      .set(auth(instructor.token))
      .send({ decision: 'approve', approvedProgress: 70 });
    expect(accidentalDecrease.status).toBe(422);
    expect(await officialProgress()).toBe(80);

    const correction = await request(app)
      .patch(`/api/instructor/student-project-tasks/${taskId}/progress-correction`)
      .set(auth(instructor.token))
      .send({ newProgress: 45, reason: 'Rechecked evidence and corrected the verified total.' });
    expect(correction.status).toBe(200);
    expect(await officialProgress()).toBe(45);
    const history = await query(
      `SELECT action, previous_progress, new_progress, comment
         FROM student_project_task_progress_history WHERE task_id = $1 AND action = 'corrected'`,
      [taskId]
    );
    expect(history.rows).toHaveLength(1);
    expect(history.rows[0]).toMatchObject({ action: 'corrected', previous_progress: 80, new_progress: 45 });
  });
});
