INSERT INTO domains (name) VALUES
  ('Web Development'),
  ('Artificial Intelligence'),
  ('Cyber Security'),
  ('Game Development'),
  ('AI Agents'),
  ('Digital Marketing'),
  ('Graphics')
ON CONFLICT (name) DO NOTHING;
