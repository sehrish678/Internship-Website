import { useEffect, useState } from "react";
import { FiUsers, FiBox, FiCalendar, FiStar, FiGlobe } from "react-icons/fi";
import useInView from "../hooks/useInView";
import useReducedMotion from "../hooks/useReducedMotion";
import "./StatsBand.css";

const statsItems = [
  { icon: FiUsers, end: 500, suffix: "+", label: "Researchers", color: "#3B82F6" },
  { icon: FiBox, end: 40, suffix: "+", label: "Projects", color: "#A855F7" },
  { icon: FiCalendar, end: 25, suffix: "+", label: "Workshops", color: "#22C55E" },
  { icon: FiStar, end: 10, suffix: "+", label: "Research Areas", color: "#EAB308" },
  { icon: FiGlobe, end: 300, suffix: "+", label: "Community Members", color: "#06B6D4" },
];

const DURATION = 1600;
const easeOutExpo = (p) => (p === 1 ? 1 : 1 - Math.pow(2, -10 * p));

function Count({ end, suffix, run, delay = 0 }) {
  const reduced = useReducedMotion();
  const [val, setVal] = useState(0);

  useEffect(() => {
    if (!run) return undefined;
    if (reduced) {
      setVal(end);
      return undefined;
    }
    let raf;
    let timer;
    timer = setTimeout(() => {
      const t0 = performance.now();
      const tick = (now) => {
        const p = Math.min((now - t0) / DURATION, 1);
        setVal(Math.round(easeOutExpo(p) * end));
        if (p < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    }, delay);
    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(raf);
    };
  }, [run, end, reduced, delay]);

  return (
    <>
      <span aria-hidden="true">
        {val.toLocaleString()}
        <span className="stats-suffix">{suffix}</span>
      </span>
      <span className="sr-only">{`${end}${suffix}`}</span>
    </>
  );
}

export default function StatsBand() {
  const [ref, seen] = useInView(0.3);

  return (
    <div className="stats-capsule-wrapper" ref={ref}>
      <div className="container">
        <div className={`stats-capsule ${seen ? "stats-go" : ""}`}>
          <ul className="stats-capsule-list" role="list">
            {statsItems.map(({ icon: Icon, end, suffix, label, color }, i) => (
              <li
                key={label}
                className="stats-capsule-item"
                style={{ "--i": i, "--item-color": color }}
              >
                <div
                  className="stats-capsule-icon"
                  style={{
                    color,
                    background: `color-mix(in srgb, ${color} 14%, transparent)`,
                  }}
                  aria-hidden="true"
                >
                  <Icon />
                </div>
                <div className="stats-capsule-info">
                  <strong className="stats-capsule-num">
                    <Count end={end} suffix={suffix} run={seen} delay={i * 120} />
                  </strong>
                  <span className="stats-capsule-label">{label}</span>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}