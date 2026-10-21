# Authentication and Authorization

## Overview

- Passwords: hashed with **bcrypt** (cost 12; `bcryptjs`), never stored or logged in plain text. Policy: 8-128 characters with a lowercase letter, an uppercase letter and a digit.
- Sessions: a signed **JWT (HS256)** with `sub` (user id), `role`, `tv` (token version) and an expiry (`JWT_EXPIRES_IN`).
- Transport: **HttpOnly cookie** (`ims_token`) for browsers; `Authorization: Bearer <token>` is also accepted (Postman, tests, server-to-server).
- Every protected request **re-reads the user from the database**. The role inside the JWT is never trusted, so deactivation, role/status changes and logout take effect immediately.

## Token storage strategy (browser)

| Choice | Decision |
|---|---|
| `localStorage` / `sessionStorage` | **Not used.** Any XSS could read the token. |
| Session cookie `ims_token` | `HttpOnly` (JavaScript cannot read it), `Secure` in production, `SameSite=Lax` by default, scoped to `/`. |
| CSRF protection | Double-submit token: cookie `ims_csrf` (readable) is set at login; cookie-authenticated **non-GET** requests must send the same value in `X-CSRF-Token`, otherwise `403 CSRF_FAILED`. Bearer-token requests are exempt (no ambient credential). |
| Logout | Clears both cookies **and** increments `users.token_version`, invalidating every token issued before. |

### Deployment shapes

- **Same site** (e.g. `app.example.com` + `api.example.com`, or a reverse proxy serving both): keep `COOKIE_SAMESITE=lax` (or `strict`); set `COOKIE_DOMAIN=.example.com` if the API is on a sibling subdomain.
- **Different sites** (e.g. `myapp.com` calling `api.other.com`): requires `COOKIE_SAMESITE=none` + `COOKIE_SECURE=true` (HTTPS), and CORS `FRONTEND_URL` set to the exact origin. Prefer putting both behind one domain instead.
- **Local development**: `localhost:5173` -> `localhost:5000` is same-site, so the defaults work over HTTP.

## Frontend flow

1. `POST /api/auth/login` with `credentials: 'include'`. The response contains `user` and `csrfToken` (and `token` in non-production only). Keep `csrfToken` in memory (React state), not in storage; it can be re-read from the `ims_csrf` cookie after a page reload.
2. Send every request with `credentials: 'include'`. For `POST/PUT/PATCH/DELETE` add `X-CSRF-Token: <csrfToken>`.
3. On load, call `GET /api/auth/me` to restore the session: `401` means logged out.
4. Route by `user.role`; use `user.accountStatus`, `user.instructor.applicationStatus` and `user.student` to show the right page (see below). These are for UX only; the backend enforces everything.
5. `POST /api/auth/logout` when the user signs out.

```js
await fetch(`${API}/api/attendance/check-in`, {
  method: 'POST', credentials: 'include',
  headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrfToken },
  body: JSON.stringify({ classId }),
});
```

## Roles and account states

| Role | Created by | Can log in | Access |
|---|---|---|---|
| `manager` | `npm run create-manager` only (single account, enforced by a unique index) | Yes | Manager endpoints |
| `instructor` | `POST /auth/register/instructor` | Yes, even when `pending` or `rejected`, so they can see their status | Instructor endpoints **only when `accountStatus = active`** (manager approved). Otherwise `403 INSTRUCTOR_NOT_APPROVED` |
| `student` | `POST /auth/register/student` | Yes | Status page always; classes, tasks, attendance, feedback, performance only when **selected and not blocked** (`NOT_ENROLLED`, `ENROLLMENT_PENDING`, `APPLICATION_REJECTED`, `STUDENT_BLOCKED`) |

`account_status`: `pending` (new instructor), `active`, `rejected` (instructor refused), `deactivated` (manager disabled; login and existing sessions are refused with `ACCOUNT_DEACTIVATED`).

Clients can never choose their role: each register endpoint fixes it, unknown fields are ignored, and `manager` cannot be registered. A user cannot assign themselves to a domain they are not authorized for; instructors act only on domains from `instructor_assignments` created at approval.

## Authorization layers

1. `authenticate`: valid token + CSRF (cookie sessions) + user exists, token version matches, not deactivated.
2. `authorizeRole(...)`: role allowlist; instructors must be approved.
3. `requireEnrolledStudent` / `getEnrollmentOrThrow`: enrollment derived from `student_applications`.
4. Ownership in SQL: every query is scoped by the logged-in user (instructor id, student id, domain), never by an id the client claims. Cross-domain and cross-student lookups return **404**, not 403, so existence is not revealed.

## Brute-force and abuse protection

- `express-rate-limit` on registration and login (`AUTH_RATE_LIMIT_MAX` per 15 minutes per IP, `429 RATE_LIMITED`).
- Identical `401 INVALID_CREDENTIALS` for unknown email and wrong password, with a dummy bcrypt comparison to keep timing similar.
- Validation limits: JSON body 100 kB, files 5 MB (CV) / 10 MB (work), single file per request.

## Files

Uploads are validated by extension allowlist, MIME type **and** file signature (magic bytes), stored under server-generated names in the private `storage/` directory (never served statically), and downloaded only through authorized endpoints (manager for CVs; owner, task instructor or manager for submissions) with `Content-Disposition: attachment` and `nosniff`. The original filename is kept as sanitized metadata only.

## Known limitations

- Access tokens are stateless until expiry or logout; keep `JWT_EXPIRES_IN` short. There is no refresh-token flow (users log in again).
- Password reset and email verification are not implemented (listed as later improvements in the project plan).
