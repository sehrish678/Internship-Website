# API Contract

Base URL (development): `http://localhost:5000/api`. JSON in and out (`Content-Type: application/json`), except the two multipart endpoints noted. JSON keys are **camelCase**. Timestamps are ISO-8601 UTC strings. IDs are UUIDs. Auth details: [authentication.md](authentication.md).

## Conventions

**Success**
```json
{ "success": true, "message": "Request completed successfully", "data": {} }
```
**Error**
```json
{ "success": false, "message": "Validation failed", "code": "VALIDATION_ERROR",
  "errors": [{ "field": "email", "message": "Enter a valid email address" }] }
```
`code` is a stable machine-readable string (listed below); `errors` is always an array (empty when there is no field detail).

**Paginated lists** accept `?page=1&limit=20` (limit max 100) and return:
```json
{ "items": [], "pagination": { "page": 1, "limit": 20, "total": 0, "totalPages": 0 } }
```
**Browser calls:** send cookies (`credentials: 'include'`) and, on writes, `X-CSRF-Token`. For Postman/scripts use `Authorization: Bearer <token>` (the login response includes `token` outside production).

### HTTP status codes

| Status | Meaning |
|---|---|
| 200 / 201 | OK / created |
| 400 | Malformed JSON, bad upload field, bad storage key |
| 401 | Not logged in, invalid/expired/revoked token, wrong credentials |
| 403 | Logged in but not allowed (role, unapproved instructor, enrollment state, CSRF, deactivated) |
| 404 | Not found **or not yours** (cross-domain/cross-student access is reported as 404) |
| 409 | State conflict (duplicate email, already decided, already checked in...) |
| 413 | File too large |
| 422 | Validation failed, invalid file type/content |
| 429 | Rate limited |
| 500 | Unexpected error (generic message, details only in server logs) |

### Error codes

`VALIDATION_ERROR`, `INVALID_JSON`, `ROUTE_NOT_FOUND`, `AUTH_REQUIRED`, `INVALID_TOKEN`, `CSRF_FAILED`, `INVALID_CREDENTIALS`, `ACCOUNT_DEACTIVATED`, `FORBIDDEN_ROLE`, `INSTRUCTOR_NOT_APPROVED`, `NOT_ENROLLED`, `ENROLLMENT_PENDING`, `APPLICATION_REJECTED`, `STUDENT_BLOCKED`, `EMAIL_ALREADY_REGISTERED`, `INVALID_DOMAIN`, `INVALID_FILE_TYPE`, `INVALID_FILE_CONTENT`, `FILE_TOO_LARGE`, `ALREADY_DECIDED`, `APPLICATION_NOT_FOUND`, `STUDENT_NOT_FOUND`, `INSTRUCTOR_NOT_FOUND`, `NOT_SELECTED`, `ALREADY_BLOCKED`, `NOT_BLOCKED`, `DOMAIN_NOT_AUTHORIZED`, `DOMAIN_REQUIRED`, `NO_DOMAIN_ASSIGNMENT`, `CLASS_NOT_FOUND`, `CLASS_NOT_AUTHORIZED`, `CLASS_CANCELLED`, `CLASS_ENDED`, `CHECKIN_NOT_OPEN`, `ALREADY_CHECKED_IN`, `NOT_CHECKED_IN`, `ALREADY_CHECKED_OUT`, `CHECKOUT_WINDOW_CLOSED`, `ATTENDANCE_NOT_FOUND`, `TASK_NOT_FOUND`, `SUBMISSION_CONTENT_REQUIRED`, `ALREADY_REVIEWED`, `NOT_LATEST_SUBMISSION`, `MARKS_EXCEED_MAX`, `SUBMISSION_NOT_FOUND`, `NOT_A_FILE_SUBMISSION`, `FILE_NOT_FOUND`, `RATE_LIMITED`, `DUPLICATE_RECORD`, `INVALID_VALUE`, `INTERNAL_ERROR`.

## Authentication flow

1. `GET /domains` to fill the registration dropdown.
2. Register (`/auth/register/student` or `/auth/register/instructor`). Registration does **not** log in.
3. `POST /auth/login` -> cookie session + `csrfToken`.
4. `GET /auth/me` on every page load; route by role and status:

