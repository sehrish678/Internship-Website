import { useEffect, useState } from "react";
import useInView from "../hooks/useInView";
import useReducedMotion from "../hooks/useReducedMotion";
import { stats } from "../content";
import "./StatsBand.css";

// One contrast colour per box, in the same order as the stats in content.js
const COLORS = ["#ff6a00", "#a78bfa", "#ff6a00", "#a78bfa", "#ff6a00", "#a78bfa"];

// Counts from 0 up to "end" once the section is visible
function Count({ end, suffix, run }) {
  const reduced = useReducedMotion();
  const [val, setVal] = useState(0);

  useEffect(() => {
    if (!run) return;
    if (reduced) { setVal(end); return; }
    let raf;
    const t0 = performance.now();
    const tick = (now) => {
      const p = Math.min((now - t0) / 1400, 1);
      setVal(Math.round((1 - Math.pow(1 - p, 3)) * end)); // ease-out: fast start, slow finish
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [run, end, reduced]);

  // the "+" gets its own span, so CSS can colour it like the box
  return <>{val}<span className="sb-suf">{suffix}</span></>;
}

export default function StatsBand() {
  const [ref, seen] = useInView(0.3);

  return (
    <section className={`statsband ${seen ? "go" : ""}`} ref={ref} aria-label="Key numbers">
      {/* the section's own background: three drifting colour glows */}
      <div className="sb-bg" aria-hidden="true"><i /><i /><i /></div>

      <div className="container">
        <ul className="sb-list">
          {stats.map(({ icon: Icon, end, suffix, label }, i) => (
            <li key={label} className="sb-card" style={{ "--c": COLORS[i % COLORS.length], "--i": i }}>
              <span className="sb-ic"><Icon aria-hidden="true" /></span>
              {/* screen readers get the final number, not every step of the count */}
              <strong aria-label={`${end}${suffix}`}>
                <span aria-hidden="true"><Count end={end} suffix={suffix} run={seen} /></span>
              </strong>
              <span className="sb-label">{label}</span>
              <span className="sb-bar" aria-hidden="true" />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
