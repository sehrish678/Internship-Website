'use strict';
const h = require('./helpers');
const { request, app, auth, PDF } = h;

let manager; let instr; let otherInstr; let s1; let s2; let openTask; let pastTaskId; let reviewedSubmissionId; let linkSubmissionId;

beforeAll(async () => {
  await h.resetDb();
  manager = await h.createManager();
  instr = await h.createInstructor(manager.token, { domain: 'Web Development' });
  otherInstr = await h.createInstructor(manager.token, { domain: 'Artificial Intelligence' });
  s1 = await h.createEnrolledStudent(instr.token);
  s2 = await h.createEnrolledStudent(instr.token);
  // Students were selected "5 days ago" so a task whose deadline passed yesterday applies to them.
  await h.query(`UPDATE student_applications SET decided_at = now() - interval '5 days'`);
  const { rows } = await h.query(
    `INSERT INTO tasks (instructor_id, domain_id, title, description, assigned_at, deadline)
     VALUES ($1, (SELECT id FROM domains WHERE name = 'Web Development'), 'Old task', 'Past due', now() - interval '3 days', now() - interval '1 day')
     RETURNING id`, [instr.user.id]);
  pastTaskId = rows[0].id;
});
afterAll(() => h.pool.end());

const submitFile = (token, taskId, buffer, filename, contentType) =>
  request(app).post(`/api/tasks/${taskId}/submissions`).set(auth(token)).attach('file', buffer, { filename, contentType });
const studentTasks = async (token) => (await request(app).get('/api/student/tasks').set(auth(token))).body.data.items;

describe('task creation', () => {
  test('instructors create tasks for their own domain only', async () => {
    const deadline = new Date(Date.now() + 24 * 3600 * 1000).toISOString();
    const res = await request(app).post('/api/tasks').set(auth(instr.token)).send({ title: 'Build a page', description: 'HTML + CSS', deadline, maxMarks: 10 });
    expect(res.status).toBe(201);
    openTask = res.body.data.task;
    expect(openTask).toMatchObject({ instructorId: instr.user.id, maxMarks: 10 });

    const ownTasks = await request(app).get('/api/tasks').set(auth(instr.token));
    const otherTasks = await request(app).get('/api/tasks').set(auth(otherInstr.token));
    expect(ownTasks.body.data.items.map((task) => task.id)).toContain(openTask.id);
    expect(otherTasks.body.data.items.map((task) => task.id)).not.toContain(openTask.id);

    const past = await request(app).post('/api/tasks').set(auth(instr.token)).send({ title: 'x', description: 'y', deadline: new Date(Date.now() - 1000).toISOString() });
    expect(past.status).toBe(422);
    const byStudent = await request(app).post('/api/tasks').set(auth(s1.token)).send({ title: 'x', description: 'y', deadline });
    expect(byStudent.status).toBe(403);
    const wrongDomain = await request(app).post('/api/tasks').set(auth(otherInstr.token))
      .send({ title: 'x', description: 'y', deadline, domainId: await h.domainId('Web Development') });
    expect(wrongDomain.body.code).toBe('DOMAIN_NOT_AUTHORIZED');
  });
});

describe('missing work is derived from deadlines', () => {
  test('before the deadline a task is pending, never missing', async () => {
    const task = (await studentTasks(s1.token)).find((t) => t.id === openTask.id);
    expect(task).toMatchObject({ workStatus: 'pending', indicator: 'gray' });
  });

  test('after the deadline, no submission means missing (red); submitting makes it late (orange)', async () => {
    const task = (await studentTasks(s1.token)).find((t) => t.id === pastTaskId);
    expect(task).toMatchObject({ workStatus: 'missing', indicator: 'red' });

    const before = await request(app).get('/api/tasks/missing-work').set(auth(instr.token));
    const pairs = before.body.data.items.map((i) => `${i.taskId}:${i.studentId}`);
    expect(pairs).toEqual(expect.arrayContaining([`${pastTaskId}:${s1.id}`, `${pastTaskId}:${s2.id}`]));
    expect(before.body.data.items.some((i) => i.taskId === openTask.id)).toBe(false);
    expect((await request(app).get('/api/manager/missing-work').set(auth(manager.token))).body.data.pagination.total).toBe(2);

    const late = await submitFile(s1.token, pastTaskId, PDF, 'late.pdf', 'application/pdf');
    expect(late.status).toBe(201);
    expect(late.body.data.submission.status).toBe('late');
    const after = await request(app).get('/api/tasks/missing-work').set(auth(instr.token));
    const remaining = after.body.data.items.map((i) => `${i.taskId}:${i.studentId}`);
    expect(remaining).not.toContain(`${pastTaskId}:${s1.id}`);
    expect(remaining).toContain(`${pastTaskId}:${s2.id}`);
    expect((await studentTasks(s1.token)).find((t) => t.id === pastTaskId)).toMatchObject({ workStatus: 'late', indicator: 'orange' });
  });

  test('a student can only query their own missing work', async () => {
    const res = await request(app).get(`/api/tasks/missing-work?studentId=${s1.id}`).set(auth(s2.token));
    expect(res.body.data.items.every((i) => i.studentId === s2.id)).toBe(true);
  });
});

