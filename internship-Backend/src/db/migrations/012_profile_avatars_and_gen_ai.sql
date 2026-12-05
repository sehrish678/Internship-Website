ALTER TABLE users
  ADD COLUMN IF NOT EXISTS avatar_storage_key TEXT;

INSERT INTO domains (name, is_active)
VALUES ('Gen AI', true)
ON CONFLICT (name) DO UPDATE SET is_active = true;
