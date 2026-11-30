import { useCallback, useEffect, useRef, useState } from "react";
import { FiArrowRight, FiPlay, FiX } from "react-icons/fi";
import HeroBackground from "./HeroBackground";
import StatsBand from "./StatsBand";
import "./Hero.css";
import brainImg from "../assets/NeuroThrive___Brain_Energy___Focus_Support-removebg-preview.png";

/*
  Video link yahan daalein:
  - YouTube embed:  "https://www.youtube.com/embed/VIDEO_ID"
  - Local/MP4:      "/videos/ncai-overview.mp4"
  Khali chhorein to button "Learn More" ban jayega.
*/
const VIDEO_SRC = "";

const isEmbed = (src) => /youtube\.com|youtu\.be|vimeo\.com/.test(src);

/* ---------- Video modal ---------- */
function VideoModal({ src, onClose }) {
  const closeRef = useRef(null);

  useEffect(() => {
    const previous = document.activeElement;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();

    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);

    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
      previous?.focus?.();
    };
  }, [onClose]);

  return (
    <div
      className="hero-modal"
      role="dialog"
      aria-modal="true"
      aria-label="NCAI overview video"
      onClick={onClose}
    >
      <div className="hero-modal-box" onClick={(e) => e.stopPropagation()}>
        <button
          ref={closeRef}
          type="button"
          className="hero-modal-close"
          aria-label="Close video"
          onClick={onClose}
        >
          <FiX />
        </button>

        <div className="hero-modal-frame">
          {isEmbed(src) ? (
            <iframe
              src={`${src}?autoplay=1&rel=0`}
              title="NCAI overview video"
              allow="autoplay; encrypted-media; picture-in-picture"
              allowFullScreen
            />
          ) : (
            <video src={src} controls autoPlay playsInline />
          )}
        </div>
      </div>
    </div>
  );
}

export default function Hero() {
  const [videoOpen, setVideoOpen] = useState(false);
  const visualRef = useRef(null);
  const frame = useRef(0);

  const closeVideo = useCallback(() => setVideoOpen(false), []);

  /* ---------- Brain parallax (desktop only, reduced-motion respect) ---------- */
  useEffect(() => {
    const el = visualRef.current;
    if (!el) return undefined;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    if (reduce || !fine) return undefined;

    const onMove = (e) => {
      cancelAnimationFrame(frame.current);
      frame.current = requestAnimationFrame(() => {
        const b = el.getBoundingClientRect();
        const x = (e.clientX - (b.left + b.width / 2)) / b.width;
        const y = (e.clientY - (b.top + b.height / 2)) / b.height;
        el.style.setProperty("--px", Math.max(-1, Math.min(1, x * 2)).toFixed(3));
        el.style.setProperty("--py", Math.max(-1, Math.min(1, y * 2)).toFixed(3));
      });
    };

    const onLeave = () => {
      el.style.setProperty("--px", "0");
      el.style.setProperty("--py", "0");
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    el.addEventListener("pointerleave", onLeave);

    return () => {
      cancelAnimationFrame(frame.current);
      window.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  return (
    <section className="hero" id="home" aria-labelledby="hero-title">
      <HeroBackground density={1.5} />

      {/* Ambient background glows */}
      <div className="hero-glow-purple" aria-hidden="true" />
      <div className="hero-glow-green" aria-hidden="true" />

      <div className="container hero-layout">
        <div className="hero-copy">
          <div className="hero-badge">
            <span className="hero-badge-dot" aria-hidden="true" />
            <span>AI Research Lab</span>
          </div>

          <h1 className="hero-title" id="hero-title">
            Exploring the<br />
            Next Frontier of<br />
            <span className="hl-purple">Artificial</span>{" "}
            <span className="hl-green">Intelligence</span>
          </h1>

          <p className="hero-tagline">Research. Build. Innovate. — Together.</p>

          <p className="hero-text">
            At our lab, we explore the limitless possibilities of AI, from
            intelligent systems to real-world impact.
          </p>

          <div className="hero-actions">
            <a href="#subjects" className="btn btn-hero-primary">
              Explore Research{" "}
              <FiArrowRight className="hero-btn-arrow" aria-hidden="true" />
            </a>

            {VIDEO_SRC ? (
              <button
                type="button"
                className="btn btn-hero-secondary"
                onClick={() => setVideoOpen(true)}
                aria-haspopup="dialog"
              >
                <span className="hero-play-icon" aria-hidden="true">
                  <FiPlay />
                </span>
                Watch Overview
              </button>
            ) : (
              <a href="#about" className="btn btn-hero-secondary">
                <span className="hero-play-icon" aria-hidden="true">
                  <FiPlay />
                </span>
                Learn More
              </a>
            )}
          </div>
        </div>

        <div className="hero-visual" ref={visualRef}>
          <div className="hero-brain-stage">
            <div className="brain-ambient-glow" aria-hidden="true" />
            <div className="brain-radial-pulse" aria-hidden="true" />

            <div className="brain-orbital-ring ring-1" aria-hidden="true" />
            <div className="brain-orbital-ring ring-2" aria-hidden="true" />
            <div className="brain-orbital-ring ring-3" aria-hidden="true" />

            <img
              src={brainImg}
              alt="Luminous AI neural brain"
              className="hero-brain-img"
              width="560"
              height="560"
              fetchPriority="high"
              decoding="async"
            />

            <div className="brain-light-stem" aria-hidden="true" />
          </div>
        </div>
      </div>

      {/* Bottom wave divider */}
      <div className="hero-wave-divider" aria-hidden="true">
        <svg viewBox="0 0 1440 200" preserveAspectRatio="none" className="hero-wave-svg">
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

      {/* Stats capsule over the wave */}
      <div className="hero-stats-floating-container">
        <StatsBand />
      </div>

      {videoOpen && VIDEO_SRC && <VideoModal src={VIDEO_SRC} onClose={closeVideo} />}
    </section>
  );
}