import { useState } from "react";
import { FaBrain, FaRobot } from "react-icons/fa";
import { FiEye, FiMessageSquare, FiBarChart2, FiShare2 } from "react-icons/fi";
import useReducedMotion from "../hooks/useReducedMotion";
import "./ResearchMap.css";

// Everything is drawn on a 600 x 560 canvas. Node positions are in those units,
// and the labels are placed with the same numbers converted to percentages, so SVG and HTML line up.
const W = 600, H = 560;
const CORE = { x: 333, y: 274 };

const nodes = [
  { name: "Machine Learning", icon: FaBrain, color: "#ff7a1a", x: 300, y: 44 },
  { name: "Computer Vision", icon: FiEye, color: "#3b82f6", x: 489, y: 140 },
  { name: "NLP", icon: FiMessageSquare, color: "#a855f7", x: 542, y: 351 },
  { name: "Robotics", icon: FaRobot, color: "#22d3ee", x: 372, y: 487 },
  { name: "Data Science", icon: FiBarChart2, color: "#ec4899", x: 139, y: 404 },
  { name: "Intelligent Systems", icon: FiShare2, color: "#facc15", x: 80, y: 164 },
];

// A curved line from the core to a node (the control point is pushed sideways so it bends)
const spoke = (n, i) => {
  const mx = (CORE.x + n.x) / 2, my = (CORE.y + n.y) / 2;
  const dx = n.x - CORE.x, dy = n.y - CORE.y;
  const bend = (i % 2 ? 1 : -1) * 0.18;
  return `M${CORE.x} ${CORE.y} Q${mx - dy * bend} ${my + dx * bend} ${n.x} ${n.y}`;
};

// A faint curved line between two neighbouring nodes, pulled slightly toward the core
const link = (a, b) => {
  const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
  return `M${a.x} ${a.y} Q${mx + (CORE.x - mx) * 0.35} ${my + (CORE.y - my) * 0.35} ${b.x} ${b.y}`;
};

// Tiny glowing dots scattered around (fixed values, so they don't jump on re-render)
const dustColors = ["#ff7a1a", "#ff4d6d", "#a78bfa", "#3b82f6", "#22d3ee"];
const dust = Array.from({ length: 24 }, (_, i) => ({
  x: (i * 97 + 20) % W,
  y: (i * 61 + 30) % H,
  r: 1 + (i % 3) * 0.6,
  c: dustColors[i % dustColors.length],
  d: (i % 7) * 0.6,
}));

export default function ResearchMap() {
  const reduced = useReducedMotion();
  const [active, setActive] = useState(null); // index of the hovered node

  return (
    <div className="research-map">
      <svg className="rm-svg" viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
        <defs>
          <radialGradient id="rm-aura" cx="50%" cy="50%" r="50%">
            <stop offset="0" stopColor="#ff7a1a" stopOpacity="0.5" />
            <stop offset="1" stopColor="#ff7a1a" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="rm-core" cx="35%" cy="30%" r="75%">
            <stop offset="0" stopColor="#ffe3b8" />
            <stop offset="0.45" stopColor="#ff8a1f" />
            <stop offset="1" stopColor="#a63400" />
          </radialGradient>
        </defs>

        {dust.map((p, i) => (
          <circle key={i} className="rm-dust" cx={p.x} cy={p.y} r={p.r} fill={p.c}
            style={{ animationDelay: `${p.d}s` }} />
        ))}

        {/* Big concentric orbits */}
        <g className="rm-rings">
          <ellipse cx={CORE.x} cy={CORE.y} rx="270" ry="232" />
          <ellipse cx={CORE.x} cy={CORE.y} rx="195" ry="168" />
          <ellipse cx={CORE.x} cy={CORE.y} rx="120" ry="105" />
        </g>

        {/* Faint network between neighbouring nodes */}
        {nodes.map((n, i) => (
          <path key={n.name} className="rm-link" d={link(n, nodes[(i + 1) % nodes.length])} />
        ))}

        {/* Coloured lines from the core to each node (the hovered one lights up) */}
        {nodes.map((n, i) => (
          <path key={n.name} className={`rm-spoke ${active === i ? "on" : ""}`} d={spoke(n, i)} stroke={n.color} />
        ))}

        {/* Small dots travelling along each line, skipped for people who turned motion off */}
        {!reduced && nodes.map((n, i) => (
          <circle key={n.name} r="2.6" fill={n.color}>
            <animateMotion dur={`${5 + i * 0.6}s`} begin={`${i * 0.5}s`} repeatCount="indefinite" path={spoke(n, i)} />
          </circle>
        ))}

        {/* The glowing core: soft aura, tilted orbits, sphere */}
        <circle className="rm-aura" cx={CORE.x} cy={CORE.y} r="125" fill="url(#rm-aura)" />
        <g className="rm-orbits">
          <ellipse cx={CORE.x} cy={CORE.y} rx="80" ry="30" transform={`rotate(-25 ${CORE.x} ${CORE.y})`} />
          <ellipse cx={CORE.x} cy={CORE.y} rx="80" ry="30" transform={`rotate(35 ${CORE.x} ${CORE.y})`} />
          <ellipse cx={CORE.x} cy={CORE.y} rx="64" ry="24" transform={`rotate(95 ${CORE.x} ${CORE.y})`} />
        </g>
        <circle cx={CORE.x} cy={CORE.y} r="27" fill="url(#rm-core)" />
      </svg>

      {/* Nodes are real HTML, so the text stays sharp and you can hover them */}
      <ul className="rm-nodes">
        {nodes.map((n, i) => {
          const Icon = n.icon;
          return (
            <li key={n.name}
              className={`rm-node ${active === i ? "on" : ""}`}
              style={{ left: `${(n.x / W) * 100}%`, top: `${(n.y / H) * 100}%`, "--c": n.color, "--d": `${i * 0.7}s` }}
              onMouseEnter={() => setActive(i)}
              onMouseLeave={() => setActive(null)}>
              <span className="rm-ic"><Icon /></span>
              <span className="rm-label"><i />{n.name}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