| Situation | `user` fields | Frontend page |
|---|---|---|
| manager | `role: "manager"` | Manager dashboard |
| instructor, awaiting approval | `accountStatus: "pending"`, `instructor.applicationStatus: "pending"` | "Pending review" page |
| instructor, refused | `accountStatus: "rejected"`, `instructor.decisionNote` | Rejection notice |
| instructor, approved | `accountStatus: "active"`, `dashboardAccess: true` | Instructor dashboard |
| student, any state | `role: "student"` | Student dashboard (it adapts: `data.access.enrolled`, `data.application.status`) |

**Login / `me` user object**
```json
{ "id": "…", "fullName": "Sam Student", "email": "sam@example.com", "role": "student", "accountStatus": "active",
  "dashboardAccess": true, "createdAt": "…", "lastLoginAt": "…",
  "instructor": null,
  "student": { "applicationId": "…", "applicationStatus": "selected", "accessStatus": "active",
               "domain": { "id": "…", "name": "Web Development" }, "instructor": { "id": "…", "name": "Ivy Instructor" } } }
```
**Login response** `data`: `{ "user": {…}, "csrfToken": "…", "expiresInSeconds": 3600, "token": "…(non-production only)" }`.

## Public and auth endpoints

| Method + path | Roles | Request | Response / errors |
|---|---|---|---|
| `GET /health` | public | none | `{ status: "ok", time }` |
| `GET /health/db` | public | none | `{ database: "connected" }`; 500 if the database is down |
| `GET /domains` | public | none | `{ domains: [{ id, name }] }` |
| `POST /auth/register/student` | public | JSON: `fullName`, `fatherName`, `contactNumber`, `email`, `password`, `confirmPassword`, `domainId`, optional `education` | 201 `{ user, application: { id, status: "pending", domainId } }`; 409 `EMAIL_ALREADY_REGISTERED`; 422 |
| `POST /auth/register/instructor` | public | **multipart/form-data**: same fields, optional `qualifications`, and optional file field **`cv`** (PDF/DOC/DOCX, max 5 MB) | 201 `{ user, application }` (status pending); 409; 413; 422 `INVALID_FILE_TYPE` / `INVALID_FILE_CONTENT` |
| `POST /auth/login` | public | `{ email, password }` | 200 (see above); 401 `INVALID_CREDENTIALS`; 403 `ACCOUNT_DEACTIVATED`; 429 |
| `POST /auth/logout` | any | none | 200; clears cookies and revokes tokens |
| `GET /auth/me` | any logged-in | none | `{ user }`; 401 |

Password rule: 8-128 chars with lowercase, uppercase and a digit. `contactNumber`: 7-20 digits/spaces/`+-()`.

## Manager (`role: manager`)

| Method + path | Request | Response |
|---|---|---|
| `GET /manager/dashboard` | none | `{ instructors: { total, pending, approved, rejected, active }, students: { total, pending, selected, unblocked, rejected, blocked, unassigned }, activeDomains, todayAttendance: { classesToday, checkIns, late, checkOuts }, missingWorkCount, currentMonthPerformance }` |
| `GET /manager/domains` | none | `{ domains: [{ id, name, isActive, activeInstructors, studentsTotal, studentsPending, studentsSelected }] }` |
| `GET /manager/instructor-applications` | query: `status` (pending/approved/rejected), `domainId`, `search`, `page`, `limit` | paginated `{ id, status, submittedAt, decidedAt, instructorId, fullName, email, accountStatus, domainId, domainName, contactNumber }` |
| `GET /manager/instructor-applications/:id` | none | `{ application: { …list fields, fatherName, qualifications, cvOriginalName, cvMimeType, cvSizeBytes, cvDownloadPath, decisionNote, decidedByName, assignedStudents, history: [] } }`; 404 |
| `GET /manager/instructor-applications/:id/cv` | none | File download (`attachment`); audited; 404 |
| `PATCH /manager/instructor-applications/:id/decision` | `{ decision: "approve"\|"reject", note? }` (`note` required, 3+ chars, when rejecting) | `{ application }`; 409 `ALREADY_DECIDED`. Approval activates the account and creates the domain assignment in one transaction. |
| `PATCH /manager/instructors/:id/status` | `{ status: "active"\|"deactivated", reason? }` (`:id` = instructor **user** id) | `{ instructor: { id, accountStatus } }`; 409 if not approved. Deactivation revokes sessions. |
| `GET /manager/instructors/:id/students` | `page`, `limit` | paginated students of that instructor |
| `GET /manager/students` | `domainId`, `instructorId`, `status` (pending/selected/rejected), `access` (active/blocked), `unassigned=true`, `search`, `page`, `limit` | paginated `{ applicationId, studentId, fullName, email, contactNumber, domainId, domainName, status, accessStatus, instructorId, instructorName, decidedAt, appliedAt, isUnassigned }` |
| `GET /manager/missing-work` | `domainId`, `studentId`, paging | paginated `{ taskId, taskTitle, deadline, studentId, studentName, domainId, domainName, indicator: "red" }` |
| Also | `GET /attendance/summary`, `GET /attendance`, `GET /tasks`, `GET /reports/monthly`, `GET /reports/students/:id/performance` | see below |

