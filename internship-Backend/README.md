# Internship Management System: Backend

REST API for the Internship Management System. Node.js (CommonJS), Express, PostgreSQL via `pg` with explicit SQL migrations (no ORM).
Three roles: **manager**, **instructor**, **student**. The frontend (React + Vite) lives elsewhere and talks to this API over `/api`.

| Doc | Contents |
|---|---|
| [docs/api-contract.md](docs/api-contract.md) | Every endpoint, request/response shapes, error codes (for the frontend developer) |
| [docs/authentication.md](docs/authentication.md) | Session strategy, CSRF, token storage, security decisions |
| [docs/database-schema.md](docs/database-schema.md) | Tables, constraints, state rules |

## Prerequisites

- Node.js 18.18+ (LTS recommended): `node -v`
- PostgreSQL 13+ with `psql` on your PATH
- Git

## Installation (Windows PowerShell)

```powershell
cd internship-management-system\backend
npm install
Copy-Item .env.example .env
```

## Environment configuration

Edit `.env`. Required: `DATABASE_URL`, `JWT_SECRET` (32+ characters), `FRONTEND_URL`. Generate a secret:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

The server validates configuration on startup and exits with a clear message listing the invalid variable *names* (never values). `.env` is git-ignored; never commit it.

| Variable | Purpose |
|---|---|
| `PORT`, `NODE_ENV` | Server port (default 5000) and `development` / `production` / `test` |
| `FRONTEND_URL` | Allowed browser origin(s) for CORS, comma-separated, e.g. `http://localhost:5173` |
| `DATABASE_URL`, `DATABASE_SSL` | PostgreSQL connection string; set SSL to `true` for most hosted databases |
| `JWT_SECRET`, `JWT_EXPIRES_IN` | Token signing secret and lifetime (`30m`, `1h`, `7d`) |
| `COOKIE_SAMESITE`, `COOKIE_SECURE`, `COOKIE_DOMAIN` | Session cookie attributes (see docs/authentication.md) |
| `AUTH_RATE_LIMIT_MAX` | Login/registration attempts per IP per 15 minutes |
| `TRUST_PROXY` | `true` when running behind a reverse proxy |
| `STORAGE_DIR`, `MAX_CV_MB`, `MAX_UPLOAD_MB` | Private upload folder and size limits |
| `ATTENDANCE_EARLY_MINUTES`, `ATTENDANCE_LATE_MINUTES`, `CHECKOUT_GRACE_MINUTES` | Attendance policy |
| `MANAGER_NAME`, `MANAGER_EMAIL`, `MANAGER_PASSWORD` | Used only by `npm run create-manager` |

## PostgreSQL database

```powershell
psql -U postgres -c "CREATE DATABASE internship_db;"
psql -U postgres -c "CREATE DATABASE internship_db_test;"
```

Put the password in `DATABASE_URL`, e.g. `postgresql://postgres:YourPassword@localhost:5432/internship_db` (URL-encode special characters such as `@` as `%40`).

## Migrations and seeding

```powershell
npm run migrate      # applies pending SQL files from src/db/migrations, in order
npm run seed         # inserts the five domains (idempotent)
npm run db:setup     # both
```

The runner records every applied file with a checksum in `schema_migrations`, never re-runs one, takes an advisory lock so two runs cannot overlap, and refuses to continue if an applied file was edited. Migrations only add structure; nothing drops or truncates data. Change the schema by adding a new numbered file (`002_...sql`).

Seeded domains: Web Development, Artificial Intelligence, Cyber Security, Game Development, AI Agents.

## Create the first (and only) manager

Public manager registration does not exist, and a database index allows only one manager account.

```powershell
npm run create-manager
```

You are prompted for name, email and password (the password is hidden, hashed with bcrypt, and never printed or logged). Alternatively set `MANAGER_NAME`, `MANAGER_EMAIL`, `MANAGER_PASSWORD` in `.env`, run the command, then **delete `MANAGER_PASSWORD` from `.env`**. Re-running it when a manager exists changes nothing.

## Run the server

```powershell
npm run dev     # restarts on file changes
npm start       # production-style
```

Check it: <http://localhost:5000/api/health> and <http://localhost:5000/api/health/db>.

## Tests

Jest + Supertest against a **real, isolated PostgreSQL test database**. Tests refuse to run unless the database name contains `test`, and the app never reads `DATABASE_URL` when `NODE_ENV=test`.

```powershell
Copy-Item .env.test.example .env.test   # then set TEST_DATABASE_URL
npm test
```

On start the suite applies migrations and seeds the domains in the test database, and each file resets its data (the seeded domains are kept). Uploaded test files go to `storage/test/` (git-ignored). Covered: health, login (valid/invalid), registration, instructor application, duplicate email, manager-only permissions, pending/rejected instructor restrictions, instructor domain isolation, student data privacy, select/reject, block/unblock, attendance validation, task submission validation, missing-work calculation, error handling, file access control, dashboards and monthly reports.

## API summary

All routes are under `/api`. Full details: [docs/api-contract.md](docs/api-contract.md).

