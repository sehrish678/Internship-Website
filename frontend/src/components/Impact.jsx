import { useId, useState } from "react";
import useInView from "../hooks/useInView";
import HeroBackground from "./HeroBackground";
import { impact } from "../content";
import "./Impact.css";

/* ================= Grouped bar chart ================= */
function Bars({ labels, series, sel }) {
  const uid = useId().replace(/:/g, "");
  const [hover, setHover] = useState(null);
  const W = 640, H = 300, L = 44, R = 12, T = 28, B = 34;

  const top = Math.ceil(Math.max(...series.flatMap((s) => s.points)) / 40) * 40;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => Math.round(top * t));
  const y = (v) => H - B - (v / top) * (H - T - B);
  const n = series.length;
  const groupW = (W - L - R) / labels.length;
  const barW = Math.min(30, (groupW * 0.62) / n);
  const gap = 6;
  const cx = (i) => L + groupW * (i + 0.5);
  const dim = (si) => sel !== null && sel !== si;

  const keys = (e) => {
    if (e.key === "ArrowRight") { e.preventDefault(); setHover((h) => Math.min(labels.length - 1, (h ?? -1) + 1)); }
    if (e.key === "ArrowLeft") { e.preventDefault(); setHover((h) => Math.max(0, (h ?? labels.length) - 1)); }
    if (e.key === "Escape") setHover(null);
  };

  return (
    <div className="ix-plot" tabIndex={0} role="group"
      aria-label={`Bar chart of ${series.map((s) => s.name).join(" and ")}, ${labels[0]} to ${labels[labels.length - 1]}. Use the left and right arrow keys to read each year.`}
      onKeyDown={keys} onBlur={() => setHover(null)} onPointerLeave={() => setHover(null)}>
      <svg viewBox={`0 0 ${W} ${H}`} className="ix-svg" aria-hidden="true">
        <defs>
          {series.map((s, si) => (
            <linearGradient key={si} id={`${uid}${si}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={s.color} />
              <stop offset="100%" stopColor={s.color} stopOpacity="0.25" />
            </linearGradient>
          ))}
        </defs>

        {ticks.map((t) => (
          <g key={t}>
            <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="rgba(255,255,255,0.09)" strokeDasharray="4 6" />
            <text x={L - 10} y={y(t) + 4} textAnchor="end" fontSize="12" fill="#908b98">{t}</text>
          </g>
        ))}

        {labels.map((l, i) => {
          const gx = L + groupW * i;
          return (
            <g key={l}>
              {/* hover column */}
              <rect x={gx + 4} y={T - 8} width={groupW - 8} height={H - T - B + 8} rx="10"
                className={`ix-col ${hover === i ? "on" : ""}`} />
              {series.map((s, si) => {
                const bx = cx(i) - (n * barW + (n - 1) * gap) / 2 + si * (barW + gap);
                const h = (H - T - B) * (s.points[i] / top);
                return (
                  <g key={s.name} className={`ix-barg ${dim(si) ? "dim" : ""}`}>
                    <rect className="ix-bar" x={bx} y={y(s.points[i])} width={barW} height={h} rx="7"
                      fill={`url(#${uid}${si})`}
                      style={{ "--d": `${i * 0.08 + si * 0.05}s`, filter: hover === i ? `drop-shadow(0 0 8px ${s.color}aa)` : "none" }} />
                    {hover === i && (
                      <text x={bx + barW / 2} y={y(s.points[i]) - 8} textAnchor="middle" fontSize="12" fontWeight="700" fill="#fff">
                        {s.points[i]}
                      </text>
                    )}
                  </g>
                );
              })}
              <text x={cx(i)} y={H - 10} textAnchor="middle" fontSize="12"
                fill={hover === i ? "#fff" : "#908b98"} fontWeight={hover === i ? 700 : 400}>{l}</text>
              {/* invisible hit area */}
              <rect x={gx} y={0} width={groupW} height={H} fill="transparent"
                onPointerEnter={() => setHover(i)} onPointerMove={() => setHover(i)} />
            </g>
          );
        })}
      </svg>

      {hover !== null && (
        <div className="ix-tip" aria-live="polite"
          style={{ left: `${Math.min(86, Math.max(14, (cx(hover) / W) * 100))}%` }}>
          <b>{labels[hover]}</b>
          {series.map((s) => {
            const v = s.points[hover];
            const prev = hover > 0 ? s.points[hover - 1] : null;
            const d = prev ? Math.round((v / prev - 1) * 100) : null;
            return (
              <div key={s.name} className="ix-tip-row">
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

/* ================= Radial rings ================= */
function Rings({ segments, centerValue, centerLabel, active, setActive }) {
  const n = segments.length;
  const step = Math.min(18, 76 / n);
  const sw = Math.max(8, step - 6);
  const max = Math.max(...segments.map((s) => s.pct));
  const SWEEP = 0.75; // rings cover 270 degrees, gap at the bottom
  const shown = active === null
    ? { v: centerValue, l: centerLabel }
    : { v: `${segments[active].pct}%`, l: segments[active].name };

  return (
    <svg viewBox="0 0 220 220" className="ix-rings" role="img"
      aria-label={segments.map((s) => `${s.name} ${s.pct}%`).join(", ")}>
      {segments.map((s, i) => {
        const r = 98 - i * step;
        const C = 2 * Math.PI * r;
        const on = active === i;
        const len = (s.pct / max) * SWEEP * C;
        return (
          <g key={s.name} className={`ix-ring ${active !== null && !on ? "dim" : ""}`}
            transform="rotate(135 110 110)"
            onPointerEnter={() => setActive(i)} onPointerLeave={() => setActive(null)}>
            <circle cx="110" cy="110" r={r} fill="none" stroke="rgba(255,255,255,0.07)"
              strokeWidth={sw} strokeLinecap="round" strokeDasharray={`${SWEEP * C} ${C}`} />
            <circle className="ix-arc" cx="110" cy="110" r={r} fill="none" stroke={s.color}
              strokeWidth={on ? sw + 3 : sw} strokeLinecap="round"
              style={{
                "--len": `${len}px`, "--C": `${C}px`, "--d": `${i * 0.15}s`,
                filter: on ? `drop-shadow(0 0 8px ${s.color})` : "none",
              }} />
          </g>
        );
      })}
      <g key={shown.l} className="ix-center">
        <text x="110" y="112" textAnchor="middle" fontSize="30" fontWeight="700" fill="#f5f8fc">{shown.v}</text>
        <text x="110" y="132" textAnchor="middle" fontSize="9" letterSpacing="1.2" fill="#908b98">{shown.l.toUpperCase()}</text>
      </g>
    </svg>
  );
}

/* ================= Section ================= */
export default function Impact() {
  const [ref, seen] = useInView(0.25);
  const [sel, setSel] = useState(null);
  const [slice, setSlice] = useState(null);
  const { chart, donut } = impact;

  const chartSeries = chart.series.map((series, i) => ({ ...series, color: i === 0 ? "#5aa2fa" : "#a78bfa" }));
  const segs = donut.segments.map((segment, i) => ({
    ...segment,
    color: ["#5aa2fa", "#a78bfa", "#22d3ee", "#f472b6"][i % 4],
  }));

  const pts = chart.series[0].points;
  const growth = Math.round((pts[pts.length - 1] / pts[0] - 1) * 100);

  return (
    <section className={`impact atmo atmo-blue ${seen ? "go" : ""}`} id="impact" ref={ref}>
      <HeroBackground density={1.2} avoid={null} />

      <div className="container">
        <div className="im-card">
          <div className="im-head">
            <span className="eyebrow">{impact.eyebrow}</span>
            <h2>{impact.title} <em>{impact.gradient}</em></h2>
            <p>{impact.sub}</p>
          </div>

          <div className="ix-grid">
            <div className="ix-panel">
              <div className="ix-top">
                <div>
                  <h3>{chart.title}</h3>
                  <p>{chart.sub}</p>
                </div>
                <span className="ix-pill">+{growth}% growth</span>
              </div>

              <Bars labels={chart.labels} series={chartSeries} sel={sel} />

              <div className="ix-legend">
                {chartSeries.map((s, i) => (
                  <button type="button" key={s.name} className={`ix-lg ${sel === i ? "on" : ""}`} style={{ "--c": s.color }}
                    onPointerEnter={() => setSel(i)} onPointerLeave={() => setSel(null)}
                    onFocus={() => setSel(i)} onBlur={() => setSel(null)}>
                    <span className="ix-sw" style={{ background: s.color }} />{s.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="ix-panel ix-panel-alt">
              <div className="ix-top">
                <div>
                  <h3>{donut.title}</h3>
                  <p>{donut.sub}</p>
                </div>
              </div>

              <div className="ix-rings-wrap">
                <Rings segments={segs} centerValue={donut.centerValue} centerLabel={donut.centerLabel}
                  active={slice} setActive={setSlice} />
              </div>

              <ul className="ix-split">
                {segs.map((s, i) => (
                  <li key={s.name} tabIndex={0} className={slice === i ? "on" : ""}
                    onPointerEnter={() => setSlice(i)} onPointerLeave={() => setSlice(null)}
                    onFocus={() => setSlice(i)} onBlur={() => setSlice(null)}>
                    <span><i className="ix-sw" style={{ background: s.color }} />{s.name}</span>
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