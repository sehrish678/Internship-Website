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

  return <>{val}<span>{suffix}</span></>;
}

export default function StatsBand() {
  const [ref, seen] = useInView(0.3);

  return (
    <div className="stats-capsule-wrapper" ref={ref}>
      <div className="container">
        <div className={`stats-capsule ${seen ? "stats-go" : ""}`}>
          <div className="stats-capsule-list">
            {statsItems.map(({ icon: Icon, end, suffix, label, color }, i) => (
              <div key={label} className="stats-capsule-item" style={{ "--i": i, "--item-color": color }}>
                <div className="stats-capsule-icon" style={{ color: color, background: `${color}18` }}>
                  <Icon />
                </div>
                <div className="stats-capsule-info">
                  <strong className="stats-capsule-num">
                    <Count end={end} suffix={suffix} run={seen} />
                  </strong>
                  <span className="stats-capsule-label">{label}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
