'use strict';
const h = require('./helpers');
const { request, app, auth } = h;

let manager; let webInstr; let aiInstr; let s1; let s2; let s3;

beforeAll(async () => {
  await h.resetDb();
  manager = await h.createManager();
  webInstr = await h.createInstructor(manager.token, { domain: 'Web Development' });
  aiInstr = await h.createInstructor(manager.token, { domain: 'Artificial Intelligence' });
  s1 = await h.registerStudent({ domain: 'Web Development' });
  s2 = await h.registerStudent({ domain: 'Web Development' });
  s3 = await h.registerStudent({ domain: 'Artificial Intelligence' });
});
afterAll(() => h.pool.end());

const decide = (token, studentId, body) =>
  request(app).patch(`/api/instructor/students/${studentId}/decision`).set(auth(token)).send(body);
const block = (token, studentId, blocked) =>
  request(app).patch(`/api/instructor/students/${studentId}/block`).set(auth(token)).send({ blocked });
const ids = (res) => res.body.data.items.map((i) => i.studentId);

describe('instructor applications and manager-only permissions', () => {
  test('pending and rejected instructors cannot reach instructor endpoints', async () => {
    const email = h.uniq('pending');
    expect((await h.applyInstructor({ email, domain: 'Cyber Security' })).status).toBe(201);
    const session = await h.login(email);

    let res = await request(app).get('/api/instructor/dashboard').set(auth(session.token));
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('INSTRUCTOR_NOT_APPROVED');

    const applicationId = await h.applicationIdFor(email);
    const path = `/api/manager/instructor-applications/${applicationId}/decision`;
    expect((await request(app).patch(path).set(auth(manager.token)).send({ decision: 'reject' })).status).toBe(422); // reason required
    res = await request(app).patch(path).set(auth(manager.token)).send({ decision: 'reject', note: 'Not enough experience' });
    expect(res.status).toBe(200);
    expect(res.body.data.application.status).toBe('rejected');

    res = await request(app).get('/api/instructor/dashboard').set(auth(session.token));
    expect(res.status).toBe(403);
    const again = await request(app).patch(path).set(auth(manager.token)).send({ decision: 'approve' });
    expect(again.status).toBe(409);
    expect(again.body.code).toBe('ALREADY_DECIDED');
  });

  test('approval activates the instructor, creates the assignment and records history', async () => {
    expect((await request(app).get('/api/instructor/dashboard').set(auth(webInstr.token))).status).toBe(200);
    const { rows } = await h.query(
      `SELECT ia.status, ia.decided_at, (SELECT COUNT(*) FROM instructor_assignments a WHERE a.instructor_id = ia.instructor_id AND a.status = 'active') AS assignments,
              (SELECT COUNT(*) FROM application_status_history x WHERE x.instructor_application_id = ia.id) AS history
       FROM instructor_applications ia WHERE ia.instructor_id = $1`, [webInstr.user.id]);
    expect(rows[0]).toMatchObject({ status: 'approved', assignments: 1, history: 2 });
    expect(rows[0].decided_at).toBeTruthy();
  });

  test('manager can list pending applications and open a profile; the CV is a protected download', async () => {
    const email = h.uniq('listed');
    await h.applyInstructor({ email, domain: 'Game Development' });
    const list = await request(app).get('/api/manager/instructor-applications?status=pending').set(auth(manager.token));
    expect(list.status).toBe(200);
    const item = list.body.data.items.find((i) => i.email === email);
    expect(item).toBeTruthy();
    const detail = await request(app).get(`/api/manager/instructor-applications/${item.id}`).set(auth(manager.token));
    expect(detail.body.data.application).toMatchObject({ domainName: 'Game Development', fatherName: 'Father Instructor' });
    const cv = await request(app).get(`/api/manager/instructor-applications/${item.id}/cv`).set(auth(manager.token));
    expect(cv.status).toBe(200);
    expect(cv.headers['content-disposition']).toMatch(/attachment/);
    expect((await request(app).get(`/api/manager/instructor-applications/${item.id}/cv`).set(auth(webInstr.token))).status).toBe(403);
    expect((await request(app).get(`/api/manager/instructor-applications/${item.id}/cv`)).status).toBe(401);
  });

  test('manager can open an instructor profile by instructor ID', async () => {
    const res = await request(app)
      .get(`/api/manager/instructors/${webInstr.user.id}`)
      .set(auth(manager.token));

    expect(res.status).toBe(200);
    expect(res.body.data.instructor).toMatchObject({
      id: webInstr.user.id,
      fullName: 'Ivy Instructor',
      email: webInstr.email,
      fatherName: 'Father Instructor',
      contactNumber: '+923001234567',
      domainName: 'Web Development',
      accountStatus: 'active',
      applicationStatus: 'approved',
    });
    expect(res.body.data.instructor.cvDownloadPath).toContain('/api/manager/instructor-applications/');
    expect((await request(app).get(`/api/manager/instructors/${webInstr.user.id}`)).status).toBe(401);
    expect((await request(app).get(`/api/manager/instructors/${webInstr.user.id}`).set(auth(webInstr.token))).status).toBe(403);
    expect((await request(app)
      .get('/api/manager/instructors/11111111-1111-4111-8111-111111111111')
      .set(auth(manager.token))).status).toBe(404);
  });

  test('instructors and students cannot use manager endpoints', async () => {
    for (const token of [webInstr.token, s1.token]) {
      expect((await request(app).get('/api/manager/dashboard').set(auth(token))).status).toBe(403);
      expect((await request(app).get('/api/manager/students').set(auth(token))).status).toBe(403);
      const res = await request(app).patch('/api/manager/instructor-applications/11111111-1111-4111-8111-111111111111/decision')
        .set(auth(token)).send({ decision: 'approve' });
      expect(res.status).toBe(403);
    }
  });
});

