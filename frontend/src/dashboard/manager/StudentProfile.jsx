import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { FiArrowLeft, FiBookOpen, FiCheckCircle, FiClock, FiMail, FiUser } from "react-icons/fi";
import { useAuth } from "../../auth/AuthContext";
import * as db from "../../data/db";
import Avatar from "../shared/Avatar";

export default function StudentProfile() {
  const { id } = useParams();
  const { user } = useAuth();
  const [student, setStudent] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let current = true;
    setStudent(null);
    setError("");
    db.getManagerStudentDetails(id, user)
      .then((result) => { if (current) setStudent(result); })
      .catch((cause) => { if (current) setError(cause.message || "Could not load student profile."); });
    return () => { current = false; };
  }, [id, user]);

  const tasks = student?.tasks ?? [];
  const joinedAt = student?.registeredAt || student?.createdAt || student?.appliedAt || student?.applied_at;
  const joinedDays = joinedAt ? Math.max(0, Math.floor((Date.now() - new Date(joinedAt).getTime()) / 86400000)) : null;
  const taskTotal = Number(student?.tasksTotal ?? student?.tasks_total ?? tasks.length);
  const taskCompleted = Number(student?.tasksCompleted ?? student?.tasks_completed ?? 0);
  const taskProgress = Number(student?.overallProgress ?? student?.overall_progress ?? (taskTotal ? Math.round(taskCompleted / taskTotal * 100) : 0));
  const submitted = useMemo(
    () => tasks.filter((task) => ["submitted", "complete", "completed"].includes(String(task.status).toLowerCase())).length,
    [tasks]
  );

  return (
    <div className="md-profile-page">
      <Link className="md-back-link" to="/manager/students"><FiArrowLeft /> Back to students</Link>
      {error ? (
        <section className="panel md-panel md-flat-card md-profile-empty" role="alert"><b>Student profile unavailable</b><span>{error}</span></section>
      ) : !student ? (
        <section className="panel md-panel md-skeleton" aria-label="Loading student profile" />
      ) : (
        <>
          <section className="panel md-panel md-flat-card md-profile-hero">
            <Avatar name={student.name || "Student"} size="xl" className="md-profile-avatar" />
            <div className="md-profile-identity">
              <span className="md-kicker">[ STUDENT PROFILE ]</span>
              <h2>{student.name || "Student"}</h2>
              <p>{student.domain || "No domain assigned"}</p>
              <span className={`md-status ${student.status || "pending"}`}>{student.status || "Status unavailable"}</span>
            </div>
            <div className="md-profile-contact"><FiMail /><span>{student.email || "Email unavailable"}</span></div>
          </section>

          <div className="md-profile-stat-grid">
            <article className="md-profile-stat"><FiBookOpen /><span>Projects worked on</span><b>{taskTotal}</b></article>
            <article className="md-profile-stat"><FiCheckCircle /><span>Projects completed</span><b>{student.tasksCompleted ?? student.tasks_completed ?? submitted}</b></article>
            <article className="md-profile-stat"><FiClock /><span>Missed deadlines</span><b>{student.missedDeadlines ?? "—"}</b></article>
          </div>

          <div className="md-profile-columns">
            <section className="panel md-panel md-flat-card md-profile-section">
              <span className="md-kicker">[ DETAILS ]</span>
              <h2>Student information</h2>
              <dl className="md-profile-details">
                <div><dt><FiUser /> Instructor</dt><dd>{student.instructorName || "Not assigned"}</dd></div>
                <div><dt>Father’s name</dt><dd>{student.fatherName || "Not provided"}</dd></div>
                <div><dt>Education</dt><dd>{student.education || "Not provided"}</dd></div>
                <div><dt>Contact</dt><dd>{student.contactNumber || student.phone || "Not provided"}</dd></div>
                <div><dt>Joined</dt><dd>{joinedAt ? `${new Date(joinedAt).toLocaleDateString()}${joinedDays !== null ? ` · ${joinedDays} days ago` : ""}` : "Date unavailable"}</dd></div>
                <div><dt>Overall progress</dt><dd>{taskProgress}%</dd></div>
              </dl>
            </section>

            <section className="panel md-panel md-flat-card md-profile-section">
              <span className="md-kicker">[ LEARNING ]</span>
              <h2>Overall progress</h2>
              <div className="md-progress-track"><i style={{ width: `${Math.max(0, Math.min(100, taskProgress))}%` }}/></div>
              <div className="md-progress-breakdown"><span>Completed <b>{taskCompleted}</b></span><span>In progress <b>{student.tasksInProgress ?? student.tasks_in_progress ?? 0}</b></span><span>Submitted <b>{student.tasksSubmitted ?? submitted}</b></span><span>Overdue <b>{student.tasksOverdue ?? student.tasks_overdue ?? student.missedDeadlines ?? 0}</b></span></div>
              <h2>Recent tasks</h2>
              {tasks.length === 0 ? (
                <p className="md-profile-muted">No task activity has been recorded for this student yet.</p>
              ) : (
                <div className="md-profile-task-list">
                  {tasks.map((task) => (
                    <article className="md-profile-task" key={task.id || task.taskId || task.title}>
                      <div><b>{task.title || task.name || "Task"}</b><span>{task.description || task.details || ""}</span></div>
                      <span className={`md-status ${String(task.status || "pending").toLowerCase().replaceAll(" ", "-")}`}>{task.status || "Pending"}</span>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
