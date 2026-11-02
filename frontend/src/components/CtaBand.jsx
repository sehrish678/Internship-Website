import { Link } from "react-router-dom";
import { FiArrowRight, FiLayers, FiTool, FiZap } from "react-icons/fi";
import globeImg from "../assets/globe.jpg";
import "./CtaBand.css";

const chips = [
  { icon: FiZap, label: "Free training" },
  { icon: FiLayers, label: "Live workshops" },
  { icon: FiTool, label: "Hands-on projects" },
];

export default function CtaBand() {
  return (
    <section className="cta atmo atmo-blue" id="get-started">
      <div className="cta-art" aria-hidden="true">
        <span className="cta-haze" />
        <svg className="cta-lines" viewBox="0 0 1000 500" preserveAspectRatio="none">
          <line x1="0" y1="500" x2="620" y2="0" />
          <line x1="180" y1="500" x2="800" y2="0" />
          <line x1="560" y1="0" x2="1000" y2="360" />
        </svg>
        <span className="cta-ring cta-ring-one" />
        <span className="cta-ring cta-ring-two" />
      </div>

      <div className="container cta-inner">
        <div className="cta-copy">
          <span className="eyebrow">Start today</span>
          <h2>Ready to build with <em>intelligence?</em></h2>
          <p>Explore practical AI training, workshops, and projects designed to help you get started.</p>
          <div className="cta-actions">
            <Link to="/login" className="btn btn-primary">Start free <FiArrowRight aria-hidden="true" /></Link>
            <a href="#programs" className="btn btn-glass">See programs</a>
          </div>
          <ul className="cta-chips">
            {chips.map(({ icon: Icon, label }) => (
              <li key={label}><span><Icon aria-hidden="true" /></span>{label}</li>
            ))}
          </ul>
        </div>

        <div className="cta-globe-col" aria-hidden="true">
          <div className="cta-globe-portal">
            <img src={globeImg} alt="Cyber Global Intelligence Network" className="cta-globe-img" />
            <span className="cta-globe-halo" />
            <span className="cta-globe-ring" />
          </div>
          <span className="cta-orbit cta-orbit-one"><i /></span>
          <span className="cta-orbit cta-orbit-two"><i /></span>
          <span className="cta-node cta-node-one" />
          <span className="cta-node cta-node-two" />
        </div>
      </div>
    </section>
  );
}
