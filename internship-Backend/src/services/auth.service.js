'use strict';
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { query, withTransaction } = require('../db/pool');
const ApiError = require('../utils/ApiError');
const { hashPassword, comparePassword, DUMMY_HASH } = require('../utils/password');

function mapDuplicateEmail(err) {
  if (err && err.code === '23505' && err.constraint === 'users_email_lower_uidx') {
    return new ApiError(409, 'An account with this email already exists', {
      code: 'EMAIL_ALREADY_REGISTERED',
      errors: [{ field: 'email', message: 'Email is already registered' }],
    });
  }
  return err;
}

async function assertActiveDomain(client, domainId) {
  const { rows } = await client.query(
    'SELECT id, name FROM domains WHERE id = $1 AND is_active = true',
    [domainId]
  );

  if (!rows[0]) {
    throw new ApiError(422, 'Selected domain does not exist', {
      code: 'INVALID_DOMAIN',
      errors: [{ field: 'domainId', message: 'Choose a valid domain' }],
    });
  }

  return rows[0];
}

async function insertUser(client, { fullName, email, passwordHash, role, accountStatus }) {
  const { rows } = await client.query(
    `INSERT INTO users (full_name, email, password_hash, role, account_status)
     VALUES ($1, lower($2), $3, $4, $5) RETURNING id, full_name, email, role, account_status`,
    [fullName, email, passwordHash, role, accountStatus]
  );
  return rows[0];
}
async function notifyManagers(client, {
  actorId,
  type,
  kind,
  title,
  body,
  applicationId,
  applicantId,
  domain,
  sourceKey,
}) {
  const { rows: managers } = await client.query(
    `SELECT id
     FROM users
     WHERE role = 'manager'
       AND account_status = 'active'`
  );

  if (managers.length === 0) {
    throw new ApiError(500, 'No active manager account is available to receive notifications');
  }

  for (const manager of managers) {
    await client.query(
      `INSERT INTO notifications
        (recipient_id, actor_id, type, title, body, metadata, source_key)
       VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7)
       ON CONFLICT (recipient_id, source_key)
         WHERE source_key IS NOT NULL
       DO NOTHING`,
      [
        manager.id,
        actorId,
        type,
        title,
        body,
        JSON.stringify({
          kind,
          applicationId,
          applicantId,
          domain,
        }),
        sourceKey,
      ]
    );
  }
}
async function registerStudent(data) {
  const passwordHash = await hashPassword(data.password);

  try {
    return await withTransaction(async (client) => {
      const domain = await assertActiveDomain(client, data.domainId);

      const user = await insertUser(client, {
        fullName: data.fullName,
        email: data.email,
        passwordHash,
        role: 'student',
        accountStatus: 'active',
      });

      await client.query(
        `INSERT INTO student_profiles
          (user_id, father_name, contact_number, education)
         VALUES ($1, $2, $3, $4)`,
        [
          user.id,
          data.fatherName,
          data.contactNumber,
          data.education || null,
        ]
      );

      const { rows } = await client.query(
        `INSERT INTO student_applications
          (student_id, domain_id)
         VALUES ($1, $2)
         RETURNING id, status, domain_id`,
        [user.id, data.domainId]
      );

      const application = rows[0];

      await client.query(
        `INSERT INTO application_status_history
          (student_application_id, previous_status, new_status, actor_id, reason)
         VALUES ($1, NULL, 'pending', $2, 'Application submitted')`,
        [application.id, user.id]
      );

      await notifyManagers(client, {
        actorId: user.id,
        type: 'application_submitted',
        kind: 'student-application-submitted',
        title: 'New Student Application',
        body: `${data.fullName} submitted an application for ${domain.name}.`,
        applicationId: application.id,
        applicantId: user.id,
        domain: domain.name,
        sourceKey: `student-application:${application.id}:submitted`,
      });

      return { user, application };
    });
  } catch (err) {
    throw mapDuplicateEmail(err);
  }
}

