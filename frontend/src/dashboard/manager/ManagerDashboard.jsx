import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FiHome, FiUsers, FiBarChart2, FiAlertTriangle, FiX } from "react-icons/fi";
import { useAuth } from "../../auth/AuthContext";
import * as db from "../../data/db";
import DashboardLayout from "../DashboardLayout";
import { DOMAINS } from "../../data/db";
import { Avatar } from "../shared/index";
import useInView from "../../hooks/useInView";
import "./manager.css";

/* ------------------------------------------------------------------ */
/* Chart toolkit (kept in this file on purpose, nothing else to import) */
/* ------------------------------------------------------------------ */
const STATUS_SERIES = [
  { key: "enrolled", label: "Enrolled", color: "#2f6fed" },
  { key: "rejected", label: "Rejected", color: "#e0a23a" },
  { key: "blocked", label: "Blocked", color: "#d1435b" },
];
const PALETTE = ["#2f6fed", "#12a37f", "#e0a23a", "#8b5cf6", "#d1435b", "#64748b"];

/* Whole-number ticks only, so the axis never shows 4, 3, 1, 0 again */
function niceScale(max) {
  const target = Math.max(max, 1);
  const rough = target / 4;
  const pow = 10 ** Math.floor(Math.log10(rough));
  const frac = rough / pow;
  const step = Math.max(1, (frac <= 1 ? 1 : frac <= 2 ? 2 : frac <= 5 ? 5 : 10) * pow);
  const top = Math.ceil(target / step) * step;
  const ticks = [];
  for (let v = 0; v <= top; v += step) ticks.push(v);
  return { top, ticks };
}

/* Real pixel width of a container so SVG text is never scaled */
function useWidth() {
  const ref = useRef(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const node = ref.current;
    if (!node) return undefined;
    const ro = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    ro.observe(node);
    return () => ro.disconnect();
  }, []);
  return [ref, width];
}

function wrapLabel(text, step) {
  const t = String(text ?? "");
  if (step >= 140 || !t.includes(" ")) return [t];
  const words = t.split(" ");
  const mid = Math.ceil(words.length / 2);
  return [words.slice(0, mid).join(" "), words.slice(mid).join(" ")];
}

