import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  FiActivity,
  FiAlertTriangle,
  FiArrowUpRight,
  FiBell,
  FiBookOpen,
  FiGrid,
  FiUserCheck,
  FiUsers,
} from "react-icons/fi";
import { useManager } from "./ManagerData";
import InstructorDirectory from "./InstructorDirectory";
import managerRobot from "../../assets/WhatsApp Image 2026-11-26 at 3.32.21 PM.png";
import "./Overview.css";

const COLORS = ["#168cf0", "#a34df0", "#11bd94", "#ffb52e", "#f16b82"];
const fmt = (value) => new Intl.NumberFormat().format(value || 0);

const relativeTime = (value) => {
  if (!value) return "";
  const time = new Date(value).getTime();
  if (Number.isNaN(time)) return "";
  const days = Math.max(0, Math.floor((Date.now() - time) / 86400000));
  if (days === 0) return "Today";
  if (days === 1) return "1d ago";
  if (days < 30) return `${days}d ago`;
  return new Date(time).toLocaleDateString(undefined, { month: "short", day: "numeric" });
};

const linePath = (points) => {
  if (points.length < 2) return points.length ? `M${points[0].x},${points[0].y}` : "";
  let path = `M${points[0].x},${points[0].y}`;
  for (let index = 0; index < points.length - 1; index += 1) {
    const previous = points[index - 1] || points[index];
    const current = points[index];
    const next = points[index + 1];
    const following = points[index + 2] || next;
    path += ` C${current.x + (next.x - previous.x) / 6},${current.y + (next.y - previous.y) / 6} ${next.x - (following.x - current.x) / 6},${next.y - (following.y - current.y) / 6} ${next.x},${next.y}`;
  }
  return path;
};

function Donut({ rows, total, selectedDomain }) {
  let cursor = 0;
  const segments = rows.map((row, index) => {
    const amount = Number(row.enrolled || 0);
    const part = total ? (amount / total) * 100 : 0;
    const segment = { ...row, amount, part, start: cursor, color: COLORS[index % COLORS.length] };
    cursor += part;
    return segment;
  });
  const background = total > 0 && segments.length
    ? `conic-gradient(${segments.map((segment) => `${segment.color} ${segment.start}% ${segment.start + segment.part}%`).join(", ")})`
    : "conic-gradient(#dbe6f3 0 100%)";
  const selected = segments.find((segment) => segment.domain === selectedDomain);
  return <div className="mo-donut" style={{ "--donut": background }}><div><b>{fmt(selected ? selected.amount : total)}</b><span>{selected ? selected.domain : "Enrolled"}</span></div></div>;
}

function Metric({ icon, color, value, label, note }) {
  return (
    <div className="mo-metric">
      <span className={`mo-metric-icon ${color}`}>{icon}</span>
      <div>
        <b>{fmt(typeof value === "number" ? value : Number.isFinite(Number(value)) ? Number(value) : value)}</b>
        <span>{label}</span>
        <small>{note}</small>
      </div>
    </div>
  );
}

function StatusDomainGraph({ rows, selectedDomain, onSelect }) {
  const max = Math.max(1, ...rows.map((row) => Number(row.enrolled || 0) + Number(row.rejected || 0) + Number(row.blocked || 0)));
  const series = [
    { key: "enrolled", label: "Enrolled", color: "#168ff5" },
    { key: "other", label: "Rejected + blocked", color: "#a34df0" },
  ];
  const points = series.map((item) => ({
    ...item,
    values: rows.map((row) => item.key === "enrolled" ? Number(row.enrolled || 0) : Number(row.rejected || 0) + Number(row.blocked || 0)),
  }));
  const W = 600, H = 216, left = 36, right = 24, top = 18, bottom = 36;
  const x = (index) => rows.length === 1 ? left + (W - left - right) / 2 : left + index * (W - left - right) / (rows.length - 1);
  const y = (value) => top + H - top - bottom - (value / max) * (H - top - bottom);
  return <div className="mo-status-line-wrap">
    <div className="mo-status-line-legend">{points.map((item) => <span key={item.key}><i style={{ background: item.color }} />{item.label}</span>)}<small>{selectedDomain || "Click a domain to filter"}</small></div>
    <svg className="mo-status-line-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Current enrolled and rejected or blocked student counts by domain.">
      {[max, Math.ceil(max / 2), 0].map((value, index) => <g key={`${value}-${index}`}><line x1={left} x2={W - right} y1={y(value)} y2={y(value)} className="mo-status-gridline"/><text x={left - 8} y={y(value) + 4} textAnchor="end" className="mo-status-axis">{fmt(value)}</text></g>)}
      {points.map((item) => {
        const coords = item.values.map((value, index) => ({ x: x(index), y: y(value) }));
        return <g key={item.key}><path d={linePath(coords)} className="mo-status-line" stroke={item.color}/>{coords.map((point, index) => <circle key={`${item.key}-${index}`} cx={point.x} cy={point.y} r="4" fill={item.color}><title>{`${rows[index].domain}: ${item.values[index]} ${item.label.toLowerCase()}`}</title></circle>)}</g>;
      })}
      {rows.map((row, index) => <g key={row.domain} className={`mo-status-domain ${selectedDomain === row.domain ? "selected" : ""}`} role="button" tabIndex="0" aria-pressed={selectedDomain === row.domain} aria-label={`${row.domain}: ${row.enrolled || 0} enrolled, ${row.rejected || 0} rejected, ${row.blocked || 0} blocked`} onClick={() => onSelect((current) => current === row.domain ? null : row.domain)} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); onSelect((current) => current === row.domain ? null : row.domain); } }}><rect x={x(index) - 30} y={top} width="60" height={H - top - bottom} fill="transparent"/><text x={x(index)} y={H - 8} textAnchor="middle" className="mo-status-domain-label">{row.domain}</text></g>)}
    </svg>
  </div>;
}

