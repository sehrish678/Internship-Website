ALTER TABLE instructor_profiles
  ALTER COLUMN cv_storage_key DROP NOT NULL,
  ALTER COLUMN cv_original_name DROP NOT NULL,
  ALTER COLUMN cv_mime_type DROP NOT NULL,
  ALTER COLUMN cv_size_bytes DROP NOT NULL;
