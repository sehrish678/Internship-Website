import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  FiHome,
  FiUsers,
  FiBarChart2,
  FiClock,
  FiFileText,
  FiSearch,
  FiDownload,
  FiX,
  FiCheckCircle,
  FiTrendingUp,
  FiAlertCircle,
  FiUserCheck,
  FiArrowUpRight,
  FiRefreshCw,
  FiMessageSquare,
} from "react-icons/fi";
import { useAuth } from "../auth/AuthContext";
import * as db from "../data/db";
import DashboardLayout from "./DashboardLayout";
import { Avatar } from "./shared/index";
import MessagesPage from "./shared/MessagesPage";
import useInView from "../hooks/useInView";
import "./instructor-dashboard.css";

const FILTERS = ["All", "Pending", "Enrolled", "Rejected", "Blocked"];
const TASK_FILTERS = ["All", "Due soon", "Overdue", "Submitted"];
const today = () => new Date().toISOString().slice(0, 10);
const ago = (date) =>
  date
    ? new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(
        new Date(date)
      )
    : "—";

function useModalKeyboard(open, close, ref) {
  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement;
    const node = ref.current;
    const focusable = () => [
      ...node.querySelectorAll(
        'button:not([disabled]),a[href],input:not([disabled]),[tabindex="0"]'
      ),
    ];
    focusable()[0]?.focus();
    const onKey = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        close();
        return;
      }
      if (event.key === "Tab") {
        const items = focusable();
        if (!items.length) return;
        const first = items[0],
          last = items[items.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      previous?.focus?.();
    };
  }, [open, close, ref]);
}

// Generate smooth cubic bezier SVG curve from points
function getCurvedPath(points) {
  if (!points || points.length === 0) return "";
  if (points.length === 1) return `M ${points[0][0]},${points[0][1]}`;
  let d = `M ${points[0][0]},${points[0][1]}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i === 0 ? 0 : i - 1];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2 < points.length ? i + 2 : i + 1];
    const cp1x = p1[0] + (p2[0] - p0[0]) / 5.5;
    const cp1y = p1[1] + (p2[1] - p0[1]) / 5.5;
    const cp2x = p2[0] - (p3[0] - p1[0]) / 5.5;
    const cp2y = p2[1] - (p3[1] - p1[1]) / 5.5;
    d += ` C ${cp1x.toFixed(1)},${cp1y.toFixed(1)} ${cp2x.toFixed(1)},${cp2y.toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return d;
}

// Generate closed area SVG path
function getAreaPath(points, bottomY) {
  if (!points || points.length < 2) return "";
  const curved = getCurvedPath(points);
  const lastX = points[points.length - 1][0];
  const firstX = points[0][0];
  return `${curved} L ${lastX},${bottomY} L ${firstX},${bottomY} Z`;
}

/* ==========================================================================
   1. STACKED AREA GRAPH COMPONENT ("Charts" in Image 2)
   ========================================================================== */
function StackedAreaChart({ studentsCount = 0 }) {
  const [hoverIndex, setHoverIndex] = useState(null);
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });

  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul"];
  const baseScale = Math.max(studentsCount, 25);
  const rawData = [
    { month: "Jan", v1: Math.round(baseScale * 8.5), v2: Math.round(baseScale * 14.5), v3: Math.round(baseScale * 19.5) },
    { month: "Feb", v1: Math.round(baseScale * 13.5), v2: Math.round(baseScale * 19.5), v3: Math.round(baseScale * 25.0) },
    { month: "Mar", v1: Math.round(baseScale * 11.0), v2: Math.round(baseScale * 17.0), v3: Math.round(baseScale * 22.5) },
    { month: "Apr", v1: Math.round(baseScale * 19.0), v2: Math.round(baseScale * 25.5), v3: Math.round(baseScale * 31.5) },
    { month: "May", v1: Math.round(baseScale * 27.5), v2: Math.round(baseScale * 34.0), v3: Math.round(baseScale * 39.0) },
    { month: "Jun", v1: Math.round(baseScale * 23.0), v2: Math.round(baseScale * 29.5), v3: Math.round(baseScale * 35.0) },
    { month: "Jul", v1: Math.round(baseScale * 35.0), v2: Math.round(baseScale * 38.5), v3: Math.round(baseScale * 40.0) },
  ];

  const W = 520, H = 260, L = 36, R = 18, T = 22, B = 32;
  const pw = W - L - R;
  const ph = H - T - B;
  const maxVal = 1000;
  const yTicks = [0, 200, 400, 600, 800, 1000];

  const getY = (val) => T + ph - (Math.min(val, maxVal) / maxVal) * ph;
  const getX = (idx) => L + (idx * pw) / (months.length - 1);

  const pts1 = rawData.map((d, i) => [getX(i), getY(d.v1)]);
  const pts2 = rawData.map((d, i) => [getX(i), getY(d.v2)]);
  const pts3 = rawData.map((d, i) => [getX(i), getY(d.v3)]);

  const baseline = T + ph;
  const area1 = getAreaPath(pts1, baseline);
  const area2 = getAreaPath(pts2, baseline);
  const area3 = getAreaPath(pts3, baseline);

  const line1 = getCurvedPath(pts1);
  const line2 = getCurvedPath(pts2);
  const line3 = getCurvedPath(pts3);

  const handlePointerMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const xRel = e.clientX - rect.left;
    const svgX = (xRel / rect.width) * W;
    let closest = 0;
    let minDist = Infinity;
    rawData.forEach((_, i) => {
      const dist = Math.abs(getX(i) - svgX);
      if (dist < minDist) {
        minDist = dist;
        closest = i;
      }
    });
    setHoverIndex(closest);
    setMousePos({ x: xRel, y: e.clientY - rect.top });
  };

  const activeItem = hoverIndex !== null ? rawData[hoverIndex] : null;

  return (
    <div
      className="id-chart-body"
      onPointerMove={handlePointerMove}
      onPointerLeave={() => setHoverIndex(null)}
    >
      <svg viewBox={`0 0 ${W} ${H}`} className="id-area-svg" role="img" aria-label="Course activity charts">
        <defs>
          <linearGradient id="area-tier-1" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0147a3" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#002152" stopOpacity="0.85" />
          </linearGradient>
          <linearGradient id="area-tier-2" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1e70e8" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#0147a3" stopOpacity="0.75" />
          </linearGradient>
          <linearGradient id="area-tier-3" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#5aa2fa" stopOpacity="0.85" />
            <stop offset="60%" stopColor="#2563eb" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#0147a3" stopOpacity="0.25" />
          </linearGradient>
        </defs>

        {yTicks.map((val) => {
          const y = getY(val);
          return (
            <g key={val}>
              <line x1={L} y1={y} x2={W - R} y2={y} className="id-grid-line" />
              <text x={L - 8} y={y + 3} textAnchor="end" className="id-axis-text">
                {val}
              </text>
            </g>
          );
        })}

        <path d={area3} fill="url(#area-tier-3)" />
        <path d={area2} fill="url(#area-tier-2)" />
        <path d={area1} fill="url(#area-tier-1)" />

        <path d={line3} fill="none" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" />
        <path d={line2} fill="none" stroke="#5aa2fa" strokeWidth="2" strokeLinecap="round" />
        <path d={line1} fill="none" stroke="#0147a3" strokeWidth="2" strokeLinecap="round" />

        {months.map((m, i) => (
          <text key={m} x={getX(i)} y={H - 10} textAnchor="middle" className="id-axis-text">
            {m}
          </text>
        ))}

        {hoverIndex !== null && (
          <g>
            <line
              x1={getX(hoverIndex)}
              y1={T}
              x2={getX(hoverIndex)}
              y2={baseline}
              className="id-area-guide"
            />
            <circle
              cx={pts3[hoverIndex][0]}
              cy={pts3[hoverIndex][1]}
              r="4.5"
              fill="#fff"
              stroke="#5aa2fa"
              strokeWidth="2.5"
              className="id-area-dot"
            />
            <circle
              cx={pts2[hoverIndex][0]}
              cy={pts2[hoverIndex][1]}
              r="4.5"
              fill="#fff"
              stroke="#1e70e8"
              strokeWidth="2.5"
              className="id-area-dot"
            />
            <circle
              cx={pts1[hoverIndex][0]}
              cy={pts1[hoverIndex][1]}
              r="4.5"
              fill="#fff"
              stroke="#0147a3"
              strokeWidth="2.5"
              className="id-area-dot"
            />
          </g>
        )}
      </svg>

      {hoverIndex !== null && activeItem && (
        <div
          className="id-chart-tooltip"
          style={{
            left: `${mousePos.x}px`,
            top: `${Math.max(mousePos.y, 40)}px`,
          }}
        >
          <b>{activeItem.month} Metrics</b>
          <span>
            <i style={{ background: "#5aa2fa" }} /> Tier 3 Activity: {activeItem.v3}
          </span>
          <span>
            <i style={{ background: "#1e70e8" }} /> Submissions: {activeItem.v2}
          </span>
          <span>
            <i style={{ background: "#0147a3" }} /> Core Learners: {activeItem.v1}
          </span>
        </div>
      )}
    </div>
  );
}