export default function Overview() {
  const nav = useNavigate();
  const { user, loading, dashboard, instructors, months, byMonth, notifications, missed, markRead } =
    useManager();
  const [selectedDomain, setSelectedDomain] = useState(null);
  const [trendRange, setTrendRange] = useState(6);
  const [chartView, setChartView] = useState("auto");
  const [showApplications, setShowApplications] = useState(true);

  const activeInstructors = instructors.filter((item) => item.status === "active").length;
  const pendingInstructors = instructors.filter((item) => item.status === "pending").length;

  const totals = useMemo(() => ({
    enrolled: Number(dashboard?.students?.unblocked || 0),
    rejected: Number(dashboard?.students?.rejected || 0),
    blocked: Number(dashboard?.students?.blocked || 0),
    pending: Number(dashboard?.students?.pending || 0),
  }), [dashboard]);
  const totalApplicants = Number(dashboard?.students?.total || 0);

  const enrolled = Number(dashboard?.students?.unblocked ?? totals.enrolled);
  const rows = byMonth[months.at(-1)] || [];
  const trendRows = useMemo(() => {
    if (rows.length) return rows;
    return [];
  }, [rows]);

  const enrolledTotal =
    trendRows.reduce((sum, row) => sum + Number(row.enrolled || 0), 0) || enrolled;
  const domainCount = Number(dashboard?.activeDomains ?? trendRows.length ?? 0);
  const pendingStudents = Number(dashboard?.students?.pending ?? totals.pending);
  const selectedRow = trendRows.find((row) => row.domain === selectedDomain);

  // Build monthly application and enrollment rows from the dashboard aggregates.
  const trend = useMemo(() => {
    const now = new Date();
    const periodCount = trendRange === 12 ? 12 : trendRange;
    const monthsList = Array.from({ length: periodCount }, (_, idx) => {
      const d = new Date(now.getFullYear(), now.getMonth() - (periodCount - 1 - idx), 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      return {
        key,
        label: d.toLocaleDateString(undefined, { month: "short" }),
        date: d,
      };
    });

    const values = monthsList.map(({ key, label, date }) => {
      const fallback = (dashboard?.monthlyEnrollments || []).find((m) => m.month === key);

      return {
        label,
        enrolled: Number(fallback?.enrolled || 0),
        applied: Number(fallback?.applied || 0),
      };
    });

    const max = Math.max(1, ...values.map((point) => Math.max(point.enrolled, showApplications ? point.applied : 0)));
    const W = 600, left = 36, right = 24, plotW = W - left - right;
    const plot = (key) => values.map((point, index) => ({
      x: left + (index * plotW) / Math.max(1, values.length - 1),
      y: 168 - (point[key] / max) * 130,
      value: point[key],
      label: point.label,
    }));
    const activeMonths = values.filter((p) => p.applied > 0 || p.enrolled > 0).length;
    return {
      values,
      max,
      enrolledPts: plot("enrolled"),
      appliedPts: plot("applied"),
      hasTrend: activeMonths >= 2,
      hasSpark: activeMonths >= 2,
    };
  }, [dashboard, trendRange, showApplications]);

  const showMonthlyTrend =
    chartView === "monthly" || (chartView === "auto" && trend.hasTrend);

  // Show activity categories only; the manager overview stays aggregate.
  const recent = useMemo(() => {
    const dbActivity = Array.isArray(dashboard?.recentActivity) ? dashboard.recentActivity : [];
    const summarize = (item) => {
      const kind = item.kind || "activity";
      const title = kind === "message" ? "Instructor message" : kind.includes("application") ? "Application update" : kind.includes("task") || kind.includes("progress") ? "Progress update" : "Manager activity";
      return { id: item.id, kind, title, body: item.domain || "Organization activity", createdAt: item.createdAt, read: Boolean(item.read), chatFromId: item.chatFromId };
    };
    const merged = [...dbActivity.map(summarize), ...notifications.map(summarize)];
    const seen = new Set();
    return merged
      .filter((item) => {
        const key = item.id || `${item.title}-${item.createdAt}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
      .slice(0, 5);
  }, [dashboard?.recentActivity, notifications]);

  const filteredMissed = useMemo(() => {
    const scoped = selectedDomain ? missed.filter((item) => item.domain === selectedDomain) : missed;
    const totalsByDomain = new Map();
    scoped.forEach((item) => {
      const name = item.domain || "Unassigned";
      totalsByDomain.set(name, (totalsByDomain.get(name) || 0) + 1);
    });
    return [...totalsByDomain.entries()].map(([name, count]) => ({ name, count }));
  }, [missed, selectedDomain]);

  const taskSummary = dashboard?.taskSummary;
  const activeRate = totalApplicants ? Math.round((totals.enrolled / totalApplicants) * 100) : 0;

  const openActivity = async (item) => {
    try {
      if (item.id && !String(item.id).startsWith("upd-") && !String(item.id).startsWith("app-") && !item.read) {
        await markRead(item);
      }
    } catch {
      /* Keep navigation available if read-state sync fails. */
    }
    if (item.kind === "message") nav("/manager/messages", { state: { instructorId: item.chatFromId } });
    else if (item.kind.includes("application")) nav("/manager/applications");
    else nav("/manager/reports");
  };

  return (
    <div className="mo-dashboard mo-overview-layout">
      <div className="mo-overview-main">
      {user?.preview && (
        <p className="mo-preview-note" role="status">
          Preview mode: this dashboard uses local sample data, not live database records.
          Sign in with a manager account to view current data.
        </p>
      )}
      <section className="mo-top-grid">
        <article className="mo-hero-card">
          <img src={managerRobot} alt="AI robot reviewing a tablet" />
          <div className="mo-hero-copy">
            <span>INSTITUTION OVERVIEW</span>
            <strong>{fmt(enrolled)}</strong>
            <b>Enrolled students</b>
            <p>
              Across {fmt(domainCount)} active domains Â· {fmt(totalApplicants)} total applicants
            </p>
            <div className="mo-hero-actions">
              <button type="button" onClick={() => nav("/manager/reports")}>
                View reports <FiArrowUpRight />
              </button>
              {pendingInstructors > 0 && (
                <button
                  type="button"
                  className="mo-hero-ghost"
                  onClick={() => nav("/manager/applications")}
                >
                  {fmt(pendingInstructors)} instructor pending
                </button>
              )}
            </div>
          </div>
        </article>

        <article className="mo-panel mo-metrics">
          <div className="mo-panel-heading">
            <div>
              <span className="mo-eyebrow">AT A GLANCE</span>
              <h3>Key metrics</h3>
            </div>
            <FiActivity />
          </div>
          <div className="mo-metric-grid">
            <Metric
              icon={<FiUsers />}
              color="blue"
              value={totalApplicants}
              label="Students"
              note={`${fmt(totals.enrolled)} enrolled Â· ${fmt(totals.blocked)} blocked`}
            />
            <Metric
              icon={<FiUserCheck />}
              color="violet"
              value={activeInstructors}
              label="Instructors"
              note={`${fmt(pendingInstructors)} applications pending`}
            />
            <Metric
              icon={<FiGrid />}
              color="green"
              value={domainCount}
              label="Domains"
              note="Active learning tracks"
            />
            <Metric
              icon={<FiBookOpen />}
              color="amber"
              value={pendingStudents}
              label="Pending students"
              note={missed.length ? `${fmt(missed.length)} overdue tasks` : "Awaiting a decision"}
            />
          </div>
        </article>
      </section>

      <section className="mo-middle-grid">
        <article className="mo-panel mo-trends">
          <div className="mo-panel-heading">
            <div>
              <span className="mo-eyebrow">
                {showMonthlyTrend ? "APPLICATIONS & ENROLLMENTS" : "CURRENT STUDENT RECORDS"}
              </span>
              <h3>{showMonthlyTrend ? "Enrollment trends" : "Student status by domain"}</h3>
            </div>
            <div className="mo-chart-controls">
              <div className="mo-view-switch" role="group" aria-label="Chart view">
                <button
                  type="button"
                  className={showMonthlyTrend ? "active" : ""}
                  onClick={() => setChartView("monthly")}
                >
                  Trends
                </button>
                <button
                  type="button"
                  className={!showMonthlyTrend ? "active" : ""}
                  onClick={() => setChartView("domain")}
                >
                  Domains
                </button>
              </div>
              {showMonthlyTrend && (
                <div className="mo-trend-range" aria-label="Chart date range">
                  {[
                    [12, "1Y"],
                    [6, "6M"],
                    [3, "3M"],
                  ].map(([monthsCount, label]) => (
                    <button
                      type="button"
                      className={trendRange === monthsCount ? "active" : ""}
                      key={label}
                      aria-pressed={trendRange === monthsCount}
                      onClick={() => setTrendRange(monthsCount)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {loading ? (
            <div className="mo-empty">Loading student recordsâ€¦</div>
          ) : showMonthlyTrend ? (
            <>
              <div className="mo-trend-legend">
                <button type="button" className="current"><i /> Enrolled</button>
                <button type="button" className={showApplications ? "previous" : "previous muted"} aria-pressed={showApplications} onClick={() => setShowApplications((value) => !value)}><i /> Applications</button>
                <small>{selectedRow ? `${selectedRow.domain} · ${fmt(selectedRow.enrolled)} enrolled` : "Records by application month"}</small>
              </div>
              <svg className="mo-trend-chart" viewBox="0 0 600 212" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Monthly student applications and enrollments">
                <defs>
                  <linearGradient id="mo-current-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#168ff5" stopOpacity=".32"/><stop offset="1" stopColor="#168ff5" stopOpacity=".02"/></linearGradient>
                  <linearGradient id="mo-previous-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#a34df0" stopOpacity=".24"/><stop offset="1" stopColor="#a34df0" stopOpacity=".01"/></linearGradient>
                </defs>
                {[0, 1, 2, 3].map((step) => <g key={step}><line x1="36" x2="576" y1={38 + step * 43} y2={38 + step * 43} className="mo-trend-grid"/><text x="6" y={42 + step * 43} className="mo-trend-axis">{fmt(Math.round((trend.max * (3 - step)) / 3))}</text></g>)}
                {showApplications && <><path d={`${linePath(trend.appliedPts)} L ${trend.appliedPts.at(-1)?.x || 36},168 L 36,168 Z`} fill="url(#mo-previous-fill)"/><path d={linePath(trend.appliedPts)} className="mo-trend-line previous"/></>}
                <path d={`${linePath(trend.enrolledPts)} L ${trend.enrolledPts.at(-1)?.x || 36},168 L 36,168 Z`} fill="url(#mo-current-fill)"/><path d={linePath(trend.enrolledPts)} className="mo-trend-line current"/>
                {trend.enrolledPts.map((point, index) => <g key={`cur-${point.label}-${index}`}><circle cx={point.x} cy={point.y} r="4" className="mo-trend-point current"><title>{`${point.label}: ${point.value} enrolled`}</title></circle><text x={point.x} y="196" textAnchor="middle" className="mo-trend-month">{point.label}</text></g>)}
                {showApplications && trend.appliedPts.map((point, index) => <circle key={`app-${point.label}-${index}`} cx={point.x} cy={point.y} r="3.5" className="mo-trend-point previous"><title>{`${point.label}: ${point.value} total applications`}</title></circle>)}
              </svg>
            </>
          ) : trendRows.length ? (
            <StatusDomainGraph rows={trendRows} selectedDomain={selectedDomain} onSelect={setSelectedDomain} />
          ) : (
            <div className="mo-empty">No student records are available to graph yet.</div>
          )}
        </article>

        <article className="mo-panel mo-departments">
          <div className="mo-panel-heading">
            <div>
              <span className="mo-eyebrow">DISTRIBUTION</span>
              <h3>By domain</h3>
            </div>
            <button type="button" className="mo-text-link" onClick={() => nav("/manager/reports")}>
              View reports <FiArrowUpRight />
            </button>
          </div>
          <div className="mo-donut-row">
            <Donut rows={trendRows} total={enrolledTotal} selectedDomain={selectedDomain} />
            <div className="mo-domain-legend">
              {trendRows.slice(0, 5).map((row, index) => (
                <button type="button" className={selectedDomain === row.domain ? "selected" : ""} aria-pressed={selectedDomain === row.domain} key={row.domain} title={`${fmt(row.enrolled || 0)} enrolled`} onClick={() => setSelectedDomain((current) => current === row.domain ? null : row.domain)}>
                  <i style={{ "--domain-color": COLORS[index % COLORS.length] }} /><span>{row.domain}</span>
                  <b>{enrolledTotal ? `${Math.round((Number(row.enrolled || 0) / enrolledTotal) * 100)}%` : "0%"}</b>
                </button>
              ))}
            </div>
          </div>
        </article>
      </section>

      <section className="mo-bottom-grid">
        <article className="mo-health">
          <div className="mo-health-top">
            <FiActivity />
            <b>Enrollment &amp; task pulse</b>
          </div>
          <strong>{fmt(totals.enrolled)}</strong>
          <span>
            enrolled ({activeRate}% of {fmt(totalApplicants)} applicants)
          </span>
          <div className="mo-health-track">
            <i style={{ width: `${activeRate}%` }} />
          </div>
          <small>
            {taskSummary
              ? `${fmt(taskSummary.totalTasks)} project tasks Â· ${fmt(taskSummary.overdueTasks)} overdue Â· ${fmt(taskSummary.updatesThisWeek)} updates this week`
              : `${activeRate}% enrollment rate across domains`}
          </small>
                              {trend.hasSpark && (
            <svg className="mo-health-spark" viewBox="0 0 220 64" aria-hidden="true">
              <defs><linearGradient id="mo-health-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#28e4ad" stopOpacity=".38"/><stop offset="1" stopColor="#28e4ad" stopOpacity="0"/></linearGradient></defs>
              <path d={`${linePath(trend.appliedPts.map((point, index) => ({ x: 4 + (index * 212) / Math.max(1, trend.appliedPts.length - 1), y: 56 - (point.value / Math.max(1, trend.max)) * 46 })))} L 216,62 L 4,62 Z`} fill="url(#mo-health-fill)" />
              <path d={linePath(trend.appliedPts.map((point, index) => ({ x: 4 + (index * 212) / Math.max(1, trend.appliedPts.length - 1), y: 56 - (point.value / Math.max(1, trend.max)) * 46 })))} fill="none" stroke="#28e4ad" strokeWidth="2.5" strokeLinecap="round" />
            </svg>
          )}
        </article>

        <article className="mo-panel">
          <div className="mo-panel-heading">
            <div>
              <span className="mo-eyebrow">LATEST UPDATES</span>
              <h3>Recent activity</h3>
            </div>
            <FiBell />
          </div>
          <div className="mo-activity-list">
            {recent.length ? (
              recent.map((item, index) => (
                <button
                  type="button"
                  className={`mo-activity ${item.read ? "read" : "unread"}`}
                  key={item.id || index}
                  onClick={() => openActivity(item)}
                >
                  <i style={{ "--activity-color": COLORS[index % COLORS.length] }} />
                  <span>
                    <b>{item.title || item.body || "Update"}</b>
                    <small>
                      {[item.body, relativeTime(item.createdAt)].filter(Boolean).join(" Â· ")}
                    </small>
                  </span>
                  <FiArrowUpRight className="mo-activity-arrow" />
                </button>
              ))
            ) : (
              <p className="mo-muted">No recent activity to show.</p>
            )}
          </div>
        </article>

        <article className="mo-panel">
          <div className="mo-panel-heading">
            <div>
              <span className="mo-eyebrow">NEEDS ATTENTION</span>
              <h3>Overdue tasks</h3>
            </div>
            <button type="button" className="mo-text-link" onClick={() => nav("/manager/reports")}>
              View all <FiArrowUpRight />
            </button>
          </div>
          <div className="mo-notice-list">
            {filteredMissed.length ? (
              filteredMissed.map((item, index) => (
                <div className="mo-notice" key={item.name} style={{ "--notice-color": COLORS[(index + 3) % COLORS.length] }}>
                  <i>
                    <FiAlertTriangle />
                  </i>
                  <span>
                    <b>{item.count} overdue {item.count === 1 ? "task" : "tasks"}</b>
                    <small>{item.name}</small>
                  </span>
                  <em>Overdue</em>
                </div>
              ))
            ) : (
              <p className="mo-muted">No missed deadlines right now.</p>
            )}
          </div>
        </article>
      </section>
      </div>
      <InstructorDirectory />
    </div>
  );
}
