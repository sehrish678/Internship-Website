DO $$
DECLARE
  primary_key_name TEXT;
  has_id_primary_key BOOLEAN;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'newsletter_subscribers'
      AND column_name = 'id'
  ) THEN
    ALTER TABLE newsletter_subscribers
      ADD COLUMN id UUID DEFAULT gen_random_uuid();
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'newsletter_subscribers'
      AND column_name = 'subscribed_at'
  ) AND NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'newsletter_subscribers'
      AND column_name = 'created_at'
  ) THEN
    ALTER TABLE newsletter_subscribers RENAME COLUMN subscribed_at TO created_at;
  END IF;

  ALTER TABLE newsletter_subscribers ALTER COLUMN id SET DEFAULT gen_random_uuid();
  UPDATE newsletter_subscribers SET id = gen_random_uuid() WHERE id IS NULL;
  ALTER TABLE newsletter_subscribers ALTER COLUMN id SET NOT NULL;

  SELECT conname INTO primary_key_name
  FROM pg_constraint
  WHERE conrelid = 'newsletter_subscribers'::regclass AND contype = 'p';

  SELECT EXISTS (
    SELECT 1
    FROM pg_constraint c
    JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attname = 'id'
    WHERE c.conrelid = 'newsletter_subscribers'::regclass
      AND c.contype = 'p'
      AND c.conkey = ARRAY[a.attnum]::SMALLINT[]
  ) INTO has_id_primary_key;

  IF primary_key_name IS NOT NULL AND NOT has_id_primary_key THEN
    EXECUTE format('ALTER TABLE newsletter_subscribers DROP CONSTRAINT %I', primary_key_name);
  END IF;

  IF NOT has_id_primary_key THEN
    ALTER TABLE newsletter_subscribers
      ADD CONSTRAINT newsletter_subscribers_pkey PRIMARY KEY (id);
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS newsletter_subscribers_email_lower_uidx
  ON newsletter_subscribers (lower(email));
