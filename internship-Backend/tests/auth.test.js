'use strict';
const h = require('./helpers');
const { request, app, auth } = h;

let manager;
beforeAll(async () => {
  await h.resetDb();
  manager = await h.createManager();
});
afterAll(() => h.pool.end());

describe('registration', () => {
  test('GET /api/domains lists the seven seeded domains publicly', async () => {
    const res = await request(app).get('/api/domains');
    expect(res.status).toBe(200);
    expect(res.body.data.domains.map((d) => d.name).sort()).toEqual(
      ['AI Agents', 'Artificial Intelligence', 'Cyber Security', 'Digital Marketing', 'Game Development', 'Graphics', 'Web Development']);
  });

  test('student registers, password is hashed, application starts pending', async () => {
    const email = h.uniq('reg');
    const res = await request(app).post('/api/auth/register/student').send({
      fullName: 'Reg Student', fatherName: 'Reg Father', contactNumber: '0300 1234567', email,
      password: h.PASSWORD, confirmPassword: h.PASSWORD, domainId: await h.domainId('Cyber Security'),
    });
    expect(res.status).toBe(201);
    expect(res.body.data.application.status).toBe('pending');
    expect(JSON.stringify(res.body)).not.toMatch(/password/i);
    const { rows } = await h.query('SELECT password_hash FROM users WHERE email = $1', [email]);
    expect(rows[0].password_hash).not.toBe(h.PASSWORD);
    expect(rows[0].password_hash.startsWith('$2')).toBe(true);
  });

  test('role cannot be chosen by the client and there is no manager registration', async () => {
    const email = h.uniq('role');
    const res = await request(app).post('/api/auth/register/student').send({
      fullName: 'Sneaky', fatherName: 'Father', contactNumber: '+923001234567', email, role: 'manager',
      password: h.PASSWORD, confirmPassword: h.PASSWORD, domainId: await h.domainId('Web Development'),
    });
    expect(res.status).toBe(201);
    expect(res.body.data.user.role).toBe('student');
    expect((await request(app).post('/api/auth/register/manager').send({})).status).toBe(404);
  });

  test('duplicate email (case-insensitive) returns 409', async () => {
    const email = h.uniq('dup');
    await h.registerStudent({ email });
    const res = await request(app).post('/api/auth/register/student').send({
      fullName: 'Dup', fatherName: 'Father', contactNumber: '+923001234567', email: email.toUpperCase(),
      password: h.PASSWORD, confirmPassword: h.PASSWORD, domainId: await h.domainId('Web Development'),
    });
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('EMAIL_ALREADY_REGISTERED');
  });

  test('invalid input returns 422 with field errors', async () => {
    const res = await request(app).post('/api/auth/register/student').send({
      fullName: 'X', email: 'not-an-email', password: 'weak', confirmPassword: 'different', domainId: 'nope',
    });
    expect(res.status).toBe(422);
    expect(res.body.success).toBe(false);
    const fields = res.body.errors.map((e) => e.field);
    expect(fields).toEqual(expect.arrayContaining(['fullName', 'email', 'password', 'domainId']));
  });

  test('instructor application with a CV is stored as pending', async () => {
    const email = h.uniq('apply');
    const res = await h.applyInstructor({ email, domain: 'AI Agents' });
    expect(res.status).toBe(201);
    expect(res.body.data.application.status).toBe('pending');
    const { rows } = await h.query('SELECT account_status FROM users WHERE email = $1', [email]);
    expect(rows[0].account_status).toBe('pending');
  });

  test('instructor CV is optional and must be an allowed, genuine file when provided', async () => {
    const webId = await h.domainId('Web Development');
    // Not async: returns the un-sent supertest request so a file can still be attached.
    const base = (email) => request(app).post('/api/auth/register/instructor')
      .field('fullName', 'Ivy').field('fatherName', 'Father').field('contactNumber', '+923001234567').field('email', email)
      .field('password', h.PASSWORD).field('confirmPassword', h.PASSWORD).field('domainId', webId);

    const emailWithoutCv = h.uniq('nocv');
    const missing = await base(emailWithoutCv);
    expect(missing.status).toBe(201);
    const { rows } = await h.query(
      `SELECT cv_storage_key, cv_original_name, cv_mime_type, cv_size_bytes
       FROM instructor_profiles ip JOIN users u ON u.id = ip.user_id
       WHERE u.email = $1`,
      [emailWithoutCv]
    );
    expect(rows[0]).toEqual({
      cv_storage_key: null,
      cv_original_name: null,
      cv_mime_type: null,
      cv_size_bytes: null,
    });

    const exe = await base(h.uniq('exe')).attach('cv', Buffer.from('MZ'), { filename: 'cv.exe', contentType: 'application/octet-stream' });
    expect(exe.status).toBe(422);
    expect(exe.body.code).toBe('INVALID_FILE_TYPE');

    const fake = await base(h.uniq('fake')).attach('cv', Buffer.from('this is not a pdf'), { filename: 'cv.pdf', contentType: 'application/pdf' });
    expect(fake.status).toBe(422);
    expect(fake.body.code).toBe('INVALID_FILE_CONTENT');
  });
});

