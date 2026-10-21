'use strict';
const request = require('supertest');
const app = require('../src/app');
const { pool } = require('../src/db/pool');

afterAll(() => pool.end());

describe('health and global error handling', () => {
  test('GET /api/health returns the standard success shape', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ success: true, data: { status: 'ok' } });
    expect(typeof res.body.message).toBe('string');
  });

  test('unknown routes return the standard 404 error shape', async () => {
    const res = await request(app).get('/api/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body).toMatchObject({ success: false, code: 'ROUTE_NOT_FOUND' });
    expect(Array.isArray(res.body.errors)).toBe(true);
  });

  test('malformed JSON returns 400 without leaking internals', async () => {
    const res = await request(app).post('/api/auth/login').set('Content-Type', 'application/json').send('{bad json');
    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({ success: false, code: 'INVALID_JSON' });
    expect(JSON.stringify(res.body)).not.toMatch(/SyntaxError|node_modules/);
  });

  test('uploaded files are never served statically', async () => {
    for (const url of ['/storage/cvs/x.pdf', '/api/storage/cvs/x.pdf', '/cvs/x.pdf']) {
      expect((await request(app).get(url)).status).toBe(404);
    }
  });

  test('security headers are set and x-powered-by is removed', async () => {
    const res = await request(app).get('/api/health');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  test('protected routes reject anonymous requests with 401', async () => {
    const res = await request(app).get('/api/manager/dashboard');
    expect(res.status).toBe(401);
    expect(res.body).toMatchObject({ success: false, code: 'AUTH_REQUIRED' });
  });
});