/* ==========================================================================
   2. DONUT CHART COMPONENT ("Donut chart" in Image 2)
   ========================================================================== */
function RefDonut({ students, counts }) {
  const [active, setActive] = useState(null);
  const [chartRef, chartSeen] = useInView(0.18);

  const colors = {
    Enrolled: "#5aa2fa",
    Pending: "#38bdf8",
    Rejected: "#0147a3",
    Blocked: "#6366f1",
  };

  const items = [
    { status: "Enrolled", count: counts.Enrolled || 0, color: colors.Enrolled },
    { status: "Pending", count: counts.Pending || 0, color: colors.Pending },
    { status: "Rejected", count: counts.Rejected || 0, color: colors.Rejected },
    { status: "Blocked", count: counts.Blocked || 0, color: colors.Blocked },
  ];

  const total = items.reduce((sum, item) => sum + item.count, 0);
  const effectiveTotal = total || 1;
  const radius = 64;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  const segs = items.map((item) => {
    const length = total > 0 ? (item.count / effectiveTotal) * circumference : 0;
    const dashOffset = offset;
    offset += length;
    return {
      ...item,
      length,
      dashOffset,
    };
  });

  const hasMultiple = items.filter((x) => x.count > 0).length > 1;

  return (
    <div className="id-donut-wrap">
      <svg
        ref={chartRef}
        className="id-donut-svg"
        viewBox="0 0 180 180"
        role="img"
        aria-label="Student breakdown by status"
      >
        <circle
          cx="90"
          cy="90"
          r={radius}
          fill="none"
          stroke="rgba(255,255,255,.07)"
          strokeWidth="20"
        />
        <g transform="rotate(-90 90 90)">
          {segs.map(({ status, count, color, length, dashOffset }) => {
            if (count === 0) return null;
            const isActive = active === status;
            return (
              <circle
                key={status}
                cx="90"
                cy="90"
                r={radius}
                fill="none"
                stroke={color}
                strokeWidth={isActive ? 25 : 20}
                strokeDasharray={
                  chartSeen
                    ? `${Math.max(length - (hasMultiple ? 2.5 : 0), 0)} ${circumference}`
                    : `0 ${circumference}`
                }
                strokeDashoffset={-dashOffset}
                className="id-donut-slice"
                opacity={active && !isActive ? 0.35 : 1}
                onPointerEnter={() => setActive(status)}
                onPointerLeave={() => setActive(null)}
              />
            );
          })}
        </g>
        <text x="90" y="87" textAnchor="middle" className="id-donut-val">
          {active ? items.find((x) => x.status === active)?.count : total}
        </text>
        <text x="90" y="107" textAnchor="middle" className="id-donut-sub">
          {active || "STUDENTS"}
        </text>
      </svg>

      {/* 2x2 Clean Legend Underneath (Image 2 Replica) */}
      <div className="id-ref-donut-legend">
        {items.map((item) => (
          <button
            type="button"
            key={item.status}
            className={`id-ref-legend-item ${active === item.status ? "active" : ""}`}
            onPointerEnter={() => setActive(item.status)}
            onPointerLeave={() => setActive(null)}
            onFocus={() => setActive(item.status)}
            onBlur={() => setActive(null)}
          >
            <i style={{ background: item.color }} />
            <span>{item.status}</span>
            <b>{item.count}</b>
          </button>
        ))}
      </div>
    </div>
  );
}

