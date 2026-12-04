import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { FiArrowLeft, FiFileText, FiUsers } from "react-icons/fi";
import { useAuth } from "../../auth/AuthContext";
import * as db from "../../data/db";
import DashboardLayout from "../DashboardLayout";
import Avatar from "../shared/Avatar";
import "./manager.css";
import "./manager-pages.css";
import { managerLinks } from "./links";

export default function InstructorPerformance() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [selectedStudent, setSelectedStudent] = useState(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      db.getInstructorProfile(id, user),
      db.getInstructorStudents(id, user),
      db.getInstructorPendingStudents(id, user),
    ])
      .then(([instructor, roster, pendingStudents]) => {
        if (active) setData({ instructor, students: roster.students ?? [], pendingStudents });
      })
      .catch((cause) => {
        if (active) setError(cause.message);
      });
    return () => { active = false; };
  }, [id, user]);

  const profile = data?.instructor;
  const accountStatus = profile?.accountStatus === "deactivated"
    ? "blocked"
    : profile?.accountStatus ?? profile?.status;

  return (
    <DashboardLayout
      links={managerLinks}
      title="Instructor profile"
      subtitle="Review instructor details and their assigned students."
    >
      <main className="md-page md-instructor-profile-page" id="overview">
        <Link className="md-back-link" to="/manager/instructors">
          <FiArrowLeft /> Back to instructors
        </Link>
        {error ? (
          <div className="panel md-panel md-empty" role="alert"><b>{error}</b></div>
        ) : !data ? (
          <div className="panel md-panel md-skeleton" aria-label="Loading instructor profile" />
        ) : (
          <>
            <section className="panel md-panel md-flat-card md-profile-hero">
              <Avatar name={profile.fullName ?? profile.name ?? "Instructor"} size="xl" className="md-profile-avatar" />
              <div className="md-profile-identity">
                <span className="md-kicker">[ INSTRUCTOR PROFILE ]</span>
                <h2>{profile.fullName ?? profile.name}</h2>
                <p>{profile.domainName ?? profile.domain ?? "No domain assigned"}</p>
                <span className={`md-status ${accountStatus}`}>{accountStatus}</span>
              </div>
              <div className="md-profile-contact"><span>{profile.email || "Email unavailable"}</span><FiUsers /><span>{profile.assignedStudents ?? data.students.length} assigned students</span></div>
            </section>

            <div className="md-performance-grid">
              <section className="panel md-panel md-flat-card">
                <span className="md-kicker">[ CONTACT & QUALIFICATIONS ]</span>
                <h2>Profile details</h2>
                <div className="md-table-scroll">
                  <table className="md-table">
                    <tbody>
                      <tr><th>Name</th><td>{profile.fullName ?? profile.name}</td></tr>
                      <tr><th>Email</th><td>{profile.email || "Not provided"}</td></tr>
                      <tr><th>Father's name</th><td>{profile.fatherName || "Not provided"}</td></tr>
                      <tr><th>Contact number</th><td>{profile.contactNumber || "Not provided"}</td></tr>
                      <tr><th>Qualifications</th><td>{profile.qualifications || "Not provided"}</td></tr>
                    </tbody>
                  </table>
                </div>
              </section>
              <section className="panel md-panel md-flat-card">
                <span className="md-kicker">[ APPLICATION ]</span>
                <h2>Instructor status</h2>
                <p>
                  Application:{" "}
                  <span className={`md-status ${profile.applicationStatus ?? "approved"}`}>
                    {profile.applicationStatus ?? "approved"}
                  </span>
                </p>
                <p className="md-muted">
                  Registered {profile.registeredAt
                    ? new Date(profile.registeredAt).toLocaleDateString()
                    : "date unavailable"}
                </p>
                <p>{profile.assignedStudents ?? data.students.length} assigned students</p>
                {profile.applicationId && profile.cvDownloadPath && (
                  <a
                    className="md-back-link"
                    href={db.getInstructorCvUrl(profile.applicationId)}
                  >
                    <FiFileText /> Download instructor CV
                  </a>
                )}
              </section>
            </div>

            <section className="panel md-panel md-flat-card md-wide" id="students">
              <span className="md-kicker">[ ASSIGNED ROSTER ]</span>
              <h2><FiUsers /> Students ({data.students.length})</h2>
              {data.students.length === 0 ? (
                <p className="md-muted">No students are assigned to this instructor yet.</p>
              ) : (
                <div className="md-table-scroll">
                  <table className="md-table">
                    <thead><tr><th>Student</th><th>Email</th><th>Status</th></tr></thead>
                    <tbody>
                      {data.students.map((student) => (
                        <tr key={student.id} className="md-profile-student-row" onClick={() => setSelectedStudent(student)} tabIndex={0} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") setSelectedStudent(student); }}>
                          <td><span className="md-profile-student-name"><Avatar name={student.name || "Student"} size="sm" />{student.status === "blocked" ? student.name : <Link to={`/manager/students/${encodeURIComponent(student.id)}`} onClick={(event) => event.stopPropagation()}>{student.name}</Link>}</span></td>
                          <td>{student.email}</td>
                          <td><span className={`md-status ${student.status}`}>{student.status}</span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {selectedStudent && (selectedStudent.status === "blocked" ? <article className="md-student-progress-card"><span className="md-kicker">[ PROFILE UNAVAILABLE ]</span><h3>{selectedStudent.name}</h3><p>Student profile and task progress are unavailable while this account is blocked. Unblock the student from the instructor Requests tab to restore access.</p></article> : <article className="md-student-progress-card"><div className="md-student-progress-head"><div><span className="md-kicker">[ STUDENT PROGRESS ]</span><h3>{selectedStudent.name}</h3><p>{selectedStudent.tasksCompleted ?? 0} of {selectedStudent.tasksTotal ?? 0} tasks completed</p></div><button type="button" className="md-back-link" onClick={() => navigate(`/manager/students/${encodeURIComponent(selectedStudent.id)}`)}>Open full student profile</button></div><div className="md-progress-track"><i style={{ width: `${selectedStudent.tasksTotal ? Math.round((selectedStudent.tasksCompleted || 0) / selectedStudent.tasksTotal * 100) : 0}%` }}/></div><b>{selectedStudent.tasksTotal ? Math.round((selectedStudent.tasksCompleted || 0) / selectedStudent.tasksTotal * 100) : 0}% overall task completion</b><div className="md-progress-breakdown"><span>Completed <b>{selectedStudent.tasksCompleted ?? 0}</b></span><span>In progress <b>{selectedStudent.tasksInProgress ?? 0}</b></span><span>Submitted <b>{selectedStudent.tasksCompleted ?? 0}</b></span><span>Overdue <b>{selectedStudent.tasksOverdue ?? 0}</b></span></div></article>)}
            </section>
            <section className="panel md-panel md-flat-card md-wide" id="pending-requests">
              <span className="md-kicker">[ NOT ASSIGNED YET ]</span>
              <h2>Pending domain requests ({data.pendingStudents.length})</h2>
              <p className="md-muted">
                These students applied to this instructor’s active domain and are awaiting an instructor decision.
              </p>
              {data.pendingStudents.length === 0 ? (
                <p className="md-muted">There are no pending requests in this instructor’s assigned domain.</p>
              ) : (
                <div className="md-table-scroll">
                  <table className="md-table">
                    <thead><tr><th>Student</th><th>Email</th><th>Domain</th><th>Status</th></tr></thead>
                    <tbody>
                      {data.pendingStudents.map((student) => (
                        <tr key={student.applicationId}>
                          <td>
                            <span className="md-profile-student-name">
                              <Avatar name={student.name || "Student"} size="sm" />
                              <Link to={`/manager/students/${encodeURIComponent(student.id)}`}>{student.name}</Link>
                            </span>
                          </td>
                          <td>{student.email}</td>
                          <td>{student.domain}</td>
                          <td><span className="md-status pending">pending</span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}
      </main>
    </DashboardLayout>
  );
}
