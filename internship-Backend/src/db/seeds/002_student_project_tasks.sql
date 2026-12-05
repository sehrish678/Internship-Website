INSERT INTO student_project_tasks (student_id, domain_id, title, details, deadline)
SELECT
  sa.student_id,
  sa.domain_id,
  task.title,
  task.details,
  CURRENT_DATE + task.day_offset
FROM student_applications sa
CROSS JOIN (
  VALUES
    ('Build a first project iteration', 'Create the first working version of a small project for your selected domain.', 7),
    ('Document the project flow', 'Write down the main user flow, technical decisions, and next implementation steps.', 14),
    ('Prepare a progress review', 'Prepare a short progress summary with evidence of the work completed so far.', 21)
) AS task(title, details, day_offset)
WHERE sa.status = 'selected'
  AND NOT EXISTS (
    SELECT 1
    FROM student_project_tasks existing
    WHERE existing.student_id = sa.student_id
      AND existing.title = task.title
  );
