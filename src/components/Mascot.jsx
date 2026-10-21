import "./Mascot.css";

// Original robot mascot. Pure SVG, animated with CSS (see Mascot.css).
// aria-hidden because it's decoration only.
export default function Mascot() {
  return (
    <div className="mascot" aria-hidden="true">
      <svg viewBox="0 0 200 220" width="100%" height="100%">
        <ellipse className="r-shadow" cx="100" cy="209" rx="50" ry="6" fill="rgba(0,0,0,0.25)" />

        <g className="r-float">
          {/* antenna */}
          <line x1="100" y1="40" x2="100" y2="24" stroke="#c7d2fe" strokeWidth="4" strokeLinecap="round" />
          <circle className="r-antenna" cx="100" cy="18" r="6" fill="#67e8f9" />

          {/* left arm (resting) */}
          <path d="M62 148Q40 160 44 178" stroke="#fff" strokeWidth="12" fill="none" strokeLinecap="round" />
          <circle cx="44" cy="180" r="7" fill="#fff" />

          {/* right arm (waving), pivots at the shoulder */}
          <g className="r-arm">
            <path d="M138 148Q166 144 172 118" stroke="#fff" strokeWidth="12" fill="none" strokeLinecap="round" />
            <circle cx="172" cy="113" r="8" fill="#fff" />
          </g>

          {/* feet */}
          <ellipse cx="82" cy="197" rx="15" ry="7" fill="#c7d2fe" />
          <ellipse cx="118" cy="197" rx="15" ry="7" fill="#c7d2fe" />

          {/* body */}
          <rect x="60" y="128" width="80" height="64" rx="22" fill="#fff" />
          <rect x="80" y="144" width="40" height="26" rx="9" fill="#eef2ff" />
          <circle className="r-dot d1" cx="90" cy="157" r="3.5" fill="#4f46e5" />
          <circle className="r-dot d2" cx="100" cy="157" r="3.5" fill="#8b5cf6" />
          <circle className="r-dot d3" cx="110" cy="157" r="3.5" fill="#06b6d4" />

          {/* neck */}
          <rect x="90" y="120" width="20" height="10" rx="3" fill="#a5b4fc" />

          {/* head: side "ears", shell, dark screen */}
          <rect x="36" y="66" width="14" height="28" rx="7" fill="#c7d2fe" />
          <rect x="150" y="66" width="14" height="28" rx="7" fill="#c7d2fe" />
          <rect x="48" y="38" width="104" height="84" rx="28" fill="#fff" />
          <rect x="60" y="50" width="80" height="60" rx="20" fill="#1e1b4b" />

          {/* face: eyes, smile, cheeks */}
          <g className="r-eyes">
            <ellipse cx="82" cy="76" rx="8" ry="10" fill="#67e8f9" />
            <ellipse cx="118" cy="76" rx="8" ry="10" fill="#67e8f9" />
          </g>
          <path d="M88 94Q100 103 112 94" stroke="#67e8f9" strokeWidth="3.5" fill="none" strokeLinecap="round" />
          <circle cx="70" cy="92" r="5" fill="#f9a8d4" opacity="0.5" />
          <circle cx="130" cy="92" r="5" fill="#f9a8d4" opacity="0.5" />
        </g>
      </svg>
    </div>
  );
}