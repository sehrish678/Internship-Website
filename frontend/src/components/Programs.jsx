import { useEffect, useState } from "react";
import { FiArrowRight } from "react-icons/fi";
import { Link } from "react-router-dom";
import { subjects } from "../content";
import "./Programs.css";

const labThemes = [
  { cardBg: "linear-gradient(135deg, #FAF5FF 0%, #F3E8FF 100%)", badgeBg: "#EDE9FE", color: "#7C3AED", borderColor: "rgba(168, 85, 247, 0.25)" },
  { cardBg: "linear-gradient(135deg, #F0FDF4 0%, #DCFCE7 100%)", badgeBg: "#DCFCE7", color: "#15803D", borderColor: "rgba(34, 197, 94, 0.25)" },
  { cardBg: "linear-gradient(135deg, #EFF6FF 0%, #DBEAFE 100%)", badgeBg: "#DBEAFE", color: "#1D4ED8", borderColor: "rgba(59, 130, 246, 0.25)" },
  { cardBg: "linear-gradient(135deg, #FFFBEB 0%, #FEF3C7 100%)", badgeBg: "#FEF3C7", color: "#B45309", borderColor: "rgba(245, 158, 11, 0.25)" },
  { cardBg: "linear-gradient(135deg, #ECFEFF 0%, #CFFAFE 100%)", badgeBg: "#CFFAFE", color: "#0E7490", borderColor: "rgba(6, 182, 212, 0.25)" },
  { cardBg: "linear-gradient(135deg, #FFF1F2 0%, #FFE4E6 100%)", badgeBg: "#FFE4E6", color: "#BE123C", borderColor: "rgba(244, 63, 94, 0.25)" },
  { cardBg: "linear-gradient(135deg, #F5F3FF 0%, #EDE9FE 100%)", badgeBg: "#EDE9FE", color: "#6D28D9", borderColor: "rgba(139, 92, 246, 0.25)" },
];
const researchLabs = subjects.items.map((lab, index) => ({
  ...lab,
  ...labThemes[index % labThemes.length],
}));

export default function Programs() {
  const [showAllLabs, setShowAllLabs] = useState(false);
  const visibleLabs = showAllLabs ? researchLabs : researchLabs.slice(0, 3);

  useEffect(() => {
    if (!showAllLabs) return undefined;

    const newCards = document.querySelectorAll(
      "#research-labs-grid .workshop-event-card.reveal:not(.in)",
    );
    if (!("IntersectionObserver" in window)) {
      newCards.forEach((card) => card.classList.add("in"));
      return undefined;
    }

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("in");
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -32px 0px" });

    newCards.forEach((card) => observer.observe(card));
    return () => observer.disconnect();
  }, [showAllLabs]);

  return (
    <section className="workshops-section" id="programs">
      {/* Ambient background glows */}
      <div className="workshops-glow-purple" aria-hidden="true" />
      <div className="workshops-glow-green" aria-hidden="true" />

      <div className="container workshops-container">
        {/* Left Column: Heading & Info */}
        <div className="workshops-copy reveal">
          <div className="workshops-badge">
            <span className="workshops-badge-dot" />
            <span>Research Labs</span>
          </div>

          <h2 className="workshops-title">
            Explore Our<br />
            <span className="hl-workshops-purple">Research Labs</span>
          </h2>

          <p className="workshops-sub">
            Explore our research teams and find a lab to learn, build, and grow with.
          </p>

          <Link to="/login" className="btn btn-view-events">
            Register <FiArrowRight className="btn-events-arrow" />
          </Link>
        </div>

        {/* Research lab cards */}
        <div className="workshops-cards-grid" id="research-labs-grid">
          {visibleLabs.map((lab, i) => {
            const Icon = lab.icon;
            return (
              <div
                key={lab.name}
                className="workshop-event-card reveal"
                style={{
                  "--d": `${i * 0.12}s`,
                  background: lab.cardBg,
                  borderColor: lab.borderColor,
                }}
              >
                <div className="event-card-top">
                  <span
                    className="event-badge"
                    style={{ background: lab.badgeBg, color: lab.color }}
                  >
                    Research Lab
                  </span>

                  <div
                    className="event-graphic-box"
                    style={{ background: lab.badgeBg, color: lab.color }}
                  >
                    <Icon />
                  </div>
                </div>

                <div className="event-card-body">
                  <h3 className="event-card-title">{lab.name}</h3>
                  <p className="event-card-description">{lab.text}</p>
                </div>

                <div className="event-card-footer">
                  <Link
                    to="/login"
                    className="event-register-link"
                    style={{ color: lab.color }}
                  >
                    Register <FiArrowRight className="event-link-arrow" />
                  </Link>
                </div>
              </div>
            );
          })}
          {researchLabs.length > 3 && (
            <button
              type="button"
              className="btn btn-view-events labs-show-more"
              aria-expanded={showAllLabs}
              aria-controls="research-labs-grid"
              onClick={() => setShowAllLabs((showing) => !showing)}
            >
              {showAllLabs ? "Show Less" : "Show More"}{" "}
              <FiArrowRight className="btn-events-arrow" />
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
