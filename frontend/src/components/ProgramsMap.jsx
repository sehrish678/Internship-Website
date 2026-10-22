import { useState } from "react";
import { FiCode, FiCpu, FiShield } from "react-icons/fi";
import { FaBrain, FaGamepad, FaRobot } from "react-icons/fa";
import useReducedMotion from "../hooks/useReducedMotion";
import "./ProgramsMap.css";

// Everything is drawn on a 640 x 620 canvas. Positions are in those units, and the labels
// are placed with the same numbers converted to percentages, so the lines and labels line up.
const W = 640, H = 620;
const HUB = { x: 326, y: 280 };

// cx / cy = centre of each icon circle, c = control point that bends the connector.
const programs = [
  { name: "Web Development", tag: "Build. Design. Deploy.", icon: FiCode, color: "#ffb020", cx: 326, cy: 46, c: [326, 160] },
  { name: "Game Development", tag: "Play. Create. Innovate.", icon: FaGamepad, color: "#ff8a1f", cx: 140, cy: 155, c: [205, 235] },
  { name: "AI Agent Development", tag: "Plan. Reason. Act.", icon: FaRobot, color: "#a855f7", cx: 512, cy: 155, c: [447, 235] },
  { name: "AI Development", tag: "Build Intelligent Solutions.", icon: FiCpu, color: "#38bdf8", cx: 140, cy: 322, c: [225, 335] },
  { name: "Cyber Security", tag: "Secure. Protect. Prevent.", icon: FiShield, color: "#2dd4bf", cx: 512, cy: 322, c: [427, 335] },
];

const spoke = (p) => `M${HUB.x} ${HUB.y} Q${p.c[0]} ${p.c[1]} ${p.cx} ${p.cy}`;

// The open book: one half is drawn here, the other half is the same shape mirrored.
// TOP is the upper edge of the page, BOT the lower edge. Each page line lies between them.
const TOP = [[326, 520], [266, 486], [150, 452], [46, 440]];
const BOT = [[326, 584], [252, 546], [132, 512], [30, 498]];
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const pageLine = (t) => {
  const [s, c1, c2, e] = TOP.map((p, i) => lerp(p, BOT[i], t));
  return `M${s} C${c1} ${c2} ${e}`;
};
const LINES = [0, 0.17, 0.34, 0.51, 0.68, 0.85, 1];

// Tiny twinkling dots in the background (fixed values, so they don't jump on re-render)
const dustColors = ["#ff8a1f", "#38bdf8", "#a855f7", "#2dd4bf", "#ffb020"];
const dust = Array.from({ length: 26 }, (_, i) => ({
  x: (i * 83 + 25) % W, y: (i * 47 + 20) % 430, r: 0.9 + (i % 3) * 0.6, d: (i % 7) * 0.5, c: dustColors[i % 5],
}));
const sparks = [270, 292, 312, 334, 352, 372, 390];

