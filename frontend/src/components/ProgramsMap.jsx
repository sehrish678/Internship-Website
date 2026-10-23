import { useState } from "react";
import { FiCode, FiCpu, FiShield } from "react-icons/fi";
import { FaBrain, FaGamepad, FaRobot } from "react-icons/fa";
import useReducedMotion from "../hooks/useReducedMotion";
import bookArtwork from "../assets/Glowing_Ornate_Open_Spellbook-removebg-preview.png";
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

// Tiny twinkling dots in the background (fixed values, so they don't jump on re-render)
const dustColors = ["#ff8a1f", "#38bdf8", "#a855f7", "#2dd4bf", "#ffb020"];
const dust = Array.from({ length: 26 }, (_, i) => ({
  x: (i * 83 + 25) % W, y: (i * 47 + 20) % 430, r: 0.9 + (i % 3) * 0.6, d: (i % 7) * 0.5, c: dustColors[i % 5],
}));
export default function ProgramsMap() {
  const reduced = useReducedMotion();
  const [active, setActive] = useState(null); // which program is hovered or focused

  return (
    // "research-map" stays on the root, so the hero's network background still keeps clear of it
    <div className="programs-map research-map" role="group" aria-label="Our five programs, connected in one lab">
      {/* Subtle connectors */}
      <svg className="pm-svg pm-lines" viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
        {dust.map((p, i) => (
          <circle key={i} className="pm-dust" cx={p.x} cy={p.y} r={p.r} fill={p.c} style={{ animationDelay: `${p.d}s` }} />
        ))}

        <g className="pm-orbits">
          <ellipse cx={HUB.x} cy={HUB.y} rx="296" ry="212" />
          <ellipse cx={HUB.x} cy={HUB.y} rx="196" ry="132" />
        </g>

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

      </svg>

      {/* Minimal book artwork */}
      <div className="pm-bookwrap" aria-hidden="true">
        <img src={bookArtwork} alt="" />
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
