import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useNavigate, useParams } from "react-router-dom";
import { FiArrowLeft, FiBookOpen, FiCalendar, FiClock, FiUser, FiX, FiMail, FiActivity, FiMessageCircle } from "react-icons/fi";
import { useAuth } from "../auth/AuthContext";
import * as db from "../data/db";
import { Avatar } from "./shared/index";
import DashboardLayout from "./DashboardLayout";
import "./instructor-dashboard.css";
import "./instructor-student-profile.css";

const dashboardLinks = [
  { id: "overview", to: "/instructor", label: "Instructor dashboard", icon: FiArrowLeft },
];

export default function InstructorStudentProfile() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [student, setStudent] = useState(null);
  const [error, setError] = useState("");
  const [detailsOpen, setDetailsOpen] = useState(false);

  useEffect(() => {
    let active = true;
    setStudent(null);
    setError("");

    db.getStudentDetails(id, user)
      .then((profile) => {
        if (active) setStudent(profile);
      })
      .catch((cause) => {
        if (active) setError(cause.message || "Could not load this student profile.");
      });

    return () => { active = false; };
  }, [id, user]);

  useEffect(() => {
    if (!detailsOpen) return undefined;
    const closeOnEscape = (event) => { if (event.key === "Escape") setDetailsOpen(false); };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [detailsOpen]);

  const studentTasks = student?.tasks ?? [];
  const completedTasks = studentTasks.filter((task) => ["submitted", "completed", "complete"].includes(String(task.status).toLowerCase())).length;
  const inProgressTasks = studentTasks.filter((task) => String(task.status).toLowerCase() === "in progress").length;
  const progressPercent = studentTasks.length ? Math.round(studentTasks.reduce((total, task) => total + Number(task.progress || 0), 0) / studentTasks.length) : 0;
  const joinedAt = student?.appliedAt || student?.createdAt;
  const joinedDays = joinedAt ? Math.max(0, Math.floor((Date.now() - new Date(joinedAt).getTime()) / 86400000)) : null;
  const messageStudent = () => navigate("/instructor", { state: { messageTargetId: student.id, messageTargetName: student.name } });

  return (
    <DashboardLayout
      links={dashboardLinks}
      defaultSection="student-profile"
      title="Student profile"
      subtitle="Student information and instructor assignment details."
    >
      <main className="id-page id-student-profile-page">
        <Link className="id-text-btn" to="/instructor">
          <FiArrowLeft /> Back to instructor dashboard
        </Link>

        {error ? (
          <section className="panel id-panel" role="alert">
            <h2>Student profile unavailable</h2>
            <p>{error}</p>
          </section>
        ) : !student ? (
          <section className="panel id-panel" role="status">
            <p>Loading student profile…</p>
          </section>
        ) : (
          <>
            <section className="panel id-panel sp-hero">
              <Avatar name={student.name} src={student.avatarUrl || student.avatar_url} size="xl" />
              <div className="sp-identity"><span className="id-kicker">[ STUDENT PROFILE ]</span><h1>Student: {student.name}</h1><p className="sp-domain"><b>Domain:</b> {student.domain || "Domain unavailable"}</p><p><b>Email:</b> {student.email || "Not provided"}</p><span className={`id-badge ${student.status}`}>{String(student.status || "Active").replaceAll("-", " ")}</span></div>
              <div className="sp-actions">
                {student.status === "enrolled" && <button type="button" className="sp-message" onClick={messageStudent}><FiMessageCircle /> Message student</button>}
                <button type="button" className="id-student-more-button" onClick={() => setDetailsOpen(true)}><FiUser /> Personal details</button>
              </div>
            </section>

            <section className="panel id-panel id-student-progress-overview">
              <div className="id-section-head"><div><span className="id-kicker">[ LEARNING PROGRESS ]</span><h2><FiActivity /> Student overview</h2></div></div>
              <div className="id-student-progress-stats"><article><span>Tasks worked on</span><b>{studentTasks.length}</b></article><article><span>Completed / submitted</span><b>{completedTasks}</b></article><article><span>In progress</span><b>{inProgressTasks}</b></article><article><span>Joined</span><b>{joinedAt ? new Date(joinedAt).toLocaleDateString() : "Date unavailable"}</b><small>{joinedDays === null ? "" : `${joinedDays} days ago`}</small></article></div>
              <div className="id-student-overall-progress"><div><b>Overall progress</b><strong>{progressPercent}%</strong></div><div className="id-student-progress-track"><i style={{ width: `${progressPercent}%` }}/></div></div>
            </section>

            {detailsOpen && createPortal(<div className="id-student-drawer-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setDetailsOpen(false); }}><aside className="id-student-drawer" role="dialog" aria-modal="true" aria-labelledby="id-student-drawer-title">
              <button type="button" className="id-student-drawer-close" aria-label="Close student details" onClick={() => setDetailsOpen(false)}><FiX /></button>
              <div className="id-section-head">
                <div>
                  <span className="id-kicker">[ STUDENT DETAILS ]</span>
                  <h2 id="id-student-drawer-title"><FiUser /> Personal information</h2>
                </div>
              </div>
              <dl className="id-student-profile-details">
                <div><dt>Full name</dt><dd>{student.name || "—"}</dd></div>
                <div><dt>Email</dt><dd>{student.email || "—"}</dd></div>
                <div><dt>Father’s name</dt><dd>{student.fatherName || "—"}</dd></div>
                <div><dt>Contact number</dt><dd>{student.contactNumber || "—"}</dd></div>
                <div><dt>Education</dt><dd>{student.education || "—"}</dd></div>
                <div><dt>Applied</dt><dd>{student.appliedAt ? new Date(student.appliedAt).toLocaleDateString() : "—"}</dd></div>
              </dl>
              <button type="button" className="id-student-more-button" onClick={() => setDetailsOpen(false)}>Done</button>
            </aside></div>, document.body)}

            {student.currentMonthPerformance && (
              <section className="panel id-panel">
                <div className="id-section-head">
                  <div>
                    <span className="id-kicker">[ CURRENT MONTH ]</span>
                    <h2><FiBookOpen /> Learning performance</h2>
                  </div>
                </div>
                <div className="id-student-profile-details">
                  <div><b>Assigned tasks</b><span>{student.currentMonthPerformance.tasks?.assigned ?? 0}</span></div>
                  <div><b>Submitted tasks</b><span>{student.currentMonthPerformance.tasks?.submitted ?? 0}</span></div>
                  <div><b>Attendance</b><span>{student.currentMonthPerformance.attendance?.attendanceRate == null ? "—" : `${student.currentMonthPerformance.attendance.attendanceRate}%`}</span></div>
                </div>
              </section>
            )}

            <section className="panel id-panel">
              <div className="id-section-head">
                <div>
                  <span className="id-kicker">[ STUDENT WORK ]</span>
                  <h2><FiBookOpen /> Tasks and daily updates</h2>
                </div>
              </div>
              {student.tasks.length === 0 ? (
                <p>No student tasks have been added yet.</p>
              ) : (
                <div className="id-student-profile-history">
                  {student.tasks.map((task) => (
                    <article key={task.id}>
                      <b>{task.title}</b>
                      <span>{task.details}</span>
                      <small>
                        Deadline {task.deadline} · {task.status} · {task.progress}% complete
                        {task.submittedAt ? ` · Submitted ${new Date(task.submittedAt).toLocaleDateString()}` : ""}
                      </small>
                      {task.updates?.length ? (
                        <div className="id-student-profile-updates">
                          {task.updates.map((update) => (
                            <div key={update.id}>
                              <b>{update.date}</b>
                              <span>{update.work}</span>
                              <small>{update.hours} hours · {update.progress}% complete</small>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <small>No daily updates for this task.</small>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </section>

            <section className="panel id-panel">
              <div className="id-section-head">
                <div>
                  <span className="id-kicker">[ LEAVE REQUESTS ]</span>
                  <h2><FiCalendar /> Leave history</h2>
                </div>
              </div>
              {student.leaves.length === 0 ? (
                <p>No leave requests have been submitted.</p>
              ) : (
                <div className="id-student-profile-history">
                  {student.leaves.map((leave) => (
                    <article key={leave.id}>
                      <b>{leave.from} — {leave.to}</b>
                      <span>{leave.reason}</span>
                      <small>
                        <span className={`id-badge ${leave.status}`}>{leave.status}</span>
                        {" · Requested "}
                        {leave.createdAt ? new Date(leave.createdAt).toLocaleString() : "date unavailable"}
                      </small>
                    </article>
                  ))}
                </div>
              )}
            </section>

            <section className="panel id-panel">
              <div className="id-section-head">
                <div>
                  <span className="id-kicker">[ APPLICATION HISTORY ]</span>
                  <h2><FiClock /> Status history</h2>
                </div>
              </div>
              {student.history?.length ? (
                <div className="id-student-profile-history">
                  {student.history.map((item, index) => (
                    <article key={`${item.createdAt}-${index}`}>
                      <b>{item.previousStatus || "New"} → {item.newStatus}</b>
                      <span>{item.reason || "Status updated"}</span>
                      <small>{item.actorName ? `By ${item.actorName} · ` : ""}{new Date(item.createdAt).toLocaleString()}</small>
                    </article>
                  ))}
                </div>
              ) : (
                <p>No status history is available.</p>
              )}
            </section>
          </>
        )}
      </main>
    </DashboardLayout>
  );
}