## Instructor (`role: instructor`, approved)

`:id` in student paths is the **student's user id** (`studentId`).

| Method + path | Request | Response |
|---|---|---|
| `GET /instructor/dashboard` | none | `{ students: { totalApplications, pending, selected, unblocked, rejected, blocked }, domains: [], todayAttendance, missingWorkCount, currentMonthPerformance }` |
| `GET /instructor/students` | `status` = `pending` (default) \| `selected` (selected **and not blocked**) \| `rejected` \| `blocked` \| `all`; `search`, paging | paginated `{ applicationId, studentId, fullName, email, contactNumber, domainId, domainName, status, accessStatus, decidedAt, appliedAt }` |
| `GET /instructor/students/:id` | none | `{ student: { …, fatherName, education, decisionReason, blockedAt, history: [], currentMonthPerformance, tasks: [{ …, updates: [] }], leaves: [] } }`; 404 if not in your domain/students |
| `PATCH /instructor/students/:id/decision` | `{ decision: "select"\|"reject", reason? }` | `{ student: { studentId, status, accessStatus } }`; 404; 409 `ALREADY_DECIDED` |
| `PATCH /instructor/students/:id/block` | `{ blocked: true\|false, reason? }` | `{ student: { studentId, status: "selected", accessStatus } }`; 409 `NOT_SELECTED` / `ALREADY_BLOCKED` / `NOT_BLOCKED` |
| `GET /instructor/performance` | same as `/reports/monthly` | monthly report for **your** students |

Visibility rules: pending applications of your assigned domains are visible to every instructor of that domain; after a decision only the deciding instructor sees the student. Rejected and blocked are separate states; unblocking restores `accessStatus: "active"` with `status` still `selected`.

## Student (`role: student`)

| Method + path | Needs enrollment | Response |
|---|---|---|
| `GET /student/dashboard` | no | `{ application, access: { enrolled, reason }, schedule, attendance, workStatus, todayTasks, recentFeedback, performance: { month, previousMonth } }` (fields after `access` only when enrolled) |
| `GET /student/application` | no | `{ application: { id, status, accessStatus, decidedAt, appliedAt, domain, instructor (only when selected), history } }` |
| `GET /student/classes` | yes | paginated classes with own `attendanceStatus`, `checkedInAt`, `checkedOutAt` |
| `GET /student/tasks` | yes | paginated tasks (below); filters `workStatus`, `status` (open/closed), `today=true` |
| `GET /student/project-tasks` | no | `{ tasks: [...] }` containing the student's own project tasks, updates and submission metadata |
| `POST /student/project-tasks` | no | `{ title, details, deadline }`; domain and owner are derived from the authenticated student's application/session; 201 `{ task }` |
| `PATCH /student/project-tasks/:id` | no | any of `title`, `details`, `deadline`; submitted tasks cannot be edited |
| `DELETE /student/project-tasks/:id` | no | deletes an unsubmitted task and its daily updates |
| `POST /student/project-tasks/:id/updates` | no | `{ date, work, hours, progress }`; appends a daily update and updates task progress |
| `POST /student/project-tasks/:id/submission` | no | multipart file field `file` using the submission allowlist; marks the personal task submitted |
| `GET /student/leave-requests` | no | `{ leaves: [...] }` for the authenticated student |
| `POST /student/leave-requests` | active enrollment | `{ from, to, reason, clientRequestId? }`; stores a pending request and notifies the assigned instructor |
| `GET /student/feedback` | yes | paginated `{ id, marks, maxMarks, comments, reviewedAt, taskId, taskTitle, submissionId, instructorName }` |
| `GET /student/performance` | yes | `?period=weekly\|monthly&count=6` -> `{ studentId, period, points: [{ label, from, to, tasks, attendance }] }` |

