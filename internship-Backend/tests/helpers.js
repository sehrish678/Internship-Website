'use strict';
const request = require('supertest');
const app = require('../src/app');
const env = require('../src/config/env');
const { pool, query } = require('../src/db/pool');
const { hashPassword } = require('../src/utils/password');

const PASSWORD = 'StrongPass1';
const PDF = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF\n');
let counter = 0;
const uniq = (prefix) => `${prefix}.${Date.now()}.${counter++}@example.com`;
const auth = (token) => ({ Authorization: `Bearer ${token}` });
const iso = (minutesFromNow) => new Date(Date.now() + minutesFromNow * 60000).toISOString();

// Wipes all data except the seeded domains. Refuses to run against anything but a test database.
async function resetDb() {
  const name = decodeURIComponent(new URL(env.DATABASE_URL).pathname);
  if (env.NODE_ENV !== 'test' || !/test/i.test(name)) throw new Error('Refusing to reset a non-test database');
  await pool.query(`TRUNCATE audit_logs, feedback, submissions, tasks, attendance, classes, application_status_history,
    student_applications, instructor_assignments, instructor_applications, student_profiles, instructor_profiles, users
    RESTART IDENTITY CASCADE`);
}

async function domainId(name) {
  const { rows } = await query('SELECT id FROM domains WHERE name = $1', [name]);
  return rows[0].id;
}

async function login(email, password = PASSWORD) {
  const res = await request(app).post('/api/auth/login').send({ email, password });
  if (res.status !== 200) throw new Error(`login failed for ${email}: ${res.status} ${JSON.stringify(res.body)}`);
  return { token: res.body.data.token, user: res.body.data.user, email };
}

async function createManager(email = 'manager@example.com') {
  await query(
    `INSERT INTO users (full_name, email, password_hash, role, account_status) VALUES ('Test Manager', $1, $2, 'manager', 'active')`,
    [email, await hashPassword(PASSWORD)]
  );
  return login(email);
}

async function registerStudent({ email = uniq('student'), domain = 'Web Development' } = {}) {
  const res = await request(app).post('/api/auth/register/student').send({
    fullName: 'Sam Student', fatherName: 'Father Student', contactNumber: '+923001234567',
    email, password: PASSWORD, confirmPassword: PASSWORD, domainId: await domainId(domain),
  });
  if (res.status !== 201) throw new Error(`student registration failed: ${JSON.stringify(res.body)}`);
  const session = await login(email);
  return { id: session.user.id, email, token: session.token };
}

async function applyInstructor({ email = uniq('instructor'), domain = 'Web Development' } = {}) {
  return request(app)
    .post('/api/auth/register/instructor')
    .field('fullName', 'Ivy Instructor').field('fatherName', 'Father Instructor').field('contactNumber', '+923001234567')
    .field('email', email).field('password', PASSWORD).field('confirmPassword', PASSWORD)
    .field('domainId', await domainId(domain))
    .attach('cv', PDF, { filename: 'cv.pdf', contentType: 'application/pdf' });
}

async function applicationIdFor(email) {
  const { rows } = await query(
    'SELECT ia.id FROM instructor_applications ia JOIN users u ON u.id = ia.instructor_id WHERE u.email = $1', [email]);
  return rows[0].id;
}

async function createInstructor(managerToken, { domain = 'Web Development', email = uniq('instructor') } = {}) {
  const applied = await applyInstructor({ email, domain });
  if (applied.status !== 201) throw new Error(`instructor application failed: ${JSON.stringify(applied.body)}`);
  const res = await request(app)
    .patch(`/api/manager/instructor-applications/${await applicationIdFor(email)}/decision`)
    .set(auth(managerToken)).send({ decision: 'approve' });
  if (res.status !== 200) throw new Error(`approval failed: ${JSON.stringify(res.body)}`);
  return login(email);
}

async function createEnrolledStudent(instructorToken, domain = 'Web Development') {
  const student = await registerStudent({ domain });
  const res = await request(app).patch(`/api/instructor/students/${student.id}/decision`)
    .set(auth(instructorToken)).send({ decision: 'select' });
  if (res.status !== 200) throw new Error(`selection failed: ${JSON.stringify(res.body)}`);
  return student;
}

module.exports = {
  app, request, query, pool, PASSWORD, PDF, uniq, auth, iso, resetDb, domainId, login, createManager,
  registerStudent, applyInstructor, applicationIdFor, createInstructor, createEnrolledStudent,
};
