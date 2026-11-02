CREATE TABLE student_project_tasks (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id        UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  domain_id         UUID NOT NULL REFERENCES domains (id),
  title             VARCHAR(100) NOT NULL,
  details           TEXT NOT NULL,
  deadline          DATE NOT NULL,
  progress          SMALLINT NOT NULL DEFAULT 0 CHECK (progress BETWEEN 0 AND 100),
  submitted_at      TIMESTAMPTZ,
  storage_key       TEXT,
  original_filename VARCHAR(255),
  mime_type         VARCHAR(100),
  size_bytes        BIGINT CHECK (size_bytes IS NULL OR size_bytes >= 0),
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT student_project_task_submission_file CHECK (
    (submitted_at IS NULL AND storage_key IS NULL AND original_filename IS NULL AND mime_type IS NULL AND size_bytes IS NULL)
    OR
    (submitted_at IS NOT NULL AND storage_key IS NOT NULL AND original_filename IS NOT NULL AND mime_type IS NOT NULL AND size_bytes IS NOT NULL)
  )
);
CREATE INDEX student_project_tasks_student_idx ON student_project_tasks (student_id, created_at DESC);

CREATE TABLE student_project_task_updates (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id    UUID NOT NULL REFERENCES student_project_tasks (id) ON DELETE CASCADE,
  update_date DATE NOT NULL,
  work       TEXT NOT NULL,
  hours      NUMERIC(4, 2) NOT NULL CHECK (hours >= 0.25 AND hours <= 24),
  progress   SMALLINT NOT NULL CHECK (progress BETWEEN 0 AND 100),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX student_project_task_updates_task_idx ON student_project_task_updates (task_id, update_date DESC, created_at DESC);

CREATE TABLE student_project_task_deadline_history (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id    UUID NOT NULL REFERENCES student_project_tasks (id) ON DELETE CASCADE,
  old_date   DATE NOT NULL,
  new_date   DATE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX student_project_task_deadline_history_task_idx
  ON student_project_task_deadline_history (task_id, created_at);

CREATE TRIGGER student_project_tasks_set_updated_at
  BEFORE UPDATE ON student_project_tasks
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