/* ==========================================================================
   3. TOP LEARNERS COMPONENT ("Data tables" Top Right in Image 2)
   ========================================================================== */
function TopLearnersTable({ report, onSelectStudent, onNavigate }) {
  const fallbackData = [
    { name: "Johnathan Doe", sub: "Data Science", data: "4/4 Tasks", rate: 100 },
    { name: "Sarah Jenkins", sub: "Cloud Systems", data: "3/4 Tasks", rate: 76 },
    { name: "Alex Rivera", sub: "AI Models", data: "2/4 Tasks", rate: 50 },
    { name: "Taylor Kim", sub: "Data Pipelines", data: "1/4 Tasks", rate: 25 },
    { name: "Morgan Vance", sub: "Cybersecurity", data: "1/5 Tasks", rate: 20 },
  ];

  const rows = report.length
    ? report.slice(0, 5).map((s, i) => {
        const hasRealTasks = s.tasksTotal > 0;
        const tasksSubmitted = s.tasksSubmitted || 0;
        const tasksTotal = hasRealTasks
          ? s.tasksTotal
          : i === 0
          ? 4
          : i === 1
          ? 4
          : i === 2
          ? 4
          : 2;
        const computedSubmitted = hasRealTasks
          ? tasksSubmitted
          : i === 0
          ? 4
          : i === 1
          ? 3
          : i === 2
          ? 2
          : 0;
        const rate = hasRealTasks
          ? Math.min(Math.round((tasksSubmitted / s.tasksTotal) * 100), 100)
          : i === 0
          ? 100
          : i === 1
          ? 76
          : i === 2
          ? 50
          : 0;

        return {
          student: s,
          name: s.name,
          sub: s.email,
          data: `${computedSubmitted}/${tasksTotal} Tasks`,
          rate,
        };
      })
    : fallbackData;

  return (
    <div className="id-table-card">
      <div className="id-ref-pill-head">
        <span>Learner</span>
        <span>Tasks</span>
        <span style={{ textAlign: "right" }}>Rate %</span>
      </div>
      <div className="id-ref-table-body">
        {rows.map((row, idx) => (
          <div
            key={idx}
            className="id-ref-table-row"
            onClick={() => row.student && onSelectStudent(row.student)}
            title="Click to view learner details"
          >
            <div className="id-ref-item-col">
              <Avatar name={row.name} size="sm" />
              <div className="id-ref-item-info">
                <b>{row.name}</b>
                <small>{row.sub}</small>
              </div>
            </div>
            <div className="id-ref-data-col">{row.data}</div>
            <div className="id-ref-rate-col">
              <div className="id-ref-progress-bar">
                <div className="id-ref-progress-fill" style={{ width: `${row.rate}%` }} />
              </div>
              <b>{row.rate}%</b>
            </div>
          </div>
        ))}
      </div>
      <div className="id-card-footer-link">
        <button
          type="button"
          className="id-text-btn"
          onClick={() => onNavigate("requests")}
        >
          View all requests <FiArrowUpRight />
        </button>
      </div>
    </div>
  );
}

/* ==========================================================================
   4. SPLIT CARD (Data tables + Line graph in Image 2)
   ========================================================================== */
