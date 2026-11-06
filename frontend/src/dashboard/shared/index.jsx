// Shared dashboard components — KpiCard, DonutChart, AreaChart, LineChart,
// DataTable, ConfirmModal, Drawer, Toast, EmptyState, Skeleton
// All pure presentational; no data fetching here.
import { useEffect, useRef, useState } from "react";
import { FiX } from "react-icons/fi";
import "./shared.css";

// ── Bezier curve helpers ────────────────────────────────────────────────────
function getCurvedPath(pts) {
  if (!pts || pts.length === 0) return "";
  if (pts.length === 1) return `M ${pts[0][0]},${pts[0][1]}`;
  let d = `M ${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(i - 1, 0)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(i + 2, pts.length - 1)];
    const cp1x = p1[0] + (p2[0] - p0[0]) / 5.5;
    const cp1y = p1[1] + (p2[1] - p0[1]) / 5.5;
    const cp2x = p2[0] - (p3[0] - p1[0]) / 5.5;
    const cp2y = p2[1] - (p3[1] - p1[1]) / 5.5;
    d += ` C ${cp1x.toFixed(1)},${cp1y.toFixed(1)} ${cp2x.toFixed(1)},${cp2y.toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return d;
}
function getAreaPath(pts, bottomY) {
  if (!pts || pts.length < 2) return "";
  const curved = getCurvedPath(pts);
  return `${curved} L ${pts[pts.length - 1][0]},${bottomY} L ${pts[0][0]},${bottomY} Z`;
}

// ── inView hook ─────────────────────────────────────────────────────────────
function useInView(threshold = 0.15) {
  const ref = useRef(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const node = ref.current;
    if (!node || seen) return;
    const obs = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) { setSeen(true); obs.disconnect(); } },
      { threshold }
    );
    obs.observe(node);
    return () => obs.disconnect();
  }, [seen, threshold]);
  return [ref, seen];
}

// ── KPI 2×2 Card ────────────────────────────────────────────────────────────
/**
 * kpis: [{icon: FiComponent, val, suf, label, color: "orange"|"purple"}]
 * Shows max 4 cells in a 2×2 grid.
 */
