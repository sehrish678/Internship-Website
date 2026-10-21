import { useId } from "react";
import "./widgets.css";

export function Card({ id, title, right, children, className = "" }) {
  return (
    <section id={id} className={`dw-card ${className}`}>
      {(title || right) && <header><h3>{title}</h3>{right}</header>}
      {children}
    </section>
  );
}

export function StatCard({ icon: Icon, label, value, color }) {
  return (
    <div className="dw-stat" style={{ "--c": color }}>
      <span className="dw-stat-ic"><Icon /></span>
      <div><strong>{value}</strong><small>{label}</small></div>
    </div>
  );
}

// Horizontal bars: width animates in from 0
export function ProgressBars({ items }) {
  return (
    <div>
      {items.map((b) => (
        <div className="dw-row" key={b.name}>
          <span>{b.name}</span>
          <div className="dw-bar"><i style={{ "--w": `${b.v}%`, background: b.color }} /></div>
          <b>{b.v}%</b>
        </div>
      ))}
    </div>
  );
}

// Ring: stroke-dasharray = (done / total) of the circle's length
export function GoalRing({ done, total }) {
  const uid = useId().replace(/:/g, "");
  const C = 2 * Math.PI * 34;
  return (
    <div className="dw-ring">
      <svg viewBox="0 0 80 80" width="120" height="120">
        <defs>
          <linearGradient id={uid} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#6366f1" /><stop offset="100%" stopColor="#06b6d4" />
          </linearGradient>
        </defs>
        <circle cx="40" cy="40" r="34" fill="none" stroke="#e6e9fb" strokeWidth="9" />
        <circle cx="40" cy="40" r="34" fill="none" stroke={`url(#${uid})`} strokeWidth="9" strokeLinecap="round"
          strokeDasharray={`${(done / total) * C} ${C}`} transform="rotate(-90 40 40)" />
        <text x="40" y="45" textAnchor="middle" fontSize="16" fontWeight="700" fill="currentColor">{done}/{total}</text>
      </svg>
      <small>Keep it up!</small>
    </div>
  );
}

export function Leaderboard({ rows }) {
  return (
    <div>
      {rows.map((p, i) => (
        <div className="dw-lb" key={p.n}>
          <em className={`r${i + 1}`}>{i + 1}</em>
          <span className="dw-av">{p.n[0]}</span>
          <span className="dw-lb-name">{p.n}</span>
          <b>{p.s}</b>
        </div>
      ))}
    </div>
  );
}

// items: { who?, text, time }. "who" shows up in the instructor and admin views.
export function ActivityList({ items }) {
  return (
    <ul className="dw-act">
      {items.map((a, i) => (
        <li key={i}>
          <span>{a.who && <b>{a.who} </b>}{a.text}</span>
          <small>{a.time}</small>
        </li>
      ))}
    </ul>
  );
}

// Column chart made of divs: each bar's height is a % of the biggest value
export function BarChart({ data, color = "#6366f1" }) {
  const max = Math.max(...data.map((d) => d.value), 1);
  return (
    <div className="dw-bars">
      {data.map((d) => (
        <div className="dw-col" key={d.label}>
          <b>{d.value}</b>
          <div className="dw-track"><i style={{ "--h": `${(d.value / max) * 100}%`, background: color }} /></div>
          <span>{d.label}</span>
        </div>
      ))}
    </div>
  );
}

// Line chart in SVG: turns numbers into x/y positions and draws a path through them
export function LineChart({ labels, series }) {
  const uid = useId().replace(/:/g, "");
  const W = 520, H = 190, pad = 26;
  const max = Math.max(...series.flatMap((s) => s.points)) * 1.1;
  const x = (i) => pad + (i * (W - pad * 2)) / (labels.length - 1);
  const y = (v) => H - pad - (v / max) * (H - pad * 2);

  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="dw-line" role="img" aria-label="Activity chart">
        {[0, 0.25, 0.5, 0.75, 1].map((t) => (
          <line key={t} x1={pad} x2={W - pad} y1={pad + t * (H - pad * 2)} y2={pad + t * (H - pad * 2)} stroke="#e9ecfa" />
        ))}
        {series.map((s, si) => {
          const d = s.points.map((v, i) => `${i ? "L" : "M"}${x(i)} ${y(v)}`).join(" ");
          const area = `${d} L${x(labels.length - 1)} ${H - pad} L${x(0)} ${H - pad} Z`;
          return (
            <g key={s.name}>
              <defs>
                <linearGradient id={`${uid}${si}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={s.color} stopOpacity="0.25" />
                  <stop offset="100%" stopColor={s.color} stopOpacity="0" />
                </linearGradient>
              </defs>
              <path d={area} fill={`url(#${uid}${si})`} />
              <path d={d} fill="none" stroke={s.color} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
              {s.points.map((v, i) => <circle key={i} cx={x(i)} cy={y(v)} r="4" fill="#fff" stroke={s.color} strokeWidth="2.5" />)}
            </g>
          );
        })}
        {labels.map((l, i) => <text key={l} x={x(i)} y={H - 6} textAnchor="middle" fontSize="11" fill="#5b6578">{l}</text>)}
      </svg>
      <div className="dw-legend">
        {series.map((s) => <span key={s.name}><i style={{ background: s.color }} />{s.name}</span>)}
      </div>
    </div>
  );
}