import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { FiArrowLeft, FiFileText, FiUsers } from "react-icons/fi";
import { useAuth } from "../../auth/AuthContext";
import * as db from "../../data/db";
import DashboardLayout from "../DashboardLayout";
import "./manager.css";
import { managerLinks } from "./links";

export default function InstructorPerformance() {
  const { id } = useParams();
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([
      db.getInstructorProfile(id, user),
      db.getInstructorStudents(id, user),
    ])
      .then(([instructor, roster]) => {
        if (active) setData({ instructor, students: roster.students ?? [] });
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
      <main className="md-page" id="overview">
        <Link className="md-back-link" to="/manager">
          <FiArrowLeft /> Back to manager overview
        </Link>
        {error ? (
          <div className="panel md-panel md-empty" role="alert"><b>{error}</b></div>
        ) : !data ? (
          <div className="panel md-panel md-skeleton" aria-label="Loading instructor profile" />
        ) : (
          <>
            <section className="panel md-panel md-flat-card md-performance-head">
              <span className="md-kicker">[ INSTRUCTOR PROFILE ]</span>
              <h2>{profile.fullName ?? profile.name}</h2>
              <p>
                {profile.domainName ?? profile.domain ?? "No domain assigned"}
                {" · Account "}
                <span className={`md-status ${accountStatus}`}>{accountStatus}</span>
              </p>
            </section>

            <div className="md-performance-grid">
              <section className="panel md-panel md-flat-card">
                <span className="md-kicker">[ CONTACT & QUALIFICATIONS ]</span>
                <h2>Profile details</h2>
                <div className="md-table-scroll">
                  <table className="md-table">
                    <tbody>
                      <tr><th>Name</th><td>{profile.fullName ?? profile.name}</td></tr>
                      <tr><th>Email</th><td>{profile.email || "—"}</td></tr>
                      <tr><th>Father’s name</th><td>{profile.fatherName || "—"}</td></tr>
                      <tr><th>Contact number</th><td>{profile.contactNumber || "—"}</td></tr>
                      <tr><th>Qualifications</th><td>{profile.qualifications || "—"}</td></tr>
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
              <h2><FiUsers /> Students</h2>
              {data.students.length === 0 ? (
                <p className="md-muted">No students are assigned to this instructor yet.</p>
              ) : (
                <div className="md-table-scroll">
                  <table className="md-table">
                    <thead><tr><th>Student</th><th>Email</th><th>Status</th></tr></thead>
                    <tbody>
                      {data.students.map((student) => (
                        <tr key={student.id}>
                          <td>{student.name}</td>
                          <td>{student.email}</td>
                          <td><span className={`md-status ${student.status}`}>{student.status}</span></td>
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