"Needs enrollment" = application selected and not blocked; otherwise 403 with `NOT_ENROLLED`, `ENROLLMENT_PENDING`, `APPLICATION_REJECTED` or `STUDENT_BLOCKED`.
Personal project-task routes are student-only and always scope access to `req.user.id`; the owner is never accepted from request data. Project tasks are separate from instructor-assigned tasks at `/student/tasks` and `/tasks`.

## Attendance

| Method + path | Roles | Request | Response |
|---|---|---|---|
| `POST /attendance/classes` | instructor | `{ title, description?, domainId?, startsAt, endsAt }` (ISO with offset; max 12 h; `domainId` required only if you have several domains) | 201 `{ class }`; 403 `DOMAIN_NOT_AUTHORIZED` |
| `PATCH /attendance/classes/:id` | instructor (owner) | any of `title, description, startsAt, endsAt, isActive` | `{ class }`; 404 |
| `GET /attendance/classes` | manager, instructor, student | `from`, `to` (YYYY-MM-DD), `domainId`, `instructorId`(manager), `upcoming=true`, paging | paginated classes. Instructors see their own; students their instructor's. |
| `POST /attendance/check-in` | student | `{ classId }` | 201 `{ attendance: { id, classId, classDate, checkedInAt, status: "present"\|"late", verificationStatus } }`; 403 `CLASS_NOT_AUTHORIZED`; 409 `CHECKIN_NOT_OPEN` / `CLASS_ENDED` / `CLASS_CANCELLED` / `ALREADY_CHECKED_IN` |
| `POST /attendance/check-out` | student | `{ classId }` | `{ attendance: { …, checkedOutAt, durationMinutes } }`; 409 `NOT_CHECKED_IN` / `ALREADY_CHECKED_OUT` / `CHECKOUT_WINDOW_CLOSED` |
| `GET /attendance` | manager, instructor, student | `classId`, `studentId`, `domainId`, `from`, `to`, paging | paginated `{ id, classId, classTitle, classDate, checkedInAt, checkedOutAt, status, verificationStatus, durationMinutes, checkOutMissing, studentId, studentName, domainName }`. Students always get only their own rows. |
| `GET /attendance/summary` | manager, instructor | `classId`, `domainId`, `instructorId`(manager), `from`, `to`, paging | paginated per class `{ classId, title, startsAt, endsAt, enrolled, attended, late, checkedOut, verified, hasEnded, absent }` (`absent` is null until the class ends) |
| `PATCH /attendance/:id/verify` | instructor (class owner) | `{ verification: "verified"\|"rejected" }` | `{ attendance }`; 404 |

Policy (server clock only): check-in opens `ATTENDANCE_EARLY_MINUTES` (15) before the start and closes at the end; later than `ATTENDANCE_LATE_MINUTES` (10) after the start counts as `late`; check-out is allowed until `CHECKOUT_GRACE_MINUTES` (60) after the end. A check-in does not prove physical presence: `verificationStatus` lets an instructor (or a future method) confirm it.

## Tasks and submissions