describe('submission validation', () => {
  const post = (token) => request(app).post(`/api/tasks/${openTask.id}/submissions`).set(auth(token));

  test('exactly one of file or link is required', async () => {
    expect((await post(s1.token).send({})).body.code).toBe('SUBMISSION_CONTENT_REQUIRED');
    const both = await post(s1.token).attach('file', PDF, { filename: 'a.pdf', contentType: 'application/pdf' }).field('repositoryUrl', 'https://github.com/a/b');
    expect(both.status).toBe(422);
    expect(both.body.code).toBe('SUBMISSION_CONTENT_REQUIRED');
  });

  test('repository links must be http(s)', async () => {
    const res = await post(s1.token).send({ repositoryUrl: 'ftp://example.com/repo' });
    expect(res.status).toBe(422);
  });

  test('disallowed types, spoofed content and oversized files are rejected', async () => {
    const exe = await submitFile(s1.token, openTask.id, Buffer.from('MZ'), 'run.exe', 'application/octet-stream');
    expect(exe.status).toBe(422);
    expect(exe.body.code).toBe('INVALID_FILE_TYPE');
    const spoof = await submitFile(s1.token, openTask.id, Buffer.from('<?php echo 1;'), 'x.pdf', 'application/pdf');
    expect(spoof.body.code).toBe('INVALID_FILE_CONTENT');
    const big = await submitFile(s1.token, openTask.id, Buffer.concat([PDF, Buffer.alloc(1.5 * 1024 * 1024)]), 'big.pdf', 'application/pdf');
    expect(big.status).toBe(413);
    expect(big.body.code).toBe('FILE_TOO_LARGE');
  });

  test('valid file and link submissions are accepted on time', async () => {
    const file = await submitFile(s1.token, openTask.id, PDF, 'work.pdf', 'application/pdf');
    expect(file.status).toBe(201);
    expect(file.body.data.submission.status).toBe('submitted');
    reviewedSubmissionId = file.body.data.submission.id;
    const link = await post(s2.token).send({ repositoryUrl: 'https://github.com/student/project' });
    expect(link.status).toBe(201);
    linkSubmissionId = link.body.data.submission.id;
  });

  test('a task of another domain is not found', async () => {
    const other = await request(app).post('/api/tasks').set(auth(otherInstr.token))
      .send({ title: 'AI task', description: 'x', deadline: new Date(Date.now() + 86400000).toISOString() });
    expect(other.status).toBe(201);
    const res = await request(app).post(`/api/tasks/${other.body.data.task.id}/submissions`).set(auth(s1.token)).send({ repositoryUrl: 'https://x.dev/r' });
    expect(res.status).toBe(404);
    expect(res.body.code).toBe('TASK_NOT_FOUND');
  });
});

