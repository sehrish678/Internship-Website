import { useEffect, useState } from "react";

const R = 70;
const C = 2 * Math.PI * R;
export const PALETTE = ["#ff6a00", "#a78bfa", "#34d399", "#ffb020", "#ff4d6d", "#22d3ee"];

/* ---------- Card wrapper (gets the panel theme automatically) ---------- */
export function ChartCard({ kicker, title, right, children, className = "" }) {
  return (
    <section className={`panel ch-card ${className}`}>
      <div className="ch-head">
        <div>
          {kicker && <span className="ch-kicker">{kicker}</span>}
          <h2>{title}</h2>
        </div>
        {right}
      </div>
      <div className="ch-body">{children}</div>
    </section>
  );
}

/* ---------- Donut: data = [{label, value, color}] ---------- */
export function Donut({ data, center, sub }) {
  const [on, setOn] = useState(false);
  const [act, setAct] = useState(null);

  useEffect(() => {
    const t = requestAnimationFrame(() => setOn(true));
    return () => cancelAnimationFrame(t);
  }, []);

  const total = data.reduce((n, d) => n + d.value, 0);
  const segs = data.reduce((acc, d, i) => {
    const len = total ? (d.value / total) * C : 0;
    acc.push({ ...d, len, start: i ? acc[i - 1].start + acc[i - 1].len : 0 });
    return acc;
  }, []);

  return (
    <div className="ch-donut-wrap">
      <svg
        viewBox="0 0 180 180"
        className="ch-donut"
        role="img"
        aria-label={data.map((d) => `${d.label}: ${d.value}`).join(", ")}
      >
        <circle cx="90" cy="90" r={R} fill="none" stroke="rgba(255,255,255,.07)" strokeWidth="16" />
        {segs.map(
          (s, i) =>
            s.len > 0 && (
              <circle
                key={s.label}
                cx="90"
                cy="90"
                r={R}
                fill="none"
                stroke={s.color}
                strokeWidth={act === i ? 20 : 16}
                strokeLinecap="butt"
                strokeDasharray={`${on ? Math.max(s.len - 2, 0) : 0} ${C}`}
                strokeDashoffset={-s.start}
                transform="rotate(-90 90 90)"
                className="ch-seg"
                opacity={act === null || act === i ? 1 : 0.3}
                onPointerEnter={() => setAct(i)}
                onPointerLeave={() => setAct(null)}
              />
            )
        )}
        <text x="90" y="92" textAnchor="middle" className="ch-num">
          {act !== null ? data[act].value : center}
        </text>
        <text x="90" y="110" textAnchor="middle" className="ch-sub">
          {act !== null ? data[act].label : sub}
        </text>
      </svg>
      <ul className="ch-legend">
        {data.map((d, i) => (
          <li
            key={d.label}
            className={act === i ? "on" : ""}
            onPointerEnter={() => setAct(i)}
            onPointerLeave={() => setAct(null)}
          >
            <i style={{ background: d.color }} />
            {d.label}
            <b>{d.value}</b>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ---------- Bar chart: data = [{label, value}], unit = "%" / "h" ---------- */
export function BarChart({ data, unit = "", max }) {
  const [act, setAct] = useState(null);
  const W = 420, H = 220, L = 34, B = 30, T = 24;
  const top = max || Math.max(1, ...data.map((d) => d.value));
  const ph = H - T - B;
  const step = (W - L - 8) / Math.max(data.length, 1);
  const bw = Math.min(34, step * 0.55);

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="ch-svg"
      role="img"
      aria-label={data.map((d) => `${d.label}: ${d.value}${unit}`).join(", ")}
    >
      <defs>
        <linearGradient id="ch-bar" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ff6a00" />
          <stop offset="100%" stopColor="#a78bfa" />
        </linearGradient>
      </defs>
      {[0, 1, 2, 3].map((n) => (
        <g key={n}>
          <line x1={L} x2={W - 4} y1={T + (n * ph) / 3} y2={T + (n * ph) / 3} stroke="rgba(255,255,255,.08)" />
          <text x={L - 6} y={T + (n * ph) / 3 + 3} textAnchor="end" className="ch-axis">
            {Math.round(top * (1 - n / 3))}
          </text>
        </g>
      ))}
      {data.map((d, i) => {
        const h = (d.value / top) * ph;
        const x = L + i * step + (step - bw) / 2;
        const y = T + ph - h;
        return (
          <g
            key={d.label + i}
            onPointerEnter={() => setAct(i)}
            onPointerLeave={() => setAct(null)}
            opacity={act === null || act === i ? 1 : 0.4}
            className="ch-bar-g"
          >
            <rect x={x} y={y} width={bw} height={Math.max(h, 2)} rx="6" fill="url(#ch-bar)" className="ch-bar" />
            {act === i && (
              <text x={x + bw / 2} y={y - 6} textAnchor="middle" className="ch-val">
                {d.value}{unit}
              </text>
            )}
            <text x={x + bw / 2} y={H - 10} textAnchor="middle" className="ch-axis">
              {d.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

/* ---------- Area / line chart: data = [{label, value}] ---------- */
export function AreaChart({ data, unit = "" }) {
  const [act, setAct] = useState(null);
  const W = 420, H = 220, L = 34, B = 30, T = 24;
  const top = Math.max(1, ...data.map((d) => d.value));
  const ph = H - T - B;
  const pw = W - L - 12;
  const pts = data.map((d, i) => [
    L + (data.length === 1 ? pw / 2 : (i * pw) / (data.length - 1)),
    T + ph - (d.value / top) * ph,
  ]);
  const line = pts.map((p, i) => `${i ? "L" : "M"}${p[0]},${p[1]}`).join(" ");
  const area = pts.length ? `${line} L${pts[pts.length - 1][0]},${T + ph} L${pts[0][0]},${T + ph} Z` : "";

  const move = (e) => {
    if (!pts.length) return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * W;
    let best = 0;
    pts.forEach((p, i) => {
      if (Math.abs(p[0] - x) < Math.abs(pts[best][0] - x)) best = i;
    });
    setAct(best);
  };

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="ch-svg"
      role="img"
      onPointerMove={move}
      onPointerLeave={() => setAct(null)}
      aria-label={data.map((d) => `${d.label}: ${d.value}${unit}`).join(", ")}
    >
      <defs>
        <linearGradient id="ch-area" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ff6a00" stopOpacity=".38" />
          <stop offset="100%" stopColor="#a78bfa" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="ch-line" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#ff6a00" />
          <stop offset="100%" stopColor="#a78bfa" />
        </linearGradient>
      </defs>
      {[0, 1, 2, 3].map((n) => (
        <g key={n}>
          <line x1={L} x2={W - 4} y1={T + (n * ph) / 3} y2={T + (n * ph) / 3} stroke="rgba(255,255,255,.08)" />
          <text x={L - 6} y={T + (n * ph) / 3 + 3} textAnchor="end" className="ch-axis">
            {Math.round(top * (1 - n / 3))}
          </text>
        </g>
      ))}
      {area && <path d={area} fill="url(#ch-area)" />}
      {line && (
        <path d={line} fill="none" stroke="url(#ch-line)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      )}
      {data.map((d, i) => (
        <text key={d.label + i} x={pts[i][0]} y={H - 10} textAnchor="middle" className="ch-axis">
          {d.label}
        </text>
      ))}
      {act !== null && pts[act] && (
        <g>
          <line x1={pts[act][0]} x2={pts[act][0]} y1={T} y2={T + ph} stroke="rgba(255,255,255,.35)" strokeDasharray="3 5" />
          <circle cx={pts[act][0]} cy={pts[act][1]} r="5" fill="#fff" stroke="#ff6a00" strokeWidth="2" />
          <text x={pts[act][0]} y={pts[act][1] - 12} textAnchor="middle" className="ch-val">
            {data[act].value}{unit}
          </text>
        </g>
      )}
    </svg>
  );
}

/* ---------- helper: last N days as [{label, value}] ---------- */
export function lastDays(n, rows, getDate, getValue = () => 1) {
  const out = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    out.push({
      label: d.toLocaleDateString(undefined, { weekday: "short" }),
      value: rows
        .filter((r) => String(getDate(r)).slice(0, 10) === key)
        .reduce((s, r) => s + Number(getValue(r) || 0), 0),
    });
  }
  return out;
}