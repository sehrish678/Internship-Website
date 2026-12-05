'use strict';

const { request, app, query, pool, uniq } = require('./helpers');

const subscribedEmails = [];

afterAll(async () => {
  if (subscribedEmails.length) {
    await query('DELETE FROM newsletter_subscribers WHERE email = ANY($1::text[])', [subscribedEmails]);
  }
  await pool.end();
});

describe('newsletter subscriptions', () => {
  test('stores a normalized email and treats repeat subscriptions as successful', async () => {
    const email = uniq('Newsletter.User');
    const normalizedEmail = email.toLowerCase();
    subscribedEmails.push(normalizedEmail);

    const first = await request(app).post('/api/newsletter').send({ email: ` ${email} ` });
    const repeat = await request(app).post('/api/newsletter').send({ email: normalizedEmail });

    expect(first.status).toBe(201);
    expect(first.body).toMatchObject({ success: true, data: { subscribed: true } });
    expect(repeat.status).toBe(201);
    const { rows } = await query(
      'SELECT email FROM newsletter_subscribers WHERE email = $1',
      [normalizedEmail]
    );
    expect(rows).toHaveLength(1);
  });

  test('rejects invalid email addresses', async () => {
    const response = await request(app).post('/api/newsletter').send({ email: 'not-an-email' });
    expect(response.status).toBe(422);
    expect(response.body).toMatchObject({ success: false, code: 'VALIDATION_ERROR' });
  });
});
