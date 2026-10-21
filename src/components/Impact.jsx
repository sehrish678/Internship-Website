import { useId, useState } from "react";
import useInView from "../hooks/useInView";
import HeroBackground from "./HeroBackground";
import { impact } from "../content";
import "./Impact.css";

// Turns points into a smooth curve (Catmull-Rom converted to cubic Beziers)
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

/* ================= Line chart ================= */
// "sel" = which series is picked from the legend (the others fade)
function Momentum({ labels, series, sel }) {
  const uid = useId().replace(/:/g, "");
  const [hover, setHover] = useState(null); // index of the year under the cursor
  const W = 640, H = 300, L = 44, R = 16, T = 16, B = 34;

  // Round the top of the y-axis up so the grid lines land on clean numbers
  const top = Math.ceil(Math.max(...series.flatMap((s) => s.points)) / 40) * 40;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => Math.round(top * t));
  const x = (i) => L + (i * (W - L - R)) / (labels.length - 1);
  const y = (v) => H - B - (v / top) * (H - T - B);
  const gap = (W - L - R) / (labels.length - 1);
  const idx = hover ?? labels.length - 1; // where the cursor group sits (it slides here)

  // Mouse or finger: which year is closest to the pointer?
  const move = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    const vx = ((e.clientX - r.left) / r.width) * W; // pointer x in chart units
    const i = Math.round(((vx - L) / (W - L - R)) * (labels.length - 1));
    setHover(Math.min(labels.length - 1, Math.max(0, i)));
  };
  // Keyboard: left and right arrows step through the years
  const keys = (e) => {
    if (e.key === "ArrowRight") { e.preventDefault(); setHover((h) => Math.min(labels.length - 1, (h ?? -1) + 1)); }
    if (e.key === "ArrowLeft") { e.preventDefault(); setHover((h) => Math.max(0, (h ?? labels.length) - 1)); }
    if (e.key === "Escape") setHover(null);
  };
  const cls = (si) => (sel !== null && sel !== si ? "dim" : sel === si ? "pick" : "");

  return (
    <div className="im-plot" tabIndex={0} role="group"
      aria-label={`Line chart of ${series.map((s) => s.name).join(" and ")}, ${labels[0]} to ${labels[labels.length - 1]}. Use the left and right arrow keys to read each year.`}
      onPointerMove={move} onPointerLeave={() => setHover(null)} onKeyDown={keys} onBlur={() => setHover(null)}>
      <svg viewBox={`0 0 ${W} ${H}`} className="im-svg" aria-hidden="true">
        <defs>
          <linearGradient id={`${uid}b`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ff6a00" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#ff6a00" stopOpacity="0" />
          </linearGradient>
        </defs>

        {ticks.map((t) => (
          <g key={t}>
            <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="rgba(255,255,255,0.1)" strokeDasharray="4 6" />
            <text x={L - 10} y={y(t) + 4} textAnchor="end" fontSize="12" fill="#908b98">{t}</text>
          </g>
        ))}
        {labels.map((l, i) => (
          <text key={l} className={`im-xl ${hover === i ? "on" : ""}`} x={x(i)} y={H - 10} textAnchor="middle" fontSize="12" fill="#908b98">{l}</text>
        ))}

        {/* Hover column: a soft band and a dashed guide line that SLIDE to the year under the cursor */}
        <g className={`im-cur ${hover !== null ? "on" : ""}`} style={{ transform: `translateX(${x(idx)}px)` }}>
          <rect x={-gap / 2} y={T} width={gap} height={H - T - B} rx="10" fill={`url(#${uid}b)`} />
          <line className="im-guide" x1="0" x2="0" y1={T} y2={H - B} />
        </g>

        {/* Areas, lines and the pulsing end dots */}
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
              {/* pathLength=1 lets CSS animate the line "drawing itself" */}
              <path className="im-line" d={line} pathLength="1" fill="none" stroke={s.color} strokeWidth="3.5" strokeLinecap="round"
                style={{ filter: `drop-shadow(0 0 6px ${s.color}99)` }} />
              <g className="im-dot">
                <circle className="im-pulse" cx={end[0]} cy={end[1]} r="6" fill={s.color} />
                <circle cx={end[0]} cy={end[1]} r="5" fill="#08090d" stroke={s.color} strokeWidth="3" />
              </g>
            </g>
          );
        })}

        {/* Dots that follow the cursor: each moves to its own line at the hovered year */}
        {series.map((s, si) => (
          <g key={s.name} className={`im-pt ${hover !== null ? "on" : ""} ${cls(si)}`}
            style={{ transform: `translate(${x(idx)}px, ${y(s.points[idx])}px)` }}>
            <circle className="ring" r="7" fill={s.color} />
            <circle r="6.5" fill="#fff" stroke={s.color} strokeWidth="3.5" />
          </g>
        ))}
      </svg>

      {/* Tooltip: slides with the cursor and shows the change since the previous year */}
      {hover !== null && (
        <div className="im-tip" aria-live="polite"
          style={{ left: `${Math.min(88, Math.max(12, (x(hover) / W) * 100))}%` }}>
          <b>{labels[hover]}</b>
          {series.map((s) => {
            const v = s.points[hover];
            const prev = hover > 0 ? s.points[hover - 1] : null;
            const d = prev ? Math.round((v / prev - 1) * 100) : null;
            return (
              <div key={s.name} className="im-tip-row">
                <i style={{ background: s.color }} />{s.name}
                <strong>{v}</strong>
                {d !== null && <em className={d < 0 ? "down" : ""}>{d > 0 ? "+" : ""}{d}%</em>}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ================= Donut ================= */
// "active" = the slice under the cursor (or focused in the list), shared with the list on the right
function Donut({ segments, centerValue, centerLabel, go, active, setActive }) {
  const r = 70;
  const C = 2 * Math.PI * r;
  let start = 0;
  // The middle of the donut shows the hovered slice, or the overall number when nothing is hovered
  const shown = active === null ? { v: centerValue, l: centerLabel } : { v: `${segments[active].pct}%`, l: segments[active].name };

  return (
    <svg viewBox="0 0 200 200" className="im-donut" role="img" aria-label={segments.map((s) => `${s.name} ${s.pct}%`).join(", ")}>
      <circle cx="100" cy="100" r={r} fill="none" stroke="rgba(255,255,255,0.07)" strokeWidth="26" />
      {segments.map((s, i) => {
        const len = (s.pct / 100) * C;
        const mid = ((start + len / 2) / C) * 2 * Math.PI - Math.PI / 2; // direction of this slice's middle
        const off = -start;
        start += len;
        const on = active === i;
        return (
          // The group pops outward along the slice's own direction
          <g key={s.name} className={`im-seg ${active !== null && !on ? "dim" : ""}`}
            style={{ transform: on ? `translate(${Math.cos(mid) * 7}px, ${Math.sin(mid) * 7}px)` : "none" }}>
            <circle cx="100" cy="100" r={r} fill="none" stroke={s.color} strokeWidth={on ? 32 : 26}
              transform="rotate(-90 100 100)" strokeDashoffset={off}
              onPointerEnter={() => setActive(i)} onPointerLeave={() => setActive(null)}
              style={{
                // grows from 0 to its length once the section is visible; the -3 leaves a small gap
                strokeDasharray: go ? `${Math.max(len - 3, 0)} ${C}` : `0 ${C}`,
                transition: `stroke-dasharray 1s ease ${i * 0.15}s, stroke-width 0.25s ease`,
                filter: on ? `drop-shadow(0 0 8px ${s.color})` : "none",
              }} />
          </g>
        );
      })}
      {/* key makes this pop in again every time the text changes */}
      <g key={shown.l} className="im-center">
        <text x="100" y="104" textAnchor="middle" fontSize="32" fontWeight="700" fill="#f5f8fc">{shown.v}</text>
        <text x="100" y="124" textAnchor="middle" fontSize="9" letterSpacing="1.2" fill="#908b98">{shown.l.toUpperCase()}</text>
      </g>
    </svg>
  );
}

/* ================= Section ================= */
export default function Impact() {
  const [ref, seen] = useInView(0.25);
  const [sel, setSel] = useState(null);     // series picked from the chart legend
  const [slice, setSlice] = useState(null); // donut slice under the cursor
  const { chart, donut } = impact;
  const chartSeries = chart.series.map((series, i) => ({ ...series, color: i === 0 ? "#ff6a00" : "#a78bfa" }));
  const donutSegments = donut.segments.map((segment, i) => ({
    ...segment,
    color: ["#ff6a00", "#a78bfa", "#898994", "#555560"][i % 4],
  }));

  // Growth of the first series, first year to last year (calculated from the data)
  const pts = chart.series[0].points;
  const growth = Math.round((pts[pts.length - 1] / pts[0] - 1) * 100);

    return (
    <section className={`impact atmo atmo-blue ${seen ? "go" : ""}`} id="impact" ref={ref}>
      {/* the same neural network as the hero. Delete this line for a plain background. */}
      <HeroBackground density={1.2} avoid={null} />

      <div className="container">
        {/* ONE card holds the heading and both panels */}
        <div className="im-card">
          <div className="im-head">
            <span className="im-kicker">[ {impact.eyebrow} ]</span>
            <h2>{impact.title} <em>{impact.gradient}</em></h2>
            <p>{impact.sub}</p>
          </div>

          <div className="im-grid">
            <div className="im-panel">
              <div className="im-top">
                <div>
                  <h3>{chart.title}</h3>
                  <p>{chart.sub}</p>
                </div>
                <span className="im-pill">+{growth}% growth</span>
              </div>

              <Momentum labels={chart.labels} series={chartSeries} sel={sel} />

              {/* Hover or focus a name to spotlight that line */}
              <div className="im-legend">
                {chartSeries.map((s, i) => (
                  <button type="button" key={s.name} className={`im-lg ${sel === i ? "on" : ""}`} style={{ "--c": s.color }}
                    onPointerEnter={() => setSel(i)} onPointerLeave={() => setSel(null)}
                    onFocus={() => setSel(i)} onBlur={() => setSel(null)}>
                    <span className="im-sw" style={{ background: s.color }} />{s.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="im-panel alt">
              <div className="im-top">
                <div>
                  <h3>{donut.title}</h3>
                  <p>{donut.sub}</p>
                </div>
              </div>

              {/* this wrapper takes the spare height and centres the donut inside it */}
              <div className="im-donut-wrap">
                <Donut {...donut} segments={donutSegments} go={seen} active={slice} setActive={setSlice} />
              </div>

              {/* compact legend, like the reference (no progress bars) */}
              <ul className="im-split">
                {donutSegments.map((s, i) => (
                  <li key={s.name} tabIndex={0} className={slice === i ? "on" : ""}
                    onPointerEnter={() => setSlice(i)} onPointerLeave={() => setSlice(null)}
                    onFocus={() => setSlice(i)} onBlur={() => setSlice(null)}>
                    <span><i className="im-sw" style={{ background: s.color }} />{s.name}</span>
                    <b>{s.pct}%</b>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
