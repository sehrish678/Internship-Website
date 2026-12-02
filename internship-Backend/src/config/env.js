'use strict';
const path = require('path');
const dotenv = require('dotenv');
const { z } = require('zod');

const backendRoot = path.resolve(__dirname, '..', '..');
const isTestRun = process.env.NODE_ENV === 'test';
dotenv.config({ path: path.join(backendRoot, isTestRun ? '.env.test' : '.env') });

const flag = (def) => z.enum(['true', 'false']).default(def).transform((v) => v === 'true');
const int = (def, min = 0) => z.coerce.number().int().min(min).default(def);

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  FRONTEND_URL: z.string().min(1, 'FRONTEND_URL is required'),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  DATABASE_SSL: flag('false'),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  JWT_EXPIRES_IN: z
    .string()
    .regex(/^\d+[smhd]$/, 'JWT_EXPIRES_IN must look like 30m, 1h or 7d')
    .default('1h'),
  COOKIE_SECURE: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => (v === undefined ? undefined : v === 'true')),
  COOKIE_SAMESITE: z.enum(['lax', 'strict', 'none']).default('lax'),
  COOKIE_DOMAIN: z.string().optional(),
  AUTH_RATE_LIMIT_MAX: int(20, 1),
  TRUST_PROXY: flag('false'),
  STORAGE_DIR: z.string().default('storage'),
  MAX_CV_MB: int(5, 1),
  MAX_UPLOAD_MB: int(10, 1),
  MAX_ALLOWED_LEAVES: int(3, 1),
  ATTENDANCE_EARLY_MINUTES: int(15),
  ATTENDANCE_LATE_MINUTES: int(10),
  CHECKOUT_GRACE_MINUTES: int(60),
  MANAGER_NAME: z.string().optional(),
  MANAGER_EMAIL: z.string().optional(),
  MANAGER_PASSWORD: z.string().optional(),
});

function fail(problems) {
  console.error('Invalid environment configuration:');
  problems.forEach((p) => console.error(`  - ${p}`));
  console.error('Copy .env.example to .env (or .env.test.example to .env.test) and fill in the values.');
  process.exit(1);
}

function dbName(url) {
  try {
    return decodeURIComponent(new URL(url).pathname.replace(/^\//, ''));
  } catch (_) {
    return '';
  }
}

function load() {
  const raw = {};
  for (const [k, v] of Object.entries(process.env)) if (v !== undefined && v !== '') raw[k] = v;

  if (raw.NODE_ENV === 'test') {
    if (!raw.TEST_DATABASE_URL) fail(['TEST_DATABASE_URL is required when NODE_ENV=test']);
    // Tests must never touch the normal database, even if DATABASE_URL is set.
    raw.DATABASE_URL = raw.TEST_DATABASE_URL;
    if (!/test/i.test(dbName(raw.DATABASE_URL))) {
      fail(['TEST_DATABASE_URL must point to a database whose name contains "test"']);
    }
  }

  const parsed = schema.safeParse(raw);
  if (!parsed.success) fail(parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`));
  const cfg = parsed.data;

  const problems = [];
  if (cfg.NODE_ENV === 'production' && /CHANGE_ME/i.test(cfg.JWT_SECRET)) {
    problems.push('JWT_SECRET still contains the placeholder value');
  }
  if (cfg.COOKIE_SAMESITE === 'none' && (cfg.COOKIE_SECURE === false || (cfg.COOKIE_SECURE === undefined && cfg.NODE_ENV !== 'production'))) {
    problems.push('COOKIE_SAMESITE=none requires COOKIE_SECURE=true');
  }
  if (problems.length) fail(problems);

  const unit = { s: 1000, m: 60000, h: 3600000, d: 86400000 };
  const [, amount, u] = cfg.JWT_EXPIRES_IN.match(/^(\d+)([smhd])$/);
  const isProduction = cfg.NODE_ENV === 'production';

  return Object.freeze({
    ...cfg,
    backendRoot,
    isProduction,
    isTest: cfg.NODE_ENV === 'test',
    cookieSecure: cfg.COOKIE_SECURE !== undefined ? cfg.COOKIE_SECURE : isProduction,
    frontendOrigins: cfg.FRONTEND_URL.split(',').map((s) => s.trim().replace(/\/$/, '')).filter(Boolean),
    storageRoot: path.resolve(backendRoot, cfg.STORAGE_DIR),
    jwtExpiresMs: Number(amount) * unit[u],
    bcryptRounds: cfg.NODE_ENV === 'test' ? 4 : 12,
  });
}

module.exports = load();
