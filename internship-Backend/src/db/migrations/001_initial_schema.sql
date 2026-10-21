-- Internship Management System: initial schema (PostgreSQL 13+, gen_random_uuid is built in).
-- This migration only creates structure. It never drops or truncates anything.

CREATE FUNCTION set_updated_at() RETURNS trigger AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ---------------------------------------------------------------- users
CREATE TABLE users (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name      VARCHAR(150) NOT NULL,
  email          VARCHAR(254) NOT NULL,
  password_hash  TEXT NOT NULL,
  role           VARCHAR(20) NOT NULL CHECK (role IN ('manager', 'instructor', 'student')),
  account_status VARCHAR(20) NOT NULL DEFAULT 'active'
                 CHECK (account_status IN ('pending', 'active', 'rejected', 'deactivated')),
  token_version  INTEGER NOT NULL DEFAULT 0,
  last_login_at  TIMESTAMPTZ,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX users_email_lower_uidx ON users (lower(email));
-- Exactly one manager account may ever exist.
CREATE UNIQUE INDEX users_single_manager_uidx ON users (role) WHERE role = 'manager';
CREATE INDEX users_role_status_idx ON users (role, account_status);

-- ---------------------------------------------------------------- domains
CREATE TABLE domains (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name       VARCHAR(100) NOT NULL UNIQUE,
  is_active  BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------- profiles
CREATE TABLE instructor_profiles (
  user_id         UUID PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
  father_name     VARCHAR(150) NOT NULL,
  contact_number  VARCHAR(30) NOT NULL,
  qualifications  TEXT,
  cv_storage_key  TEXT NOT NULL,
  cv_original_name VARCHAR(255) NOT NULL,
  cv_mime_type    VARCHAR(100) NOT NULL,
  cv_size_bytes   BIGINT NOT NULL CHECK (cv_size_bytes > 0),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE student_profiles (
  user_id        UUID PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
  father_name    VARCHAR(150) NOT NULL,
  contact_number VARCHAR(30) NOT NULL,
  education      VARCHAR(500),
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------- instructor applications / assignments
CREATE TABLE instructor_applications (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  instructor_id UUID NOT NULL UNIQUE REFERENCES users (id) ON DELETE CASCADE,
  domain_id     UUID NOT NULL REFERENCES domains (id),
  status        VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  decided_by    UUID REFERENCES users (id),
  decision_note TEXT,
  submitted_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  decided_at    TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT instructor_app_decision_consistent CHECK ((status = 'pending') = (decided_at IS NULL))
);
CREATE INDEX instructor_applications_status_idx ON instructor_applications (status, submitted_at DESC);
CREATE INDEX instructor_applications_domain_idx ON instructor_applications (domain_id);

CREATE TABLE instructor_assignments (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  instructor_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  domain_id     UUID NOT NULL REFERENCES domains (id),
  status        VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (instructor_id, domain_id)
);
CREATE INDEX instructor_assignments_domain_idx ON instructor_assignments (domain_id, status);

-- ---------------------------------------------------------------- student applications
-- `status` is the enrollment decision. `access_status` is a separate restriction that can only be
-- applied to selected students, so blocking never erases or changes the enrollment decision.
CREATE TABLE student_applications (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id      UUID NOT NULL UNIQUE REFERENCES users (id) ON DELETE CASCADE,
  domain_id       UUID NOT NULL REFERENCES domains (id),
  instructor_id   UUID REFERENCES users (id),
  status          VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'selected', 'rejected')),
  access_status   VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (access_status IN ('active', 'blocked')),
  decision_reason TEXT,
  decided_at      TIMESTAMPTZ,
  blocked_at      TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT student_app_pending_unassigned CHECK ((status = 'pending') = (instructor_id IS NULL)),
  CONSTRAINT student_app_decision_timestamp CHECK (status = 'pending' OR decided_at IS NOT NULL),
  CONSTRAINT student_app_block_only_selected CHECK (access_status = 'active' OR status = 'selected')
);
CREATE INDEX student_applications_domain_status_idx ON student_applications (domain_id, status);
CREATE INDEX student_applications_instructor_status_idx ON student_applications (instructor_id, status);

CREATE TABLE application_status_history (
  id                        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_application_id    UUID REFERENCES student_applications (id) ON DELETE CASCADE,
  instructor_application_id UUID REFERENCES instructor_applications (id) ON DELETE CASCADE,
  previous_status           VARCHAR(20),
  new_status                VARCHAR(20) NOT NULL,
  actor_id                  UUID REFERENCES users (id),
  reason                    TEXT,
  created_at                TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT history_exactly_one_application
    CHECK (num_nonnulls(student_application_id, instructor_application_id) = 1)
);
CREATE INDEX status_history_student_idx ON application_status_history (student_application_id, created_at);
CREATE INDEX status_history_instructor_idx ON application_status_history (instructor_application_id, created_at);

-- ---------------------------------------------------------------- classes and attendance
CREATE TABLE classes (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  instructor_id UUID NOT NULL REFERENCES users (id),
  domain_id     UUID NOT NULL REFERENCES domains (id),
  title         VARCHAR(150) NOT NULL,
  description   TEXT,
  starts_at     TIMESTAMPTZ NOT NULL,
  ends_at       TIMESTAMPTZ NOT NULL,
  is_active     BOOLEAN NOT NULL DEFAULT true,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT classes_time_order CHECK (ends_at > starts_at)
);
CREATE INDEX classes_instructor_start_idx ON classes (instructor_id, starts_at);
CREATE INDEX classes_domain_start_idx ON classes (domain_id, starts_at);

CREATE TABLE attendance (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id          UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  class_id            UUID NOT NULL REFERENCES classes (id) ON DELETE CASCADE,
  class_date          DATE NOT NULL,
  checked_in_at       TIMESTAMPTZ NOT NULL,
  checked_out_at      TIMESTAMPTZ,
  status              VARCHAR(20) NOT NULL CHECK (status IN ('present', 'late')),
  -- Extension point: a check-in alone does not prove presence. An instructor (or another approved
  -- method) can verify or reject the record without changing the original timestamps.
  verification_status VARCHAR(20) NOT NULL DEFAULT 'unverified'
                      CHECK (verification_status IN ('unverified', 'verified', 'rejected')),
  verified_by         UUID REFERENCES users (id),
  verified_at         TIMESTAMPTZ,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (student_id, class_id),
  CONSTRAINT attendance_checkout_after_checkin CHECK (checked_out_at IS NULL OR checked_out_at >= checked_in_at)
);
CREATE INDEX attendance_class_idx ON attendance (class_id);
CREATE INDEX attendance_student_date_idx ON attendance (student_id, class_date DESC);

-- ---------------------------------------------------------------- tasks, submissions, feedback
CREATE TABLE tasks (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  instructor_id UUID NOT NULL REFERENCES users (id),
  domain_id     UUID NOT NULL REFERENCES domains (id),
  title         VARCHAR(200) NOT NULL,
  description   TEXT NOT NULL,
  instructions  TEXT,
  max_marks     NUMERIC(6, 2) NOT NULL DEFAULT 100 CHECK (max_marks > 0),
  assigned_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  deadline      TIMESTAMPTZ NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT tasks_deadline_after_assignment CHECK (deadline > assigned_at)
);
CREATE INDEX tasks_instructor_deadline_idx ON tasks (instructor_id, deadline DESC);
CREATE INDEX tasks_domain_deadline_idx ON tasks (domain_id, deadline DESC);

CREATE TABLE submissions (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id           UUID NOT NULL REFERENCES tasks (id) ON DELETE CASCADE,
  student_id        UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  storage_key       TEXT,
  original_filename VARCHAR(255),
  mime_type         VARCHAR(100),
  size_bytes        BIGINT CHECK (size_bytes IS NULL OR size_bytes >= 0),
  repository_url    VARCHAR(500),
  submitted_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  status            VARCHAR(20) NOT NULL CHECK (status IN ('submitted', 'late', 'reviewed')),
  CONSTRAINT submissions_file_xor_link CHECK ((storage_key IS NOT NULL) <> (repository_url IS NOT NULL))
);
CREATE INDEX submissions_task_student_idx ON submissions (task_id, student_id, submitted_at DESC);
CREATE INDEX submissions_student_idx ON submissions (student_id, submitted_at DESC);

CREATE TABLE feedback (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_id UUID NOT NULL UNIQUE REFERENCES submissions (id) ON DELETE CASCADE,
  instructor_id UUID NOT NULL REFERENCES users (id),
  marks         NUMERIC(6, 2) NOT NULL CHECK (marks >= 0),
  max_marks     NUMERIC(6, 2) NOT NULL CHECK (max_marks > 0),
  comments      TEXT,
  reviewed_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT feedback_marks_within_max CHECK (marks <= max_marks)
);
CREATE INDEX feedback_instructor_idx ON feedback (instructor_id, reviewed_at DESC);

-- ---------------------------------------------------------------- audit log
CREATE TABLE audit_logs (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id    UUID REFERENCES users (id) ON DELETE SET NULL,
  action      VARCHAR(80) NOT NULL,
  entity_type VARCHAR(50),
  entity_id   UUID,
  metadata    JSONB NOT NULL DEFAULT '{}'::jsonb,
  ip_address  VARCHAR(64),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX audit_logs_created_idx ON audit_logs (created_at DESC);
CREATE INDEX audit_logs_actor_idx ON audit_logs (actor_id, created_at DESC);
CREATE INDEX audit_logs_entity_idx ON audit_logs (entity_type, entity_id);

-- ---------------------------------------------------------------- updated_at triggers
DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['users', 'instructor_profiles', 'student_profiles', 'instructor_applications',
                           'instructor_assignments', 'student_applications', 'classes', 'tasks']
  LOOP
    EXECUTE format('CREATE TRIGGER %I BEFORE UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION set_updated_at()',
                   t || '_set_updated_at', t);
  END LOOP;
END $$;
