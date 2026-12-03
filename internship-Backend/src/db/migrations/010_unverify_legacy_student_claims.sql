-- Older releases stored student-entered percentages in the update progress column.
-- Migration 009 temporarily maps those rows for compatibility; without an instructor
-- reviewer or an approval history entry they are claims, not verified approvals.
UPDATE student_project_task_updates u
   SET claimed_progress = COALESCE(u.claimed_progress, u.progress),
       approved_progress = NULL,
       progress = NULL,
       status = 'pending',
       reviewed_by = NULL,
       reviewed_at = NULL
 WHERE u.reviewed_by IS NULL
   AND u.reviewed_at = u.created_at
   AND u.status = 'approved'
   AND NOT EXISTS (
     SELECT 1
       FROM student_project_task_progress_history h
      WHERE h.update_id = u.id AND h.action = 'approved'
   );

-- Legacy task percentages were also directly editable by students. Preserve values
-- only for tasks with a recorded instructor approval or controlled correction.
UPDATE student_project_tasks t
   SET progress = 0
 WHERE NOT EXISTS (
   SELECT 1
     FROM student_project_task_progress_history h
    WHERE h.task_id = t.id AND h.action IN ('approved', 'corrected')
 );
