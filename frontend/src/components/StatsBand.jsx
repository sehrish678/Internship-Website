import { useEffect, useState } from "react";
import useInView from "../hooks/useInView";
import useReducedMotion from "../hooks/useReducedMotion";
import { stats } from "../content";
import "./StatsBand.css";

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
      setVal(Math.round((1 - Math.pow(1 - p, 3)) * end));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [run, end, reduced]);

  return <>{val}<span className="stx-suf">{suffix}</span></>;
}

export default function StatsBand() {
  const [ref, seen] = useInView(0.3);

  return (
    <section className={`stx ${seen ? "stx-go" : ""}`} ref={ref} aria-label="Key numbers">
      <ul className="stx-list">
        {stats.map(({ end, suffix, label }, i) => (
          <li key={label} className="stx-item" style={{ "--i": i }}>
            <strong aria-label={`${end}${suffix}`}>
              <span aria-hidden="true"><Count end={end} suffix={suffix} run={seen} /></span>
            </strong>
            <span className="stx-label">{label}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}