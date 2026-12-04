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

const shortDomain = (name = "") =>
  name
    .replace("Artificial Intelligence", "AI")
    .replace(" Development", " Dev")
    .replace("Cyber Security", "Cyber Sec");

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
  const segments = useMemo(() => {
    let cursor = 0;
    return rows.map((row, index) => {
      const amount = Number(row.enrolled || 0);
      const part = total ? (amount / total) * 100 : 0;
      const segment = { ...row, amount, part, start: cursor, color: COLORS[index % COLORS.length] };
      cursor += part;
      return segment;
    });
  }, [rows, total]);

  const background =
    total > 0 && segments.length
      ? `conic-gradient(${segments.map((s) => `${s.color} ${s.start}% ${s.start + s.part}%`).join(", ")})`
      : "conic-gradient(#dbe6f3 0 100%)";
  const selected = segments.find((segment) => segment.domain === selectedDomain);

  return (
    <div className="mo-donut" style={{ "--donut": background }}>
      <div>
        <b>{fmt(selected ? selected.amount : total)}</b>
        <span>{selected ? shortDomain(selected.domain) : "Enrolled"}</span>
      </div>
    </div>
  );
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
  const W = 600;
  const H = 216;
  const left = 36;
  const right = 24;
  const top = 18;
  const bottom = 36;
  const plotWidth = W - left - right;
  const plotHeight = H - top - bottom;

  const series = [
    {
      key: "enrolled",
      label: "Enrolled",
      color: "#168ff5",
      fill: "mo-domain-enrolled-fill",
      values: rows.map((row) => Number(row.enrolled || 0)),
    },
    {
      key: "other",
      label: "Rejected + blocked",
      color: "#a34df0",
      fill: "mo-domain-other-fill",
      values: rows.map((row) => Number(row.rejected || 0) + Number(row.blocked || 0)),
    },
  ];
  const max = Math.max(1, ...series.flatMap((item) => item.values));
  const xFor = (index) =>
    rows.length === 1 ? left + plotWidth / 2 : left + (index * plotWidth) / (rows.length - 1);
  const yFor = (value) => top + plotHeight - (Number(value || 0) / max) * plotHeight;

  const plotted = series.map((item) => ({
    ...item,
    points: rows.map((row, index) => ({
      x: xFor(index),
      y: yFor(item.values[index]),
      value: item.values[index],
      domain: row.domain,
    })),
  }));
  const ticks = [...new Set([max, Math.ceil(max / 2), 0])];
  const area = (points) =>
    `${linePath(points)} L ${points.at(-1)?.x || left},${top + plotHeight} L ${points[0]?.x || left},${top + plotHeight} Z`;

  return (
    <div className="mo-status-line-wrap">
      <div className="mo-status-line-legend">
        {plotted.map((item) => (
          <span key={item.key}>
            <i style={{ background: item.color }} />
            {item.label}
          </span>
        ))}
        <small>{selectedDomain || "Click a domain to filter"}</small>
      </div>
      <svg
        className="mo-status-line-chart"
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label="Current enrolled and rejected or blocked student counts by domain."
      >
        <defs>
          <linearGradient id="mo-domain-enrolled-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#168ff5" stopOpacity=".28" />
            <stop offset="1" stopColor="#168ff5" stopOpacity=".02" />
          </linearGradient>
          <linearGradient id="mo-domain-other-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#a34df0" stopOpacity=".22" />
            <stop offset="1" stopColor="#a34df0" stopOpacity=".01" />
          </linearGradient>
        </defs>
        {ticks.map((value, index) => {
          const y = yFor(value);
          return (
            <g key={`${value}-${index}`}>
              <line x1={left} x2={W - right} y1={y} y2={y} className="mo-status-gridline" />
              <text x={left - 8} y={y + 4} textAnchor="end" className="mo-status-axis">
                {fmt(value)}
              </text>
            </g>
          );
        })}
        {rows.map((row, index) =>
          selectedDomain === row.domain ? (
            <rect
              key={`selected-${row.domain}`}
              x={xFor(index) - Math.min(44, plotWidth / Math.max(rows.length, 1) / 2)}
              y={top}
              width={Math.min(88, plotWidth / Math.max(rows.length, 1))}
              height={plotHeight + bottom - 8}
              rx="10"
              className="mo-status-selected"
            />
          ) : null
        )}
        {plotted.map((item) => (
          <g key={item.key}>
            <path d={area(item.points)} fill={`url(#${item.fill})`} />
            <path
              d={linePath(item.points)}
              fill="none"
              stroke={item.color}
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="mo-status-line"
            />
            {item.points.map((point) => (
              <circle
                key={`${item.key}-${point.domain}`}
                cx={point.x}
                cy={point.y}
                r={selectedDomain === point.domain ? 5.5 : 4}
                fill={item.color}
                stroke="#fff"
                strokeWidth="2"
              >
                <title>{`${point.domain}: ${fmt(point.value)} ${item.label.toLowerCase()}`}</title>
              </circle>
            ))}
          </g>
        ))}
        {rows.map((row, index) => (
          <g
            key={row.domain}
            className={`mo-status-domain ${selectedDomain === row.domain ? "selected" : ""}`}
            role="button"
            tabIndex="0"
            aria-pressed={selectedDomain === row.domain}
            aria-label={`${row.domain}: ${row.enrolled || 0} enrolled, ${row.rejected || 0} rejected, ${row.blocked || 0} blocked`}
            onClick={() => onSelect((current) => (current === row.domain ? null : row.domain))}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                onSelect((current) => (current === row.domain ? null : row.domain));
              }
            }}
          >
            <rect
              x={xFor(index) - Math.min(44, plotWidth / Math.max(rows.length, 1) / 2)}
              y={top}
              width={Math.min(88, plotWidth / Math.max(rows.length, 1))}
              height={plotHeight + bottom - 8}
              fill="transparent"
            />
            <text x={xFor(index)} y={H - 10} textAnchor="middle" className="mo-status-domain-label">
              {shortDomain(row.domain)}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}