export default function ProgramsMap() {
  const reduced = useReducedMotion();
  const [active, setActive] = useState(null); // which program is hovered or focused

  return (
    // "research-map" stays on the root, so the hero's network background still keeps clear of it
    <div className="programs-map research-map" role="group" aria-label="Our five programs, connected in one lab">
      {/* Connectors, light beam and sparks */}
      <svg className="pm-svg pm-lines" viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
        <defs>
          <linearGradient id="pm-beam" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0" stopColor="#ff8a1f" stopOpacity="0.6" />
            <stop offset="1" stopColor="#ff8a1f" stopOpacity="0" />
          </linearGradient>
        </defs>

        {dust.map((p, i) => (
          <circle key={i} className="pm-dust" cx={p.x} cy={p.y} r={p.r} fill={p.c} style={{ animationDelay: `${p.d}s` }} />
        ))}

        <g className="pm-orbits">
          <ellipse cx={HUB.x} cy={HUB.y} rx="296" ry="212" />
          <ellipse cx={HUB.x} cy={HUB.y} rx="196" ry="132" />
        </g>

        <path className="pm-beam" d="M300 532 L352 532 L340 330 L312 330 Z" fill="url(#pm-beam)" />

        {/* Lines rising from the book: up to the hub and to the two lower programs */}
        <path className="pm-root" d={`M326 522 L326 ${HUB.y}`} stroke="#ff8a1f" />
        <path className="pm-root" d="M326 522 C296 450 190 410 140 356" stroke="#38bdf8" />
        <path className="pm-root" d="M326 522 C356 450 462 410 512 356" stroke="#2dd4bf" />

        {/* Hub to each program (the hovered one lights up) */}
        {programs.map((p, i) => (
          <path key={p.name} className={`pm-spoke ${active === i ? "on" : ""}`} d={spoke(p)} stroke={p.color} />
        ))}

        {/* Small dots travelling along each line (skipped for people who turned motion off) */}
        {!reduced && programs.map((p, i) => (
          <circle key={p.name} r="2.8" fill={p.color}>
            <animateMotion dur={`${4 + i * 0.5}s`} begin={`${i * 0.6}s`} repeatCount="indefinite" path={spoke(p)} />
          </circle>
        ))}

        {sparks.map((x, i) => (
          <circle key={x} className="pm-spark" cx={x} cy="520" r="1.8" style={{ animationDelay: `${i * 0.65}s` }} />
        ))}
      </svg>

      {/* The book: its own svg, cropped to the bottom part of the canvas */}
      <div className="pm-bookwrap" aria-hidden="true">
        <svg viewBox={`0 410 ${W} 210`} preserveAspectRatio="xMidYMax meet">
          <defs>
            <radialGradient id="pm-ground" cx="50%" cy="50%" r="50%">
              <stop offset="0" stopColor="#ff6a00" stopOpacity="0.55" />
              <stop offset="1" stopColor="#ff6a00" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="pm-page" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#ff8a1f" stopOpacity="0.04" />
              <stop offset="1" stopColor="#ffb35c" stopOpacity="0.3" />
            </linearGradient>
            <filter id="pm-glow" x="-20%" y="-30%" width="140%" height="160%">
              <feGaussianBlur stdDeviation="3.5" result="b" />
              <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
            </filter>

            <g id="pm-half">
              <path d="M326 520 C266 486 150 452 46 440 L30 498 C132 512 252 546 326 584 Z" fill="url(#pm-page)" />
              {LINES.map((t) => {
                const edge = t === 0 || t === 1;
                return <path key={t} d={pageLine(t)} fill="none" stroke={`rgba(255,160,70,${edge ? 0.95 : 0.4})`} strokeWidth={edge ? 2 : 1} />;
              })}
              <path d="M46 440 L30 498" fill="none" stroke="rgba(255,160,70,0.95)" strokeWidth="2" />
              <path d="M30 498 L25 516 C132 528 252 562 326 604 L326 584" fill="none" stroke="#c2540c" strokeWidth="2" />
            </g>
          </defs>

          <ellipse cx="326" cy="600" rx="300" ry="26" fill="url(#pm-ground)" />
          <g className="pm-book" filter="url(#pm-glow)">
            <use href="#pm-half" />
            <use href="#pm-half" transform="translate(652 0) scale(-1 1)" />
          </g>
        </svg>
      </div>

      {/* The hub */}
      <div className="pm-hub">
        <FaBrain aria-hidden="true" />
        <b>Programs</b>
      </div>

      {/* The five programs. These are real links, so hovering, tabbing and clicking all work. */}
      <ul className="pm-nodes">
        {programs.map((p, i) => {
          const Icon = p.icon;
          return (
            <li key={p.name} className="pm-node"
              style={{ "--x": `${(p.cx / W) * 100}%`, "--y": `${(p.cy / H) * 100}%`, "--c": p.color, "--d": `${i * 0.8}s` }}
              onMouseEnter={() => setActive(i)} onMouseLeave={() => setActive(null)}>
              <a href="#programs" aria-label={p.name} onFocus={() => setActive(i)} onBlur={() => setActive(null)}>
                <span className="pm-ic"><Icon aria-hidden="true" /></span>
                <span className="pm-pill">
                  <span className="pm-name"><i />{p.name}</span>
                  <span className="pm-tag">{p.tag}</span>
                </span>
              </a>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
