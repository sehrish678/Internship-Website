import { Link } from "react-router-dom";
import {
  FiAlertCircle,
  FiArrowRight,
  FiCheckCircle,
  FiClock,
  FiUsers,
  FiUserCheck,
} from "react-icons/fi";
import { useManager } from "./ManagerData";
import "./Overview.css";

const asCount = (value) => Number(value) || 0;
const displayDate = (value) => (
  value ? new Date(value).toLocaleDateString([], { month: "short", day: "numeric" }) : "Date unavailable"
);

function MetricCard({ icon: Icon, label, value, note, tone }) {
  return (
    <article className={`mo-metric mo-metric-${tone}`}>
      <div className="mo-metric-icon"><Icon aria-hidden="true" /></div>
      <span className="mo-metric-label">{label}</span>
      <strong>{value}</strong>
      <small>{note}</small>
    </article>
  );
}

function EmptyState({ children }) {
  return <p className="mo-empty">{children}</p>;
}

export default function Overview() {
  const {
    user,
    loading,
    dashboard,
    instructors,
    students,
    months,
    byMonth,
    missed,
  } = useManager();

  const studentStats = dashboard?.students || {};
  const instructorStats = dashboard?.instructors || {};
  const enrolled = asCount(studentStats.unblocked ?? students.filter(
    (student) => student.status === "enrolled" || student.status === "selected"
  ).length);
  const pendingStudents = asCount(studentStats.pending ?? students.filter(
    (student) => student.status === "pending"
  ).length);
  const activeInstructors = asCount(instructorStats.active ?? instructors.filter(
    (instructor) => instructor.status === "active"
  ).length);
  const pendingApplications = asCount(instructorStats.pending ?? instructors.filter(
    (instructor) => instructor.status === "pending"
  ).length);
  const month = months.at(-1);
  const domainStats = month ? byMonth[month] || [] : [];
  const maxDomainTotal = Math.max(
    1,
    ...domainStats.map((row) => asCount(row.enrolled) + asCount(row.rejected) + asCount(row.blocked))
  );
  const pendingList = instructors
    .filter((instructor) => instructor.applicationStatus === "pending" || instructor.status === "pending")
    .slice(0, 4);
  const activeList = instructors
    .filter((instructor) => instructor.status === "active")
    .slice(0, 5);
  const overdueList = missed.slice(0, 5);
  const firstName = user?.name?.trim().split(/\s+/)[0] || "Manager";

  return (
    <div className="mo-dashboard" aria-busy={loading}>
      <section className="mo-welcome">
        <div>
          <p className="mo-eyebrow">Organization overview</p>
          <h2>Welcome back, {firstName}</h2>
          <p className="mo-welcome-copy">
            A clear view of enrollment, instructor activity, and work that needs attention.
          </p>
        </div>
        <Link className="mo-primary-action" to="/manager/applications">
          Review applications <FiArrowRight aria-hidden="true" />
        </Link>
      </section>

      <section className="mo-metrics" aria-label="Organization statistics">
        <MetricCard
          icon={FiUsers}
          label="Enrolled students"
          value={enrolled}
          note={`${pendingStudents} awaiting enrollment`}
          tone="blue"
        />
        <MetricCard
          icon={FiClock}
          label="Pending students"
          value={pendingStudents}
          note="Applications awaiting a decision"
          tone="violet"
        />
        <MetricCard
          icon={FiUserCheck}
          label="Active instructors"
          value={activeInstructors}
          note={`${asCount(instructorStats.total ?? instructors.length)} instructors in total`}
          tone="cyan"
        />
        <MetricCard
          icon={FiCheckCircle}
          label="Instructor applications"
          value={pendingApplications}
          note="Waiting for your review"
          tone="green"
        />
      </section>

      <section className="mo-main-grid">
        <article className="mo-panel mo-domain-panel">
          <div className="mo-panel-heading">
            <div>
              <p className="mo-panel-kicker">Enrollment overview</p>
              <h3>Student status by domain</h3>
            </div>
            {month && <span className="mo-period">{month}</span>}
          </div>
          <div className="mo-legend" aria-label="Chart legend">
            <span><i className="mo-dot-enrolled" />Enrolled</span>
            <span><i className="mo-dot-rejected" />Rejected</span>
            <span><i className="mo-dot-blocked" />Blocked</span>
          </div>
          {domainStats.length ? (
            <div className="mo-domain-list">
              {domainStats.map((row) => {
                const enrolledCount = asCount(row.enrolled);
                const rejectedCount = asCount(row.rejected);
                const blockedCount = asCount(row.blocked);
                const total = enrolledCount + rejectedCount + blockedCount;
                return (
                  <div className="mo-domain-row" key={row.domain}>
                    <div className="mo-domain-label">
                      <span>{row.domain}</span>
                      <b>{total}</b>
                    </div>
                    <div
                      className="mo-bar"
                      role="img"
                      aria-label={`${row.domain}: ${enrolledCount} enrolled, ${rejectedCount} rejected, ${blockedCount} blocked`}
                    >
                      <i className="mo-bar-enrolled" style={{ width: `${(enrolledCount / maxDomainTotal) * 100}%` }} />
                      <i className="mo-bar-rejected" style={{ width: `${(rejectedCount / maxDomainTotal) * 100}%` }} />
                      <i className="mo-bar-blocked" style={{ width: `${(blockedCount / maxDomainTotal) * 100}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <EmptyState>{loading ? "Loading enrollment data…" : "No enrollment data available yet."}</EmptyState>
          )}
        </article>

        <article className="mo-panel">
          <div className="mo-panel-heading">
            <div>
              <p className="mo-panel-kicker">Needs attention</p>
              <h3>Instructor applications</h3>
            </div>
            <Link className="mo-text-link" to="/manager/applications">
              View all <FiArrowRight aria-hidden="true" />
            </Link>
          </div>
          {pendingList.length ? (
            <div className="mo-list">
              {pendingList.map((instructor) => (
                <Link
                  className="mo-person-row"
                  key={instructor.applicationId || instructor.id}
                  to="/manager/applications"
                >
                  <span className="mo-avatar">{instructor.name?.slice(0, 1)?.toUpperCase() || "I"}</span>
                  <span className="mo-person-copy">
                    <b>{instructor.name || "Instructor applicant"}</b>
                    <small>{instructor.domain || instructor.email || "Domain not assigned"}</small>
                  </span>
                  <span className="mo-status mo-status-pending">Review</span>
                </Link>
              ))}
            </div>
          ) : (
            <EmptyState>{loading ? "Loading applications…" : "No applications are waiting for review."}</EmptyState>
          )}
        </article>
      </section>

      <section className="mo-bottom-grid">
        <article className="mo-panel">
          <div className="mo-panel-heading">
            <div>
              <p className="mo-panel-kicker">Overdue tasks</p>
              <h3>Work needing follow-up</h3>
            </div>
            <Link className="mo-text-link" to="/manager/reports">
              View reports <FiArrowRight aria-hidden="true" />
            </Link>
          </div>
          {overdueList.length ? (
            <div className="mo-list">
              {overdueList.map((task) => (
                <div className="mo-task-row" key={task.id}>
                  <span className="mo-task-icon"><FiAlertCircle aria-hidden="true" /></span>
                  <span className="mo-person-copy">
                    <b>{task.title || "Untitled task"}</b>
                    <small>{task.studentName || "Student"}{task.domain ? ` · ${task.domain}` : ""}</small>
                  </span>
                  <time>{displayDate(task.deadline)}</time>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState>{loading ? "Loading overdue work…" : "No overdue tasks to follow up on."}</EmptyState>
          )}
        </article>

        <article className="mo-panel">
          <div className="mo-panel-heading">
            <div>
              <p className="mo-panel-kicker">Teaching team</p>
              <h3>Active instructors</h3>
            </div>
            <Link className="mo-text-link" to="/manager/students">
              Students <FiArrowRight aria-hidden="true" />
            </Link>
          </div>
          {activeList.length ? (
            <div className="mo-list">
              {activeList.map((instructor) => (
                <Link
                  className="mo-person-row"
                  key={instructor.id}
                  to={`/manager/instructors/${encodeURIComponent(instructor.id)}`}
                >
                  <span className="mo-avatar mo-avatar-active">{instructor.name?.slice(0, 1)?.toUpperCase() || "I"}</span>
                  <span className="mo-person-copy">
                    <b>{instructor.name || "Instructor"}</b>
                    <small>{instructor.domain || instructor.email || "Domain not assigned"}</small>
                  </span>
                  <span className="mo-status mo-status-active">Active</span>
                </Link>
              ))}
            </div>
          ) : (
            <EmptyState>{loading ? "Loading instructors…" : "No active instructors found."}</EmptyState>
          )}
        </article>
      </section>
    </div>
  );
}
