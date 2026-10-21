INSERT INTO domains (name) VALUES
  ('Web Development'),
  ('Artificial Intelligence'),
  ('Cyber Security'),
  ('Game Development'),
  ('AI Agents')
ON CONFLICT (name) DO NOTHING;
