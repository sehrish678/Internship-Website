import { FiCheck } from "react-icons/fi";
import uetImg from "../assets/uet.jpeg";
import "./About.css";

const missionPoints = [
  "Foster research & innovation",
  "Build impactful solutions",
  "Empower the next generation",
];

export default function About() {
  return (
    <section className="about-lab-section" id="about">
      {/* Ambient background glows for light section */}
      <div className="about-glow-green" aria-hidden="true" />
      <div className="about-glow-purple" aria-hidden="true" />

      <div className="container about-lab-container">
        {/* Left Column: UET Building Card with layered purple backing */}
        <div className="about-image-column reveal">
          <div className="about-building-stage">
            {/* Layered purple decorative backing card */}
            <div className="building-backing-card" aria-hidden="true" />
            <div className="building-green-aura" aria-hidden="true" />

            {/* Main building image card */}
            <div className="building-card">
              <img
                src={uetImg}
                alt="UET Building & Research Labs"
                className="building-img"
              />
            </div>
          </div>
        </div>

        {/* Right Column: Mission Content */}
        <div className="about-copy-column reveal" style={{ "--d": "0.15s" }}>
          <div className="about-badge">
            <span className="about-badge-dot" />
            <span>About Our Lab</span>
          </div>

          <h2 className="about-title">
            Our <span className="hl-mission-purple">Mission</span>
          </h2>

          <p className="about-description">
            To advance the field of Artificial Intelligence through cutting-edge research, collaborative innovation, and open knowledge.
          </p>

          <ul className="about-checklist">
            {missionPoints.map((point) => (
              <li key={point} className="about-check-item">
                <span className="about-check-icon">
                  <FiCheck />
                </span>
                <span className="about-check-text">{point}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Sweeping organic dark wave divider dipping into the dark Research section */}
      <div className="about-wave-divider" aria-hidden="true">
        <svg
          viewBox="0 0 1440 180"
          preserveAspectRatio="none"
          className="about-wave-svg"
        >
          <path
            d="M0,80 C360,180 620,10 940,90 C1160,150 1340,50 1440,60 L1440,180 L0,180 Z"
            fill="#060814"
          />
        </svg>
      </div>
    </section>
  );
}
