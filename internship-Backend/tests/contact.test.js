'use strict';

const { request, app, query, pool, uniq } = require('./helpers');

const emails = [];

afterAll(async () => {
  if (emails.length) {
    await query('DELETE FROM contact_messages WHERE email = ANY($1::text[])', [emails]);
  }
  await pool.end();
});

describe('contact messages', () => {
  test('stores a valid contact submission', async () => {
    const email = uniq('contact.user').toLowerCase();
    emails.push(email);

    const response = await request(app).post('/api/contact').send({
      name: 'Test User',
      email,
      topic: 'General question',
      message: 'I would like to learn more about the internship program.',
    });

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({
      success: true,
      data: {
        message: {
          email,
          topic: 'General question',
        },
      },
    });
  });

  test('rejects invalid contact submissions', async () => {
    const response = await request(app).post('/api/contact').send({
      name: 'A',
      email: 'not-an-email',
      topic: '',
      message: 'short',
    });

    expect(response.status).toBe(422);
    expect(response.body).toMatchObject({
      success: false,
      code: 'VALIDATION_ERROR',
    });
  });
});
