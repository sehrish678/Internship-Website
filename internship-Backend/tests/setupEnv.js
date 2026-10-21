'use strict';
// Runs before every test file. Values here only fill gaps; real settings come from .env.test.
process.env.NODE_ENV = 'test';
require('dotenv').config({ path: require('path').resolve(__dirname, '..', '.env.test') });
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret-test-secret-test-secret-1234';
process.env.FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:5173';
process.env.AUTH_RATE_LIMIT_MAX = '1000';
process.env.STORAGE_DIR = 'storage/test';
process.env.MAX_UPLOAD_MB = '1';
