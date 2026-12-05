import { useId, useState } from "react";
import useInView from "../../hooks/useInView";
import "../../components/Impact.css"; // reuses the Impact chart styles (im-plot, im-line, im-tip ...)

// Turns points into a smooth curve (same maths as the Impact chart)
function smooth(pts) {
  let d = `M${pts[0][0]} ${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] || p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0]} ${c1[1]} ${c2[0]} ${c2[1]} ${p2[0]} ${p2[1]}`;
  }
  return d;
}

// Top of the y-axis: the first "round" number above the data (all divisible by 4, so the grid lines are whole numbers)
const NICE = [4, 8, 12, 16, 20, 24, 32, 40, 60, 80, 100, 120, 160, 200, 400, 800, 1600];
const niceTop = (max) => NICE.find((n) => n >= max * 1.1) || Math.ceil((max * 1.1) / 400) * 400;

/* ================= Line chart: students over time ================= */
export function TrendChart({ labels, series }) {
  const uid = useId().replace(/:/g, "");
  const [ref, seen] = useInView(0.2);
  const [hover, setHover] = useState(null); // index of the month under the cursor
  const [sel, setSel] = useState(null);     // line picked in the legend
  const W = 640, H = 290, L = 40, R = 16, T = 16, B = 34;

  if (!labels.length) return <p className="md-muted">No history to show yet.</p>;

  const top = niceTop(Math.max(1, ...series.flatMap((s) => s.points)));
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => Math.round(top * t));
  const n = Math.max(labels.length - 1, 1);
  const x = (i) => (labels.length === 1 ? (L + W - R) / 2 : L + (i * (W - L - R)) / n);
  const y = (v) => H - B - (v / top) * (H - T - B);
  const gap = (W - L - R) / n;
  const idx = hover ?? labels.length - 1;
  const cls = (si) => (sel !== null && sel !== si ? "dim" : sel === si ? "pick" : "");

  const move = (e) => { // mouse or finger: which month is closest?
    const r = e.currentTarget.getBoundingClientRect();
    const vx = ((e.clientX - r.left) / r.width) * W;
    const i = Math.round(((vx - L) / (W - L - R)) * n);
    setHover(Math.min(labels.length - 1, Math.max(0, i)));
  };
  const keys = (e) => { // keyboard: arrow keys step through the months
    if (e.key === "ArrowRight") { e.preventDefault(); setHover((h) => Math.min(labels.length - 1, (h ?? -1) + 1)); }
    if (e.key === "ArrowLeft") { e.preventDefault(); setHover((h) => Math.max(0, (h ?? labels.length) - 1)); }
    if (e.key === "Escape") setHover(null);
  };

  return (
    <div ref={ref} className={seen ? "go" : ""}>
      <div className="im-plot" tabIndex={0} role="group"
        aria-label={`Line chart of ${series.map((s) => s.name).join(", ")} students, ${labels[0]} to ${labels[labels.length - 1]}. Use the left and right arrow keys to read each month.`}
        onPointerMove={move} onPointerLeave={() => setHover(null)} onKeyDown={keys} onBlur={() => setHover(null)}>
        <svg viewBox={`0 0 ${W} ${H}`} className="im-svg" aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}b`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#a855f7" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#a855f7" stopOpacity="0" />
            </linearGradient>
          </defs>

          {ticks.map((t) => (
            <g key={t}>
              <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="rgba(255,255,255,0.1)" strokeDasharray="4 6" />
              <text x={L - 10} y={y(t) + 4} textAnchor="end" fontSize="12" fill="#908b98">{t}</text>
            </g>
          ))}
          {labels.map((l, i) => (
            <text key={`${l}${i}`} className={`im-xl ${hover === i ? "on" : ""}`} x={x(i)} y={H - 10} textAnchor="middle" fontSize="12" fill="#908b98">{l}</text>
          ))}

          {/* hover column that slides between months */}
          <g className={`im-cur ${hover !== null ? "on" : ""}`} style={{ transform: `translateX(${x(idx)}px)` }}>
            <rect x={-gap / 2} y={T} width={gap} height={H - T - B} rx="10" fill={`url(#${uid}b)`} />
            <line className="im-guide" x1="0" x2="0" y1={T} y2={H - B} />
          </g>

          {series.map((s, si) => {
            const pts = s.points.map((v, i) => [x(i), y(v)]);
            const line = smooth(pts);
            const area = `${line} L${x(labels.length - 1)} ${y(0)} L${x(0)} ${y(0)} Z`;
            const end = pts[pts.length - 1];
            return (
              <g key={s.name} className={`im-ser ${cls(si)}`}>
                <defs>
                  <linearGradient id={`${uid}${si}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={s.color} stopOpacity="0.28" />
                    <stop offset="100%" stopColor={s.color} stopOpacity="0" />
                  </linearGradient>
                </defs>
                <path className="im-area" d={area} fill={`url(#${uid}${si})`} />
                <path className="im-line" d={line} pathLength="1" fill="none" stroke={s.color} strokeWidth="3.5" strokeLinecap="round"
                  style={{ filter: `drop-shadow(0 0 6px ${s.color}99)` }} />
                <g className="im-dot">
                  <circle className="im-pulse" cx={end[0]} cy={end[1]} r="6" fill={s.color} />
                  <circle cx={end[0]} cy={end[1]} r="5" fill="#08090d" stroke={s.color} strokeWidth="3" />
                </g>
              </g>
            );
          })}

          {/* dots that follow the cursor, each on its own line */}
          {series.map((s, si) => (
            <g key={s.name} className={`im-pt ${hover !== null ? "on" : ""} ${cls(si)}`}
              style={{ transform: `translate(${x(idx)}px, ${y(s.points[idx])}px)` }}>
              <circle className="ring" r="7" fill={s.color} />
              <circle r="6.5" fill="#fff" stroke={s.color} strokeWidth="3.5" />
            </g>
          ))}
        </svg>

        {hover !== null && (
          <div className="im-tip" aria-live="polite" style={{ left: `${Math.min(88, Math.max(12, (x(hover) / W) * 100))}%` }}>
            <b>{labels[hover]}</b>
            {series.map((s) => (
              <div key={s.name} className="im-tip-row"><i style={{ background: s.color }} />{s.name}<strong>{s.points[hover]}</strong></div>
            ))}
          </div>
        )}
      </div>

      <div className="im-legend">
        {series.map((s, i) => (
          <button type="button" key={s.name} className={`im-lg ${sel === i ? "on" : ""}`} style={{ "--c": s.color }}
            onPointerEnter={() => setSel(i)} onPointerLeave={() => setSel(null)} onFocus={() => setSel(i)} onBlur={() => setSel(null)}>
            <span className="im-sw" style={{ background: s.color }} />{s.name}
          </button>
        ))}
      </div>
    </div>
  );
}

/* ================= Stacked bars: one row per domain ================= */
export function DomainBars({ rows }) {
  const [ref, seen] = useInView(0.2);
  const [on, setOn] = useState(null);
  const max = Math.max(1, ...rows.map((r) => r.enrolled + r.rejected + r.blocked));
  const kinds = ["enrolled", "rejected", "blocked"];
  const colors = { enrolled: "#168ff0", rejected: "#a34df0", blocked: "#11bd94" };

  return (
    <div ref={ref} className={`mg-bars ${seen ? "go" : ""}`}>
      <ul>
        {rows.map((r, i) => (
          <li key={r.domain} tabIndex={0} className={on === i ? "on" : ""}
            onPointerEnter={() => setOn(i)} onPointerLeave={() => setOn(null)} onFocus={() => setOn(i)} onBlur={() => setOn(null)}>
            <span className="mg-bars-name">{r.domain}</span>
            <div className="mg-stack" role="img" aria-label={`${r.domain}: ${r.enrolled} enrolled, ${r.rejected} rejected, ${r.blocked} blocked`}>
              {kinds.map((k) => <i key={k} style={{ "--w": `${(r[k] / max) * 100}%`, background: colors[k] }} />)}
            </div>
            <b>{r.enrolled + r.rejected + r.blocked}</b>
            <span className="mg-bars-detail">{r.enrolled} enrolled · {r.rejected} rejected · {r.blocked} blocked</span>
          </li>
        ))}
      </ul>
      <div className="mg-legend">
        {kinds.map((k) => <span key={k}><i style={{ background: colors[k] }} />{k}</span>)}
      </div>
    </div>
  );
}