export function KpiCard({ kpis = [], title = "KPI metrics", kicker = "[ KPI METRICS ]" }) {
  return (
    <div className="sh-card" style={{ display: "flex", flexDirection: "column" }}>
      <div className="sh-card-head">
        <div>
          <span className="sh-kicker">{kicker}</span>
          <h3>{title}</h3>
        </div>
      </div>
      <div className="sh-kpi-grid">
        {kpis.slice(0, 4).map((m, i) => {
          const Icon = m.icon;
          const cls = m.color === "purple" ? "sh-kpi-purple" : "sh-kpi-orange";
          return (
            <div key={i} className={`sh-kpi-cell ${cls}`}>
              {Icon && <span className="sh-kpi-ic"><Icon /></span>}
              <div>
                <div className="sh-kpi-num-wrap">
                  <span className="sh-kpi-num">{m.val}</span>
                  {m.suf && <span className="sh-kpi-suf">{m.suf}</span>}
                </div>
                <span className="sh-kpi-label">{m.label}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── Donut Chart ─────────────────────────────────────────────────────────────
/**
 * segments: [{label, count, color}]
 * centerLabel: text shown at centre when nothing is hovered
 */
export function DonutChart({ segments = [], centerLabel = "TOTAL" }) {
  const [active, setActive] = useState(null);
  const [ref, seen] = useInView(0.18);
  const radius = 64;
  const circ = 2 * Math.PI * radius;
  const total = segments.reduce((s, seg) => s + seg.count, 0);
  const effective = total || 1;
  const hasMultiple = segments.filter((s) => s.count > 0).length > 1;
  let offset = 0;
  const segs = segments.map((seg) => {
    const length = total > 0 ? (seg.count / effective) * circ : 0;
    const dashOffset = offset;
    offset += length;
    return { ...seg, length, dashOffset };
  });

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 16, padding: "6px 0" }}>
      <svg
        ref={ref}
        className="sh-donut-svg"
        viewBox="0 0 180 180"
        style={{ width: "min(100%,180px)", aspectRatio: "1", overflow: "visible" }}
        role="img"
        aria-label={`Donut chart. Total: ${total}`}
      >
        <circle cx="90" cy="90" r={radius} fill="none" stroke="rgba(255,255,255,.07)" strokeWidth="20" />
        <g transform="rotate(-90 90 90)">
          {segs.map(({ label, count, color, length, dashOffset }) => {
            if (!count) return null;
            const isActive = active === label;
            return (
              <circle
                key={label}
                cx="90" cy="90" r={radius}
                fill="none"
                stroke={color}
                strokeWidth={isActive ? 25 : 20}
                strokeDasharray={seen ? `${Math.max(length - (hasMultiple ? 2.5 : 0), 0)} ${circ}` : `0 ${circ}`}
                strokeDashoffset={-dashOffset}
                className="sh-donut-slice"
                opacity={active && !isActive ? 0.35 : 1}
                onPointerEnter={() => setActive(label)}
                onPointerLeave={() => setActive(null)}
                aria-label={`${label}: ${count}`}
              />
            );
          })}
        </g>
        <text x="90" y="87" textAnchor="middle" className="sh-donut-val">
          {active ? segments.find((s) => s.label === active)?.count ?? 0 : total}
        </text>
        <text x="90" y="107" textAnchor="middle" className="sh-donut-sub">
          {active || centerLabel}
        </text>
      </svg>
      <div className="sh-legend">
        {segments.map((seg) => (
          <button
            key={seg.label}
            type="button"
            className={`sh-legend-item ${active === seg.label ? "active" : ""}`}
            onPointerEnter={() => setActive(seg.label)}
            onPointerLeave={() => setActive(null)}
            onFocus={() => setActive(seg.label)}
            onBlur={() => setActive(null)}
          >
            <i style={{ background: seg.color }} />
            <span>{seg.label}</span>
            <b>{seg.count}</b>
          </button>
        ))}
      </div>
    </div>
  );
}

// ── Area Chart ───────────────────────────────────────────────────────────────
/**
 * series: [{label, color, fillColor, points: number[]}]
 * labels: string[]  (x-axis labels)
 */
export function AreaChart({
  series = [],
  labels = [],
  yMax,
  kicker = "",
  title = "",
  ariaLabel = "Area chart",
}) {
  const [hover, setHover] = useState(null);
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
  const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

  const W = 520, H = 240, L = 36, R = 16, T = 20, B = 28;
  const pw = W - L - R;
  const ph = H - T - B;
  const allVals = series.flatMap((s) => s.points);
  const maxVal = yMax ?? (allVals.length ? Math.ceil(Math.max(...allVals) * 1.15) || 100 : 100);
  const baseline = T + ph;
  const n = labels.length;

  const getX = (i) => L + (i * pw) / Math.max(n - 1, 1);
  const getY = (v) => T + ph - (Math.min(v, maxVal) / maxVal) * ph;

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(maxVal * f));

  const handleMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const svgX = ((e.clientX - rect.left) / rect.width) * W;
    let closest = 0, minD = Infinity;
    labels.forEach((_, i) => {
      const d = Math.abs(getX(i) - svgX);
      if (d < minD) { minD = d; closest = i; }
    });
    setHover(closest);
    setMousePos({ x: e.clientX - rect.left, y: e.clientY - rect.top });
  };

  // keyboard step
  const handleKey = (e) => {
    if (e.key === "ArrowRight") setHover((h) => Math.min((h ?? -1) + 1, n - 1));
    if (e.key === "ArrowLeft") setHover((h) => Math.max((h ?? n) - 1, 0));
    if (e.key === "Escape") setHover(null);
  };

  const ptsArr = series.map((s) => s.points.map((v, i) => [getX(i), getY(v)]));

  return (
    <div className="sh-chart-wrap" style={{ position: "relative" }}>
      {(kicker || title) && (
        <div className="sh-card-head">
          <div>
            {kicker && <span className="sh-kicker">{kicker}</span>}
            {title && <h3>{title}</h3>}
          </div>
        </div>
      )}
      <div
        style={{ position: "relative" }}
        onPointerMove={handleMove}
        onPointerLeave={() => setHover(null)}
        onKeyDown={handleKey}
        tabIndex={0}
        role="img"
        aria-label={ariaLabel}
      >
        <svg viewBox={`0 0 ${W} ${H}`} className="sh-area-svg">
          <defs>
            {series.map((s, si) => (
              <linearGradient key={si} id={`sh-area-fill-${si}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={s.color} stopOpacity="0.7" />
                <stop offset="100%" stopColor={s.color} stopOpacity="0.05" />
              </linearGradient>
            ))}
          </defs>

          {yTicks.map((v) => {
            const y = getY(v);
            return (
              <g key={v}>
                <line x1={L} y1={y} x2={W - R} y2={y} className="sh-grid-line" />
                <text x={L - 6} y={y + 3} textAnchor="end" className="sh-axis-text">{v}</text>
              </g>
            );
          })}

          {series.map((s, si) => {
            const pts = ptsArr[si];
            const area = getAreaPath(pts, baseline);
            const line = getCurvedPath(pts);
            return (
              <g key={si}>
                <path d={area} fill={`url(#sh-area-fill-${si})`} />
                <path d={line} fill="none" stroke={s.color} strokeWidth="2.5" strokeLinecap="round" />
              </g>
            );
          })}

          {labels.map((lbl, i) => (
            <text key={lbl} x={getX(i)} y={H - 8} textAnchor="middle" className="sh-axis-text">{lbl}</text>
          ))}

          {hover !== null && (
            <g>
              <line x1={getX(hover)} y1={T} x2={getX(hover)} y2={baseline} className="sh-guide-line" />
              {ptsArr.map((pts, si) => (
                <circle key={si} cx={pts[hover]?.[0]} cy={pts[hover]?.[1]} r="4.5" fill="#fff" stroke={series[si].color} strokeWidth="2.5" className="sh-dot" />
              ))}
            </g>
          )}
        </svg>

        {hover !== null && (
          <div className="sh-tooltip" style={{ left: mousePos.x, top: Math.max(mousePos.y, 40) }}>
            <b>{labels[hover]}</b>
            {series.map((s, si) => (
              <span key={si}><i style={{ background: s.color }} />{s.label}: {s.points[hover] ?? 0}</span>
            ))}
          </div>
        )}
      </div>

      {/* Text alternative for screen readers */}
      <table style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0,0,0,0)" }}>
        <caption>{ariaLabel}</caption>
        <thead><tr><th>Period</th>{series.map((s) => <th key={s.label}>{s.label}</th>)}</tr></thead>
        <tbody>{labels.map((lbl, i) => (
          <tr key={lbl}><td>{lbl}</td>{series.map((s, si) => <td key={si}>{s.points[i] ?? 0}</td>)}</tr>
        ))}</tbody>
      </table>
    </div>
  );
}

// ── Line Chart (dual-line with optional area fill) ──────────────────────────
export function LineChart({
  series = [],
  labels = [],
  yMax,
  kicker = "",
  title = "",
  ariaLabel = "Line chart",
}) {
  return (
    <AreaChart
      series={series}
      labels={labels}
      yMax={yMax}
      kicker={kicker}
      title={title}
      ariaLabel={ariaLabel}
    />
  );
}

// ── Compact Data Table ───────────────────────────────────────────────────────
/**
 * columns: [{key, label, width?, align?}]
 * rows: object[]
 * renderCell?: (col, row) => ReactNode
 */
export function DataTable({
  columns = [],
  rows = [],
  onRowClick,
  emptyTitle = "Nothing here",
  emptyText = "",
  loading = false,
  renderCell,
}) {
  if (loading) return <div className="sh-skeleton lg" />;
  if (!rows.length) return (
    <div className="sh-empty">
      <b>{emptyTitle}</b>
      {emptyText && <span>{emptyText}</span>}
    </div>
  );

  return (
    <div style={{ overflowX: "auto" }}>
      <div className="sh-tbl-head" style={{ display: "grid", gridTemplateColumns: columns.map((c) => c.width || "1fr").join(" ") }}>
        {columns.map((c) => (
          <span key={c.key} style={{ textAlign: c.align }}>{c.label}</span>
        ))}
      </div>
      <div className="sh-tbl-body">
        {rows.map((row, ri) => (
          <div
            key={row.id ?? ri}
            className={`sh-tbl-row ${onRowClick ? "clickable" : ""} ${row._rowClass || ""}`}
            onClick={() => onRowClick?.(row)}
            style={{ display: "grid", gridTemplateColumns: columns.map((c) => c.width || "1fr").join(" ") }}
          >
            {columns.map((c) => (
              <div key={c.key} style={{ textAlign: c.align, minWidth: 0 }}>
                {renderCell ? renderCell(c.key, row) : row[c.key]}
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Toast ────────────────────────────────────────────────────────────────────
export function Toast({ message }) {
  if (!message) return null;
  return (
    <div className="sh-toast" role="status" aria-live="polite" aria-atomic="true">
      {message}
    </div>
  );
}

// ── Confirm Modal ────────────────────────────────────────────────────────────
export function ConfirmModal({ open, title, body, kicker, confirmLabel = "Confirm", tone = "danger", onConfirm, onCancel }) {
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement;
    ref.current?.querySelector("button")?.focus();
    const onKey = (e) => {
      if (e.key === "Escape") onCancel?.();
      if (e.key === "Tab") {
        const items = [...ref.current.querySelectorAll("button:not([disabled])")];
        if (!items.length) return;
        const first = items[0], last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("keydown", onKey); prev?.focus?.(); };
  }, [open, onCancel]);

  if (!open) return null;
  return (
    <div className="sh-backdrop" onClick={(e) => e.target === e.currentTarget && onCancel?.()}>
      <div className="sh-modal" ref={ref} role="dialog" aria-modal="true" aria-labelledby="sh-modal-title">
        <button className="sh-modal-close" onClick={onCancel} aria-label="Close"><FiX /></button>
        {kicker && <span className="sh-kicker">{kicker}</span>}
        <h2 id="sh-modal-title">{title}</h2>
        {body && <p>{body}</p>}
        <div className="sh-modal-actions">
          <button className="sh-btn-cancel" onClick={onCancel}>Cancel</button>
          <button className={tone === "danger" ? "sh-btn-danger" : "sh-btn-primary"} onClick={onConfirm}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Drawer ───────────────────────────────────────────────────────────────────
export function Drawer({ open, title, onClose, children }) {
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement;
    ref.current?.querySelector("button")?.focus();
    const onKey = (e) => {
      if (e.key === "Escape") onClose?.();
      if (e.key === "Tab") {
        const items = [...ref.current.querySelectorAll('button:not([disabled]),a[href],input:not([disabled]),textarea:not([disabled]),select:not([disabled]),[tabindex="0"]')];
        if (!items.length) return;
        const first = items[0], last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("keydown", onKey); prev?.focus?.(); };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <>
      <div className="sh-drawer-overlay" onClick={onClose} aria-hidden="true" />
      <div className="sh-drawer" ref={ref} role="dialog" aria-modal="true" aria-label={title}>
        <div className="sh-drawer-head">
          <h2>{title}</h2>
          <button className="sh-drawer-close" onClick={onClose} aria-label="Close drawer"><FiX /></button>
        </div>
        <div className="sh-drawer-body">{children}</div>
      </div>
    </>
  );
}

// ── Empty State ──────────────────────────────────────────────────────────────
export function EmptyState({ icon: Icon, title, text }) {
  return (
    <div className="sh-empty">
      {Icon && <Icon />}
      <b>{title}</b>
      {text && <span>{text}</span>}
    </div>
  );
}

// ── Skeleton ─────────────────────────────────────────────────────────────────
export function Skeleton({ size = "md", count = 1 }) {
  const cls = size === "sm" ? "sh-skeleton sm" : size === "lg" ? "sh-skeleton lg" : "sh-skeleton";
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      {Array.from({ length: count }, (_, i) => <div key={i} className={cls} />)}
    </div>
  );
}

// ── Status Badge ─────────────────────────────────────────────────────────────
export function StatusBadge({ status }) {
  return <span className={`sh-badge ${(status || "").toLowerCase()}`}>{status || "unknown"}</span>;
}

export { default as Avatar, CURATED_AVATARS, getAvatarFor } from "./Avatar";