describe('student personal project tasks', () => {
  test('persists tasks, updates, deadline history and file submissions for their owner only', async () => {
    const deadline = new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10);
    const created = await request(app)
      .post('/api/student/project-tasks')
      .set(auth(s1.token))
      .send({
        studentId: s2.id,
        title: 'Personal project',
        details: 'Build a dashboard',
        deadline,
      });
    expect(created.status).toBe(201);
    expect(created.body.data.task).toMatchObject({
      studentId: s1.id,
      title: 'Personal project',
      details: 'Build a dashboard',
      deadline,
      domain: 'Web Development',
      progress: 0,
      status: 'todo',
      files: [],
      updates: [],
    });
    const taskId = created.body.data.task.id;

    const ownList = await request(app).get('/api/student/project-tasks').set(auth(s1.token));
    const otherList = await request(app).get('/api/student/project-tasks').set(auth(s2.token));
    expect(ownList.body.data.tasks.map((task) => task.id)).toContain(taskId);
    expect(otherList.body.data.tasks.map((task) => task.id)).not.toContain(taskId);

    const edited = await request(app)
      .patch(`/api/student/project-tasks/${taskId}`)
      .set(auth(s1.token))
      .send({ studentId: s2.id, deadline: new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10) });
    expect(edited.status).toBe(200);
    expect(edited.body.data.task.studentId).toBe(s1.id);
    expect(edited.body.data.task.deadlineHistory).toHaveLength(1);

    const update = await request(app)
      .post(`/api/student/project-tasks/${taskId}/updates`)
      .set(auth(s1.token))
      .send({ date: new Date().toISOString().slice(0, 10), work: 'Finished the first screen', hours: 1.5, progress: 55 });
    expect(update.status).toBe(200);
    expect(update.body.data.task).toMatchObject({ progress: 55, status: 'in progress' });
    expect(update.body.data.task.updates).toHaveLength(1);

    const profile = await request(app).get(`/api/instructor/students/${s1.id}`).set(auth(instr.token));
    expect(profile.status).toBe(200);
    expect(profile.body.data.student.tasks).toEqual(expect.arrayContaining([
      expect.objectContaining({
        id: taskId,
        progress: 55,
        updates: [expect.objectContaining({ work: 'Finished the first screen', progress: 55 })],
      }),
    ]));
    expect((await request(app).get(`/api/instructor/students/${s1.id}`).set(auth(otherInstr.token))).status).toBe(404);

    expect((await request(app).patch(`/api/student/project-tasks/${taskId}`).set(auth(s2.token)).send({ title: 'Intrusion' })).status).toBe(404);
    expect((await request(app).delete(`/api/student/project-tasks/${taskId}`).set(auth(s2.token))).status).toBe(404);

    const submitted = await request(app)
      .post(`/api/student/project-tasks/${taskId}/submission`)
      .set(auth(s1.token))
      .attach('file', PDF, { filename: 'project.pdf', contentType: 'application/pdf' });
    expect(submitted.status).toBe(201);
    expect(submitted.body.data.task).toMatchObject({
      studentId: s1.id,
      status: 'submitted',
      progress: 100,
      files: [{ name: 'project.pdf', type: 'application/pdf' }],
    });
    expect((await request(app).patch(`/api/student/project-tasks/${taskId}`).set(auth(s1.token)).send({ title: 'No longer editable' })).status).toBe(409);
    expect((await request(app).delete(`/api/student/project-tasks/${taskId}`).set(auth(s1.token))).status).toBe(409);
    expect((await request(app).get('/api/student/project-tasks').set(auth(s1.token))).body.data.tasks)
      .toEqual(expect.arrayContaining([expect.objectContaining({ id: taskId, status: 'submitted' })]));
  });
});

describe('student leave requests', () => {
  test('leave requests persist, notify the assigned instructor, and appear on the student profile', async () => {
    const from = new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10);
    const to = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10);
    const clientRequestId = 'c65c49d9-08ba-4ec1-9e20-4ae3b94203f1';
    const body = { from, to, reason: 'Medical appointment and recovery', clientRequestId };

    const created = await request(app).post('/api/student/leave-requests').set(auth(s1.token)).send(body);
    expect(created.status).toBe(201);
    expect(created.body.data.leave).toMatchObject({
      studentId: s1.id,
      instructorId: instr.user.id,
      fromDate: from,
      toDate: to,
      status: 'pending',
    });

    const duplicate = await request(app).post('/api/student/leave-requests').set(auth(s1.token)).send(body);
    expect(duplicate.status).toBe(201);
    expect(duplicate.body.data.leave.id).toBe(created.body.data.leave.id);

    const studentLeaves = await request(app).get('/api/student/leave-requests').set(auth(s1.token));
    expect(studentLeaves.body.data.leaves).toEqual([
      expect.objectContaining({ id: created.body.data.leave.id, reason: body.reason }),
    ]);

    const profile = await request(app).get(`/api/instructor/students/${s1.id}`).set(auth(instr.token));
    expect(profile.body.data.student.leaves).toEqual([
      expect.objectContaining({
        id: created.body.data.leave.id,
        fromDate: from,
        toDate: to,
        reason: body.reason,
        status: 'pending',
      }),
    ]);

    const notifications = await request(app).get('/api/notifications').set(auth(instr.token));
    expect(notifications.body.data.notifications).toEqual(expect.arrayContaining([
      expect.objectContaining({
        kind: 'student-leave-request',
        studentId: s1.id,
        title: 'New leave request',
      }),
    ]));
    expect((await request(app).get(`/api/instructor/students/${s1.id}`).set(auth(otherInstr.token))).status).toBe(404);
  });

  test('leave request requires valid dates, a reason, and an active enrollment', async () => {
    const future = new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10);
    const invalid = await request(app).post('/api/student/leave-requests').set(auth(s1.token))
      .send({ from: future, to: '2020-01-01', reason: 'A valid reason' });
    expect(invalid.status).toBe(422);
    expect((await request(app).post('/api/student/leave-requests').set(auth(manager.token))
      .send({ from: future, to: future, reason: 'A valid reason' })).status).toBe(403);
  });
});

