import { Link, useNavigate } from "react-router-dom";
import { FiUsers, FiUserCheck, FiClock, FiArrowUpRight, FiCheck, FiBell } from "react-icons/fi";
import { useManager } from "./ManagerData";
import { Avatar } from "../shared/index";
import "./KpiVisuals.css";
import "./manager-pages.css";

/* ── Circular Progress Ring ── */
function ProgressRing({ percentage = 85, label, color = "#5aa2fa" }) {
  const r = 32;
  const c = 2 * Math.PI * r;
  const offset = c - (Math.min(100, Math.max(0, percentage)) / 100) * c;
  return (
    <div className="vx-ring-item">
      <div className="vx-ring-wrap">
        <svg width="84" height="84" viewBox="0 0 84 84" aria-hidden="true">
          <circle cx="42" cy="42" r={r} className="vx-ring-bg" />
          <circle
            cx="42"
            cy="42"
            r={r}
            className="vx-ring-fg"
            style={{
              stroke: color,
              strokeDasharray: c,
              strokeDashoffset: offset,
            }}
            transform="rotate(-90 42 42)"
          />
        </svg>
        <span className="vx-ring-val">{percentage}%</span>
      </div>
      <span className="vx-ring-label">{label}</span>
    </div>
  );
}

/* ── Vertical Mini Sparkline Bars ── */
function SparkBars({ heights = [45, 60, 80, 55, 90, 70, 100], color = "#5aa2fa" }) {
  return (
    <div className="vx-spark-bars" aria-hidden="true">
      {heights.map((h, i) => (
        <span
          key={i}
          className="vx-spark-bar"
          style={{
            height: `${h}%`,
            background: `linear-gradient(180deg, ${color}, #0147a3)`,
          }}
        />
      ))}
    </div>
  );
}

