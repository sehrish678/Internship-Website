import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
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
  FiCalendar,
  FiSettings,
} from "react-icons/fi";
import { useAuth } from "../auth/AuthContext";
import * as db from "../data/db";
import DashboardLayout from "./DashboardLayout";
import { Avatar } from "./shared/index";
import instructorRobot from "../assets/WhatsApp Image 2026-11-26 at 3.32.21 PM.png";
import "./shared/SpinMaaserDashboard.css";
import MessagesPage from "./shared/MessagesPage";
import WorkspaceSettings from "./WorkspaceSettings";
import InstructorDailyUpdates from "./InstructorDailyUpdates";
import useInView from "../hooks/useInView";
import "./instructor-dashboard.css";
import "./instructor-student-profile.css";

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
function StudentOverviewDonut({ enrolled, pending, blocked, onNavigate }) {
  const [active, setActive] = useState(null);

  const items = [
    { label: "Enrolled", count: enrolled, color: "#2783d4" },
    { label: "Pending requests", count: pending, color: "#8056dc" },
    { label: "Blocked", count: blocked, color: "#ffad32" },
  ];
  const total = items.reduce((sum, item) => sum + item.count, 0);

  const r = 54;
  const circumference = 2 * Math.PI * r;
  const visible = items.filter((item) => item.count > 0).length;
  let offset = 0;
  const segments = items.map((item) => {
    const length = total ? (item.count / total) * circumference : 0;
    const seg = { ...item, length, offset };
    offset += length;
    return seg;
  });

  const shown = active ? items.find((item) => item.label === active) : null;

  return (
    <div className="id-so-body">
      <svg className="id-so-donut" viewBox="0 0 140 140" role="img" aria-label="Students by status">
        <circle cx="70" cy="70" r={r} className="id-so-track" />
        <g transform="rotate(-90 70 70)">
          {segments.map((seg) =>
            seg.count > 0 ? (
              <circle
                key={seg.label}
                cx="70"
                cy="70"
                r={r}
                fill="none"
                stroke={seg.color}
                strokeWidth={active === seg.label ? 20 : 16}
                strokeDasharray={`${Math.max(seg.length - (visible > 1 ? 3 : 0), 0)} ${circumference}`}
                strokeDashoffset={-seg.offset}
                opacity={active && active !== seg.label ? 0.35 : 1}
                className="id-so-slice"
                onPointerEnter={() => setActive(seg.label)}
                onPointerLeave={() => setActive(null)}
              />
            ) : null
          )}
        </g>
        <text x="70" y="68" textAnchor="middle" className="id-so-total">
          {shown ? shown.count : total}
        </text>
        <text x="70" y="86" textAnchor="middle" className="id-so-caption">
          {shown ? shown.label : "STUDENTS"}
        </text>
      </svg>

      <div className="id-so-legend">
        {items.map((item) => {
          const pct = total ? Math.round((item.count / total) * 100) : 0;
          return (
            <button
              type="button"
              key={item.label}
              className={`id-so-row ${active === item.label ? "active" : ""}`}
              onClick={() => onNavigate("requests")}
              onPointerEnter={() => setActive(item.label)}
              onPointerLeave={() => setActive(null)}
              onFocus={() => setActive(item.label)}
              onBlur={() => setActive(null)}
            >
              <i style={{ background: item.color }} />
              <span>{item.label}</span>
              <b>{item.count}</b>
              <em>{pct}%</em>
              <div className="id-so-bar">
                <div style={{ width: `${pct}%`, background: item.color }} />
              </div>
            </button>
          );
        })}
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
              <Avatar name={row.name} src={row.student?.avatarUrl} size="sm" />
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
function InstructorOverview({ user, students, tasks, studentTasks = [], pendingProgressUpdates = [], overdueCount, onNavigate, onOpenEnrollmentRequest, onOpenProgressRequest, onOpenStudent, onMessageStudent, onChangeStatus }) {
  const pendingStudents = students.filter((student) => student.status === "pending");
  const activeStudents = students.filter((student) => student.status === "enrolled").length;
  const submittedTasks = tasks.filter((task) => task.status === "submitted");
  const completedStudentTasks = studentTasks.filter((task) => String(task.status).toLowerCase() === "completed" || Number(task.progress) >= 100);
  const studentTaskCompletion = studentTasks.length ? Math.round(completedStudentTasks.length / studentTasks.length * 100) : 0;
  const upcoming = [...studentTasks].filter((task) => String(task.status).toLowerCase() !== "completed" && Number(task.progress) < 100 && task.deadline).sort((a, b) => String(a.deadline).localeCompare(String(b.deadline))).slice(0, 3);
  const recentTasks = [...studentTasks].sort((a, b) => String(b.updatedAt || b.createdAt || "").localeCompare(String(a.updatedAt || a.createdAt || ""))).slice(0, 4);
  const domain = user?.domain || "Your course";
  const people = students.filter((student) => student.status === "enrolled").slice(0, 4);

  return <section className="id-reference-dashboard"><div className="id-reference-main">
    <div className="id-reference-top-grid">
      <article className="id-ref-feature">
        <div className="id-ref-feature-art" />
        <div className="id-ref-feature-copy"><span className="id-ref-label"><i><FiTrendingUp /></i> Featured Course</span><h2>{domain}</h2><p>{user?.domain ? "Instructor workspace" : "Your learning domain"}</p><div className="id-ref-feature-stats"><span><FiUsers /><b>{activeStudents}</b><small>Students</small></span><span><FiFileText /><b>{studentTasks.length}</b><small>Student tasks</small></span><span><FiTrendingUp /><b>{studentTaskCompletion}%</b><small>Tasks completed</small></span></div><button onClick={() => onNavigate("tasks")}>View course <FiArrowUpRight /></button></div>
        <img className="id-ref-robot" src={instructorRobot} alt="AI robot reviewing a tablet" />
      </article>
<article className="id-ref-card id-ref-schedule">
  <header>
    <h3>Student Overview</h3>
    <button onClick={() => onNavigate("requests")}>View roster <FiArrowUpRight /></button>
  </header>
  <StudentOverviewDonut
    enrolled={activeStudents}
    pending={pendingStudents.length}
    blocked={students.filter((student) => student.status === "blocked").length}
    onNavigate={onNavigate}
  />
  <p className="id-ref-roster-note">{domain}</p>
    </article>      <article className="id-ref-submissions"><header><h3>Pending Submissions</h3><button onClick={() => onNavigate("tasks")}>View all <FiArrowUpRight /></button></header><div className="id-ref-submission-count"><span><FiFileText /></span><b>{submittedTasks.length}</b><small>Awaiting review</small></div><div className="id-ref-submission-list">{submittedTasks.slice(0,3).map((task,index)=><div key={task.id}><Avatar name={task.studentName || "Student"} size="sm"/><span><b>{task.studentName || "Student"}</b><small>{task.title || "Assignment"}</small></span><button type="button" className="id-chat-student-link" onClick={() => onMessageStudent({ id: task.studentId, name: task.studentName })} aria-label={`Message ${task.studentName || "student"}`}>Message</button><time>{index+1}h ago</time></div>)}{!submittedTasks.length&&<p className="id-ref-empty-state"><FiFileText /><b>All caught up</b><span>No new submissions to review.</span></p>}</div></article>
    </div>



    <div className="id-ref-bottom-grid">
      <article className="id-ref-card id-ref-deadlines"><header><h3>Upcoming Deadlines</h3><button onClick={() => onNavigate("tasks")}>View all <FiArrowUpRight /></button></header>{upcoming.length?upcoming.map((task,index)=><button type="button" className="id-ref-deadline" key={task.id} onClick={()=>onNavigate("tasks")}><i className={`deadline-dot d${index}`}/><span><b>{task.title || "Student task"}</b><small>{students.find((student)=>student.id===task.studentId)?.name || task.studentName || "Student"}</small></span><em className={task.deadline < today()?"late":""}>{task.deadline < today()?"Overdue":`Due ${ago(task.deadline)}`}</em><FiArrowUpRight/></button>):<p className="id-ref-empty"><FiCalendar /><b>No open student deadlines</b><span>Deadlines will appear here when students create tasks.</span></p>}</article>
      <article className="id-ref-card id-ref-activity"><header><h3>Recent Activity</h3></header>{recentTasks.length?recentTasks.map((task,index)=><button type="button" className="id-ref-activity-row" key={task.id} onClick={()=>onNavigate("tasks")}><i className={`activity-dot a${index}`}/><time>{task.updatedAt || task.createdAt ? ago(task.updatedAt || task.createdAt) : "Date unavailable"}</time><span><b>{task.studentName || students.find((student)=>student.id===task.studentId)?.name || "Student"}</b> {String(task.status).toLowerCase() === "submitted"?"submitted":"updated"} {task.title || "a task"} · {task.status || "Status unavailable"}</span><FiArrowUpRight aria-hidden="true"/></button>):<p className="id-ref-empty"><FiActivity /><b>No student task activity yet</b><span>Task updates will appear here.</span></p>}</article>
    </div>
  </div><aside className="id-ref-notifications">
  <header className="id-req-head">
    <div>
      <span className="id-req-kicker">Inbox</span>
      <h3>Requests &amp; approvals</h3>
    </div>
    <span className="id-req-total">
      {pendingStudents.length + pendingProgressUpdates.length}
    </span>
  </header>

  <div className="id-req-group">
    <span>Course enrollment</span>
    <b>{pendingStudents.length}</b>
  </div>
  {pendingStudents.length ? (
    pendingStudents.map((student, i) => (
      <button
        type="button"
        key={student.id}
        className={`id-req-row tone-${i % 3}`}
        onClick={() => onOpenEnrollmentRequest(student.id)}
      >
        <Avatar name={student.name} src={student.avatarUrl} size="md" />
        <span className="id-req-copy">
          <b>{student.name}</b>
          <small>Requested to join {domain}</small>
        </span>
        <span className="id-req-meta">
          <em className="id-req-pill enroll">Pending</em>
          <small>{ago(student.requestedAt)}</small>
        </span>
      </button>
    ))
  ) : (
    <p className="id-req-empty"><FiCheckCircle /> No enrollment requests</p>
  )}

  <div className="id-req-group">
    <span>Progress approval</span>
    <b>{pendingProgressUpdates.length}</b>
  </div>
  {pendingProgressUpdates.length ? (
    pendingProgressUpdates.map((update, i) => (
      <button
        type="button"
        key={update.id}
        className={`id-req-row tone-${(i + 1) % 3}`}
        onClick={() => onOpenProgressRequest(update.id)}
      >
        <Avatar name={update.studentName || "Student"} src={students.find((item) => item.id === update.studentId)?.avatarUrl} size="md" />
        <span className="id-req-copy">
          <b>{update.studentName || "Student"}</b>
          <small>{update.taskTitle || "Task"}</small>
        </span>
        <span className="id-req-meta">
          <em className="id-req-pill progress">
            {update.claimedProgress == null ? "Review" : `${update.claimedProgress}%`}
          </em>
          <small>{ago(update.createdAt)}</small>
        </span>
      </button>
    ))
  ) : (
    <p className="id-req-empty"><FiCheckCircle /> No progress approvals waiting</p>
  )}
</aside></section>;
}

export default function InstructorDashboard() {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [students, setStudents] = useState([]);
  const [report, setReport] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [studentTasks, setStudentTasks] = useState([]);
  const [pendingProgressUpdates, setPendingProgressUpdates] = useState([]);
  const [focusedProgressUpdateId, setFocusedProgressUpdateId] = useState(null);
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
  const [messageTargetName, setMessageTargetName] = useState("");

  const confirmRef = useRef(null);
  const closeConfirm = useCallback(() => setConfirm(null), []);
  useModalKeyboard(Boolean(confirm), closeConfirm, confirmRef);

  const refresh = async () => {
    setLoading(true);
    try {
      await db.runChecks(user);
      const [list, rows, taskList, projectTasks, leaveList, progressResult] = await Promise.all([
        db.listStudents(user, { status: "all", limit: 100 }),
        db.getInstructorReport(user),
        db.listDomainTasks(user),
        db.listInstructorProjectTasks(user),
        db.listInstructorLeaveRequests(user).catch((error) => {
          setLeaveLoadError(error?.message || "Unable to load student leave requests.");
          return null;
        }),
        db.listInstructorDailyUpdates(user, { status: "pending" }).catch(() => ({ updates: [] })),
      ]);
      setStudents(list);
      const visibleLearnerIds = new Set(list.filter((student) => student.status === "enrolled").map((student) => student.id));
      setReport(rows.filter((student) => visibleLearnerIds.has(student.id)));
      setTasks(taskList);
      setStudentTasks(projectTasks);
      setPendingProgressUpdates(progressResult?.updates || progressResult?.items || []);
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
  const liveReport = useMemo(() => {
  const isDone = (t) =>
    ["completed", "submitted"].includes(String(t.status).toLowerCase()) ||
    Number(t.progress) >= 100;
  const todayStr = today();

  return students
    .filter((student) => student.status === "enrolled")
    .map((student) => {
      const mine = studentTasks.filter((t) => t.studentId === student.id);
      const open = mine.filter((t) => !isDone(t));

      const nextDeadline = open
        .filter((t) => t.deadline)
        .map((t) => String(t.deadline).slice(0, 10))
        .sort()[0];

      const lastUpdate = mine
        .map((t) => t.updatedAt || t.createdAt)
        .filter(Boolean)
        .sort()
        .pop();

      const leaveDays = leaveRequests
        .filter(
          (r) =>
            r.status === "approved" &&
            (r.studentId === student.id ||
              (r.studentEmail && r.studentEmail === student.email))
        )
        .reduce((sum, r) => sum + (Number(r.days) || 1), 0);

      return {
        id: student.id,
        name: student.name,
        email: student.email,
        status: student.status,
        tasksTotal: mine.length,
        tasksSubmitted: mine.filter(isDone).length,
        nextDeadline: ago(nextDeadline),
        lastUpdate: ago(lastUpdate),
        missedDeadlines: open.filter(
          (t) => t.deadline && String(t.deadline).slice(0, 10) < todayStr
        ).length,
        leaveDays,
      };
    });
}, [students, studentTasks, leaveRequests]);

  const selectedReport = liveReport.find((row) => row.id === selectedRequest?.id) || null;
  const filteredReport = useMemo(
    () =>
      liveReport.filter(
        (student) =>
          (filter === "All" || student.status === filter.toLowerCase()) &&
          student.name.toLowerCase().includes(query.toLowerCase())
      ),
    [liveReport, filter, query]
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

  const messageStudent = (student) => {
    if (!student?.id) return;
    setMessageTarget(student.id);
    setMessageTargetName(student.name || "Student");
    navigateSection("messages");
  };

  const openEnrollmentRequest = (studentId) => {
    setFilter("All");
    setQuery("");
    setSelectedRequestId(studentId);
    navigateSection("requests");
  };

  const openProgressRequest = (updateId) => {
    setFocusedProgressUpdateId(updateId);
    navigateSection("daily-updates");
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

  const navigateSection = useCallback((sectionId) => {
    const linkIds = ["overview", "requests", "leaves", "report", "tasks", "daily-updates", "messages", "settings"];
    const idx = linkIds.indexOf(sectionId);
    if (idx !== -1) {
      const navButtons = document.querySelectorAll(".dl-side nav button");
      if (navButtons[idx]) {
        navButtons[idx].click();
      }
    }
  }, []);

  useEffect(() => {
    const targetId = location.state?.messageTargetId;
    if (!targetId) return undefined;

    setMessageTarget(targetId);
    setMessageTargetName(location.state.messageTargetName || "");
    const frame = window.requestAnimationFrame(() => {
      navigateSection("messages");
      navigate(location.pathname, { replace: true, state: null });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [location.pathname, location.state, navigate, navigateSection]);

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
    { id: "settings", label: "Settings", icon: FiSettings },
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
            studentTasks={studentTasks}
            pendingProgressUpdates={pendingProgressUpdates}
            overdueCount={overdueCount}
            onNavigate={navigateSection}
            onOpenEnrollmentRequest={openEnrollmentRequest}
            onOpenProgressRequest={openProgressRequest}
            onOpenStudent={openStudent}
            onMessageStudent={messageStudent}
            onChangeStatus={changeStatus}
          />
        </div>

        {/* TAB VIEWS */}
        <div className="id-tab-view">
          {/* Requests & Roster */}
         {/* Requests & Roster */}
<section className="panel id-panel id-request-panel" id="requests">
  <div className="rq-head">
    <div>
      <h2>Requests</h2>
      <p>Review applicants and manage access to your course.</p>
    </div>
    <label className="rq-search">
      <FiSearch />
      <input
        aria-label="Search students by name"
        placeholder="Search students"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
    </label>
  </div>

  <div className="rq-tabs" role="tablist" aria-label="Filter student statuses">
    {FILTERS.map((item) => (
      <button
        key={item}
        type="button"
        role="tab"
        aria-selected={filter === item}
        className={filter === item ? "active" : ""}
        onClick={() => setFilter(item)}
      >
        {item}
        <b>{item === "All" ? students.length : counts[item] || 0}</b>
      </button>
    ))}
  </div>

  {loading || leaveLoading ? (
    <div className="id-skeleton"><i /><i /><i /></div>
  ) : filtered.length === 0 ? (
    <div className="id-empty">
      <FiUsers />
      <b>No students match</b>
      <span>Try another status or search.</span>
    </div>
  ) : (
    <div className="rq-split">
      {/* Left: list */}
      <div className="rq-list" role="listbox" aria-label="Student requests">
        {filtered.map((student) => (
          <button
            type="button"
            role="option"
            aria-selected={selectedRequest?.id === student.id}
            key={student.id}
            className={`rq-item ${selectedRequest?.id === student.id ? "active" : ""}`}
            onClick={() => setSelectedRequestId(student.id)}
          >
            <Avatar name={student.name} src={student.avatarUrl} size="md" />
            <span className="rq-item-copy">
              <b>{student.name}</b>
              <small>{student.email || "No email provided"}</small>
            </span>
            <span className="rq-item-side">
              <span className={`rq-status ${student.status}`}>{student.status}</span>
              <small>{ago(student.requestedAt)}</small>
            </span>
          </button>
        ))}
      </div>

      {/* Right: details */}
      {selectedRequest ? (
        <article className="rq-detail">
          <header className="rq-detail-head">
            <Avatar name={selectedRequest.name} src={selectedRequest.avatarUrl} size="lg" />
            <div className="rq-detail-id">
              <h3>{selectedRequest.name}</h3>
              <p>{selectedRequest.email || "No email provided"}</p>
            </div>
            <span className={`rq-status ${selectedRequest.status}`}>{selectedRequest.status}</span>
          </header>

          {selectedRequest.status === "blocked" && (
            <p className="rq-notice">
              This student is blocked. Their profile and task history stay hidden until access is restored.
            </p>
          )}

          <section className="rq-section">
            <h4>Application</h4>
            <dl className="rq-fields">
              <div><dt>Submitted</dt><dd>{ago(selectedRequest.requestedAt)}</dd></div>
              <div><dt>Status</dt><dd className="rq-cap">{selectedRequest.status}</dd></div>
              <div><dt>Course</dt><dd>{user?.domain || "—"}</dd></div>
              <div><dt>Reference</dt><dd title={selectedRequest.id}>#{String(selectedRequest.id).slice(0, 8)}</dd></div>
            </dl>
          </section>

          {selectedRequest.status !== "blocked" && (
            <section className="rq-section">
              <h4>Progress</h4>
              {selectedReport ? (
                <div className="rq-stats">
                  <div><b>{selectedReport.tasksSubmitted ?? 0}/{selectedReport.tasksTotal ?? 0}</b><span>Tasks submitted</span></div>
                  <div><b>{selectedReport.missedDeadlines ?? 0}</b><span>Missed deadlines</span></div>
                  <div><b>{selectedReport.leaveDays ?? 0}</b><span>Leave days</span></div>
                  <div><b>{selectedReport.lastUpdate || "—"}</b><span>Last update</span></div>
                </div>
              ) : (
                <p className="rq-muted">Progress appears here once the student is enrolled.</p>
              )}
            </section>
          )}

          <footer className="rq-actions">
            {selectedRequest.status === "pending" && (
              <>
                <button type="button" className="rq-btn primary" onClick={() => changeStatus(selectedRequest, "enrolled")}>Enrol student</button>
                <button type="button" className="rq-btn" onClick={() => changeStatus(selectedRequest, "rejected")}>Reject</button>
                <button type="button" className="rq-btn danger" onClick={() => setConfirm({ student: selectedRequest, status: "blocked" })}>Block</button>
              </>
            )}
            {selectedRequest.status === "enrolled" && (
              <>
                <button type="button" className="rq-btn primary" onClick={() => openStudent(selectedRequest)}>View full profile</button>
                <button type="button" className="rq-btn" onClick={() => messageStudent(selectedRequest)}>Message student</button>
                <button type="button" className="rq-btn danger" onClick={() => setConfirm({ student: selectedRequest, status: "blocked" })}>Block student</button>
              </>
            )}
            {selectedRequest.status === "rejected" && (
              <button type="button" className="rq-btn danger" onClick={() => setConfirm({ student: selectedRequest, status: "blocked" })}>Block student</button>
            )}
            {selectedRequest.status === "blocked" && (
              <button type="button" className="rq-btn primary" onClick={() => changeStatus(selectedRequest, "unblocked")}>Unblock student</button>
            )}
          </footer>
        </article>
      ) : (
        <div className="rq-detail rq-empty-detail">
          <FiUsers />
          <b>Select a request</b>
          <span>Choose a student from the list to see their details.</span>
        </div>
      )}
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
                          <button type="button" className="id-inline-chat" onClick={() => messageStudent(s)} aria-label={`Message ${s.name}`}>Message</button>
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
            {loading ? <div className="id-task-loading" role="status"><i aria-hidden="true"/>Loading student tasks…</div> : filteredStudentTasks.length === 0 ? <div className="id-empty"><FiFileText/><b>No student tasks in this filter</b><span>{studentTasks.length ? "Choose another status to see student tasks." : "Student-created tasks will appear here."}</span></div> : <div className="id-table-scroll"><table className="id-table"><thead><tr><th>Student</th><th>Task</th><th>Deadline</th><th>Status</th><th>Progress</th><th>Action</th></tr></thead><tbody>{filteredStudentTasks.map((task) => { const completed = String(task.status).toLowerCase() === "completed" || Number(task.progress) >= 100; return <tr key={task.id}><td>{task.studentName || "Student"}<button type="button" className="id-inline-chat" onClick={() => messageStudent({ id: task.studentId, name: task.studentName })} aria-label={`Message ${task.studentName || "student"}`}>Message</button></td><td>{task.title}</td><td>{task.deadline}</td><td><span className={`id-badge ${String(task.status).toLowerCase().replaceAll(" ", "-")}`}>{task.status}</span></td><td>{task.progress ?? 0}%</td><td>{completed ? <span className="id-completed-deadline-lock">Completed</span> : <button type="button" className="id-deadline-action" onClick={() => setDeadlineEdit({ id: task.id, deadline: String(task.deadline).slice(0, 10), title: task.title })}>Edit/Extend deadline</button>}</td></tr>; })}</tbody></table></div>}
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
            <MessagesPage
              user={user}
              preOpenUserId={messageTarget}
              preOpenUserName={messageTargetName}
            />
          </section>
          <section className="id-settings-tab" id="settings"><WorkspaceSettings students={students} /></section>
          <InstructorDailyUpdates notify={toastMsg} onReviewed={refresh} focusUpdateId={focusedProgressUpdateId} />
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
