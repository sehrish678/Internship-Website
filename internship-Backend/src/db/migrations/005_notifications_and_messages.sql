-- ----------------------------------------------------------------
-- Notifications
-- Each notification belongs to one recipient.
-- read_at = NULL means unread.
-- ----------------------------------------------------------------

CREATE TABLE notifications (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  actor_id     UUID REFERENCES users (id) ON DELETE SET NULL,
  type         VARCHAR(50) NOT NULL,
  title        VARCHAR(200) NOT NULL,
  body         TEXT NOT NULL,
  link         VARCHAR(500),
  metadata     JSONB NOT NULL DEFAULT '{}'::jsonb,
  source_key   VARCHAR(255),
  read_at      TIMESTAMPTZ,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX notifications_recipient_created_idx
  ON notifications (recipient_id, created_at DESC);

CREATE INDEX notifications_unread_idx
  ON notifications (recipient_id, created_at DESC)
  WHERE read_at IS NULL;

-- Prevent duplicate event notifications for the same recipient.
CREATE UNIQUE INDEX notifications_source_key_uidx
  ON notifications (recipient_id, source_key)
  WHERE source_key IS NOT NULL;


-- ----------------------------------------------------------------
-- Messages
-- A message is sent from one user to another.
-- read_at = NULL means the recipient has not read it.
-- ----------------------------------------------------------------

CREATE TABLE messages (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_id    UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  recipient_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  body         TEXT NOT NULL,
  kind         VARCHAR(30) NOT NULL DEFAULT 'normal',
  read_at      TIMESTAMPTZ,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),

  CONSTRAINT messages_sender_recipient_different
    CHECK (sender_id <> recipient_id),

  CONSTRAINT messages_body_not_empty
    CHECK (length(trim(body)) > 0)
);

-- Conversation history in both directions.
CREATE INDEX messages_sender_created_idx
  ON messages (sender_id, created_at DESC);

CREATE INDEX messages_recipient_created_idx
  ON messages (recipient_id, created_at DESC);

-- Unread messages for a recipient.
CREATE INDEX messages_unread_idx
  ON messages (recipient_id, created_at DESC)
  WHERE read_at IS NULL;