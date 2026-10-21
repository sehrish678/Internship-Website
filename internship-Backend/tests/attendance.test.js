'use strict';
const h = require('./helpers');
const { request, app, auth, iso } = h;

let manager; let instr; let otherInstr; let student; let pending;

beforeAll(async () => {
  await h.resetDb();
  manager = await h.createManager();
  instr = await h.createInstructor(manager.token, { domain: 'Web Development' });
  otherInstr = await h.createInstructor(manager.token, { domain: 'Artificial Intelligence' });
  student = await h.createEnrolledStudent(instr.token, 'Web Development');
  pending = await h.registerStudent({ domain: 'Web Development' });
});
afterAll(() => h.pool.end());

async function makeClass(token, startMin, endMin, title = 'Session') {
  const res = await request(app).post('/api/attendance/classes').set(auth(token)).send({ title, startsAt: iso(startMin), endsAt: iso(endMin) });
  expect(res.status).toBe(201);
  return res.body.data.class;
}
const checkIn = (token, classId) => request(app).post('/api/attendance/check-in').set(auth(token)).send({ classId });
const checkOut = (token, classId) => request(app).post('/api/attendance/check-out').set(auth(token)).send({ classId });

describe('classes', () => {
  test('only instructors create classes, with valid times', async () => {
    const bad = await request(app).post('/api/attendance/classes').set(auth(instr.token)).send({ title: 'Bad', startsAt: iso(60), endsAt: iso(30) });
    expect(bad.status).toBe(422);
    const byStudent = await request(app).post('/api/attendance/classes').set(auth(student.token)).send({ title: 'Nope', startsAt: iso(5), endsAt: iso(60) });
    expect(byStudent.status).toBe(403);
    expect((await makeClass(instr.token, 5, 65)).title).toBe('Session');
  });

  test('students only see their own instructor\'s classes', async () => {
    const mine = await makeClass(instr.token, 1000, 1060, 'Mine');
    const other = await makeClass(otherInstr.token, 1000, 1060, 'Other domain');
    const res = await request(app).get('/api/student/classes').set(auth(student.token));
    const found = res.body.data.items.map((c) => c.id);
    expect(found).toContain(mine.id);
    expect(found).not.toContain(other.id);
  });
});

describe('check-in and check-out rules', () => {
  test('check-in, duplicate check-in, check-out, duplicate check-out', async () => {
    const cls = await makeClass(instr.token, 5, 65);
    const first = await checkIn(student.token, cls.id);
    expect(first.status).toBe(201);
    expect(first.body.data.attendance).toMatchObject({ status: 'present', verificationStatus: 'unverified' });
    const dup = await checkIn(student.token, cls.id);
    expect(dup.status).toBe(409);
    expect(dup.body.code).toBe('ALREADY_CHECKED_IN');

    const out = await checkOut(student.token, cls.id);
    expect(out.status).toBe(200);
    expect(out.body.data.attendance.checkedOutAt).toBeTruthy();
    expect(typeof out.body.data.attendance.durationMinutes).toBe('number');
    expect((await checkOut(student.token, cls.id)).body.code).toBe('ALREADY_CHECKED_OUT');
  });

  test('check-out without check-in is rejected', async () => {
    const cls = await makeClass(instr.token, 5, 65);
    const res = await checkOut(student.token, cls.id);
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('NOT_CHECKED_IN');
  });

  test('check-in outside the allowed window is rejected; late arrivals are flagged late', async () => {
    const future = await makeClass(instr.token, 3 * 24 * 60, 3 * 24 * 60 + 60);
    expect((await checkIn(student.token, future.id)).body.code).toBe('CHECKIN_NOT_OPEN');
    const past = await makeClass(instr.token, -120, -60);
    expect((await checkIn(student.token, past.id)).body.code).toBe('CLASS_ENDED');
    const running = await makeClass(instr.token, -30, 30);
    const late = await checkIn(student.token, running.id);
    expect(late.status).toBe(201);
    expect(late.body.data.attendance.status).toBe('late');
  });

  test('students cannot attend unauthorized or unknown classes, and pending students cannot attend at all', async () => {
    const otherClass = await makeClass(otherInstr.token, 5, 65);
    const res = await checkIn(student.token, otherClass.id);
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('CLASS_NOT_AUTHORIZED');
    expect((await checkIn(student.token, '11111111-1111-4111-8111-111111111111')).status).toBe(404);
    const own = await makeClass(instr.token, 5, 65);
    expect((await checkIn(pending.token, own.id)).body.code).toBe('ENROLLMENT_PENDING');
    expect((await request(app).post('/api/attendance/check-in').set(auth(instr.token)).send({ classId: own.id })).status).toBe(403);
  });
});

describe('attendance views and verification', () => {
  let attendanceId; let classId;
  beforeAll(async () => {
    const cls = await makeClass(instr.token, 5, 65, 'Viewed');
    classId = cls.id;
    attendanceId = (await checkIn(student.token, cls.id)).body.data.attendance.id;
  });

  test('instructor sees their students; students see only themselves; other instructors see nothing', async () => {
    const mine = await request(app).get(`/api/attendance?classId=${classId}`).set(auth(instr.token));
    expect(mine.body.data.items).toHaveLength(1);
    expect(mine.body.data.items[0].studentName).toBeTruthy();
    const own = await request(app).get('/api/attendance').set(auth(student.token));
    expect(own.body.data.items.every((r) => r.studentId === student.id)).toBe(true);
    const other = await request(app).get('/api/attendance').set(auth(otherInstr.token));
    expect(other.body.data.pagination.total).toBe(0);
    expect((await request(app).get('/api/attendance').set(auth(manager.token))).body.data.pagination.total).toBeGreaterThan(0);
  });

  test('summary counts attendance per class', async () => {
    const res = await request(app).get(`/api/attendance/summary?classId=${classId}`).set(auth(instr.token));
    expect(res.status).toBe(200);
    expect(res.body.data.items[0]).toMatchObject({ enrolled: 1, attended: 1, absent: null });
    expect((await request(app).get('/api/attendance/summary').set(auth(student.token))).status).toBe(403);
  });

  test('only the class instructor can verify attendance', async () => {
    expect((await request(app).patch(`/api/attendance/${attendanceId}/verify`).set(auth(otherInstr.token)).send({ verification: 'verified' })).status).toBe(404);
    const ok = await request(app).patch(`/api/attendance/${attendanceId}/verify`).set(auth(instr.token)).send({ verification: 'verified' });
    expect(ok.status).toBe(200);
    expect(ok.body.data.attendance.verificationStatus).toBe('verified');
  });
});
