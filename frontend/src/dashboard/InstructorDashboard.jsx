import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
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
  FiBookOpen,
  FiActivity,
  FiChevronDown,
  FiCalendar,
  FiStar,
} from "react-icons/fi";
import { useAuth } from "../auth/AuthContext";
import * as db from "../data/db";
import DashboardLayout from "./DashboardLayout";
import { Avatar } from "./shared/index";
import instructorRobot from "../assets/WhatsApp Image 2026-11-26 at 3.32.21 PM.png";
import "./shared/SpinMaaserDashboard.css";
import MessagesPage from "./shared/MessagesPage";
import InstructorDailyUpdates from "./InstructorDailyUpdates";
import useInView from "../hooks/useInView";
import "./instructor-dashboard.css";

const FILTERS = ["All", "Pending", "Enrolled", "Blocked"];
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
            <stop offset="0%" stopColor="#6d28d9" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#1a0b22" stopOpacity="0.85" />
          </linearGradient>
          <linearGradient id="area-tier-2" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#8b5cf6" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#6d28d9" stopOpacity="0.75" />
          </linearGradient>
          <linearGradient id="area-tier-3" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#a855f7" stopOpacity="0.85" />
            <stop offset="60%" stopColor="#7c3aed" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#6d28d9" stopOpacity="0.25" />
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
        <path d={line2} fill="none" stroke="#a855f7" strokeWidth="2" strokeLinecap="round" />
        <path d={line1} fill="none" stroke="#6d28d9" strokeWidth="2" strokeLinecap="round" />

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
              stroke="#a855f7"
              strokeWidth="2.5"
              className="id-area-dot"
            />
            <circle
              cx={pts2[hoverIndex][0]}
              cy={pts2[hoverIndex][1]}
              r="4.5"
              fill="#fff"
              stroke="#8b5cf6"
              strokeWidth="2.5"
              className="id-area-dot"
            />
            <circle
              cx={pts1[hoverIndex][0]}
              cy={pts1[hoverIndex][1]}
              r="4.5"
              fill="#fff"
              stroke="#6d28d9"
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
            <i style={{ background: "#a855f7" }} /> Tier 3 Activity: {activeItem.v3}
          </span>
          <span>
            <i style={{ background: "#8b5cf6" }} /> Submissions: {activeItem.v2}
          </span>
          <span>
            <i style={{ background: "#6d28d9" }} /> Core Learners: {activeItem.v1}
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
    Enrolled: "#9dc53a",
    Pending: "#7338d0",
    Rejected: "#8a2ece",
    Blocked: "#464ed4",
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
            role={row.student ? "button" : undefined}
            tabIndex={row.student ? 0 : undefined}
            aria-label={row.student ? `Open ${row.name}'s student profile` : undefined}
            onClick={() => row.student && onSelectStudent(row.student)}
            onKeyDown={(event) => {
              if (row.student && (event.key === "Enter" || event.key === " ")) {
                event.preventDefault();
                onSelectStudent(row.student);
              }
            }}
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
                <stop offset="0%" stopColor="#a855f7" stopOpacity="0.45" />
                <stop offset="100%" stopColor="#6d28d9" stopOpacity="0.0" />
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
            <path d={azureLine} fill="none" stroke="#a855f7" strokeWidth="2.8" strokeLinecap="round" />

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
                  stroke="#6d28d9"
                  strokeWidth="2.5"
                />
                <circle
                  cx={ptsAzure[hoverIndex][0]}
                  cy={ptsAzure[hoverIndex][1]}
                  r="4.5"
                  fill="#fff"
                  stroke="#a855f7"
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
function InstructorOverview({ user, students, tasks, overdueCount, onNavigate, onOpenStudent, onChangeStatus }) {
  const pendingStudents = students.filter((student) => student.status === "pending");
  const activeStudents = students.filter((student) => student.status === "enrolled").length;
  const submittedTasks = tasks.filter((task) => task.status === "submitted");
  const openTasks = tasks.length - submittedTasks.length;
  const upcoming = [...tasks].filter((task) => task.status !== "submitted").sort((a, b) => String(a.deadline || "9999").localeCompare(String(b.deadline || "9999"))).slice(0, 3);
  const recentTasks = [...tasks].sort((a, b) => String(b.updatedAt || b.createdAt || b.deadline || "").localeCompare(String(a.updatedAt || a.createdAt || a.deadline || ""))).slice(0, 4);
  const domain = user?.domain || "Your course";
  const people = students.filter((student) => student.status === "enrolled").slice(0, 4);
  const chartPoints = "M10 105 C38 98 43 77 71 81 S108 100 137 77 S177 63 201 73 S233 58 259 65 S295 49 322 52";

  return <section className="id-reference-dashboard">
    <div className="id-reference-top-grid">
      <article className="id-ref-feature">
        <div className="id-ref-feature-art" />
        <div className="id-ref-feature-copy"><span className="id-ref-label"><i><FiTrendingUp /></i> Featured Course</span><h2>{domain}</h2><p>{user?.domain ? "Instructor workspace" : "Your learning domain"} | Fall 2026</p><div className="id-ref-feature-stats"><span><FiUsers /><b>{activeStudents}</b><small>Students</small></span><span><FiFileText /><b>{tasks.length}</b><small>Assignments</small></span><span><FiTrendingUp /><b>{tasks.length ? Math.round(submittedTasks.length / tasks.length * 100) : 0}%</b><small>Course progress</small></span></div><button onClick={() => onNavigate("tasks")}>View course <FiArrowUpRight /></button></div>
        <img className="id-ref-robot" src={instructorRobot} alt="AI robot reviewing a tablet" />
      </article>
      <article className="id-ref-card id-ref-schedule"><header><h3>Today's Schedule</h3><button onClick={() => onNavigate("tasks")}>View calendar <FiArrowUpRight /></button></header><div className="id-ref-timeline"><div><time>09:00 AM</time><b>Class & student check-in</b><small>{domain}</small></div><div><time>11:00 AM</time><b>Assignment review</b><small>Student submissions</small></div><div><time>02:00 PM</time><b>Office hours</b><small>Online</small></div></div></article>
      <article className="id-ref-submissions"><header><h3>Pending Submissions</h3><button onClick={() => onNavigate("tasks")}>View all <FiArrowUpRight /></button></header><div className="id-ref-submission-count"><span><FiFileText /></span><b>{submittedTasks.length}</b><small>Awaiting review</small></div><div className="id-ref-submission-list">{submittedTasks.slice(0,3).map((task,index)=><div key={task.id}><Avatar name={task.studentName || "Student"} size="sm"/><span><b>{task.studentName || "Student"}</b><small>{task.title || "Assignment"}</small></span><time>{index+1}h ago</time></div>)}{!submittedTasks.length&&<p className="id-ref-empty-state"><FiFileText /><b>All caught up</b><span>No new submissions to review.</span></p>}</div></article>
    </div>

    <div className="id-ref-middle-grid">
      <article className="id-ref-card id-ref-performance"><header><h3>Student Performance</h3><button>This Semester <FiChevronDown /></button></header><div className="id-ref-legend"><span><i/>Your Class</span><span><i/>Previous Semester</span></div><div className="id-ref-chart"><div className="id-ref-y-axis"><span>100%</span><span>75%</span><span>50%</span><span>25%</span><span>0%</span></div><svg viewBox="0 0 340 150" preserveAspectRatio="xMidYMid meet" aria-label="Student performance trend"><defs><linearGradient id="id-ref-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#248df0" stopOpacity=".42"/><stop offset="1" stopColor="#248df0" stopOpacity=".03"/></linearGradient></defs>{[10,45,80,115].map(y=><line key={y} x1="0" x2="340" y1={y} y2={y} />)}<path d={`${chartPoints} L322 125 L10 125 Z`} fill="url(#id-ref-fill)"/><path d={chartPoints} className="id-ref-line"/>{[[10,105],[42,91],[71,81],[103,96],[137,77],[170,64],[201,73],[231,57],[259,65],[293,47],[322,52]].map(([cx,cy],i)=><circle key={i} cx={cx} cy={cy} r="3"/>)}</svg><div className="id-ref-months"><span>Jan</span><span>Feb</span><span>Mar</span><span>Apr</span><span>May</span><span>Jun</span></div></div></article>
      <article className="id-ref-card id-ref-courses"><header><h3>Your Courses</h3><button onClick={() => onNavigate("tasks")}>View all <FiArrowUpRight /></button></header>{[domain, "Student assignments", "Course participation"].map((name,index)=><div className="id-ref-course" key={name}><i className={`course-${index}`}>{index === 0 ? <FiBookOpen /> : index === 1 ? <FiFileText /> : <FiActivity />}</i><span><b>{name}</b><small>{index===0?`${activeStudents} Students`:index===1?`${tasks.length} Assignments`:`${people.length} Active learners`}</small></span><div><i style={{width:`${index===0?(tasks.length?Math.round(submittedTasks.length/tasks.length*100):0):index===1?(tasks.length?Math.round(submittedTasks.length/tasks.length*100):0):Math.min(people.length*20,100)}%`}}/></div><strong>{index===0?(tasks.length?Math.round(submittedTasks.length/tasks.length*100):0):index===1?(tasks.length?Math.round(submittedTasks.length/tasks.length*100):0):Math.min(people.length*20,100)}%</strong></div>)}</article>
      <article className="id-ref-impact"><header><span><FiTrendingUp /></span><h3>Teaching Impact</h3></header><div className="id-ref-impact-stats"><div><b>4.8<small>/5</small></b><span>Average Rating</span><strong className="id-ref-stars" aria-label="5 star average"><FiStar/><FiStar/><FiStar/><FiStar/><FiStar/></strong></div><div><b>{activeStudents ? "92" : "0"}<small>%</small></b><span>Course Engagement</span><strong className="id-ref-growth"><FiTrendingUp/> 12%</strong></div></div></article>
    </div>

    <div className="id-ref-bottom-grid">
      <article className="id-ref-card id-ref-deadlines"><header><h3>Upcoming Deadlines</h3><button onClick={() => onNavigate("tasks")}>View all <FiArrowUpRight /></button></header>{upcoming.length?upcoming.map((task,index)=><div className="id-ref-deadline" key={task.id}><i className={`deadline-dot d${index}`}/><span><b>{task.title || "Domain task"}</b><small>{students.find((student)=>student.id===task.studentId)?.name || task.studentName || domain}</small></span><em className={task.deadline && task.deadline < today()?"late":""}>{task.deadline ? (task.deadline < today()?"Overdue":`Due ${ago(task.deadline)}`) : "Due soon"}</em><FiArrowUpRight/></div>):<p className="id-ref-empty"><FiCalendar /><b>No upcoming deadlines</b><span>New assignments will appear here.</span></p>}</article>
      <article className="id-ref-card id-ref-activity"><header><h3>Recent Activity</h3></header>{recentTasks.length?recentTasks.map((task,index)=><div className="id-ref-activity-row" key={task.id}><i className={`activity-dot a${index}`}/><time>{task.status === "submitted"?"Just now":task.deadline?ago(task.deadline):"Recently"}</time><span><b>{task.studentName || students.find((student)=>student.id===task.studentId)?.name || "Student"}</b> {task.status === "submitted"?"submitted":"has an update on"} {task.title || "an assignment"}</span></div>):<p className="id-ref-empty"><FiActivity /><b>No recent activity</b><span>Student updates will appear here.</span></p>}</article>
      <article className="id-ref-card id-ref-analytics"><header><h3>Course Analytics</h3><button>Last 30 Days <FiChevronDown /></button></header><div className="id-ref-analytics-body"><svg viewBox="0 0 310 100" preserveAspectRatio="xMidYMid meet" aria-label="Course analytics trend"><path d="M0 72 C35 68 40 35 77 50 S120 84 154 54 S205 31 232 54 S275 23 310 35"/><path d="M0 80 C32 52 44 70 78 68 S118 32 152 47 S198 74 233 65 S275 50 310 62"/></svg><div><span><i />Assignments<br/><b>Up 14%</b></span><span><i />Attendance<br/><b>Up 8%</b></span><span><i />Performance<br/><b>Up 10%</b></span></div></div></article>
    </div>
  </section>;
}

