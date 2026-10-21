import { how } from "../content";
import "./HowItWorks.css";

// Fake product dashboard built with plain HTML/CSS/SVG. All numbers come from content.js (placeholder).
function Dashboard() {
  const { bars, goal, board, activity } = how.dashboard;
  const C = 2 * Math.PI * 34; // ring circumference (r = 34)
  const dash = (goal.done / goal.total) * C;

  return (
    <div className="dash" role="img" aria-label="Sample student dashboard with subject progress, daily goal, leaderboard and recent activity">
      <div className="dash-top"><span /><span /><span /><small>Student dashboard (sample)</small></div>

      <div className="dash-grid">
        <div className="panel wide">
          <h4>Subject progress</h4>
          {bars.map((b) => (
            <div className="bar-row" key={b.name}>
              <span>{b.name}</span>
              <div className="bar"><i style={{ "--w": `${b.v}%`, background: b.color }} /></div>
              <b>{b.v}%</b>
            </div>
          ))}
        </div>

        <div className="panel goal">
          <h4>Daily goal</h4>
         <svg viewBox="0 0 80 80" width="96" height="96">
  <defs>
    <linearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stopColor="#58cfe4" />
      <stop offset="100%" stopColor="#58cfe4" />
    </linearGradient>
  </defs>
  <circle cx="40" cy="40" r="34" fill="none" stroke="#29435d" strokeWidth="9" />
  <circle cx="40" cy="40" r="34" fill="none" stroke="url(#ringGrad)" strokeWidth="9" strokeLinecap="round"
    strokeDasharray={`${dash} ${C}`} transform="rotate(-90 40 40)" />
  <text x="40" y="45" textAnchor="middle" fontSize="16" fontWeight="700" fill="currentColor">{goal.done}/{goal.total}</text>
</svg>
        </div>

        <div className="panel">
          <h4>Leaderboard</h4>
          {board.map((p, i) => (
            <div className="lb" key={p.n}>
              <span className="av">{p.n.slice(-1)}</span>{p.n}<b>{p.s}</b>
              <em>{i + 1}</em>
            </div>
          ))}
        </div>

        <div className="panel wide">
          <h4>Recent activity</h4>
          {activity.map((a) => <p className="act" key={a}>{a}</p>)}
        </div>
      </div>
    </div>
  );
}

export default function HowItWorks() {
  return (
    <section className="section how" id="how">
      <div className="container how-grid">
        <div className="reveal">
          <span className="eyebrow">How it works</span>
          <h2>{how.title} <span className="grad">{how.gradient}</span></h2>
          <p className="how-sub">{how.sub}</p>
          <ol className="how-steps">
            {how.steps.map((s, i) => (
              <li key={s.title}>
                <span className="how-num">0{i + 1}</span>
                <div><h3>{s.title}</h3><p>{s.text}</p></div>
              </li>
            ))}
          </ol>
        </div>
        <div className="reveal" style={{ "--d": "0.15s" }}><Dashboard /></div>
      </div>
    </section>
  );
}