/* Line chart: one line per series, white-centred markers, optional area + value labels */
function LineChart({
  data = [],
  series = STATUS_SERIES,
  labelKey = "domain",
  area = false,
  showValues = false,
  height = 300,
  emptyText = "No records for this period.",
}) {
  const uid = useId().replace(/:/g, "");
  const [active, setActive] = useState(null);
  const [outer, seen] = useInView(0.12);
  const [boxRef, width] = useWidth();

  const W = Math.max(width, 280);
  const H = width < 520 ? Math.min(height, 260) : height;
  const m = { top: 22, right: 22, bottom: 54, left: 40 };
  const plotW = W - m.left - m.right;
  const plotH = H - m.top - m.bottom;
  const n = Math.max(data.length, 1);
  const step = plotW / n;

  const maxV = Math.max(0, ...data.flatMap((d) => series.map((s) => d[s.key] || 0)));
  const { top, ticks } = niceScale(maxV);
  const isEmpty = maxV === 0;

  const x = (i) => m.left + step * (i + 0.5);
  const y = (v) => m.top + plotH - (v / top) * plotH;

  const sums = series.map((s) => ({ ...s, sum: data.reduce((t, d) => t + (d[s.key] || 0), 0) }));

  const linePath = (key) =>
    data.map((d, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(d[key] || 0).toFixed(1)}`).join(" ");
  const areaPath = (key) =>
    `${linePath(key)} L${x(data.length - 1).toFixed(1)},${y(0)} L${x(0).toFixed(1)},${y(0)} Z`;

  const tipOnLeft = active !== null && x(active) < W / 2;

  return (
    <div className="lc" ref={outer}>
      <ul className="lc-legend" aria-label="Chart legend">
        {sums.map((s) => (
          <li key={s.key}>
            <i style={{ background: s.color }} />
            {s.label}
            <b>{s.sum}</b>
          </li>
        ))}
      </ul>

      {isEmpty ? (
        <p className="lc-empty">{emptyText}</p>
      ) : (
        <div className={`lc-wrap ${seen ? "is-visible" : ""}`} ref={boxRef}>
          {width > 0 && (
            <svg width={W} height={H} role="group" aria-label="Line chart">
              <defs>
                {series.map((s) => (
                  <linearGradient key={s.key} id={`${uid}-${s.key}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={s.color} stopOpacity="0.22" />
                    <stop offset="100%" stopColor={s.color} stopOpacity="0" />
                  </linearGradient>
                ))}
              </defs>

              {ticks.map((t) => (
                <g key={t}>
                  <line className={`lc-grid ${t === 0 ? "base" : ""}`} x1={m.left} x2={W - m.right} y1={y(t)} y2={y(t)} />
                  <text className="lc-axis" x={m.left - 10} y={y(t) + 4} textAnchor="end">{t}</text>
                </g>
              ))}

              {active !== null && (
                <g>
                  <rect className="lc-focus" x={x(active) - step / 2} y={m.top} width={step} height={plotH} rx="6" />
                  <line className="lc-guide" x1={x(active)} x2={x(active)} y1={m.top} y2={m.top + plotH} />
                </g>
              )}

              {area &&
                series.map((s) => (
                  <path key={s.key} className="lc-area" d={areaPath(s.key)} fill={`url(#${uid}-${s.key})`} />
                ))}

              {series.map((s) => (
                <path key={s.key} className="lc-line" d={linePath(s.key)} stroke={s.color} pathLength="1" />
              ))}

              {series.map((s) =>
                data.map((d, i) => {
                  const v = d[s.key] || 0;
                  const on = active === i;
                  return (
                    <g key={`${s.key}-${i}`} className="lc-point">
                      <circle cx={x(i)} cy={y(v)} r={on ? 6 : 4.5} fill={on ? s.color : "#fff"} stroke={s.color} strokeWidth="2.5" />
                      {showValues && (
                        <text className={`lc-val ${v ? "" : "zero"}`} x={x(i)} y={y(v) - 12} textAnchor="middle">{v}</text>
                      )}
                    </g>
                  );
                })
              )}

              {data.map((d, i) => {
                const lines = wrapLabel(d[labelKey], step);
                return (
                  <text key={i} className="lc-cat" x={x(i)} y={H - m.bottom + 22} textAnchor="middle">
                    {lines.map((line, li) => (
                      <tspan key={li} x={x(i)} dy={li ? 15 : 0}>{line}</tspan>
                    ))}
                  </text>
                );
              })}

              {data.map((d, i) => (
                <rect
                  key={i}
                  className="lc-hit"
                  x={x(i) - step / 2}
                  y={m.top}
                  width={step}
                  height={plotH}
                  tabIndex={0}
                  aria-label={`${d[labelKey]}: ${series.map((s) => `${s.label.toLowerCase()} ${d[s.key] || 0}`).join(", ")}`}
                  onPointerEnter={() => setActive(i)}
                  onPointerLeave={() => setActive(null)}
                  onFocus={() => setActive(i)}
                  onBlur={() => setActive(null)}
                />
              ))}
            </svg>
          )}

          {active !== null && data[active] && (
            <div
              className="lc-tip"
              style={{
                top: m.top + 4,
                left: tipOnLeft ? x(active) + 16 : x(active) - 16,
                transform: tipOnLeft ? "none" : "translateX(-100%)",
              }}
            >
              <strong>{data[active][labelKey]}</strong>
              {series.map((s) => (
                <p key={s.key}>
                  <i style={{ background: s.color }} />
                  {s.label}
                  <b>{data[active][s.key] || 0}</b>
                </p>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* Donut: share of a total, with a legend list that doubles as the hover target */
function DonutChart({ data = [], centerLabel = "Total", emptyText = "No records yet." }) {
  const [active, setActive] = useState(null);
  const [ref, seen] = useInView(0.12);

  const items = data.map((d, i) => ({ ...d, color: d.color || PALETTE[i % PALETTE.length] }));
  const total = items.reduce((n, d) => n + d.value, 0);
  if (!total) return <p className="lc-empty">{emptyText}</p>;

  const size = 190;
  const c = size / 2;
  const R = 74;
  const stroke = 24;
  const gap = items.filter((d) => d.value > 0).length > 1 ? 1.2 : 0;
  let offset = 0;

  return (
    <div className={`dn ${seen ? "is-visible" : ""}`} ref={ref}>
      <svg
        className="dn-ring"
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        role="img"
        aria-label={items.map((d) => `${d.name} ${d.value}`).join(", ")}
      >
        <circle cx={c} cy={c} r={R} fill="none" stroke="#eef2f8" strokeWidth={stroke} />
        {items.map((d, i) => {
          if (!d.value) return null;
          const pct = (d.value / total) * 100;
          const len = Math.max(pct - gap, 0.5);
          const start = offset;
          offset += pct;
          return (
            <circle
              key={d.name + i}
              className="dn-seg"
              cx={c}
              cy={c}
              r={R}
              fill="none"
              stroke={d.color}
              strokeWidth={active === i ? stroke + 4 : stroke}
              pathLength="100"
              transform={`rotate(-90 ${c} ${c})`}
              style={{
                strokeDasharray: seen ? `${len} ${100 - len}` : "0 100",
                strokeDashoffset: -start,
                opacity: active === null || active === i ? 1 : 0.35,
                transitionDelay: `${i * 90}ms`,
              }}
              onPointerEnter={() => setActive(i)}
              onPointerLeave={() => setActive(null)}
            />
          );
        })}
        <text className="dn-total" x={c} y={c + 4} textAnchor="middle">
          {active === null ? total : items[active].value}
        </text>
        <text className="dn-sub" x={c} y={c + 24} textAnchor="middle">
          {active === null ? centerLabel : items[active].name}
        </text>
      </svg>

      <ul className="dn-list">
        {items.map((d, i) => (
          <li
            key={d.name + i}
            tabIndex={0}
            className={active === i ? "on" : ""}
            onPointerEnter={() => setActive(i)}
            onPointerLeave={() => setActive(null)}
            onFocus={() => setActive(i)}
            onBlur={() => setActive(null)}
          >
            <i style={{ background: d.color }} />
            <span>
              <b>{d.name}</b>
              {d.note && <small>{d.note}</small>}
            </span>
            <em>{d.value}</em>
            <u>{Math.round((d.value / total) * 100)}%</u>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* Chart styles live here so this stays a one-file change. Move into manager.css whenever you like. */
const CHART_CSS = `
.lc, .dn { --c-ink: #12233f; --c-sub: #5b6f8d; --c-line: #e3eaf4; }
.lc-legend { display: flex; flex-wrap: wrap; gap: 6px 24px; margin: 0 0 14px; padding: 0; list-style: none; color: var(--c-sub); font-size: 13px; }
.lc-legend li { display: flex; align-items: center; gap: 8px; }
.lc-legend i { width: 10px; height: 10px; border-radius: 3px; }
.lc-legend b { color: var(--c-ink); font-weight: 650; font-variant-numeric: tabular-nums; }
.lc-empty { margin: 0; padding: 36px 0 40px; color: var(--c-sub); font-size: 13px; text-align: center; }

.lc-wrap { position: relative; width: 100%; }
.lc svg { display: block; overflow: visible; font-family: inherit; }
.lc-grid { stroke: var(--c-line); stroke-width: 1; }
.lc-grid.base { stroke: #c3cfdf; }
.lc-axis { fill: #7a8cab; font-size: 12px; font-variant-numeric: tabular-nums; }
.lc-cat { fill: #2a3d5c; font-size: 12.5px; font-weight: 550; }
.lc-val { fill: var(--c-ink); font-size: 12px; font-weight: 650; }
.lc-val.zero { fill: #9aa8bd; font-weight: 500; }
.lc-focus { fill: rgba(37, 99, 235, 0.06); }
.lc-guide { stroke: #b8c6dc; stroke-dasharray: 3 4; }
.lc-hit { fill: transparent; outline: none; }

.lc-line { fill: none; stroke-width: 2.5; stroke-linecap: round; stroke-linejoin: round; stroke-dasharray: 1; stroke-dashoffset: 1; transition: stroke-dashoffset 1s cubic-bezier(0.22, 0.8, 0.25, 1); }
.is-visible .lc-line { stroke-dashoffset: 0; }
.lc-area { opacity: 0; transition: opacity 0.8s ease 0.4s; }
.is-visible .lc-area { opacity: 1; }
.lc-point { opacity: 0; transition: opacity 0.4s ease 0.7s; }
.is-visible .lc-point { opacity: 1; }

.lc-tip { position: absolute; z-index: 4; min-width: 150px; padding: 10px 12px; border: 1px solid #dbe5f2; border-radius: 8px; background: #fff; box-shadow: 0 8px 24px rgba(18, 35, 63, 0.14); color: var(--c-sub); font-size: 12.5px; pointer-events: none; }
.lc-tip strong { display: block; margin-bottom: 6px; color: var(--c-ink); font-size: 13px; }
.lc-tip p { display: flex; align-items: center; gap: 8px; margin: 3px 0; }
.lc-tip p i { width: 8px; height: 8px; border-radius: 50%; }
.lc-tip p b { margin-left: auto; padding-left: 16px; color: var(--c-ink); font-variant-numeric: tabular-nums; }

.dn { display: flex; align-items: center; gap: 36px; padding: 6px 0; }
.dn-ring { flex: none; overflow: visible; }
.dn-seg { cursor: default; transition: stroke-dasharray 0.9s cubic-bezier(0.22, 0.8, 0.25, 1), stroke-width 0.15s ease, opacity 0.15s ease; }
.dn-total { fill: var(--c-ink); font-size: 30px; font-weight: 700; letter-spacing: -0.02em; font-variant-numeric: tabular-nums; }
.dn-sub { fill: #7a8cab; font-size: 12px; }
.dn-list { flex: 1; min-width: 0; margin: 0; padding: 0; list-style: none; }
.dn-list li { display: grid; grid-template-columns: 10px minmax(0, 1fr) auto 44px; align-items: center; gap: 12px; padding: 11px 10px; border-top: 1px solid var(--c-line); border-radius: 6px; outline: none; }
.dn-list li:first-child { border-top: 0; }
.dn-list li.on { background: #f5f9ff; }
.dn-list li:focus-visible { box-shadow: 0 0 0 2px rgba(37, 99, 235, 0.45); }
.dn-list i { width: 10px; height: 10px; border-radius: 3px; }
.dn-list span { display: grid; gap: 1px; min-width: 0; }
.dn-list b { overflow: hidden; color: var(--c-ink); font-size: 13.5px; font-weight: 650; text-overflow: ellipsis; white-space: nowrap; }
.dn-list small { color: var(--c-sub); font-size: 12.5px; }
.dn-list em { color: var(--c-ink); font-size: 14px; font-style: normal; font-weight: 650; font-variant-numeric: tabular-nums; }
.dn-list u { color: #7a8cab; font-size: 12.5px; text-align: right; text-decoration: none; font-variant-numeric: tabular-nums; }

@media (max-width: 640px) {
  .dn { flex-direction: column; align-items: stretch; gap: 14px; }
  .dn-ring { align-self: center; }
}
@media (prefers-reduced-motion: reduce) {
  .lc-line { stroke-dashoffset: 0; transition: none; }
  .lc-area, .lc-point { opacity: 1; transition: none; }
  .dn-seg { transition: none; }
}
`;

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

  /* Every domain gets a point (0 included) so the line chart has a full x axis. */
  const overdueByDomain = useMemo(() => {
    const counts = new Map(DOMAINS.map((d) => [d, 0]));
    feed.forEach((task) => {
      const name = task.domain || "Unassigned";
      counts.set(name, (counts.get(name) || 0) + 1);
    });
    return [...counts.entries()].map(([domainName, count]) => ({ domainName, count }));
  }, [feed]);

  const studentsByInstructor = useMemo(
    () => enrolled.map((i) => ({ name: i.name, note: i.domain || "No domain assigned", value: i.studentsCount ?? 0 })),
    [enrolled]
  );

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
        <style>{CHART_CSS}</style>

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
          {/* Monthly status: multi-line */}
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

            <div className="pf-body">
              {loading ? (
                <div className="md-skeleton" />
              ) : (
                <LineChart data={chart.domains} series={STATUS_SERIES} labelKey="domain" />
              )}
            </div>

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

          {/* Instructors directory: donut + table */}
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
              <>
                {studentsByInstructor.some((d) => d.value > 0) && (
                  <div className="pf-body">
                    <DonutChart data={studentsByInstructor} centerLabel="Students" />
                  </div>
                )}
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
                              <Avatar name={i.name} src={i.avatarUrl} size="md" />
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
              </>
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

          {/* Missed deadlines: area line */}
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
              <div className="pf-body">
                <LineChart
                  data={overdueByDomain}
                  series={[{ key: "count", label: "Overdue tasks", color: "#d1435b" }]}
                  labelKey="domainName"
                  area
                  showValues
                  height={280}
                />
              </div>
            )}
          </section>
        </div>

        <ConfirmModal item={confirm} onCancel={() => setConfirm(null)} onConfirm={updateStatus} />
      </main>
    </DashboardLayout>
  );
}