| Method + path | Roles | Request | Response |
|---|---|---|---|
| `POST /tasks` | instructor | `{ title, description, instructions?, deadline (future), maxMarks? (default 100), domainId? }` | 201 `{ task }` |
| `GET /tasks` | manager, instructor, student | `status` (open/closed), `domainId`, `instructorId`(manager), `workStatus`/`today` (student), paging | Instructor/manager items add `studentsSubmitted`, `studentsExpected`. Student items below. |
| `GET /tasks/missing-work` | manager, instructor, student | `domainId`, `studentId`, paging | paginated missing work. Instructors: own students; students: only themselves. |
| `GET /tasks/:id` | manager, instructor (owner), student (own instructor's) | none | `{ task }`; 404 |
| `POST /tasks/:id/submissions` | student | **Either** multipart with file field **`file`** (`pdf docx zip png jpg jpeg txt`, max 10 MB) **or** JSON `{ repositoryUrl }` (http/https). Exactly one. | 201 `{ submission: { id, taskId, status: "submitted"\|"late", submittedAt, originalFilename, repositoryUrl } }`; 409 `ALREADY_REVIEWED`; 413; 422 |
| `GET /tasks/:id/submissions` | manager, instructor (owner), student | `studentId` (staff), paging | paginated submission history `{ id, studentId, studentName, submittedAt, status, originalFilename, repositoryUrl, hasFile, marks, maxMarks, comments, reviewedAt }`; students only get their own |
| `GET /tasks/submissions/:submissionId/file` | owner student, task instructor, manager | none | File download; everyone else 404 |
| `PUT /tasks/submissions/:submissionId/feedback` | instructor (task owner) | `{ marks, maxMarks? (default = task max), comments? }` | `{ feedback }`; 422 `MARKS_EXCEED_MAX`; 409 `NOT_LATEST_SUBMISSION`; marks the submission `reviewed` |

**Student task item**
```json
{ "id": "…", "title": "Build a page", "description": "…", "instructions": null, "assignedAt": "…", "deadline": "…",
  "maxMarks": 10, "domainName": "Web Development", "instructorName": "Ivy Instructor",
  "submissionId": null, "submittedAt": null, "repositoryUrl": null, "originalFilename": null,
  "marks": null, "feedbackMaxMarks": null, "feedbackComments": null, "isLate": null,
  "workStatus": "pending", "indicator": "gray" }
```

| `workStatus` | Meaning | `indicator` |
|---|---|---|
| `pending` | No submission yet, deadline not passed (never "missing" early) | `gray` |
| `submitted` | Submitted on time, awaiting review | `green` |
| `late` | Submitted after the deadline, awaiting review | `orange` |
| `missing` | Deadline passed and no submission (computed, not stored) | `red` |
| `reviewed` | Instructor gave feedback/marks | `blue` |

A student may resubmit until the work is reviewed; each submission is kept as history and the latest one counts.

## Reports

| Method + path | Roles | Request | Response |
|---|---|---|---|
| `GET /reports/monthly` | manager (all), instructor (own students), student (self) | `month` (YYYY-MM, default current UTC month), `domainId`, `instructorId`(manager), `studentId`, paging | `{ month, previousMonth, items, pagination }` |
| `GET /reports/students/:studentId/performance` | manager, instructor (own student) | `period` (weekly/monthly), `count` (1-12) | `{ studentId, period, points }` |

**Report item**
```json
{ "studentId": "…", "studentName": "Sam Student", "domain": { "id": "…", "name": "Web Development" },
  "instructor": { "id": "…", "name": "Ivy Instructor" },
  "tasks": { "assigned": 4, "submitted": 3, "onTime": 2, "late": 1, "missing": 1, "onTimeRate": 50, "averageMarksPercent": 82.5 },
  "attendance": { "classesHeld": 8, "attended": 7, "late": 1, "absent": 1, "attendanceRate": 87.5 },
  "improvement": { "onTimeRate": 10, "averageMarksPercent": -2.5, "attendanceRate": null } }
```
Definitions (transparent by design): tasks belong to the month by deadline, classes by start time, and only items set after the student was selected count. `onTimeRate = onTime / (submitted + missing)` (tasks not yet due are ignored). `averageMarksPercent` averages `marks / maxMarks * 100`. `attendanceRate = attended / finished classes`. `improvement` is the difference from the previous month (`null` when either month has no data). Raw activity counts are shown but no ranking between students is produced, because task difficulty and workload differ.
