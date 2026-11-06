CREATE TABLE student_leave_requests (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id         UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  instructor_id      UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  domain_id          UUID NOT NULL REFERENCES domains (id),
  from_date          DATE NOT NULL,
  to_date            DATE NOT NULL,
  reason             TEXT NOT NULL,
  status             VARCHAR(20) NOT NULL DEFAULT 'pending'
                     CHECK (status IN ('pending', 'approved', 'rejected')),
  client_request_id  UUID,
  reviewed_at        TIMESTAMPTZ,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT leave_request_date_order CHECK (to_date >= from_date),
  UNIQUE (student_id, client_request_id)
);

CREATE INDEX student_leave_requests_student_idx
  ON student_leave_requests (student_id, created_at DESC);
CREATE INDEX student_leave_requests_instructor_idx
  ON student_leave_requests (instructor_id, created_at DESC);