export default function Overview() {
  const nav = useNavigate();
  const { user, loading, dashboard, instructors, students, months, byMonth, notifications, missed, markRead } =
    useManager();
  const [selectedDomain, setSelectedDomain] = useState(null);
  const [trendRange, setTrendRange] = useState(6);
  const [chartView, setChartView] = useState("auto");
  const [showApplications, setShowApplications] = useState(true);

  const activeInstructors = instructors.filter((item) => item.status === "active").length;
  const pendingInstructors = instructors.filter((item) => item.status === "pending").length;

  const totals = useMemo(
    () =>
      students.reduce(
        (all, student) => {
          const status = student.status === "selected" ? "enrolled" : student.status;
          if (status in all) all[status] += 1;
          return all;
        },
        { enrolled: 0, rejected: 0, blocked: 0, pending: 0 }
      ),
    [students]
  );

  const enrolled = Number(dashboard?.students?.unblocked ?? totals.enrolled);
  const rows = byMonth[months.at(-1)] || [];
  const trendRows = useMemo(() => {
    if (rows.length) return rows;
    return Object.entries(
      students.reduce((all, student) => {
        const key = student.domain || "Unassigned";
        all[key] ||= { domain: key, enrolled: 0, rejected: 0, blocked: 0 };
        const status = student.status === "selected" ? "enrolled" : student.status;
        if (status in all[key]) all[key][status] += 1;
        return all;
      }, {})
    ).map(([, value]) => value);
  }, [rows, students]);

  const enrolledTotal =
    trendRows.reduce((sum, row) => sum + Number(row.enrolled || 0), 0) || enrolled;
  const domainCount = Number(dashboard?.activeDomains ?? trendRows.length ?? 0);
  const pendingStudents = Number(dashboard?.students?.pending ?? totals.pending);
  const selectedRow = trendRows.find((row) => row.domain === selectedDomain);

  // Build real monthly series from student applications (filtered by domain if selected).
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
      const matching = students.filter((s) => {
        if (!s.requestedAt || (selectedDomain && s.domain !== selectedDomain)) return false;
        const applied = new Date(s.requestedAt);
        return (
          !Number.isNaN(applied.getTime()) &&
          applied.getFullYear() === date.getFullYear() &&
          applied.getMonth() === date.getMonth()
        );
      });
      const fallback = !selectedDomain
        ? (dashboard?.monthlyEnrollments || []).find((m) => m.month === key)
        : null;

      return {
        label,
        enrolled: matching.length
          ? matching.filter((s) => ["enrolled", "selected"].includes(s.status)).length
          : Number(fallback?.enrolled || 0),
        applied: matching.length ? matching.length : Number(fallback?.applied || 0),
      };
    });

    const max = Math.max(
      1,
      ...values.map((p) => Math.max(p.enrolled, showApplications ? p.applied : 0))
    );
    const W = 600;
    const left = 36;
    const right = 24;
    const plotW = W - left - right;
    const plot = (key) =>
      values.map((point, index) => ({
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
  }, [students, dashboard, trendRange, showApplications, selectedDomain]);

  const showMonthlyTrend =
    chartView === "monthly" || (chartView === "auto" && trend.hasTrend);

  // Merge real backend recentActivity (task updates & applications) with notifications.
  const recent = useMemo(() => {
    const dbActivity = Array.isArray(dashboard?.recentActivity) ? dashboard.recentActivity : [];
    const merged = [
      ...dbActivity.map((item) => ({ ...item, read: false })),
      ...notifications.map((n) => ({
        ...n,
        title: n.title || n.body || "Notification",
        body: n.body && n.title ? n.body : "",
      })),
    ];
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

  const filteredMissed = useMemo(
    () =>
      (selectedDomain ? missed.filter((item) => item.domain === selectedDomain) : missed).slice(
        0,
        4
      ),
    [missed, selectedDomain]
  );

  const taskSummary = dashboard?.taskSummary;
  const activeRate = students.length ? Math.round((totals.enrolled / students.length) * 100) : 0;

  const openActivity = async (item) => {
    try {
      if (item.id && !String(item.id).startsWith("upd-") && !String(item.id).startsWith("app-") && !item.read) {
        await markRead(item);
      }
    } catch {
      /* Keep navigation available if read-state sync fails. */
    }
    if (item.kind === "message") nav("/manager/messages", { state: { instructorId: item.chatFromId } });
    else if (item.instructorId) nav(`/manager/instructors/${item.instructorId}`);
    else if (item.link?.startsWith("/")) nav(item.link);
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
              Across {fmt(domainCount)} active domains · {fmt(students.length)} total applicants
            </p>
            <div className="mo-hero-actions">
              <button type="button" onClick={() => nav("/manager/students")}>
                View students <FiArrowUpRight />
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
              value={students.length}
              label="Students"
              note={`${fmt(totals.enrolled)} enrolled · ${fmt(totals.blocked)} blocked`}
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
            <div className="mo-empty">Loading student records…</div>
          ) : showMonthlyTrend ? (
            <>
              <div className="mo-trend-legend">
                <button type="button" className="current">
                  <i /> Enrolled
                </button>
                <button
                  type="button"
                  className={showApplications ? "previous" : "previous muted"}
                  aria-pressed={showApplications}
                  onClick={() => setShowApplications((value) => !value)}
                >
                  <i /> Applications
                </button>
                <small>
                  {selectedRow
                    ? `${selectedRow.domain} · ${fmt(selectedRow.enrolled)} enrolled`
                    : "Records by application month"}
                </small>
              </div>
              <svg
                className="mo-trend-chart"
                viewBox="0 0 600 212"
                preserveAspectRatio="xMidYMid meet"
                role="img"
                aria-label="Monthly student applications and enrollments"
              >
                <defs>
                  <linearGradient id="mo-current-fill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor="#168ff5" stopOpacity=".32" />
                    <stop offset="1" stopColor="#168ff5" stopOpacity=".02" />
                  </linearGradient>
                  <linearGradient id="mo-previous-fill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor="#a34df0" stopOpacity=".24" />
                    <stop offset="1" stopColor="#a34df0" stopOpacity=".01" />
                  </linearGradient>
                </defs>
                {[0, 1, 2, 3].map((step) => (
                  <g key={step}>
                    <line
                      x1="36"
                      x2="576"
                      y1={38 + step * 43}
                      y2={38 + step * 43}
                      className="mo-trend-grid"
                    />
                    <text x="6" y={42 + step * 43} className="mo-trend-axis">
                      {fmt(Math.round((trend.max * (3 - step)) / 3))}
                    </text>
                  </g>
                ))}
                {showApplications && (
                  <>
                    <path
                      d={`${linePath(trend.appliedPts)} L ${trend.appliedPts.at(-1)?.x || 36},168 L 36,168 Z`}
                      fill="url(#mo-previous-fill)"
                    />
                    <path d={linePath(trend.appliedPts)} className="mo-trend-line previous" />
                  </>
                )}
                <path
                  d={`${linePath(trend.enrolledPts)} L ${trend.enrolledPts.at(-1)?.x || 36},168 L 36,168 Z`}
                  fill="url(#mo-current-fill)"
                />
                <path d={linePath(trend.enrolledPts)} className="mo-trend-line current" />
                {trend.enrolledPts.map((point, index) => (
                  <g key={`cur-${point.label}-${index}`}>
                    <circle cx={point.x} cy={point.y} r="4" className="mo-trend-point current">
                      <title>{`${point.label}: ${point.value} enrolled`}</title>
                    </circle>
                    <text x={point.x} y="196" textAnchor="middle" className="mo-trend-month">
                      {point.label}
                    </text>
                  </g>
                ))}
                {showApplications &&
                  trend.appliedPts.map((point, index) => (
                    <circle
                      key={`app-${point.label}-${index}`}
                      cx={point.x}
                      cy={point.y}
                      r="3.5"
                      className="mo-trend-point previous"
                    >
                      <title>{`${point.label}: ${point.value} total applications`}</title>
                    </circle>
                  ))}
              </svg>
            </>
          ) : trendRows.length ? (
            <StatusDomainGraph
              rows={trendRows}
              selectedDomain={selectedDomain}
              onSelect={setSelectedDomain}
            />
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
                <button
                  type="button"
                  className={selectedDomain === row.domain ? "selected" : ""}
                  aria-pressed={selectedDomain === row.domain}
                  key={row.domain}
                  title={`${fmt(row.enrolled || 0)} enrolled`}
                  onClick={() =>
                    setSelectedDomain((current) => (current === row.domain ? null : row.domain))
                  }
                >
                  <i style={{ "--domain-color": COLORS[index % COLORS.length] }} />
                  <span>{row.domain}</span>
                  <b>
                    {enrolledTotal
                      ? `${Math.round((Number(row.enrolled || 0) / enrolledTotal) * 100)}%`
                      : "0%"}
                  </b>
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
            enrolled ({activeRate}% of {fmt(students.length)} applicants)
          </span>
          <div className="mo-health-track">
            <i style={{ width: `${activeRate}%` }} />
          </div>
          <small>
            {taskSummary
              ? `${fmt(taskSummary.totalTasks)} project tasks · ${fmt(taskSummary.overdueTasks)} overdue · ${fmt(taskSummary.updatesThisWeek)} updates this week`
              : `${activeRate}% enrollment rate across domains`}
          </small>
          {trend.hasSpark && (
            <svg className="mo-health-spark" viewBox="0 0 220 64" aria-hidden="true">
              <defs>
                <linearGradient id="mo-health-fill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor="#28e4ad" stopOpacity=".38" />
                  <stop offset="1" stopColor="#28e4ad" stopOpacity="0" />
                </linearGradient>
              </defs>
              <path
                d={`${linePath(
                  trend.appliedPts.map((point, index) => ({
                    x: 4 + (index * 212) / Math.max(1, trend.appliedPts.length - 1),
                    y: 56 - (point.value / Math.max(1, trend.max)) * 46,
                  }))
                )} L 216,62 L 4,62 Z`}
                fill="url(#mo-health-fill)"
              />
              <path
                d={linePath(
                  trend.appliedPts.map((point, index) => ({
                    x: 4 + (index * 212) / Math.max(1, trend.appliedPts.length - 1),
                    y: 56 - (point.value / Math.max(1, trend.max)) * 46,
                  }))
                )}
                fill="none"
                stroke="#28e4ad"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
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
                      {[item.body, relativeTime(item.createdAt)].filter(Boolean).join(" · ")}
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
                <button
                  type="button"
                  className="mo-notice"
                  key={item.id || index}
                  style={{ "--notice-color": COLORS[(index + 3) % COLORS.length] }}
                  onClick={() =>
                    item.studentId ? nav(`/manager/students/${item.studentId}`) : nav("/manager/reports")
                  }
                >
                  <i>
                    <FiAlertTriangle />
                  </i>
                  <span>
                    <b>{item.title || "Overdue task"}</b>
                    <small>
                      {[
                        item.studentName,
                        item.domain,
                        item.deadline &&
                          `Due ${new Date(item.deadline).toLocaleDateString(undefined, {
                            month: "short",
                            day: "numeric",
                          })}`,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </small>
                  </span>
                  <em>Overdue</em>
                </button>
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
