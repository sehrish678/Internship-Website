import { useCallback, useEffect, useRef, useState } from "react";
import { FiArrowRight, FiX, FiCpu, FiUser, FiChevronDown } from "react-icons/fi";
import { subjects } from "../content";
import "./Subjects.css";

const INITIAL_COUNT = 4;

const themes = [
  { rgb: "59, 130, 246", color: "#60A5FA", from: "rgba(14, 28, 55, 0.9)", to: "rgba(6, 12, 28, 0.95)" },
  { rgb: "168, 85, 247", color: "#C084FC", from: "rgba(38, 16, 56, 0.9)", to: "rgba(14, 8, 26, 0.95)" },
  { rgb: "34, 197, 94", color: "#4ADE80", from: "rgba(14, 40, 24, 0.9)", to: "rgba(6, 18, 12, 0.95)" },
  { rgb: "99, 102, 241", color: "#818CF8", from: "rgba(18, 22, 54, 0.9)", to: "rgba(8, 10, 26, 0.95)" },
  { rgb: "6, 182, 212", color: "#22D3EE", from: "rgba(8, 36, 46, 0.9)", to: "rgba(5, 14, 24, 0.95)" },
];

const cards = subjects.items.map((item, i) => ({
  ...item,
  icon: item.icon || FiCpu,
  ...themes[i % themes.length],
}));

/* ---------- Detail modal ---------- */
function LabModal({ card, onClose }) {
  const closeRef = useRef(null);
  const modalRef = useRef(null);
  const Icon = card.icon;

  useEffect(() => {
    const previous = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    const onKey = (event) => {
      if (event.key === "Escape") {
        onClose();
        return;
      }

      if (event.key !== "Tab" || !modalRef.current) return;

      const focusable = modalRef.current.querySelectorAll(
        'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'
      );
      if (!focusable.length) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKey);
      previous?.focus?.();
    };
  }, [onClose]);

  return (
    <div className="rs-modal" onClick={onClose}>
      <div
        ref={modalRef}
        className="rs-modal-box"
        style={{ "--rgb": card.rgb, "--accent": card.color }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="rs-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <button ref={closeRef} type="button" className="rs-modal-close" aria-label="Close" onClick={onClose}>
          <FiX aria-hidden="true" />
        </button>

        <div className="rs-modal-icon" aria-hidden="true"><Icon /></div>
        <h3 id="rs-modal-title" className="rs-modal-title">{card.name}</h3>
        <p className="rs-modal-text">{card.text}</p>

        {card.lead && (
          <p className="rs-lead">
            <FiUser aria-hidden="true" /> Lab Lead: <strong>{card.lead}</strong>
          </p>
        )}

        <a href="#contact" className="btn btn-explore-research" onClick={onClose}>
          Contact this lab <FiArrowRight className="btn-explore-arrow" aria-hidden="true" />
        </a>
      </div>
    </div>
  );
}

export default function Subjects() {
  const [selected, setSelected] = useState(null);
  const [expanded, setExpanded] = useState(false);

  const close = useCallback(() => setSelected(null), []);
  const hasMore = cards.length > INITIAL_COUNT;
  const visible = expanded ? cards : cards.slice(0, INITIAL_COUNT);

  const toggle = () => {
    if (expanded) {
      document.getElementById("subjects")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
    setExpanded((v) => !v);
  };

  return (
    <section className="research-section" id="subjects" aria-labelledby="research-title">
      <div className="research-glow-purple" aria-hidden="true" />
      <div className="research-glow-green" aria-hidden="true" />

      <div className="container research-container">
        <div className="research-header reveal">
          <div className="research-header-copy">
            <div className="research-badge">
              <span className="research-badge-dot" aria-hidden="true" />
              <span>Our Research</span>
            </div>
            <h2 className="research-title" id="research-title">
              Research &amp; <span className="hl-research-green">Innovation</span>
            </h2>
            <p className="research-sub">{subjects.sub}</p>
          </div>

          <a href="#programs" className="btn btn-explore-research">
            Explore Labs <FiArrowRight className="btn-explore-arrow" aria-hidden="true" />
          </a>
        </div>

        <div className="research-grid" id="research-grid">
          {visible.map((card, i) => {
            const Icon = card.icon;
            const isExtra = i >= INITIAL_COUNT;
            return (
              <article
                key={card.name}
                className={`research-card ${isExtra ? "in rs-extra" : "reveal"}`}
                style={{
                  "--d": isExtra ? `${(i - INITIAL_COUNT) * 0.06}s` : `${i * 0.1}s`,
                  "--rgb": card.rgb,
                  "--card-from": card.from,
                  "--card-to": card.to,
                  "--card-color": card.color,
                }}
              >
                <div className="research-card-icon" aria-hidden="true"><Icon /></div>

                <div className="research-card-body">
                  <h3 className="research-card-title">{card.name}</h3>
                  <p className="research-card-desc">{card.text}</p>
                  {card.lead && (
                    <p className="rs-card-lead">
                      <FiUser aria-hidden="true" /> {card.lead}
                    </p>
                  )}
                </div>

                <div className="research-card-action">
                  <button
                    type="button"
                    className="research-circle-arrow"
                    aria-label={`Learn more about ${card.name}`}
                    aria-haspopup="dialog"
                    onClick={() => setSelected(card)}
                  >
                    <FiArrowRight aria-hidden="true" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>

        {hasMore && (
          <div className="rs-more-wrap">
            <button
              type="button"
              className="rs-more-btn"
              onClick={toggle}
              aria-expanded={expanded}
              aria-controls="research-grid"
            >
              {expanded ? "Show less" : "See more labs"}
              <FiChevronDown className={`rs-more-icon ${expanded ? "up" : ""}`} aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      <div className="research-wave-divider" aria-hidden="true">
        <svg viewBox="0 0 1440 180" preserveAspectRatio="none" className="research-wave-svg">
          <path
            d="M0,80 C320,160 560,20 860,110 C1140,180 1340,60 1440,75 L1440,180 L0,180 Z"
            fill="#F8FAFC"
          />
        </svg>
      </div>

      {selected && <LabModal card={selected} onClose={close} />}
    </section>
  );
}