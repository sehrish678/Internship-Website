# Database Schema

PostgreSQL 13+. All primary keys are UUIDs (`gen_random_uuid()`), all timestamps are `TIMESTAMPTZ` (stored as UTC instants), and every foreign key is explicit. Source of truth: `src/db/migrations/001_initial_schema.sql`.

**Timezone policy:** the server and database clock produce all timestamps; clients never supply check-in times. "Today", weeks (Monday start) and months in dashboards/reports use **UTC** calendar boundaries. `attendance.class_date` is the UTC date of the class start.

## Tables

| Table | Purpose | Key columns and constraints |
|---|---|---|
| `users` | Every account | `email` (unique on `lower(email)`), `password_hash`, `role` in manager/instructor/student, `account_status` in pending/active/rejected/deactivated, `token_version`. **Unique partial index: only one `manager`.** |
| `domains` | Internship domains | `name` unique, `is_active`. Seeded with the five domains. |
| `instructor_profiles` | Instructor details | PK = `user_id`; father's name, contact, qualifications, `cv_storage_key`, original name, MIME type, size. |
| `student_profiles` | Student details | PK = `user_id`; father's name, contact, education. |
| `instructor_applications` | One application per instructor | `instructor_id` unique, `domain_id`, `status` pending/approved/rejected, `decided_by`, `decision_note`, `decided_at`. Check: `decided_at` is NULL **iff** pending. |
| `instructor_assignments` | Domains an instructor may act on | unique `(instructor_id, domain_id)`, `status` active/inactive. Created on approval. Drives all instructor authorization. |
| `student_applications` | One application per student | `student_id` unique, `domain_id`, `instructor_id` (NULL until decided), `status` pending/selected/rejected, `access_status` active/blocked, `decided_at`, `blocked_at`. See rules below. |
| `application_status_history` | Every status change | `student_application_id` **or** `instructor_application_id` (check: exactly one), `previous_status`, `new_status`, `actor_id`, `reason`, `created_at`. |
| `classes` | Scheduled sessions | `instructor_id`, `domain_id`, `title`, `starts_at`, `ends_at` (check: end after start), `is_active`. |
| `attendance` | Check-in/out records | unique `(student_id, class_id)`; `checked_in_at`, `checked_out_at` (check: not before check-in), `status` present/late, `verification_status` unverified/verified/rejected, `verified_by/at`. |
| `tasks` | Daily work | `instructor_id`, `domain_id`, `title`, `description`, `instructions`, `max_marks` > 0, `assigned_at`, `deadline` (check: after assignment). |
| `submissions` | Student work (history kept) | `task_id`, `student_id`, either `storage_key` + file metadata **or** `repository_url` (check: exactly one), `submitted_at`, `status` submitted/late/reviewed. |
| `student_project_tasks` | Student-owned project tasks | `student_id`, `domain_id`, `title`, `details`, date-only `deadline`, `progress`, optional submitted-file metadata and timestamp. Owner/domain are derived by the API; submitted tasks cannot be edited or deleted. |
| `student_project_task_updates` | Daily progress entries for personal tasks | `task_id`, `update_date`, `work`, `hours`, `progress`, `created_at`; cascades with its task. |
| `student_project_task_deadline_history` | Deadline edits for personal tasks | `task_id`, `old_date`, `new_date`, `created_at`; cascades with its task. |
| `feedback` | Review of a submission | `submission_id` unique, `instructor_id`, `marks`, `max_marks` (checks: `0 <= marks <= max_marks`), `comments`, `reviewed_at`. |
| `audit_logs` | Security-relevant actions | `actor_id`, `action`, `entity_type`, `entity_id`, `metadata` (JSONB), `ip_address`. Written for approvals/rejections, instructor (de)activation, selection/rejection, block/unblock, CV downloads, manager bootstrap. |
| `schema_migrations` | Migration tracking | name, SHA-256 checksum, applied time (created by the runner). |

## Relationships

```
users 1-1 instructor_profiles        users 1-1 student_profiles
users 1-1 instructor_applications -> domains
users 1-n instructor_assignments  -> domains
users 1-1 student_applications    -> domains, instructor (users)
instructor_applications / student_applications 1-n application_status_history
users(instructor) 1-n classes 1-n attendance n-1 users(student)
users(instructor) 1-n tasks   1-n submissions n-1 users(student)
users(student) 1-n student_project_tasks 1-n student_project_task_updates
submissions 1-1 feedback
```

## State rules

- **Rejected vs blocked are different columns.** `status` is the enrollment decision (`pending` -> `selected` or `rejected`). `access_status` (`active`/`blocked`) is a separate restriction that a check constraint allows **only on selected students**. Blocking never changes `status` or deletes history; unblocking sets `access_status` back to `active`, so the student returns to exactly their previous enrollment.
- A student application is `pending` **iff** `instructor_id` is NULL; once decided, `instructor_id` records who decided.
- A pending application is visible to every active instructor assigned to that domain; once decided, only to the instructor who decided it.
- Pending instructor applications and `account_status = 'pending'` give no instructor permissions; approval (one transaction) updates the application, activates the account, creates the assignment, writes history and an audit entry.
- If a domain has no active approved instructor, pending students stay in the queue; the manager can list them with `GET /api/manager/students?unassigned=true`.

## Derived (never stored) values

- **Missing work**: a selected student, a task of their instructor and domain whose deadline has passed (and that was set after the student was selected), and **no submission row**. Nothing marks a student missing before the deadline.
- **Work status** per task: `pending` (no submission, deadline not passed), `missing`, `submitted` (on time), `late`, `reviewed`; indicator colors green/red/orange/blue, plus gray for pending.
- **Attendance duration, absences and rates**, and all performance statistics, are computed from `attendance`, `tasks`, `submissions` and `feedback` at request time.

## Indexes

Beyond primary keys and the unique constraints above: `users(role, account_status)`; `instructor_applications(status, submitted_at)`, `(domain_id)`; `instructor_assignments(domain_id, status)`; `student_applications(domain_id, status)`, `(instructor_id, status)`; `application_status_history` per application; `classes(instructor_id, starts_at)`, `(domain_id, starts_at)`; `attendance(class_id)`, `(student_id, class_date)`; `tasks(instructor_id, deadline)`, `(domain_id, deadline)`; `submissions(task_id, student_id, submitted_at)`, `(student_id, submitted_at)`; `feedback(instructor_id, reviewed_at)`; `audit_logs` by time, actor and entity.

## Migrations

Files in `src/db/migrations` run in filename order, once each, each inside a transaction, tracked with a checksum. Add a new numbered migration for changes; never edit an applied file. Migration `004_restore_classes_attendance.sql` restores the original classes and attendance schema if either table is missing. Nothing in the migration system drops or truncates data.
