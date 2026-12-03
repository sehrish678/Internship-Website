-- Adds instructor verification, evidence attachments, feedback, and audit history
-- for student project task daily updates. Official progress on student_project_tasks
-- is updated only upon instructor approval or controlled instructor correction.

ALTER TABLE student_project_task_updates
  ALTER COLUMN progress DROP NOT NULL;

ALTER TABLE student_project_task_updates
  ADD COLUMN IF NOT EXISTS claimed_progress SMALLINT CHECK (claimed_progress IS NULL OR claimed_progress BETWEEN 0 AND 100),
  ADD COLUMN IF NOT EXISTS approved_progress SMALLINT CHECK (approved_progress IS NULL OR approved_progress BETWEEN 0 AND 100),
  ADD COLUMN IF NOT EXISTS previous_approved_progress SMALLINT NOT NULL DEFAULT 0 CHECK (previous_approved_progress BETWEEN 0 AND 100),
  ADD COLUMN IF NOT EXISTS status VARCHAR(24) NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'rejected', 'revision_requested')),
  ADD COLUMN IF NOT EXISTS evidence_url TEXT,
  ADD COLUMN IF NOT EXISTS evidence_storage_key TEXT,
  ADD COLUMN IF NOT EXISTS evidence_filename VARCHAR(255),
  ADD COLUMN IF NOT EXISTS evidence_mime_type VARCHAR(100),
  ADD COLUMN IF NOT EXISTS evidence_size_bytes BIGINT CHECK (evidence_size_bytes IS NULL OR evidence_size_bytes >= 0),
  ADD COLUMN IF NOT EXISTS instructor_feedback TEXT,
  ADD COLUMN IF NOT EXISTS reviewed_by UUID REFERENCES users (id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

UPDATE student_project_task_updates
   SET claimed_progress = COALESCE(claimed_progress, progress),
       approved_progress = COALESCE(approved_progress, progress),
       status = 'approved',
       reviewed_at = COALESCE(reviewed_at, created_at)
 WHERE reviewed_at IS NULL AND progress IS NOT NULL;

CREATE INDEX IF NOT EXISTS spt_updates_status_idx
  ON student_project_task_updates (status, update_date DESC, created_at DESC);

CREATE TABLE IF NOT EXISTS student_project_task_progress_history (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id           UUID NOT NULL REFERENCES student_project_tasks (id) ON DELETE CASCADE,
  update_id         UUID REFERENCES student_project_task_updates (id) ON DELETE CASCADE,
  actor_id          UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  action            VARCHAR(32) NOT NULL CHECK (action IN (
                      'submitted', 'resubmitted', 'approved', 'rejected', 'revision_requested', 'corrected'
                    )),
  previous_progress SMALLINT NOT NULL CHECK (previous_progress BETWEEN 0 AND 100),
  claimed_progress  SMALLINT CHECK (claimed_progress IS NULL OR claimed_progress BETWEEN 0 AND 100),
  new_progress      SMALLINT NOT NULL CHECK (new_progress BETWEEN 0 AND 100),
  comment           TEXT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS spt_progress_history_task_idx
  ON student_project_task_progress_history (task_id, created_at DESC);

DROP TRIGGER IF EXISTS student_project_task_updates_set_updated_at ON student_project_task_updates;
CREATE TRIGGER student_project_task_updates_set_updated_at
  BEFORE UPDATE ON student_project_task_updates
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