describe('review, feedback and privacy', () => {
  test('only the task instructor can review; marks are bounded', async () => {
    const path = `/api/tasks/submissions/${reviewedSubmissionId}/feedback`;
    expect((await request(app).put(path).set(auth(otherInstr.token)).send({ marks: 5 })).status).toBe(404);
    expect((await request(app).put(path).set(auth(s1.token)).send({ marks: 10 })).status).toBe(403);
    const tooMany = await request(app).put(path).set(auth(instr.token)).send({ marks: 11 });
    expect(tooMany.status).toBe(422);
    expect(tooMany.body.code).toBe('MARKS_EXCEED_MAX');
    const ok = await request(app).put(path).set(auth(instr.token)).send({ marks: 8, comments: 'Nice work' });
    expect(ok.status).toBe(200);
    expect(ok.body.data.feedback).toMatchObject({ marks: 8, maxMarks: 10 });
  });

  test('students see feedback; reviewed work cannot be replaced', async () => {
    expect((await studentTasks(s1.token)).find((t) => t.id === openTask.id)).toMatchObject({ workStatus: 'reviewed', indicator: 'blue', marks: 8 });
    const feedback = await request(app).get('/api/student/feedback').set(auth(s1.token));
    expect(feedback.body.data.items[0]).toMatchObject({ marks: 8, comments: 'Nice work' });
    expect((await request(app).get('/api/student/feedback').set(auth(s2.token))).body.data.items).toHaveLength(0);
    const replace = await submitFile(s1.token, openTask.id, PDF, 'again.pdf', 'application/pdf');
    expect(replace.status).toBe(409);
    expect(replace.body.code).toBe('ALREADY_REVIEWED');
  });

  test('files are only downloadable by the owner, the task instructor and the manager', async () => {
    const url = `/api/tasks/submissions/${reviewedSubmissionId}/file`;
    expect((await request(app).get(url)).status).toBe(401);
    expect((await request(app).get(url).set(auth(s2.token))).status).toBe(404);
    expect((await request(app).get(url).set(auth(otherInstr.token))).status).toBe(404);
    for (const token of [s1.token, instr.token, manager.token]) {
      const res = await request(app).get(url).set(auth(token));
      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toMatch(/pdf/);
    }
    const link = await request(app).get(`/api/tasks/submissions/${linkSubmissionId}/file`).set(auth(s2.token));
    expect(link.body.code).toBe('NOT_A_FILE_SUBMISSION');
  });

  test('students only see their own submissions', async () => {
    const res = await request(app).get(`/api/tasks/${openTask.id}/submissions`).set(auth(s2.token));
    expect(res.body.data.items.length).toBeGreaterThan(0);
    expect(res.body.data.items.every((s) => s.studentId === s2.id)).toBe(true);
    const all = await request(app).get(`/api/tasks/${openTask.id}/submissions`).set(auth(instr.token));
    expect(all.body.data.pagination.total).toBe(2);
    const otherInstructor = await request(app).get(`/api/tasks/${openTask.id}/submissions`).set(auth(otherInstr.token));
    expect(otherInstructor.body.data.pagination.total).toBe(0);
  });
});

describe('dashboards and reports use real records', () => {
  const month = new Date(Date.now() - 86400000).toISOString().slice(0, 7); // month of the past-due task

  test('monthly report counts late and missing work per student', async () => {
    const res = await request(app).get(`/api/reports/monthly?month=${month}`).set(auth(manager.token));
    expect(res.status).toBe(200);
    const byId = Object.fromEntries(res.body.data.items.map((i) => [i.studentId, i]));
    expect(byId[s1.id].tasks.late).toBe(1);
    expect(byId[s2.id].tasks.missing).toBe(1);
  });

  test('report scope follows the role', async () => {
    const own = await request(app).get(`/api/reports/monthly?month=${month}`).set(auth(s1.token));
    expect(own.body.data.items.map((i) => i.studentId)).toEqual([s1.id]);
    const other = await request(app).get(`/api/reports/monthly?month=${month}`).set(auth(otherInstr.token));
    expect(other.body.data.items).toHaveLength(0);
    const series = await request(app).get(`/api/reports/students/${s1.id}/performance?period=monthly&count=2`).set(auth(otherInstr.token));
    expect(series.status).toBe(404);
  });

  test('dashboards return live counts', async () => {
    const manager1 = await request(app).get('/api/manager/dashboard').set(auth(manager.token));
    expect(manager1.body.data.students).toMatchObject({ total: 2, selected: 2 });
    expect(manager1.body.data.missingWorkCount).toBe(1);
    const instructor1 = await request(app).get('/api/instructor/dashboard').set(auth(instr.token));
    expect(instructor1.body.data.students).toMatchObject({ selected: 2, blocked: 0 });
    const student1 = await request(app).get('/api/student/dashboard').set(auth(s1.token));
    expect(student1.body.data.access.enrolled).toBe(true);
    expect(student1.body.data.workStatus).toMatchObject({ late: 1, reviewed: 1, missing: 0 });
    const series = await request(app).get('/api/student/performance?period=weekly&count=3').set(auth(s1.token));
    expect(series.body.data.points).toHaveLength(3);
  });
});
