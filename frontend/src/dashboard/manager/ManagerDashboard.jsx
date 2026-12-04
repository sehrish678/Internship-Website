import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FiHome, FiUsers, FiBarChart2, FiAlertTriangle, FiX } from "react-icons/fi";
import { useAuth } from "../../auth/AuthContext";
import * as db from "../../data/db";
import DashboardLayout from "../DashboardLayout";
import { DOMAINS } from "../../data/db";
import { Avatar } from "../shared/index";
import useInView from "../../hooks/useInView";
import { STATUS_COLORS } from "./helpers";
import "./manager.css";

const statusColors = STATUS_COLORS;

/* ------------------------------------------------------------------ */
/* Monthly status bar chart (unchanged logic)                          */
/* ------------------------------------------------------------------ */
function StatusChart({ data }) {
  const [active, setActive] = useState(null);
  const [ref, seen] = useInView(0.12);
  const max = Math.max(1, ...data.map((d) => Math.max(d.enrolled, d.rejected, d.blocked)));
  const W = 720, H = 270, left = 46, right = 14, bottom = 43, top = 18;
  const plotH = H - top - bottom;
  const groupW = (W - left - right) / Math.max(data.length, 1);
  const barW = Math.min(22, groupW / 5);
  const gap = 5;

  return (
    <div ref={ref} className="md-chart-wrap pf-chart">
      <svg
        className={`md-chart ${seen ? "visible" : ""}`}
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={data
          .map((d) => `${d.domain}: enrolled ${d.enrolled}, rejected ${d.rejected}, blocked ${d.blocked}`)
          .join("; ")}
      >
        {[0, 1, 2, 3].map((n) => (
          <g key={n}>
            <line x1={left} x2={W - right} y1={top + (n * plotH) / 3} y2={top + (n * plotH) / 3} className="md-grid-line" />
            <text x={left - 9} y={top + (n * plotH) / 3 + 4} textAnchor="end" className="md-axis">
              {Math.round(max * (1 - n / 3))}
            </text>
          </g>
        ))}
        {data.map((item, index) => {
          const groupLeft = left + index * groupW;
          const totalWidth = barW * 3 + gap * 2;
          const start = groupLeft + (groupW - totalWidth) / 2;
          return (
            <g
              key={item.domain}
              className={`md-bar-group ${active === index ? "active" : ""}`}
              tabIndex="0"
              role="button"
              aria-label={`${item.domain}: enrolled ${item.enrolled}, rejected ${item.rejected}, blocked ${item.blocked}`}
              onFocus={() => setActive(index)}
              onBlur={() => setActive(null)}
              onPointerEnter={() => setActive(index)}
              onPointerLeave={() => setActive(null)}
              onKeyDown={(e) => {
                if (["ArrowRight", "ArrowLeft"].includes(e.key)) {
                  e.preventDefault();
                  const nodes = [...e.currentTarget.parentElement.querySelectorAll(".md-bar-group")];
                  nodes[(index + (e.key === "ArrowRight" ? 1 : -1) + nodes.length) % nodes.length].focus();
                }
              }}
            >
              {["enrolled", "rejected", "blocked"].map((status, statusIndex) => {
                const val = item[status];
                const h = (val / max) * plotH;
                return (
                  <rect
                    key={status}
                    x={start + statusIndex * (barW + gap)}
                    y={H - bottom - h}
                    width={barW}
                    height={Math.max(h, 2)}
                    rx="3"
                    fill={statusColors[status]}
                    opacity={active === null || active === index ? 1 : 0.3}
                    className="md-bar"
                  >
                    <title>{`${item.domain}: ${status} ${val}`}</title>
                  </rect>
                );
              })}
              <text x={groupLeft + groupW / 2} y={H - 12} textAnchor="middle" className="md-domain-label">
                {item.domain.replace(" Development", "").replace("Artificial Intelligence", "AI")}
              </text>
            </g>
          );
        })}
      </svg>
      <div className="md-legend" aria-label="Chart legend">
        {Object.entries(statusColors).map(([name, color]) => (
          <span key={name}><i style={{ background: color }} />{name}</span>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Block / unblock confirmation (unchanged logic)                      */
/* ------------------------------------------------------------------ */
function ConfirmModal({ item, onCancel, onConfirm }) {
  const ref = useRef(null);

  useEffect(() => {
    if (!item) return undefined;
    const previous = document.activeElement;
    const node = ref.current;
    const elems = () => [...node.querySelectorAll("button:not([disabled])")];
    elems()[0]?.focus();

    const handle = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onCancel();
      }
      if (e.key === "Tab") {
        const all = elems();
        if (e.shiftKey && document.activeElement === all[0]) {
          e.preventDefault();
          all.at(-1).focus();
        } else if (!e.shiftKey && document.activeElement === all.at(-1)) {
          e.preventDefault();
          all[0].focus();
        }
      }
    };

    document.addEventListener("keydown", handle);
    return () => {
      document.removeEventListener("keydown", handle);
      previous?.focus?.();
    };
  }, [item, onCancel]);

  if (!item) return null;
  const blocking = item.status === "blocked";

  return (
    <div className="md-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onCancel()}>
      <section ref={ref} className="md-modal" role="dialog" aria-modal="true" aria-labelledby="md-modal-title">
        <button className="md-close" aria-label="Close confirmation" onClick={onCancel}>
          <FiX />
        </button>
        <h2 id="md-modal-title">
          {blocking ? "Block" : "Unblock"} {item.instructor.name}?
        </h2>
        <p>
          {blocking
            ? "The instructor will lose access on their next authenticated request."
            : "The instructor will be able to sign in again."}
        </p>
        <div className="md-modal-actions">
          <button className="md-secondary" onClick={onCancel}>Cancel</button>
          <button className={blocking ? "md-danger" : "md-primary"} onClick={onConfirm}>
            {blocking ? "Block instructor" : "Unblock instructor"}
          </button>
        </div>
      </section>
    </div>
  );
}

/* Rate bar: green >= 75, amber >= 50, red below */
function Rate({ value }) {
  if (value == null) return <span className="pf-dash">—</span>;
  const tone = value >= 75 ? "good" : value >= 50 ? "mid" : "low";
  return (
    <div className="pf-rate">
      <div className="pf-rate-bar">
        <i className={tone} style={{ width: `${Math.min(value, 100)}%` }} />
      </div>
      <b>{value}%</b>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */
export default function ManagerDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [month, setMonth] = useState("");
  const [chart, setChart] = useState({ months: [], domains: [] });
  const [instructors, setInstructors] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [feed, setFeed] = useState([]);
  const [domain, setDomain] = useState("All");
  const [confirm, setConfirm] = useState(null);
  const [toast, setToast] = useState("");
  const [loading, setLoading] = useState(true);

  const refresh = async () => {
    setLoading(true);
    try {
      await db.runChecks(user);
      const [monthly, people, notices, missed] = await Promise.all([
        db.getMonthlyStatus(user, month || undefined),
        db.listInstructors(user),
        db.listNotifications(user),
        db.getMissedDeadlineFeed(user, domain),
      ]);
      setChart(monthly);
      setInstructors(people);
      setNotifications(notices);
      setFeed(missed);
      if (!month) setMonth(monthly.selected);
    } catch (e) {
      setToast(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refresh();
  }, [user.id, month, domain]);

  /* Only active instructors belong in the teaching team summary. */
  const enrolled = useMemo(() => instructors.filter((i) => i.status === "active"), [instructors]);
  const unread = notifications.filter((n) => !n.read);

  const summary = useMemo(
    () => ({
      instructors: enrolled.length,
      active: enrolled.filter((i) => i.status === "active").length,
      students: chart.domains.reduce((n, d) => n + d.enrolled + d.rejected + d.blocked, 0),
      overdue: feed.length,
    }),
    [enrolled, chart, feed]
  );
  const overdueByDomain = useMemo(() => {
    const counts = new Map();
    feed.forEach((task) => {
      const name = task.domain || "Unassigned";
      counts.set(name, (counts.get(name) || 0) + 1);
    });
    return [...counts.entries()].map(([domainName, count]) => ({ domainName, count }));
  }, [feed]);

  const updateStatus = async () => {
    try {
      await db.setInstructorStatus(confirm.instructor.id, confirm.status, user);
      setConfirm(null);
      setToast("Instructor status updated");
      await refresh();
    } catch (e) {
      setToast(e.message);
    }
  };

  const mark = async (n) => {
    await db.markRead(n.id, user);
    setNotifications((all) => all.map((x) => (x.id === n.id ? { ...x, read: true } : x)));
  };

  const openInstructor = (id) => navigate(`/manager/instructors/${id}`);

  const links = [
    { id: "overview", label: "Overview", icon: FiHome },
    { id: "status", label: "Monthly status", icon: FiBarChart2 },
    { id: "instructors", label: "Instructors", icon: FiUsers },
    { id: "deadlines", label: "Missed deadlines", icon: FiAlertTriangle },
  ];

  return (
    <DashboardLayout
      links={links}
      title="Manager overview"
      subtitle="Monitor status and instructor performance across all five domains."
    >
      <main className="md-page" id="overview">
        {toast && (
          <div className="md-toast" role="status" aria-live="polite">
            {toast}
          </div>
        )}

        {/* KPI strip: one card, dividers between figures */}
        <section className="panel pf-card pf-kpis pf-kpis-top" aria-label="Summary">
          <div>
            <span>Instructors</span>
            <b>{summary.instructors}</b>
            <small>{summary.active} active</small>
          </div>
          <div>
            <span>Students in roster</span>
            <b>{summary.students}</b>
            <small>Across all domains</small>
          </div>
          <div>
            <span>Missed deadlines</span>
            <b className={summary.overdue ? "bad" : ""}>{summary.overdue}</b>
            <small>Not submitted in time</small>
          </div>
          <div>
            <span>Unread notices</span>
            <b>{unread.length}</b>
            <small>Instructor activity</small>
          </div>
        </section>

        <div className="md-grid pf-grid">
          {/* Monthly status */}
          <section className="panel md-panel md-wide pf-card" id="status">
            <header className="pf-head">
              <div>
                <h2>Monthly student status</h2>
                <p>Status as recorded in the history log.</p>
              </div>
              <label className="pf-field">
                <span>Month</span>
                <select aria-label="Choose report month" value={month} onChange={(e) => setMonth(e.target.value)}>
                  {chart.months.map((m) => (
                    <option key={m} value={m}>
                      {new Date(`${m}-01T12:00:00`).toLocaleDateString(undefined, { month: "long", year: "numeric" })}
                    </option>
                  ))}
                </select>
              </label>
            </header>

            <div className="pf-body">{loading ? <div className="md-skeleton" /> : <StatusChart data={chart.domains} />}</div>

            <div className="pf-table-wrap">
              <table className="pf-table">
                <thead>
                  <tr>
                    <th>Domain</th>
                    <th className="num">Enrolled</th>
                    <th className="num">Rejected</th>
                    <th className="num">Blocked</th>
                    <th className="num">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {chart.domains.map((row) => (
                    <tr key={row.domain}>
                      <td><b className="pf-strong">{row.domain}</b></td>
                      <td className="num">{row.enrolled}</td>
                      <td className="num">{row.rejected}</td>
                      <td className="num">{row.blocked}</td>
                      <td className="num"><b>{row.enrolled + row.rejected + row.blocked}</b></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Instructors directory */}
          <section className="panel md-panel md-wide pf-card" id="instructors">
            <header className="pf-head">
              <div>
                <h2>Instructors</h2>
                <p>
                  {enrolled.length} enrolled. Select an instructor to review performance and students.
                </p>
              </div>
              <button type="button" className="pf-btn" onClick={() => navigate("/manager/applications")}>
                Review applications
              </button>
            </header>

            {loading ? (
              <div className="pf-body"><div className="md-skeleton" /></div>
            ) : enrolled.length === 0 ? (
              <div className="pf-empty-block">
                <FiUsers />
                <b>No enrolled instructors yet</b>
                <span>Approve an application and the instructor will appear here.</span>
                <button type="button" className="pf-btn" onClick={() => navigate("/manager/applications")}>
                  Review applications
                </button>
              </div>
            ) : (
              <div className="pf-table-wrap">
                <table className="pf-table">
                  <thead>
                    <tr>
                      <th>Instructor</th>
                      <th className="num">Students</th>
                      <th>Enrolment rate</th>
                      <th>On-time rate</th>
                      <th className="num">Avg. response</th>
                      <th>Status</th>
                      <th aria-label="Actions" />
                    </tr>
                  </thead>
                  <tbody>
                    {enrolled.map((i) => (
                      <tr
                        key={i.id}
                        tabIndex={0}
                        className="pf-row"
                        onClick={() => openInstructor(i.id)}
                        onKeyDown={(e) => e.key === "Enter" && openInstructor(i.id)}
                      >
                        <td>
                          <div className="pf-person">
                            <Avatar name={i.name} size="md" />
                            <span>
                              <b>{i.name}</b>
                              <small>{i.domain || "No domain assigned"}</small>
                            </span>
                          </div>
                        </td>
                        <td className="num"><b>{i.studentsCount ?? 0}</b></td>
                        <td><Rate value={i.enrollmentRate} /></td>
                        <td><Rate value={i.onTimeRate} /></td>
                        <td className="num">{i.avgResponseHours ? `${i.avgResponseHours}h` : "—"}</td>
                        <td>
                          <span className={`pf-status ${i.status}`}>{i.status}</span>
                        </td>
                        <td className="end">
                          <button
                            type="button"
                            className={`pf-link ${i.status === "active" ? "danger" : ""}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              setConfirm({ instructor: i, status: i.status === "active" ? "blocked" : "active" });
                            }}
                          >
                            {i.status === "active" ? "Block" : "Unblock"}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Notifications */}
          <section className="panel md-panel pf-card" id="activity">
            <header className="pf-head">
              <div>
                <h2>Notifications</h2>
                <p>{unread.length} unread</p>
              </div>
              <button
                type="button"
                className="pf-btn"
                onClick={async () => {
                  await db.markAllRead(user);
                  setNotifications((all) => all.map((n) => ({ ...n, read: true })));
                }}
              >
                Mark all read
              </button>
            </header>

            {notifications.length === 0 ? (
              <p className="pf-empty">No instructor notices at this time.</p>
            ) : (
              <ul className="pf-list">
                {notifications.map((n) => {
                  const target = n.instructorId || instructors.find((i) => i.domain === n.domain)?.id;
                  return (
                    <li key={n.id}>
                      <button
                        type="button"
                        className={`pf-notice ${n.read ? "read" : ""}`}
                        onClick={async () => {
                          await mark(n);
                          if (target) openInstructor(target);
                        }}
                      >
                        <i className={`pf-dot ${n.kind || ""}`} aria-hidden="true" />
                        <span>
                          <b>{n.title}</b>
                          <small>{n.body}</small>
                        </span>
                        <time>{new Date(n.createdAt).toLocaleDateString()}</time>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* Missed deadlines */}
          <section className="panel md-panel pf-card" id="deadlines">
            <header className="pf-head">
              <div>
                <h2>Missed deadlines</h2>
                <p>{feed.length} overdue across domains</p>
              </div>
              <label className="pf-field">
                <span>Domain</span>
                <select
                  aria-label="Filter missed deadlines by domain"
                  value={domain}
                  onChange={(e) => setDomain(e.target.value)}
                >
                  <option>All</option>
                  {DOMAINS.map((d) => (
                    <option key={d}>{d}</option>
                  ))}
                </select>
              </label>
            </header>

            {feed.length === 0 ? (
              <div className="pf-empty-block">
                <FiAlertTriangle />
                <b>No missed deadlines</b>
                <span>Tasks appear here after their deadline passes without submission.</span>
              </div>
            ) : (
              <ul className="pf-list pf-scroll">
                {overdueByDomain.map((row) => (
                  <li key={row.domainName} className="pf-deadline">
                    <span className="pf-status blocked">Overdue</span>
                    <div><b>{row.count} overdue {row.count === 1 ? "task" : "tasks"}</b><small>{row.domainName}</small></div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <ConfirmModal item={confirm} onCancel={() => setConfirm(null)} onConfirm={updateStatus} />
      </main>
    </DashboardLayout>
  );
}