describe('student applications, domain isolation and decisions', () => {
  test('an instructor only sees pending applications from their own domain', async () => {
    const web = await request(app).get('/api/instructor/students?status=pending').set(auth(webInstr.token));
    expect(ids(web)).toEqual(expect.arrayContaining([s1.id, s2.id]));
    expect(ids(web)).not.toContain(s3.id);
    const ai = await request(app).get('/api/instructor/students?status=pending').set(auth(aiInstr.token));
    expect(ids(ai)).toEqual([s3.id]);
  });

  test('an instructor cannot act on another domain\'s student', async () => {
    const res = await decide(webInstr.token, s3.id, { decision: 'select' });
    expect(res.status).toBe(404);
    const { rows } = await h.query('SELECT status FROM student_applications WHERE student_id = $1', [s3.id]);
    expect(rows[0].status).toBe('pending');
  });

  test('select and reject work once, and the student sees the result', async () => {
    const selected = await decide(webInstr.token, s1.id, { decision: 'select' });
    expect(selected.status).toBe(200);
    expect(selected.body.data.student).toMatchObject({ status: 'selected', accessStatus: 'active' });
    const rejected = await decide(webInstr.token, s2.id, { decision: 'reject', reason: 'Not a fit' });
    expect(rejected.body.data.student.status).toBe('rejected');

    const again = await decide(webInstr.token, s1.id, { decision: 'reject' });
    expect(again.status).toBe(409);
    expect(again.body.code).toBe('ALREADY_DECIDED');

    const mine = await request(app).get('/api/student/application').set(auth(s1.token));
    expect(mine.body.data.application.status).toBe('selected');
    expect(mine.body.data.application.instructor.name).toBe(webInstr.user.fullName);
    const theirs = await request(app).get('/api/student/application').set(auth(s2.token));
    expect(theirs.body.data.application.status).toBe('rejected');
    expect(theirs.body.data.application.instructor).toBeNull();
  });

  test('other instructors cannot see or touch a decided student', async () => {
    const list = await request(app).get('/api/instructor/students?status=all').set(auth(aiInstr.token));
    expect(ids(list)).not.toContain(s1.id);
    expect(ids(list)).not.toContain(s2.id);
    expect((await block(aiInstr.token, s1.id, true)).status).toBe(404);
    expect((await request(app).get(`/api/instructor/students/${s1.id}`).set(auth(aiInstr.token))).status).toBe(404);
  });

  test('block and unblock keep the enrollment status and are distinct from rejection', async () => {
    const blocked = await block(webInstr.token, s1.id, true);
    expect(blocked.status).toBe(200);
    expect(blocked.body.data.student).toMatchObject({ status: 'selected', accessStatus: 'blocked' });
    expect((await block(webInstr.token, s1.id, true)).body.code).toBe('ALREADY_BLOCKED');

    const tab = await request(app).get('/api/instructor/students?status=blocked').set(auth(webInstr.token));
    expect(ids(tab)).toEqual([s1.id]);
    const rejectedTab = await request(app).get('/api/instructor/students?status=rejected').set(auth(webInstr.token));
    expect(ids(rejectedTab)).toEqual([s2.id]);

    const tasks = await request(app).get('/api/student/tasks').set(auth(s1.token));
    expect(tasks.status).toBe(403);
    expect(tasks.body.code).toBe('STUDENT_BLOCKED');
    const app1 = await request(app).get('/api/student/application').set(auth(s1.token)); // status page still works
    expect(app1.body.data.application).toMatchObject({ status: 'selected', accessStatus: 'blocked' });

    expect((await block(webInstr.token, s2.id, true)).body.code).toBe('NOT_SELECTED'); // rejected students cannot be blocked

    const unblocked = await block(webInstr.token, s1.id, false);
    expect(unblocked.body.data.student).toMatchObject({ status: 'selected', accessStatus: 'active' });
    expect((await block(webInstr.token, s1.id, false)).body.code).toBe('NOT_BLOCKED');
    expect((await request(app).get('/api/student/tasks').set(auth(s1.token))).status).toBe(200);
  });

  test('every status change is recorded in the history', async () => {
    const { rows } = await h.query(
      `SELECT h.previous_status, h.new_status, h.actor_id FROM application_status_history h
       JOIN student_applications sa ON sa.id = h.student_application_id WHERE sa.student_id = $1 ORDER BY h.created_at`, [s1.id]);
    expect(rows.map((r) => `${r.previous_status}>${r.new_status}`)).toEqual(['null>pending', 'pending>selected', 'selected>blocked', 'blocked>selected']);
    expect(rows[1].actor_id).toBe(webInstr.user.id);
  });

  test('students only reach features allowed by their own status and own data', async () => {
    expect((await request(app).get('/api/student/tasks').set(auth(s2.token))).body.code).toBe('APPLICATION_REJECTED');
    expect((await request(app).get('/api/student/tasks').set(auth(s3.token))).body.code).toBe('ENROLLMENT_PENDING');
    for (const path of ['/api/instructor/students', '/api/manager/students', '/api/instructor/dashboard']) {
      expect((await request(app).get(path).set(auth(s1.token))).status).toBe(403);
    }
    const dash = await request(app).get('/api/student/dashboard').set(auth(s2.token));
    expect(dash.body.data.access).toMatchObject({ enrolled: false, reason: 'rejected' });
  });

  test('manager sees every student and can filter', async () => {
    const all = await request(app).get('/api/manager/students').set(auth(manager.token));
    expect(all.body.data.pagination.total).toBe(3);
    const ai = await request(app).get(`/api/manager/students?domainId=${await h.domainId('Artificial Intelligence')}`).set(auth(manager.token));
    expect(ids(ai)).toEqual([s3.id]);
    const byInstructor = await request(app).get(`/api/manager/students?instructorId=${webInstr.user.id}`).set(auth(manager.token));
    expect(ids(byInstructor).sort()).toEqual([s1.id, s2.id].sort());
    const dashboard = await request(app).get('/api/manager/dashboard').set(auth(manager.token));
    expect(dashboard.body.data.students).toMatchObject({ total: 3, selected: 1, rejected: 1, pending: 1, blocked: 0 });
  });
});