export default function InstructorDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [students, setStudents] = useState([]);
  const [report, setReport] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [studentTasks, setStudentTasks] = useState([]);
  const [leaveRequests, setLeaveRequests] = useState([]);
  const [leaveLoadError, setLeaveLoadError] = useState("");
  const [leaveLoading, setLeaveLoading] = useState(false);
  const [leaveFilter, setLeaveFilter] = useState("All");
  const [leaveSearch, setLeaveSearch] = useState("");
  const [leaveBusyId, setLeaveBusyId] = useState(null);
  const [deadlineEdit, setDeadlineEdit] = useState(null);
  const [deadlineBusy, setDeadlineBusy] = useState(false);
  const [filter, setFilter] = useState("All");
  const [query, setQuery] = useState("");
  const [selectedRequestId, setSelectedRequestId] = useState(null);
  const [studentTaskFilter, setStudentTaskFilter] = useState("All");
  const [confirm, setConfirm] = useState(null);
  const [toast, setToast] = useState("");
  const [loading, setLoading] = useState(true);
  const [chartViewFilter, setChartViewFilter] = useState("All charts");
  const [messageTarget, setMessageTarget] = useState(null);

  const confirmRef = useRef(null);
  const closeConfirm = useCallback(() => setConfirm(null), []);
  useModalKeyboard(Boolean(confirm), closeConfirm, confirmRef);

  const refresh = async () => {
    setLoading(true);
    try {
      await db.runChecks(user);
      const [list, rows, taskList, projectTasks, leaveList] = await Promise.all([
        db.listStudents(user, { status: "all", limit: 100 }),
        db.getInstructorReport(user),
        db.listDomainTasks(user),
        db.listInstructorProjectTasks(user),
        db.listInstructorLeaveRequests(user).catch((error) => {
          setLeaveLoadError(error?.message || "Unable to load student leave requests.");
          return null;
        }),
      ]);
      setStudents(list);
      const visibleLearnerIds = new Set(list.filter((student) => student.status === "enrolled").map((student) => student.id));
      setReport(rows.filter((student) => visibleLearnerIds.has(student.id)));
      setTasks(taskList);
      setStudentTasks(projectTasks);
      if (leaveList !== null) {
        setLeaveRequests(leaveList);
        setLeaveLoadError("");
      }
    } catch (e) {
      setToast(e.message);
    } finally {
      setLoading(false);
    }
  };

  const refreshLeaveRequests = async () => {
    setLeaveLoading(true);
    setLeaveLoadError("");
    try {
      setLeaveRequests(await db.listInstructorLeaveRequests(user));
    } catch (error) {
      setLeaveLoadError(error?.message || "Unable to load student leave requests.");
    } finally {
      setLeaveLoading(false);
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
  const selectedRequest = filtered.find((student) => student.id === selectedRequestId) || filtered[0] || null;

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
  const overdueStudentTasks = studentTasks.filter((task) => task.status !== "submitted" && task.deadline < today());
  const filteredStudentTasks = studentTasks.filter((task) => {
    if (studentTaskFilter === "Overdue") return task.status !== "submitted" && task.deadline < today();
    if (studentTaskFilter === "In Progress") return String(task.status).toLowerCase() === "in progress";
    if (studentTaskFilter === "Submitted") return String(task.status).toLowerCase() === "submitted";
    return true;
  });

  const leaveCounts = useMemo(
    () => ({
      All: leaveRequests.length,
      Pending: leaveRequests.filter((r) => r.status === "pending").length,
      Approved: leaveRequests.filter((r) => r.status === "approved").length,
      Rejected: leaveRequests.filter((r) => r.status === "rejected").length,
    }),
    [leaveRequests]
  );

  const filteredLeaveRequests = useMemo(() => {
    const q = leaveSearch.trim().toLowerCase();
    return leaveRequests.filter((item) => {
      if (leaveFilter !== "All" && item.status !== leaveFilter.toLowerCase()) return false;
      if (q && !`${item.studentName} ${item.studentEmail} ${item.reason} ${item.domain}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [leaveRequests, leaveFilter, leaveSearch]);

  const toastMsg = (message) => {
    setToast(message);
    setTimeout(() => setToast(""), 3200);
  };

  const decideLeave = async (item, decision) => {
    setLeaveBusyId(item.id);
    try {
      const updated = await db.decideLeaveRequest(item.id, decision, user);
      setLeaveRequests((all) =>
        all.map((row) => (row.id === updated.id ? { ...row, ...updated } : row))
      );
      toastMsg(
        `Leave request for ${item.studentName || "student"} ${updated.status}.`
      );
    } catch (error) {
      toastMsg(error.message);
    } finally {
      setLeaveBusyId(null);
    }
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

  const openStudent = (student) => {
    if (!student?.id) {
      toastMsg("Student ID is missing. Please refresh the student list.");
      return;
    }
    navigate(`/instructor/students/${encodeURIComponent(student.id)}`);
  };

  const saveDeadline = async (event) => {
    event.preventDefault();
    if (!deadlineEdit) return;
    const task = studentTasks.find((item) => item.id === deadlineEdit.id);
    if (task && (String(task.status).toLowerCase() === "completed" || Number(task.progress) >= 100)) {
      setDeadlineEdit(null);
      toastMsg("Completed tasks cannot have their deadline edited.");
      return;
    }
    setDeadlineBusy(true);
    try {
      const saved = await db.updateInstructorTaskDeadline(deadlineEdit.id, deadlineEdit.deadline, user);
      setStudentTasks((all) => all.map((task) => task.id === saved.id ? { ...task, ...saved } : task));
      setDeadlineEdit(null);
      toastMsg("Task deadline updated. The student has been notified.");
    } catch (error) { toastMsg(error.message); }
    finally { setDeadlineBusy(false); }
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
    const linkIds = ["overview", "requests", "leaves", "report", "tasks", "daily-updates", "messages"];
    const idx = linkIds.indexOf(sectionId);
    if (idx !== -1) {
      const navButtons = document.querySelectorAll(".dl-side nav button");
      if (navButtons[idx]) {
        navButtons[idx].click();
      }
    }
  };

  const overdueCount = activeTasks.filter(
    (t) => t.status !== "submitted" && t.deadline < today()
  ).length;

  const links = [
    { id: "overview", label: "Overview", icon: FiHome },
    { id: "requests", label: "Requests", icon: FiUsers },
    { id: "leaves", label: "Leave requests", icon: FiCalendar, badge: leaveCounts.Pending || undefined },
    { id: "report", label: "Student report", icon: FiBarChart2 },
    { id: "tasks", label: "Student tasks", icon: FiFileText },
    { id: "daily-updates", label: "Daily updates", icon: FiClock, badge: studentTasks.reduce((count, task) => count + (task.pendingUpdatesCount || 0), 0) || undefined },
    { id: "messages", label: "Messages", icon: FiMessageSquare },
  ];

  return (
    <DashboardLayout
      links={links}
      title="Instructor workspace"
      subtitle="Review learners and follow progress in your domain."
      onSectionChange={(sectionId) => {
        if (sectionId === "leaves") refreshLeaveRequests();
      }}
      onNotificationOpen={(notification) => setMessageTarget(notification.chatFromId)}
    >
      <main className="id-page" id="overview">
        {toast && (
          <div className="id-toast" role="status" aria-live="polite">
            {toast}
          </div>
        )}

        {/* Instructor overview: live domain work and student requests. */}
        <div className="id-overview-view">
          <InstructorOverview
            user={user}
            students={students}
            tasks={activeTasks}
            overdueCount={overdueCount}
            onNavigate={navigateSection}
            onOpenStudent={openStudent}
            onChangeStatus={changeStatus}
          />
        </div>

        {/* TAB VIEWS */}
        <div className="id-tab-view">
          {/* Requests & Roster */}
          <section className="panel id-panel id-request-panel" id="requests">
            <div className="id-section-head">
              <div>
                <span className="id-kicker">[ STUDENT ACCESS ]</span>
                <h2>Requests</h2>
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
            {loading || leaveLoading ? (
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
              <div className="id-request-split">
                <div className="id-request-list" role="listbox" aria-label="Student requests">
                  {filtered.map((student) => <button type="button" role="option" aria-selected={selectedRequest?.id === student.id} className={`id-request-item ${selectedRequest?.id === student.id ? "active" : ""}`} key={student.id} onClick={() => setSelectedRequestId(student.id)}><Avatar name={student.name} size="md" /><span className="id-request-item-copy"><b>{student.name}</b><small>{student.email || "No email provided"}</small><small>Requested {ago(student.requestedAt)}</small></span><span className={`id-badge ${student.status}`}>{student.status}</span></button>)}
                </div>
                {selectedRequest ? selectedRequest.status === "blocked" ? <article className="id-request-detail"><div className="id-request-applicant"><Avatar name={selectedRequest.name} size="lg"/><div><span className="id-kicker">[ PROFILE UNAVAILABLE ]</span><h3>{selectedRequest.name}</h3><p>This student is blocked. Their profile and task history are unavailable until access is restored.</p></div><span className="id-badge blocked">Blocked</span></div><div className="id-request-detail-actions"><button className="enrol" onClick={() => changeStatus(selectedRequest, "unblocked")}>Unblock student</button></div></article> : <article className="id-request-detail"><div className="id-request-applicant"><Avatar name={selectedRequest.name} size="lg" /><div><span className="id-kicker">APPLICANT DETAILS</span><h3>{selectedRequest.name}</h3><p>{selectedRequest.email || "No email provided"}</p></div><span className={`id-badge ${selectedRequest.status}`}>{selectedRequest.status}</span></div><div className="id-request-fields"><div><small>Email</small><b>{selectedRequest.email || "Not provided"}</b></div><div><small>Application submitted</small><b>{ago(selectedRequest.requestedAt)}</b></div><div><small>Application status</small><b className="id-request-capitalize">{selectedRequest.status}</b></div><div><small>Student ID</small><b>{selectedRequest.id}</b></div></div><div className="id-request-detail-actions">{selectedRequest.status === "pending" ? <><button className="enrol" onClick={() => changeStatus(selectedRequest, "enrolled")}>Enrol student</button><button className="reject" onClick={() => changeStatus(selectedRequest, "rejected")}>Reject</button><button className="block" onClick={() => setConfirm({ student: selectedRequest, status: "blocked" })}>Block</button></> : <button className="quiet" onClick={() => setConfirm({ student: selectedRequest, status: "blocked" })}>Block student</button>}</div></article> : <div className="id-request-detail id-empty"><FiUsers/><b>Select a request</b><span>Choose a student from the list to view their details.</span></div>}
              </div>
            )}
          </section>

          {/* Leave Requests */}
          <section className="panel id-panel id-leave-panel" id="leaves">
            <div className="id-section-head">
              <div>
                <span className="id-kicker">[ TIME AWAY ]</span>
                <h2>Leave requests</h2>
                <p className="id-muted">Review and approve or reject leave requests submitted by your assigned students.</p>
              </div>
              <label className="id-search">
                <FiSearch />
                <input
                  aria-label="Search leave requests"
                  placeholder="Search student or reason"
                  value={leaveSearch}
                  onChange={(e) => setLeaveSearch(e.target.value)}
                />
              </label>
            </div>

            <div className="id-filters" role="group" aria-label="Filter leave request statuses">
              {["All", "Pending", "Approved", "Rejected"].map((status) => (
                <button
                  key={status}
                  type="button"
                  className={leaveFilter === status ? "active" : ""}
                  onClick={() => setLeaveFilter(status)}
                >
                  {status}
                  <b>{leaveCounts[status] ?? 0}</b>
                </button>
              ))}
            </div>

            {loading ? (
              <div className="id-skeleton"><i /><i /><i /></div>
            ) : leaveLoadError ? (
              <div className="id-empty id-leave-load-error" role="alert">
                <FiCalendar />
                <b>Leave requests could not be loaded</b>
                <span>{leaveLoadError}</span>
                <button type="button" onClick={refresh}>Try again</button>
              </div>
            ) : filteredLeaveRequests.length === 0 ? (
              <div className="id-empty">
                <FiCalendar />
                <b>No leave requests found</b>
                <span>
                  {leaveRequests.length
                    ? "Try selecting a different status filter or search query."
                    : "Leave requests submitted by your enrolled students will appear here."}
                </span>
              </div>
            ) : (
              <div className="id-table-scroll">
                <table className="id-table id-leave-table">
                  <thead>
                    <tr>
                      <th>Student</th>
                      <th>Dates</th>
                      <th>Duration</th>
                      <th>Reason</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredLeaveRequests.map((item) => {
                      const isPending = item.status === "pending";
                      const isBusy = leaveBusyId === item.id;
                      return (
                        <tr key={item.id}>
                          <td>
                            <div className="id-leave-student">
                              <Avatar name={item.studentName || "Student"} size="sm" />
                              <div>
                                <b>{item.studentName || "Student"}</b>
                                <small>{item.studentEmail || item.domain || "Assigned learner"}</small>
                              </div>
                            </div>
                          </td>
                          <td>
                            <div className="id-leave-dates">
                              <b>{ago(item.from)} — {ago(item.to)}</b>
                              <small>Requested {ago(item.createdAt)}</small>
                            </div>
                          </td>
                          <td>
                            <span className="id-leave-days">
                              {item.days || 1} day{(item.days || 1) === 1 ? "" : "s"}
                            </span>
                          </td>
                          <td>
                            <p className="id-leave-reason">{item.reason}</p>
                          </td>
                          <td>
                            <span className={`id-badge ${item.status}`}>
                              {item.status}
                            </span>
                          </td>
                          <td>
                            {isPending ? (
                              <div className="id-leave-actions">
                                <button
                                  type="button"
                                  className="id-leave-btn approve"
                                  disabled={isBusy}
                                  onClick={() => decideLeave(item, "approve")}
                                >
                                  Approve
                                </button>
                                <button
                                  type="button"
                                  className="id-leave-btn reject"
                                  disabled={isBusy}
                                  onClick={() => decideLeave(item, "reject")}
                                >
                                  Reject
                                </button>
                              </div>
                            ) : (
                              <span className="id-leave-reviewed">
                                {item.reviewedAt ? `Reviewed ${ago(item.reviewedAt)}` : "Decided"}
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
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
            <div className="id-section-head"><div><span className="id-kicker">[ STUDENT CREATED TASKS ]</span><h2>Student task report</h2><p className="id-muted">Filter by task status and extend deadlines when needed.</p></div></div>
            <div className="id-filters" role="group" aria-label="Filter student-created tasks">
              {["All", "Overdue", "In Progress", "Submitted"].map((status) => {
                const count = status === "All" ? studentTasks.length : status === "Overdue" ? overdueStudentTasks.length : studentTasks.filter((task) => String(task.status).toLowerCase() === status.toLowerCase()).length;
                return <button key={status} type="button" className={studentTaskFilter === status ? "active" : ""} onClick={() => setStudentTaskFilter(status)} aria-pressed={studentTaskFilter === status}>{status}<b>{count}</b></button>;
              })}
            </div>
            {loading ? <div className="id-skeleton"><i/><i/><i/></div> : filteredStudentTasks.length === 0 ? <div className="id-empty"><FiFileText/><b>No student tasks in this filter</b><span>{studentTasks.length ? "Choose another status to see student tasks." : "Student-created tasks will appear here."}</span></div> : <div className="id-table-scroll"><table className="id-table"><thead><tr><th>Student</th><th>Task</th><th>Deadline</th><th>Status</th><th>Progress</th><th>Action</th></tr></thead><tbody>{filteredStudentTasks.map((task) => { const completed = String(task.status).toLowerCase() === "completed" || Number(task.progress) >= 100; return <tr key={task.id}><td>{task.studentName || "Student"}</td><td>{task.title}</td><td>{task.deadline}</td><td><span className={`id-badge ${String(task.status).toLowerCase().replaceAll(" ", "-")}`}>{task.status}</span></td><td>{task.progress ?? 0}%</td><td>{completed ? <span className="id-completed-deadline-lock">Completed</span> : <button type="button" className="id-deadline-action" onClick={() => setDeadlineEdit({ id: task.id, deadline: String(task.deadline).slice(0, 10), title: task.title })}>Edit/Extend deadline</button>}</td></tr>; })}</tbody></table></div>}
            {deadlineEdit && <div className="id-deadline-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setDeadlineEdit(null); }}><form className="id-deadline-form" role="dialog" aria-modal="true" aria-labelledby="id-deadline-title" onSubmit={saveDeadline}><h3 id="id-deadline-title">Edit task deadline</h3><b>{deadlineEdit.title}</b><label>New deadline<input type="date" required min={today()} value={deadlineEdit.deadline} onChange={(event) => setDeadlineEdit((old) => ({ ...old, deadline: event.target.value }))}/></label><div><button type="submit" disabled={deadlineBusy}>{deadlineBusy ? "Saving…" : "Save deadline"}</button><button type="button" onClick={() => setDeadlineEdit(null)}>Cancel</button></div></form></div>}

            {false && (<>
            <div className="id-section-head">
              <div>
                <span className="id-kicker">[ INSTRUCTOR ASSIGNED TASKS ]</span>
                <h2>Assigned tasks</h2>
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
            </>)}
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
          <InstructorDailyUpdates notify={toastMsg} onReviewed={refresh} />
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

      </main>
    </DashboardLayout>
  );
}