async function registerInstructor(data, file) {
  const passwordHash = await hashPassword(data.password);

  try {
    return await withTransaction(async (client) => {
      const domain = await assertActiveDomain(client, data.domainId);

      // Instructor account remains pending until manager approval.
      const user = await insertUser(client, {
        fullName: data.fullName,
        email: data.email,
        passwordHash,
        role: 'instructor',
        accountStatus: 'pending',
      });

      await client.query(
        `INSERT INTO instructor_profiles
          (user_id, father_name, contact_number, qualifications,
           cv_storage_key, cv_original_name, cv_mime_type, cv_size_bytes)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
          user.id,
          data.fatherName,
          data.contactNumber,
          data.qualifications || null,
          file ? `cvs/${file.filename}` : null,
          file?.safeOriginalName ?? null,
          file?.mimetype ?? null,
          file?.size ?? null,
        ]
      );

      const { rows } = await client.query(
        `INSERT INTO instructor_applications
          (instructor_id, domain_id)
         VALUES ($1, $2)
         RETURNING id, status, domain_id`,
        [user.id, data.domainId]
      );

      const application = rows[0];

      await client.query(
        `INSERT INTO application_status_history
          (instructor_application_id, previous_status, new_status, actor_id, reason)
         VALUES ($1, NULL, 'pending', $2, 'Application submitted')`,
        [application.id, user.id]
      );

      // Save a real notification for every active manager.
      await notifyManagers(client, {
        actorId: user.id,
        type: 'application_submitted',
        kind: 'instructor-application-submitted',
        title: 'New Instructor Application',
        body: `${data.fullName} submitted an instructor application for ${domain.name}.`,
        applicationId: application.id,
        applicantId: user.id,
        domain: domain.name,
        sourceKey: `instructor-application:${application.id}:submitted`,
      });

      return { user, application };
    });
  } catch (err) {
    throw mapDuplicateEmail(err);
  }
}


async function getCurrentUser(userId) {
  const { rows } = await query(
    'SELECT id, full_name, email, role, account_status, created_at, last_login_at FROM users WHERE id = $1',
    [userId]
  );
  const u = rows[0];
  if (!u) return null;
  const user = {
    id: u.id, fullName: u.full_name, email: u.email, role: u.role, accountStatus: u.account_status,
    createdAt: u.created_at, lastLoginAt: u.last_login_at, dashboardAccess: u.account_status === 'active', instructor: null, student: null,
  };

  if (u.role === 'instructor') {
    const r = await query(
      `SELECT ia.id, ia.status, ia.decision_note, ia.decided_at, d.id AS domain_id, d.name AS domain_name
       FROM instructor_applications ia JOIN domains d ON d.id = ia.domain_id WHERE ia.instructor_id = $1`,
      [userId]
    );
    if (r.rows[0]) {
      const a = r.rows[0];
      user.instructor = {
        applicationId: a.id, applicationStatus: a.status, decidedAt: a.decided_at,
        decisionNote: a.status === 'rejected' ? a.decision_note : null, domain: { id: a.domain_id, name: a.domain_name },
      };
    }
  } else if (u.role === 'student') {
    const r = await query(
      `SELECT sa.id, sa.status, sa.access_status, sa.instructor_id, iu.full_name AS instructor_name, d.id AS domain_id, d.name AS domain_name
       FROM student_applications sa JOIN domains d ON d.id = sa.domain_id LEFT JOIN users iu ON iu.id = sa.instructor_id
       WHERE sa.student_id = $1`,
      [userId]
    );
    if (r.rows[0]) {
      const a = r.rows[0];
      const selected = a.status === 'selected';
      user.student = {
        applicationId: a.id, applicationStatus: a.status, accessStatus: a.access_status, domain: { id: a.domain_id, name: a.domain_name },
        instructor: selected ? { id: a.instructor_id, name: a.instructor_name } : null,
      };
    }
  }
  return user;
}

function signToken(user) {
  return jwt.sign({ sub: user.id, role: user.role, tv: user.token_version }, env.JWT_SECRET, {
    algorithm: 'HS256',
    expiresIn: env.JWT_EXPIRES_IN,
  });
}

async function login(email, password) {
  const { rows } = await query(
    'SELECT id, password_hash, role, account_status, token_version FROM users WHERE lower(email) = lower($1)',
    [email]
  );
  const user = rows[0];
  // Always run a bcrypt comparison so response time does not reveal whether the email exists.
  const passwordOk = await comparePassword(password, user ? user.password_hash : DUMMY_HASH);
  if (!user || !passwordOk) throw new ApiError(401, 'Invalid email or password', { code: 'INVALID_CREDENTIALS' });
  if (user.account_status === 'deactivated') throw new ApiError(403, 'This account has been deactivated', { code: 'ACCOUNT_DEACTIVATED' });

  await query('UPDATE users SET last_login_at = now() WHERE id = $1', [user.id]);
  return {
    token: signToken(user),
    csrfToken: crypto.randomBytes(32).toString('hex'),
    user: await getCurrentUser(user.id),
  };
}

// Logout revokes every token issued so far for this user by bumping token_version.
async function logout(userId, tokenVersion) {
  await query('UPDATE users SET token_version = token_version + 1 WHERE id = $1 AND token_version = $2', [userId, tokenVersion]);
}

async function listDomains() {
  const { rows } = await query('SELECT id, name FROM domains WHERE is_active = true ORDER BY name');
  return rows;
}

module.exports = { registerStudent, registerInstructor, getCurrentUser, login, logout, listDomains };