| Area | Endpoints |
|---|---|
| Public | `GET /health`, `GET /health/db`, `GET /domains` |
| Auth | `POST /auth/register/student`, `POST /auth/register/instructor`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/me` |
| Manager | `GET /manager/dashboard`, `GET /manager/domains`, `GET /manager/instructor-applications[/:id[/cv]]`, `PATCH /manager/instructor-applications/:id/decision`, `PATCH /manager/instructors/:id/status`, `GET /manager/instructors/:id/students`, `GET /manager/students`, `GET /manager/missing-work` |
| Instructor | `GET /instructor/dashboard`, `GET /instructor/students[/:id]`, `PATCH /instructor/students/:id/decision`, `PATCH /instructor/students/:id/block`, `GET /instructor/performance` |
| Student | `GET /student/dashboard`, `/application`, `/classes`, `/tasks`, `/feedback`, `/performance`, `/leave-requests`; `POST /student/leave-requests` |
| Attendance | `POST/PATCH/GET /attendance/classes`, `POST /attendance/check-in`, `POST /attendance/check-out`, `GET /attendance`, `GET /attendance/summary`, `PATCH /attendance/:id/verify` |
| Tasks | `POST/GET /tasks`, `GET /tasks/:id`, `POST/GET /tasks/:id/submissions`, `GET /tasks/submissions/:id/file`, `PUT /tasks/submissions/:id/feedback`, `GET /tasks/missing-work` |
| Reports | `GET /reports/monthly`, `GET /reports/students/:studentId/performance` |

## Connecting the React frontend

1. Set `FRONTEND_URL=http://localhost:5173` (the Vite dev origin) in `.env`.
2. Call the API with cookies: `fetch(url, { credentials: 'include' })` (or `withCredentials: true` in axios).
3. Echo the CSRF token on writes: `X-CSRF-Token: <csrfToken from the login response>`.
4. Do **not** store tokens in `localStorage`. See [docs/authentication.md](docs/authentication.md).

## Project structure

```
backend/
  src/
    config/        env.js (validated config), cors.js
    db/            pool.js, migrate.js, seed.js, create-manager.js, migrations/, seeds/
    routes/        thin route tables; each file = one role/area
    controllers/   HTTP only: read request, call a service, send the response
    services/      all business rules and SQL (access.service.js holds shared enrollment/domain checks)
    middleware/    authenticate, authorizeRole, validateRequest, upload, errorHandler, notFound
    validators/    zod schemas (auth, application, attendance, task, report)
    utils/         ApiError, asyncHandler, password, pagination, dates, files, audit, response
    app.js, server.js
  tests/           Jest + Supertest
  storage/         PRIVATE local uploads (git-ignored, never served statically)
  docs/
```

Additions to the suggested layout: `services/access.service.js` (shared authorization lookups), `validators/report.validator.js`, `utils/` helpers, `db/seed.js`, `db/create-manager.js`, `db/seeds/001_domains.sql`, `.env.test.example`, and test helpers.

## Replacing local storage with private object storage (production)

Uploads currently use the local disk, in `storage/`. Only two places touch files, so swapping is contained:

- `src/middleware/upload.js`: change `multer.diskStorage` to memory storage (or a stream) and upload the buffer to a **private** bucket (S3, GCS, Azure Blob) under a server-generated key such as `cvs/<uuid>.pdf`; keep saving that key in `cv_storage_key` / `storage_key`.
- `src/utils/files.js` `sendPrivateFile` and `resolveStoragePath`: replace local streaming with a short-lived signed URL (redirect) or a stream from the bucket, after the same authorization checks.

Keep the bucket private, block public ACLs, enable encryption at rest and a retention/backup policy. The database only ever stores keys, never public URLs.

## Common Windows PowerShell troubleshooting

| Problem | Fix |
|---|---|
| `npm : File ... cannot be loaded because running scripts is disabled` | `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`, or run `npm.cmd install` |
| `psql` is not recognized | Add PostgreSQL's `bin` (e.g. `C:\Program Files\PostgreSQL\16\bin`) to PATH, or call it by full path |
| `password authentication failed` / `ECONNREFUSED` | Check the user/password in `DATABASE_URL`; make sure the service runs: `Get-Service postgresql*` and `Start-Service <name>` |
| `database "internship_db" does not exist` | Run the `CREATE DATABASE` commands above |
| `Invalid environment configuration` on start | `.env` missing or incomplete; compare with `.env.example` |
| `EADDRINUSE: port 5000` | `Get-NetTCPConnection -LocalPort 5000` to find the process, or change `PORT` |
| Browser CORS error | `FRONTEND_URL` must exactly match the page origin (scheme, host, port, no trailing slash) |
| Cookies not sent from the frontend | Use `credentials: 'include'`; in production see the cookie notes in docs/authentication.md |
| Tests: `TEST_DATABASE_URL ... "test"` | The test database name must contain `test` (safety guard) |
| Line-ending warnings from Git | Harmless; migration checksums normalize CRLF/LF |

## Production security considerations

- `NODE_ENV=production`, HTTPS everywhere (cookies become `Secure`), strong random `JWT_SECRET`, `TRUST_PROXY=true` behind a proxy.
- Use a dedicated least-privilege database user; enable `DATABASE_SSL=true` for hosted databases; automate backups and test restores.
- Move uploads to private object storage (section above) and consider malware scanning of uploaded files.
- Registration endpoints are rate limited per IP; add a WAF/reverse-proxy limit and account lockout monitoring for real traffic.
- Logout revokes tokens through `token_version`; access tokens are otherwise stateless and live until `JWT_EXPIRES_IN`, so keep that short.
- Run `npm audit` regularly; pin and update dependencies; keep Node on an LTS release.
- Review `audit_logs` periodically (approvals, rejections, deactivations, blocks, CV downloads).
- Responses never include stack traces or SQL details; keep logs private and rotate them.
