import { FiArrowRight, FiPlay } from "react-icons/fi";
import HeroBackground from "./HeroBackground";
import StatsBand from "./StatsBand";
import "./Hero.css";
import brainImg from "../assets/NeuroThrive___Brain_Energy___Focus_Support-removebg-preview.png";

export default function Hero() {
  return (
    <section className="hero" id="home">
      <HeroBackground density={1.5} />
      
      {/* Ambient background glows */}
      <div className="hero-glow-purple" aria-hidden="true" />
      <div className="hero-glow-green" aria-hidden="true" />

      <div className="container hero-layout">
        <div className="hero-copy">
          <div className="hero-badge">
            <span className="hero-badge-dot" />
            <span>AI Research Lab</span>
          </div>

          <h1 className="hero-title">
            Exploring the<br />
            Next Frontier of<br />
            <span className="hl-purple">Artificial</span>{" "}
            <span className="hl-green">Intelligence</span>
          </h1>

          <p className="hero-tagline">
            Research. Build. Innovate. — Together.
          </p>

          <p className="hero-text">
            At our lab, we explore the limitless possibilities of AI, from intelligent systems to real-world impact.
          </p>

          <div className="hero-actions">
            <a href="#subjects" className="btn btn-hero-primary">
              Explore Research <FiArrowRight className="hero-btn-arrow" />
            </a>
            <a href="#about" className="btn btn-hero-secondary">
              <span className="hero-play-icon"><FiPlay /></span>
              Watch Overview
            </a>
          </div>
        </div>

        <div className="hero-visual">
          <div className="hero-brain-stage">
            {/* Ambient core glow behind the brain */}
            <div className="brain-ambient-glow" />
            <div className="brain-radial-pulse" />

            {/* Orbital neon glowing rings */}
            <div className="brain-orbital-ring ring-1" />
            <div className="brain-orbital-ring ring-2" />
            <div className="brain-orbital-ring ring-3" />

            {/* The transparent luminous brain */}
            <img
              src={brainImg}
              alt="Luminous AI Neural Brain"
              className="hero-brain-img"
            />

            {/* Light beam / root radiating from brain stem */}
            <div className="brain-light-stem" />
          </div>
        </div>
      </div>

      {/* S-curve bottom wave divider dipping into the light section below */}
      <div className="hero-wave-divider" aria-hidden="true">
        <svg
          viewBox="0 0 1440 200"
          preserveAspectRatio="none"
          className="hero-wave-svg"
        >
          <defs>
            <linearGradient id="hero-edge-glow" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#8B5CF6" stopOpacity="0.85" />
              <stop offset="50%" stopColor="#06B6D4" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#22C55E" stopOpacity="0.85" />
            </linearGradient>
          </defs>
          <path
            d="M0,80 C360,180 560,20 880,110 C1120,180 1320,70 1440,80 L1440,200 L0,200 Z"
            fill="#F8FAFC"
          />
          <path
            d="M0,80 C360,180 560,20 880,110 C1120,180 1320,70 1440,80"
            fill="none"
            stroke="url(#hero-edge-glow)"
            strokeWidth="3.5"
            className="hero-wave-stroke"
          />
        </svg>
      </div>

      {/* Stats capsule positioned directly over the glowing wave curve - moved higher up with no gap */}
      <div className="hero-stats-floating-container">
        <StatsBand />
      </div>
    </section>
  );
}
