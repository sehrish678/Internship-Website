import { FiCheck } from "react-icons/fi";
import uetImg from "../assets/uet.jpg";
import "./About.css";

const missionPoints = [
  "Foster research & innovation",
  "Build impactful solutions",
  "Empower the next generation",
];

const focusAreas = ["Machine Learning", "Computer Vision", "NLP", "Robotics", "Data Science"];

export default function About() {
  return (
    <section className="about-lab-section" id="about" aria-labelledby="about-title">
      <div className="about-glow-green" aria-hidden="true" />
      <div className="about-glow-purple" aria-hidden="true" />

      <div className="container about-lab-container">
        <div className="about-image-column reveal">
          <div className="about-building-stage">
            <div className="building-backing-card" aria-hidden="true" />
            <div className="building-green-aura" aria-hidden="true" />
            <div className="building-card">
              <img
                src={uetImg}
                alt="UET building and research labs"
                className="building-img"
                loading="lazy"
                decoding="async"
                width="640"
                height="480"
              />
            </div>
          </div>
        </div>

        <div className="about-copy-column reveal" style={{ "--d": "0.15s" }}>
          <div className="about-badge">
            <span className="about-badge-dot" aria-hidden="true" />
            <span>About Our Lab</span>
          </div>

          <h2 className="about-title" id="about-title">
            Our <span className="hl-mission-purple">Mission</span>
          </h2>

          <p className="about-description">
            To advance the field of Artificial Intelligence through cutting-edge research,
            collaborative innovation, and open knowledge.
          </p>

          <ul className="about-checklist">
            {missionPoints.map((point, i) => (
              <li
                key={point}
                className="about-check-item reveal"
                style={{ "--d": `${0.25 + i * 0.1}s` }}
              >
                <span className="about-check-icon" aria-hidden="true"><FiCheck /></span>
                <span className="about-check-text">{point}</span>
              </li>
            ))}
          </ul>

          <div className="about-chips reveal" style={{ "--d": "0.6s" }}>
            {focusAreas.map((area) => (
              <span key={area} className="about-chip">{area}</span>
            ))}
          </div>
        </div>
      </div>

      <div className="about-wave-divider" aria-hidden="true">
        <svg viewBox="0 0 1440 180" preserveAspectRatio="none" className="about-wave-svg">
          <path
            d="M0,80 C360,180 620,10 940,90 C1160,150 1340,50 1440,60 L1440,180 L0,180 Z"
            fill="#060814"
          />
        </svg>
      </div>
    </section>
  );
}