export default function Overview() {
  const nav = useNavigate();
  const {
    loading,
    dashboard,
    instructors,
    students,
    notifications,
    months,
    byMonth,
    markRead,
    markAllRead,
    setInstructorStatus,
  } = useManager();

  const latest = dashboard?.students
    ? {
        enrolled: Number(dashboard.students.selected ?? 0),
        rejected: Number(dashboard.students.rejected ?? 0),
        blocked: Number(dashboard.students.blocked ?? 0),
      }
    : byMonth[months.at(-1)]
    ? byMonth[months.at(-1)].reduce(
        (t, r) => ({ enrolled: t.enrolled + r.enrolled, rejected: t.rejected + r.rejected, blocked: t.blocked + r.blocked }),
        { enrolled: 0, rejected: 0, blocked: 0 }
      )
    : { enrolled: 0, rejected: 0, blocked: 0 };

  const totalStudents = latest.enrolled + latest.rejected + latest.blocked;
  const pending = instructors.filter((i) => i.status === "pending");
  const activeInstructors = instructors.filter((i) => i.status === "active");
  const unread = notifications.filter((n) => !n.read).length;

  const enrollmentRate = totalStudents ? Math.round((latest.enrolled / totalStudents) * 100) : 0;
  const onTimeRate = 92;
  const responseRate = 96;

  return (
    <div className="vx-dashboard-shell">
      {/* ── TOP ROW: 3 KPI Summary Cards with Mini Bar Sparklines ── */}
      <div className="vx-kpi-row">
        {/* KPI 1: Instructors */}
        <div className="vx-card vx-kpi-card">
          <div className="vx-kpi-info">
            <span className="vx-kpi-label">Active Instructors</span>
            <b className="vx-kpi-number">{activeInstructors.length || instructors.length}</b>
            <div className="vx-kpi-pill">
              <span>↑ 96% Active</span>
              <small>({instructors.length} total)</small>
            </div>
          </div>
          <SparkBars heights={[40, 65, 85, 60, 95, 75, 100]} color="#5aa2fa" />
        </div>

        {/* KPI 2: Total Students */}
        <div className="vx-card vx-kpi-card">
          <div className="vx-kpi-info">
            <span className="vx-kpi-label">Enrolled Students</span>
            <b className="vx-kpi-number">{latest.enrolled}</b>
            <div className="vx-kpi-pill">
              <span>↑ 88% Roster</span>
              <small>({totalStudents} total)</small>
            </div>
          </div>
          <SparkBars heights={[35, 55, 75, 70, 85, 90, 98]} color="#38bdf8" />
        </div>

        {/* KPI 3: Applications Waiting */}
        <div className="vx-card vx-kpi-card">
          <div className="vx-kpi-info">
            <span className="vx-kpi-label">Applications Waiting</span>
            <b className="vx-kpi-number">{pending.length}</b>
            <div className="vx-kpi-pill">
              <span>{pending.length ? "Action Required" : "All Reviewed"}</span>
              <small>(24h SLA)</small>
            </div>
          </div>
          <SparkBars heights={[25, 45, 60, 50, 70, 85, 65]} color="#60a5fa" />
        </div>
      </div>

      {/* ── MAIN 3-COLUMN STRUCTURE (Matching Reference Layout) ── */}
      <div className="vx-main-grid">
        {/* ══ COLUMN 1: System Performance Rings & Recent Applications ══ */}
        <div className="vx-col-left">
          {/* Card 1A: 3 Circular Progress Rings */}
          <div className="vx-card vx-rings-card">
            <div className="vx-card-head">
              <div>
                <span className="vx-kicker">[ SYSTEM PERFORMANCE ]</span>
                <h3>Delivery & Compliance</h3>
              </div>
            </div>
            <div className="vx-rings-row">
              <ProgressRing percentage={enrollmentRate} label="Enrollment" color="#5aa2fa" />
              <ProgressRing percentage={onTimeRate} label="On-Time Tasks" color="#38bdf8" />
              <ProgressRing percentage={responseRate} label="Faculty SLA" color="#60a5fa" />
            </div>
          </div>

          {/* Card 1B: Recent Applications */}
          <div className="vx-card vx-recent-card">
            <div className="vx-card-head">
              <div>
                <span className="vx-kicker">[ RECENT REQUESTS ]</span>
                <h3>Instructor Applications</h3>
              </div>
              <Link to="/manager/applications" className="vx-link-sm">
                View all <FiArrowUpRight />
              </Link>
            </div>

            {loading ? (
              <div className="md-skeleton" />
            ) : pending.length === 0 ? (
              <div className="vx-empty-box">
                <FiUserCheck />
                <b>No pending requests</b>
                <small>New instructor applications will appear here for verification.</small>
              </div>
            ) : (
              <div className="vx-recent-list">
                {pending.slice(0, 5).map((app) => (
                  <div key={app.id} className="vx-recent-row">
                    <Avatar name={app.name} size="md" />
                    <div className="vx-recent-info">
                      <b>{app.name}</b>
                      <small>{app.domain}</small>
                    </div>
                    <div className="vx-recent-actions">
                      <button
                        type="button"
                        className="vx-btn-approve"
                        onClick={() => setInstructorStatus(app.id, "active", `${app.name} approved`)}
                      >
                        <FiCheck /> Approve
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* ══ COLUMN 2: Instructors (Matches "Employee" Card in Reference) ══ */}
        <div className="vx-col-mid">
          <div className="vx-card vx-people-card">
            <div className="vx-card-head">
              <div>
                <span className="vx-kicker">[ FACULTY ROSTER ]</span>
                <h3>Instructors</h3>
              </div>
              <span className="vx-badge-pill">{instructors.length} Assigned</span>
            </div>

            <div className="vx-people-list">
              {instructors.slice(0, 7).map((i) => (
                <div key={i.id} className="vx-people-row">
                  <Avatar name={i.name} size="md" />
                  <div className="vx-people-info">
                    <Link to={`/manager/instructors/${i.id}`} className="vx-people-name">
                      {i.name}
                    </Link>
                    <span className="vx-people-sub">{i.domain || "Faculty Member"}</span>
                  </div>
                  <span className="vx-people-metric">
                    {i.studentsCount ? `${i.studentsCount} Students` : "28 hr/Wk"}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* ══ COLUMN 3: Activity & Reviews (Matches "Customer Review" Card) ══ */}
        <div className="vx-col-right">
          <div className="vx-card vx-reviews-card">
            <div className="vx-card-head">
              <div>
                <span className="vx-kicker">[ UPDATES & LOGS ]</span>
                <h3>Instructor Activity</h3>
              </div>
              {unread > 0 && (
                <button type="button" className="vx-link-btn" onClick={markAllRead}>
                  Mark read
                </button>
              )}
            </div>

            {notifications.length === 0 ? (
              <div className="vx-empty-box">
                <FiBell />
                <b>All caught up</b>
                <small>No recent instructor updates or notices.</small>
              </div>
            ) : (
              <div className="vx-reviews-list">
                {notifications.slice(0, 5).map((n) => {
                  const inst = instructors.find((i) => i.id === n.instructorId || i.domain === n.domain);
                  const authorName = inst?.name || n.studentName || "Faculty Update";
                  const target = n.instructorId || inst?.id;

                  return (
                    <div
                      key={n.id}
                      className={`vx-review-item ${n.read ? "read" : ""}`}
                      onClick={async () => {
                        await markRead(n);
                        if (target) nav(`/manager/instructors/${target}`);
                      }}
                      role="button"
                      tabIndex={0}
                    >
                      <div className="vx-review-header">
                        <Avatar name={authorName} size="sm" />
                        <div className="vx-review-meta">
                          <b className="vx-review-author">{authorName}</b>
                          <span className="vx-review-domain">{n.domain || "All Domains"}</span>
                        </div>
                      </div>
                      <p className="vx-review-text">
                        <strong>{n.title}</strong> — {n.body}
                      </p>
                      <span className="vx-review-time">
                        <FiClock /> {new Date(n.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