describe('login, session and logout', () => {
  test('valid login returns user, csrf token and an HttpOnly session cookie', async () => {
    const student = await h.registerStudent();
    const res = await request(app).post('/api/auth/login').send({ email: student.email, password: h.PASSWORD });
    expect(res.status).toBe(200);
    expect(res.body.data.user).toMatchObject({ email: student.email, role: 'student', accountStatus: 'active' });
    expect(res.body.data.user.student.applicationStatus).toBe('pending');
    expect(res.body.data.csrfToken).toBeTruthy();
    const cookies = res.headers['set-cookie'].join(';');
    expect(cookies).toMatch(/ims_token=.*HttpOnly/);
  });

  test('wrong password and unknown email give the same 401', async () => {
    const student = await h.registerStudent();
    const wrong = await request(app).post('/api/auth/login').send({ email: student.email, password: 'WrongPass1' });
    const unknown = await request(app).post('/api/auth/login').send({ email: 'nobody@example.com', password: 'WrongPass1' });
    for (const res of [wrong, unknown]) {
      expect(res.status).toBe(401);
      expect(res.body.code).toBe('INVALID_CREDENTIALS');
    }
    expect(wrong.body.message).toBe(unknown.body.message);
  });

  test('GET /api/auth/me needs a valid token and returns the current user', async () => {
    const student = await h.registerStudent();
    expect((await request(app).get('/api/auth/me')).status).toBe(401);
    expect((await request(app).get('/api/auth/me').set(auth('garbage'))).status).toBe(401);
    const res = await request(app).get('/api/auth/me').set(auth(student.token));
    expect(res.status).toBe(200);
    expect(res.body.data.user.id).toBe(student.id);
  });

  test('logout revokes the token', async () => {
    const student = await h.registerStudent();
    expect((await request(app).post('/api/auth/logout').set(auth(student.token))).status).toBe(200);
    const res = await request(app).get('/api/auth/me').set(auth(student.token));
    expect(res.status).toBe(401);
  });

  test('cookie sessions require the CSRF header on writes', async () => {
    const student = await h.registerStudent();
    const agent = request.agent(app);
    const login = await agent.post('/api/auth/login').send({ email: student.email, password: h.PASSWORD });
    const body = { classId: '11111111-1111-4111-8111-111111111111' };
    const noCsrf = await agent.post('/api/attendance/check-in').send(body);
    expect(noCsrf.status).toBe(403);
    expect(noCsrf.body.code).toBe('CSRF_FAILED');
    const withCsrf = await agent.post('/api/attendance/check-in').set('X-CSRF-Token', login.body.data.csrfToken).send(body);
    expect(withCsrf.status).toBe(403);
    expect(withCsrf.body.code).toBe('ENROLLMENT_PENDING'); // got past the CSRF check; a pending student cannot check in
  });

  test('deactivated accounts cannot log in', async () => {
    const instructor = await h.createInstructor(manager.token);
    const res = await request(app).patch(`/api/manager/instructors/${instructor.user.id}/status`)
      .set(auth(manager.token)).send({ status: 'deactivated' });
    expect(res.status).toBe(200);
    expect((await request(app).get('/api/auth/me').set(auth(instructor.token))).status).toBe(401); // sessions revoked
    const again = await request(app).post('/api/auth/login').send({ email: instructor.email, password: h.PASSWORD });
    expect(again.status).toBe(403);
    expect(again.body.code).toBe('ACCOUNT_DEACTIVATED');
  });
});
