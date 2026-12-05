import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { FiArrowLeft, FiFileText, FiUsers } from "react-icons/fi";
import { useAuth } from "../../auth/AuthContext";
import * as db from "../../data/db";
import DashboardLayout from "../DashboardLayout";
import Avatar from "../shared/Avatar";
import "./manager.css";
import { managerLinks } from "./links";

export default function InstructorPerformance() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [instructor, setInstructor] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setInstructor(null);
    setError("");
    db.getInstructorProfile(id, user)
      .then((profile) => { if (active) setInstructor(profile); })
      .catch((cause) => { if (active) setError(cause.message || "Could not load instructor information."); });
    return () => { active = false; };
  }, [id, user]);

  const applicationPending = instructor?.applicationStatus === "pending";
  const isActive = instructor?.applicationStatus === "approved" && instructor?.accountStatus !== "deactivated";
  const assignedStudents = Number(instructor?.assignedStudents || 0);

  return (
    <DashboardLayout links={managerLinks} title={applicationPending ? "Instructor application" : "Instructor summary"} subtitle={applicationPending ? "Review the submitted application before making a decision." : "Aggregate performance for this instructor."}>
      <main className="md-page pf-page">
        <Link className="pf-crumbs" to={applicationPending ? "/manager/applications" : "/manager"}><FiArrowLeft /> {applicationPending ? "Back to applications" : "Back to overview"}</Link>
        {error ? <section className="panel pf-card pf-empty-block" role="alert"><b>{error}</b></section> : !instructor ? <div className="panel md-skeleton" aria-label="Loading instructor summary" /> : <>
          {applicationPending ? (
            <>
              <section className="panel pf-card pf-profile">
                <Avatar name={instructor.fullName || "Instructor"} src={instructor.avatarUrl} size="xl" />
                <div className="pf-profile-id"><span className="md-kicker">[ APPLICATION REVIEW ]</span><h1>{instructor.fullName}</h1><p>{instructor.domainName || "No domain selected"}</p>
                  <div className="pf-meta"><span className="pf-chip pending">Pending review</span><span>{instructor.email}</span><span>Submitted {instructor.submittedAt ? new Date(instructor.submittedAt).toLocaleDateString() : "date unavailable"}</span></div>
                </div>
              </section>
              <section className="panel pf-card pf-application-details">
                <header className="pf-head"><div><h2>Application details</h2><p>Applicant information for manager review.</p></div></header>
                <dl>
                  <div><dt>Name</dt><dd>{instructor.fullName || "Not provided"}</dd></div>
                  <div><dt>Email</dt><dd>{instructor.email || "Not provided"}</dd></div>
                  <div><dt>Domain</dt><dd>{instructor.domainName || "Not provided"}</dd></div>
                  <div><dt>Father's name</dt><dd>{instructor.fatherName || "Not provided"}</dd></div>
                  <div><dt>Contact number</dt><dd>{instructor.contactNumber || "Not provided"}</dd></div>
                  <div><dt>Qualifications</dt><dd>{instructor.qualifications || "Not provided"}</dd></div>
                </dl>
                {instructor.applicationId && instructor.cvDownloadPath && <a className="pf-btn pf-cv-link" href={db.getInstructorCvUrl(instructor.applicationId)}><FiFileText /> Download CV</a>}
                <p className="pf-application-note">After approval, individual application details are hidden. The manager overview keeps aggregate instructor performance.</p>
              </section>
            </>
          ) : isActive ? (
            <>
              <section className="panel pf-card pf-profile">
                <Avatar name={instructor.fullName || "Instructor"} src={instructor.avatarUrl} size="xl" />
                <div className="pf-profile-id"><span className="md-kicker">[ INSTRUCTOR SUMMARY ]</span><h1>{instructor.fullName}</h1><p>{instructor.domainName || "No domain assigned"}</p>
                  <div className="pf-meta"><span className="pf-chip active">Active</span><span>{assignedStudents} enrolled {assignedStudents === 1 ? "student" : "students"}</span></div>
                </div>
              </section>
              <section className="panel pf-card pf-kpis" aria-label="Aggregate instructor performance">
                <div><span>Enrolled students</span><b>{assignedStudents}</b></div>
                <div><span>Approved progress</span><b>{instructor.approvedProgressAvg ?? 0}<small>%</small></b></div>
                <div><span>Tasks completed</span><b>{instructor.completedTasks ?? 0}<small>/{instructor.totalTasks ?? 0}</small></b></div>
                <div><span>Missed deadlines</span><b className={instructor.missedDeadlines ? "bad" : ""}>{instructor.missedDeadlines ?? 0}</b></div>
              </section>
              <section className="panel pf-card pf-empty-block"><FiUsers /><b>Student details are summarized</b><span>Individual student records are not shown in the manager instructor view.</span></section>
            </>
          ) : (
            <section className="panel pf-card pf-empty-block"><b>Instructor details are unavailable</b><span>Application details are available only while an application is awaiting review.</span><button className="pf-btn" type="button" onClick={() => navigate("/manager/applications")}>Open applications</button></section>
          )}
        </>}
      </main>
    </DashboardLayout>
  );
}