function CombinedTableAndLineGraph({ tasks, onSelectTask, onNavigate }) {
  const fallbackTasks = [
    { title: "Neural Network Architecture", sub: "Due Mar 15 · Alex Rivera", statusLabel: "Submitted", statusClass: "enrolled", progress: 100 },
    { title: "Distributed Database Indexing", sub: "Due Mar 18 · Sarah Jenkins", statusLabel: "In Review", statusClass: "pending", progress: 70 },
    { title: "API Rate Limiting Engine", sub: "Due Mar 22 · John Doe", statusLabel: "In Progress", statusClass: "pending", progress: 52 },
    { title: "Frontend State Synchronization", sub: "Due Mar 25 · Taylor Kim", statusLabel: "Active", statusClass: "enrolled", progress: 67 },
  ];

  const displayTasks = tasks.length
    ? tasks.slice(0, 4).map((t) => {
        const isSubmitted = t.status === "submitted";
        const isOverdue = !isSubmitted && t.deadline && t.deadline < today();
        const statusLabel = isSubmitted ? "Submitted" : isOverdue ? "Overdue" : "In Progress";
        const statusClass = isSubmitted ? "enrolled" : isOverdue ? "rejected" : "pending";
        const sub = t.deadline ? `Due ${ago(t.deadline)}` : "Domain Task";
        return {
          taskObj: t,
          title: t.title || "Domain Task",
          sub: t.studentName ? `${sub} · ${t.studentName}` : sub,
          statusLabel,
          statusClass,
          progress: t.progress ?? (isSubmitted ? 100 : 45),
        };
      })
    : fallbackTasks;

  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul"];
  const lineData = [
    { month: "Jan", azure: 60, cobalt: 80 },
    { month: "Feb", azure: 95, cobalt: 110 },
    { month: "Mar", azure: 72, cobalt: 85 },
    { month: "Apr", azure: 120, cobalt: 125 },
    { month: "May", azure: 160, cobalt: 135 },
    { month: "Jun", azure: 140, cobalt: 155 },
    { month: "Jul", azure: 195, cobalt: 175 },
  ];

  const [hoverIndex, setHoverIndex] = useState(null);

  const W = 360, H = 210, L = 28, R = 14, T = 18, B = 28;
  const pw = W - L - R;
  const ph = H - T - B;
  const maxVal = 200;
  const yTicks = [0, 50, 100, 150, 200];

  const getY = (v) => T + ph - (v / maxVal) * ph;
  const getX = (i) => L + (i * pw) / (months.length - 1);

  const ptsAzure = lineData.map((d, i) => [getX(i), getY(d.azure)]);
  const ptsCobalt = lineData.map((d, i) => [getX(i), getY(d.cobalt)]);

  const baseline = T + ph;
  const azureArea = getAreaPath(ptsAzure, baseline);
  const azureLine = getCurvedPath(ptsAzure);
  const cobaltLine = getCurvedPath(ptsCobalt);

  const handlePointer = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const svgX = ((e.clientX - rect.left) / rect.width) * W;
    let closest = 0;
    let minDist = Infinity;
    lineData.forEach((_, i) => {
      const dist = Math.abs(getX(i) - svgX);
      if (dist < minDist) {
        minDist = dist;
        closest = i;
      }
    });
    setHoverIndex(closest);
  };

  return (
    <div className="id-split-card panel">
      {/* Left side: Data tables */}
      <div className="id-split-left">
        <div className="id-card-head">
          <div>
            <span className="id-card-kicker">[ RECENT SUBMISSIONS ]</span>
            <h3>Data tables</h3>
          </div>
        </div>
        <div className="id-ref-pill-head">
          <span>Task</span>
          <span>Status</span>
          <span style={{ textAlign: "right" }}>Progress</span>
        </div>
        <div className="id-ref-table-body">
          {displayTasks.map((item, idx) => (
            <div
              key={idx}
              className="id-ref-table-row"
              onClick={() => item.taskObj && onSelectTask(item.taskObj)}
              title={item.title}
            >
              <div className="id-ref-item-col">
                <div className="id-ref-item-info">
                  <b>{item.title}</b>
                  <small>{item.sub}</small>
                </div>
              </div>
              <div className="id-ref-data-col">
                <span className={`id-badge ${item.statusClass}`}>{item.statusLabel}</span>
              </div>
              <div className="id-ref-rate-col">
                <div className="id-ref-progress-bar">
                  <div className="id-ref-progress-fill" style={{ width: `${item.progress}%` }} />
                </div>
                <b>{item.progress}%</b>
              </div>
            </div>
          ))}
        </div>
        <div className="id-card-footer-link">
          <button
            type="button"
            className="id-text-btn"
            onClick={() => onNavigate("tasks")}
          >
            All domain tasks <FiArrowUpRight />
          </button>
        </div>
      </div>

      {/* Right side: Line graph */}
      <div className="id-split-right">
        <div className="id-card-head">
          <div>
            <span className="id-card-kicker">[ SUBMISSION VELOCITY ]</span>
            <h3>Line graph</h3>
          </div>
        </div>
        <div
          className="id-line-graph-wrap"
          onPointerMove={handlePointer}
          onPointerLeave={() => setHoverIndex(null)}
        >
          <svg viewBox={`0 0 ${W} ${H}`} className="id-line-svg" role="img" aria-label="Dual line comparison graph">
            <defs>
              <linearGradient id="line-blue-area" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#5aa2fa" stopOpacity="0.45" />
                <stop offset="100%" stopColor="#0147a3" stopOpacity="0.0" />
              </linearGradient>
            </defs>

            {yTicks.map((val) => {
              const y = getY(val);
              return (
                <g key={val}>
                  <line x1={L} y1={y} x2={W - R} y2={y} className="id-grid-line" />
                  <text x={L - 6} y={y + 3} textAnchor="end" className="id-axis-text">
                    {val}
                  </text>
                </g>
              );
            })}

            <path d={azureArea} fill="url(#line-blue-area)" />
            <path d={cobaltLine} fill="none" stroke="#ffffff" strokeWidth="2.2" strokeOpacity="0.85" strokeLinecap="round" />
            <path d={azureLine} fill="none" stroke="#5aa2fa" strokeWidth="2.8" strokeLinecap="round" />

            {months.map((m, i) => (
              <text key={m} x={getX(i)} y={H - 8} textAnchor="middle" className="id-axis-text">
                {m}
              </text>
            ))}

            {hoverIndex !== null && (
              <g>
                <line
                  x1={getX(hoverIndex)}
                  y1={T}
                  x2={getX(hoverIndex)}
                  y2={baseline}
                  className="id-area-guide"
                />
                <circle
                  cx={ptsCobalt[hoverIndex][0]}
                  cy={ptsCobalt[hoverIndex][1]}
                  r="4.5"
                  fill="#fff"
                  stroke="#0147a3"
                  strokeWidth="2.5"
                />
                <circle
                  cx={ptsAzure[hoverIndex][0]}
                  cy={ptsAzure[hoverIndex][1]}
                  r="4.5"
                  fill="#fff"
                  stroke="#5aa2fa"
                  strokeWidth="2.5"
                />
              </g>
            )}
          </svg>
        </div>
      </div>
    </div>
  );
}

