import { FiArrowRight, FiMail } from "react-icons/fi";
import { Link } from "react-router-dom";
import "./CtaBand.css";

const audiences = ["Students", "Researchers", "Industry Partners"];

export default function CtaBand() {
  return (
    <section className="community-cta-section" id="community" aria-labelledby="cta-title">
      <div className="cta-glow-purple" aria-hidden="true" />
      <div className="cta-glow-green" aria-hidden="true" />

      <div className="container cta-container-relative">
        <div className="community-cta-card reveal">
          <div className="cta-isometric-visual" aria-hidden="true">
            <div className="iso-layer layer-1" />
            <div className="iso-layer layer-2" />
            <div className="iso-layer layer-3" />
            <div className="iso-glow" />
          </div>

          <div className="cta-center-copy">
            <h2 className="cta-headline" id="cta-title">
              Be a Part of Our <span className="hl-cta-green">AI Community</span>
            </h2>
            <p className="cta-subheadline">Collaborate, contribute and grow with us.</p>

            <ul className="cta-audience" aria-label="Who can join">
              {audiences.map((a) => (
                <li key={a}>{a}</li>
              ))}
            </ul>
          </div>

          <div className="cta-action-side">
            <Link to="/login" className="btn btn-join-community">
              Join Us <FiArrowRight className="btn-join-arrow" aria-hidden="true" />
            </Link>
            <a href="#contact" className="cta-secondary-link">
              <FiMail aria-hidden="true" /> Contact us
            </a>
          </div>
        </div>
      </div>

      <div className="cta-wave-divider" aria-hidden="true">
        <svg viewBox="0 0 1440 180" preserveAspectRatio="none" className="cta-wave-svg">
          <path
            d="M0,70 C380,170 640,15 960,95 C1180,155 1360,55 1440,65 L1440,180 L0,180 Z"
            fill="#05060F"
          />
        </svg>
      </div>
    </section>
  );
}