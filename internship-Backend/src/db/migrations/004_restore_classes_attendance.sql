-- Restore the class and attendance tables if they were removed after the initial migration.
-- Definitions match 001_initial_schema.sql; this migration preserves any existing data.
CREATE TABLE IF NOT EXISTS classes (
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
CREATE INDEX IF NOT EXISTS classes_instructor_start_idx ON classes (instructor_id, starts_at);
CREATE INDEX IF NOT EXISTS classes_domain_start_idx ON classes (domain_id, starts_at);

CREATE TABLE IF NOT EXISTS attendance (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id          UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  class_id            UUID NOT NULL REFERENCES classes (id) ON DELETE CASCADE,
  class_date          DATE NOT NULL,
  checked_in_at       TIMESTAMPTZ NOT NULL,
  checked_out_at      TIMESTAMPTZ,
  status              VARCHAR(20) NOT NULL CHECK (status IN ('present', 'late')),
  verification_status VARCHAR(20) NOT NULL DEFAULT 'unverified'
                      CHECK (verification_status IN ('unverified', 'verified', 'rejected')),
  verified_by         UUID REFERENCES users (id),
  verified_at         TIMESTAMPTZ,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (student_id, class_id),
  CONSTRAINT attendance_checkout_after_checkin CHECK (checked_out_at IS NULL OR checked_out_at >= checked_in_at)
);
CREATE INDEX IF NOT EXISTS attendance_class_idx ON attendance (class_id);
CREATE INDEX IF NOT EXISTS attendance_student_date_idx ON attendance (student_id, class_date DESC);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_trigger
    WHERE tgrelid = 'classes'::regclass
      AND tgname = 'classes_set_updated_at'
      AND NOT tgisinternal
  ) THEN
    CREATE TRIGGER classes_set_updated_at
      BEFORE UPDATE ON classes
      FOR EACH ROW EXECUTE FUNCTION set_updated_at();
  END IF;
END $$;