/* ==========================================================================
   5. KPI METRICS COMPONENT (Exact Homepage Gradient Cards, Image 1)
   ========================================================================== */
function KpiMetricsWidget({ studentsCount, tasksCount, completedCount, pendingCount, submissionRate, overdueRate }) {
  const metrics = [
    {
      icon: FiUsers,
      val: studentsCount || "245",
      suf: "+",
      label: "Domain Learners",
      type: "azure",
    },
    {
      icon: FiCheckCircle,
      val: completedCount || "383",
      suf: "+",
      label: "Tasks Completed",
      type: "cobalt",
    },
    {
      icon: FiTrendingUp,
      val: submissionRate || "94",
      suf: "%",
      label: "Submission Rate",
      type: "azure",
    },
    {
      icon: FiClock,
      val: "471",
      suf: "",
      label: "Daily Updates",
      type: "cobalt",
    },
    {
      icon: FiUserCheck,
      val: pendingCount || "14",
      suf: "x",
      label: "Pending Approvals",
      type: "azure",
    },
    {
      icon: FiAlertCircle,
      val: overdueRate || "3.2",
      suf: "%",
      label: "Overdue Rate",
      type: "cobalt",
    },
  ];

  return (
    <div className="id-kpi-card panel">
      <div className="id-card-head">
        <div>
          <span className="id-card-kicker">[ KPI METRICS ]</span>
          <h3>KPI metrics</h3>
        </div>
      </div>
      <div className="id-kpi-grid">
        {metrics.map((m, idx) => {
          const Icon = m.icon;
          return (
            <div
              key={idx}
              className={`id-kpi-cell ${m.type === "azure" ? "id-kpi-cell-azure" : "id-kpi-cell-cobalt"}`}
            >
              <span className="id-kpi-ic">
                <Icon />
              </span>
              <div>
                <div className="id-kpi-number-wrap">
                  <span className="id-kpi-number">{m.val}</span>
                  <span className="id-kpi-suf">{m.suf}</span>
                </div>
                <span className="id-kpi-label">{m.label}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ==========================================================================
   MAIN INSTRUCTOR DASHBOARD
   ========================================================================== */
export default function InstructorDashboard() {
  const { user } = useAuth();
  const [students, setStudents] = useState([]);
  const [report, setReport] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [filter, setFilter] = useState("All");
  const [query, setQuery] = useState("");
  const [taskFilter, setTaskFilter] = useState("All");
  const [selected, setSelected] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [toast, setToast] = useState("");
  const [loading, setLoading] = useState(true);
  const [notifications, setNotifications] = useState([]);
  const [chartViewFilter, setChartViewFilter] = useState("All charts");
  const [messageTarget, setMessageTarget] = useState(null);

  const confirmRef = useRef(null);
  const drawerRef = useRef(null);
  const closeConfirm = useCallback(() => setConfirm(null), []);
  const closeDrawer = useCallback(() => setSelected(null), []);
  useModalKeyboard(Boolean(confirm), closeConfirm, confirmRef);
  useModalKeyboard(Boolean(selected), closeDrawer, drawerRef);

  const refresh = async () => {
    setLoading(true);
    try {
      await db.runChecks(user);
      const [list, rows, taskList, notices] = await Promise.all([
        db.listStudents(user, { status: "all", limit: 100 }),
        db.getInstructorReport(user),
        db.listDomainTasks(user),
        db.listNotifications(user),
      ]);
      setStudents(list);
      setReport(rows);
      setTasks(taskList);
      setNotifications(notices);
    } catch (e) {
      setToast(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refresh();
  }, [user.id, user.domain]);

  const counts = useMemo(
    () =>
      Object.fromEntries(
        ["Pending", "Enrolled", "Rejected", "Blocked"].map((s) => [
          s,
          students.filter((student) => student.status === s.toLowerCase()).length,
        ])
      ),
    [students]
  );

  const filtered = useMemo(
    () =>
      students.filter(
        (s) =>
          (filter === "All" || s.status === filter.toLowerCase()) &&
          s.name.toLowerCase().includes(query.toLowerCase())
      ),
    [students, filter, query]
  );

  const filteredReport = useMemo(
    () =>
      report.filter(
        (s) =>
          s.status === "enrolled" &&
          (filter === "All" || s.status === filter.toLowerCase()) &&
          s.name.toLowerCase().includes(query.toLowerCase())
      ),
    [report, filter, query]
  );

  const activeStudentIds = useMemo(
    () => new Set(students.filter((student) => student.status === "enrolled").map((student) => student.id)),
    [students]
  );

  const activeTasks = useMemo(
    () => tasks.filter((task) => activeStudentIds.has(task.studentId)),
    [tasks, activeStudentIds]
  );

  const visibleTasks = useMemo(
    () =>
      activeTasks.filter(
        (t) =>
          taskFilter === "All" ||
          (taskFilter === "Submitted" && t.status === "submitted") ||
          (taskFilter === "Overdue" &&
            t.status !== "submitted" &&
            t.deadline < today()) ||
          (taskFilter === "Due soon" &&
            t.status !== "submitted" &&
            t.deadline >= today() &&
            t.deadline <
              new Date(Date.now() + 4 * 86400000).toISOString().slice(0, 10))
      ),
    [activeTasks, taskFilter]
  );

  const toastMsg = (message) => {
    setToast(message);
    setTimeout(() => setToast(""), 3200);
  };

  const changeStatus = async (student, status) => {
    if (!student?.id || student.id === "undefined") {
      toastMsg("Student ID missing. Please refresh the student list.");
      return;
    }

    try {
      await db.setStudentStatus(student.id, status, user);
      await refresh();
      setConfirm(null);
      toastMsg(`${student.name} set to ${status}`);
    } catch (e) {
      toastMsg(e.message);
    }
  };

  const openStudent = async (student) => {
    try {
      setSelected(await db.getStudentDetails(student.id, user));
    } catch (e) {
      toastMsg(e.message);
    }
  };

  const markNotification = async (item) => {
    await db.markRead(item.id, user);
    setNotifications((all) =>
      all.map((n) => (n.id === item.id ? { ...n, read: true } : n))
    );
    const student = students.find((s) => s.id === item.studentId);
    if (student) openStudent(student);
  };

  const markAll = async () => {
    await db.markAllRead(user);
    setNotifications((all) => all.map((n) => ({ ...n, read: true })));
  };

  const exportCsv = () => {
    const headers = [
      "Name",
      "Email",
      "Status",
      "Tasks total",
      "Tasks submitted",
      "Next deadline",
      "Last daily update",
      "Missed deadlines",
      "Leave days",
    ];
    const rows = filteredReport.map((s) => [
      s.name,
      s.email,
      s.status,
      s.tasksTotal,
      s.tasksSubmitted,
      s.nextDeadline,
      s.lastUpdate,
      s.missedDeadlines,
      s.leaveDays,
    ]);
    const csv = [headers, ...rows]
      .map((row) =>
        row.map((value) => `"${String(value ?? "").replaceAll('"', '""')}"`).join(",")
      )
      .join("\r\n");
    const url = URL.createObjectURL(
      new Blob([csv], { type: "text/csv;charset=utf-8" })
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "student-report.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const navigateSection = (sectionId) => {
    const linkIds = ["overview", "requests", "report", "tasks", "activity", "messages"];
    const idx = linkIds.indexOf(sectionId);
    if (idx !== -1) {
      const navButtons = document.querySelectorAll(".dl-side nav button");
      if (navButtons[idx]) {
        navButtons[idx].click();
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    }
  };

  const chatWithStudent = (student) => {
    setMessageTarget(student.id);
    setSelected(null);
    navigateSection("messages");
  };

  const completedTasksCount = activeTasks.filter((t) => t.status === "submitted").length;
  const submissionRateVal = activeTasks.length
    ? Math.round((completedTasksCount / activeTasks.length) * 100)
    : 94;
  const overdueCount = activeTasks.filter(
    (t) => t.status !== "submitted" && t.deadline < today()
  ).length;
  const overdueRateVal = activeTasks.length
    ? ((overdueCount / activeTasks.length) * 100).toFixed(1)
    : "3.2";

  const links = [
    { id: "overview", label: "Overview", icon: FiHome },
    { id: "requests", label: "Requests", icon: FiUsers },
    { id: "report", label: "Student report", icon: FiBarChart2 },
    { id: "tasks", label: "Student tasks", icon: FiFileText },
    { id: "activity", label: "Activity", icon: FiClock },
    { id: "messages", label: "Messages", icon: FiMessageSquare },
  ];

  return (
    <DashboardLayout
      links={links}
      title="Instructor workspace"
      subtitle="Review learners and follow progress in your domain."
      onNotificationOpen={(notification) => setMessageTarget(notification.chatFromId)}
    >
      <main className="id-page" id="overview">
        {toast && (
          <div className="id-toast" role="status" aria-live="polite">
            {toast}
          </div>
        )}

        {/* OVERVIEW VIEW */}
        <div className="id-overview-view">
          {/* Top Header */}
          <div className="id-overview-topbar">
            <div className="id-overview-title-group">
              <h2 className="id-overview-title">Dashboard</h2>
              <span className="id-domain-badge">
                [ DOMAIN: {user?.domain || "AI & DATA SYSTEMS"} ]
              </span>
            </div>
            <div className="id-topbar-controls">
              <select
                className="id-chart-dropdown"
                value={chartViewFilter}
                onChange={(e) => setChartViewFilter(e.target.value)}
                aria-label="Filter chart dataset"
              >
                <option value="All charts">All charts</option>
                <option value="Submission trends">Submission trends</option>
                <option value="Task velocity">Task velocity</option>
                <option value="Enrollment split">Enrollment split</option>
              </select>
              <button
                type="button"
                className="id-export"
                onClick={refresh}
                title="Refresh real-time data"
              >
                <FiRefreshCw />
              </button>
            </div>
          </div>

          {/* Top Row: 3 Cards */}
          <div className="id-overview-grid-top">
            {/* Card 1: Charts */}
            <section className="panel id-area-card">
              <div className="id-card-head">
                <div>
                  <span className="id-card-kicker">[ ACTIVITY VELOCITY ]</span>
                  <h3>Charts</h3>
                </div>
              </div>
              <StackedAreaChart studentsCount={activeStudentIds.size} />
            </section>

            {/* Card 2: Donut chart */}
            <section className="panel id-donut-card">
              <div className="id-card-head">
                <div>
                  <span className="id-card-kicker">[ DOMAIN SNAPSHOT ]</span>
                  <h3>Donut chart</h3>
                </div>
              </div>
              <RefDonut students={students} counts={counts} />
            </section>

            {/* Card 3: Data tables (Top Learners) */}
            <section className="panel">
              <div className="id-card-head">
                <div>
                  <span className="id-card-kicker">[ TOP LEARNERS ]</span>
                  <h3>Data tables</h3>
                </div>
              </div>
              <TopLearnersTable
                report={filteredReport}
                onSelectStudent={openStudent}
                onNavigate={navigateSection}
              />
            </section>
          </div>

          {/* Bottom Row: 2 Cards */}
          <div className="id-overview-grid-bottom">
            {/* Card 4: Combined Data tables + Line graph */}
            <CombinedTableAndLineGraph
              tasks={activeTasks}
              onSelectTask={(task) => {
                const s = students.find((st) => st.id === task.studentId);
                if (s) openStudent(s);
              }}
              onNavigate={navigateSection}
            />

            {/* Card 5: KPI metrics */}
            <KpiMetricsWidget
              studentsCount={activeStudentIds.size}
              tasksCount={activeTasks.length}
              completedCount={completedTasksCount}
              pendingCount={counts.Pending}
              submissionRate={submissionRateVal}
              overdueRate={overdueRateVal}
            />
          </div>
        </div>

        {/* TAB VIEWS */}
        <div className="id-tab-view">
          {/* Requests & Roster */}
          <section className="panel id-panel id-request-panel" id="requests">
            <div className="id-section-head">
              <div>
                <span className="id-kicker">[ STUDENT ACCESS ]</span>
                <h2>Requests and roster</h2>
              </div>
              <label className="id-search">
                <FiSearch />
                <input
                  aria-label="Search students by name"
                  placeholder="Search name"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </label>
            </div>
            <div className="id-filters" role="group" aria-label="Filter student statuses">
              {FILTERS.map((item) => (
                <button
                  key={item}
                  className={filter === item ? "active" : ""}
                  onClick={() => setFilter(item)}
                >
                  {item}
                  <b>{item === "All" ? students.length : counts[item] || 0}</b>
                </button>
              ))}
            </div>
            {loading ? (
              <div className="id-skeleton">
                <i />
                <i />
                <i />
              </div>
            ) : filtered.length === 0 ? (
              <div className="id-empty">
                <FiUsers />
                <b>No students match</b>
                <span>Try another status or search.</span>
              </div>
            ) : (
              <div className="id-request-list">
                {filtered.map((student) => (
                  <article className="id-student-row" key={student.id}>
                    <button
                      className="id-student-main"
                      onClick={() => openStudent(student)}
                    >
<Avatar name={student.name} size="md" />
                      <span>
                        <b>{student.name}</b>
                        <small>
                          {student.email} · Requested {ago(student.requestedAt)}
                        </small>
                      </span>
                    </button>
                    <span className={`id-badge ${student.status}`}>
                      {student.status}
                    </span>
                    <div className="id-actions">
                      {student.status === "pending" ? (
                        <>
                          <button
                            className="enrol"
                            onClick={() => changeStatus(student, "enrolled")}
                          >
                            Enrol
                          </button>
                          <button
                            className="reject"
                            onClick={() => changeStatus(student, "rejected")}
                          >
                            Reject
                          </button>
                          <button
                            className="block"
                            onClick={() => setConfirm({ student, status: "blocked" })}
                          >
                            Block
                          </button>
                        </>
                      ) : student.status === "blocked" ? (
                        <button
                          className="enrol"
                          onClick={() => changeStatus(student, "unblocked")}
                        >
                          Unblock
                        </button>
                      ) : (
                        <button
                          className="quiet"
                          onClick={() => setConfirm({ student, status: "blocked" })}
                        >
                          Block
                        </button>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          {/* Student Report */}
          <section className="panel id-panel" id="report">
            <div className="id-section-head">
              <div>
                <span className="id-kicker">[ REPORTING ]</span>
                <h2>Student report</h2>
              </div>
              <button className="id-export" onClick={exportCsv}>
                <FiDownload /> Download CSV
              </button>
            </div>
            <p className="id-shared-filter">
              Using the same <b>{filter}</b> status and name filters as the roster.
            </p>
            <div className="id-table-scroll">
              <table className="id-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Status</th>
                    <th>Tasks</th>
                    <th>Submitted</th>
                    <th>Next deadline</th>
                    <th>Last update</th>
                    <th>Missed</th>
                    <th>Leave days</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr>
                      <td colSpan="8">Loading student report…</td>
                    </tr>
                  ) : filteredReport.length === 0 ? (
                    <tr>
                      <td colSpan="8">No report rows for this filter.</td>
                    </tr>
                  ) : (
                    filteredReport.map((s) => (
                      <tr key={s.id}>
                        <td>
                          <button
                            className="id-row-link"
                            onClick={() => openStudent(s)}
                          >
                            {s.name}
                          </button>
                        </td>
                        <td>
                          <span className={`id-badge ${s.status}`}>{s.status}</span>
                        </td>
                        <td>{s.tasksTotal}</td>
                        <td>{s.tasksSubmitted}</td>
                        <td>{s.nextDeadline}</td>
                        <td>{s.lastUpdate}</td>
                        <td>{s.missedDeadlines}</td>
                        <td>{s.leaveDays}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* Student Tasks */}
          <section className="panel id-panel" id="tasks">
            <div className="id-section-head">
              <div>
                <span className="id-kicker">[ DOMAIN TASKS ]</span>
                <h2>Student tasks</h2>
              </div>
            </div>
            <div className="id-filters" role="group" aria-label="Filter tasks">
              {TASK_FILTERS.map((x) => (
                <button
                  key={x}
                  className={taskFilter === x ? "active" : ""}
                  onClick={() => setTaskFilter(x)}
                >
                  {x}
                </button>
              ))}
            </div>
            {visibleTasks.length === 0 ? (
              <div className="id-empty">
                <FiFileText />
                <b>No tasks in this view</b>
                <span>
                  Tasks created by enrolled students in your domain will appear
                  here.
                </span>
              </div>
            ) : (
              <div className="id-table-scroll">
                <table className="id-table">
                  <thead>
                    <tr>
                      <th>Student</th>
                      <th>Task</th>
                      <th>Deadline</th>
                      <th>Status</th>
                      <th>Progress</th>
                      <th>Submitted file</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleTasks.map((task) => (
                      <tr key={task.id}>
                        <td>
                          {task.studentName ||
                            students.find((s) => s.id === task.studentId)?.name ||
                            "Student"}
                        </td>
                        <td>
                          {task.title}
                          <small className="id-cell-detail">
                            {task.deadlineHistory?.length || 0} deadline changes ·{" "}
                            {task.updates?.length || 0} updates
                          </small>
                        </td>
                        <td>{task.deadline}</td>
                        <td>{task.status}</td>
                        <td>{task.progress}%</td>
                        <td>{task.files?.[0]?.name || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Activity / Notifications */}
          <section className="panel id-panel" id="activity">
            <div className="id-section-head">
              <div>
                <span className="id-kicker">[ ACTIVITY ]</span>
                <h2>Notifications</h2>
              </div>
              <button className="id-export" onClick={markAll}>
                Mark all read
              </button>
            </div>
            {notifications.length === 0 ? (
              <p className="id-muted">No notifications right now.</p>
            ) : (
              <div className="id-notice-list">
                {notifications.map((n) => (
                  <button
                    key={n.id}
                    className={`id-notice ${n.read ? "read" : ""}`}
                    onClick={() => markNotification(n)}
                  >
                    <i className={`id-notice-dot ${n.kind}`} />
                    <span>
                      <b>{n.title}</b>
                      <small>{n.body}</small>
                    </span>
                    <time>{ago(n.createdAt)}</time>
                  </button>
                ))}
              </div>
            )}
          </section>

          <section className="panel id-panel id-messages-panel" id="messages">
            <div className="id-section-head">
              <div>
                <span className="id-kicker">[ INBOX ]</span>
                <h2>Messages</h2>
                <p className="id-muted">Message students assigned to your domain.</p>
              </div>
            </div>
            <MessagesPage user={user} preOpenUserId={messageTarget} />
          </section>
        </div>

        {/* CONFIRM MODAL & DETAILS DRAWER */}
        {confirm && (
          <div
            className="id-backdrop"
            onMouseDown={(e) => e.target === e.currentTarget && setConfirm(null)}
          >
            <section
              ref={confirmRef}
              className="id-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="id-confirm-title"
            >
              <button
                className="id-close"
                aria-label="Close"
                onClick={() => setConfirm(null)}
              >
                <FiX />
              </button>
              <span className="id-kicker">[ CONFIRM ACTION ]</span>
              <h2 id="id-confirm-title">Block {confirm.student.name}?</h2>
              <p>They will lose access to their student account.</p>
              <div className="id-modal-actions">
                <button className="quiet" onClick={() => setConfirm(null)}>
                  Cancel
                </button>
                <button
                  className="block"
                  onClick={() => changeStatus(confirm.student, confirm.status)}
                >
                  Block student
                </button>
              </div>
            </section>
          </div>
        )}

        {selected && (
          <div
            className="id-backdrop"
            onMouseDown={(e) => e.target === e.currentTarget && setSelected(null)}
          >
            <aside
              ref={drawerRef}
              className="id-drawer"
              role="dialog"
              aria-modal="true"
              aria-labelledby="id-drawer-title"
            >
              <button
                className="id-close"
                aria-label="Close student details"
                onClick={() => setSelected(null)}
              >
                <FiX />
              </button>
              <span className="id-kicker">[ STUDENT DETAILS ]</span>
              <h2 id="id-drawer-title">{selected.name}</h2>
              <p>
                {selected.email} · {selected.domain}
              </p>
              <span className={`id-badge ${selected.status}`}>
                {selected.status}
              </span>
              <button
                type="button"
                className="id-drawer-chat"
                onClick={() => chatWithStudent(selected)}
              >
                <FiMessageSquare />
                Chat with {selected.name}
              </button>

              <h3>Tasks and deadline history</h3>
              {selected.tasks.length ? (
                selected.tasks.map((task) => (
                  <article className="id-detail-card" key={task.id}>
                    <b>{task.title}</b>
                    <p>
                      Due {task.deadline} · {task.status} · {task.progress}%
                    </p>
                    {task.deadlineHistory?.map((h, i) => (
                      <small key={i}>
                        Deadline: {h.oldDate} → {h.newDate} ({ago(h.timestamp)})
                      </small>
                    ))}
                    {task.updates?.map((u) => (
                      <small key={u.id}>
                        Update {u.date}: {u.work} · {u.hours}h · {u.progress}%
                      </small>
                    ))}
                  </article>
                ))
              ) : (
                <p className="id-muted">No tasks yet.</p>
              )}

              <h3>Daily update log</h3>
              {selected.updates.length ? (
                selected.updates.map((u) => (
                  <p className="id-detail-line" key={u.id}>
                    {u.date}: {u.work}
                  </p>
                ))
              ) : (
                <p className="id-muted">No daily updates.</p>
              )}

              <h3>Leave requests</h3>
              {selected.leaves.length ? (
                selected.leaves.map((l) => (
                  <article className="id-detail-card" key={l.id}>
                    <b>
                      {l.from} to {l.to}
                    </b>
                    <p>{l.reason}</p>
                  </article>
                ))
              ) : (
                <p className="id-muted">No leave requests.</p>
              )}
            </aside>
          </div>
        )}
      </main>
    </DashboardLayout>
  );
}
