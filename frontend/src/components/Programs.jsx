import { useEffect, useRef, useState } from "react";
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
  const labsRef = useRef(null);
  const [pageCount, setPageCount] = useState(1);
  const [activePage, setActivePage] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const labs = labsRef.current;
    if (!labs) return undefined;

    const updateCarousel = () => {
      const maxScroll = labs.scrollWidth - labs.clientWidth;
      const pages = Math.max(1, Math.ceil(labs.scrollWidth / labs.clientWidth));
      setPageCount(pages);
      setActivePage(maxScroll > 0 ? Math.round((labs.scrollLeft / maxScroll) * (pages - 1)) : 0);
    };

    updateCarousel();
    labs.addEventListener("scroll", updateCarousel, { passive: true });
    const observer = new ResizeObserver(updateCarousel);
    observer.observe(labs);
    Array.from(labs.children).forEach((card) => observer.observe(card));

    return () => {
      labs.removeEventListener("scroll", updateCarousel);
      observer.disconnect();
    };
  }, []);

  useEffect(() => {
    if (pageCount <= 1 || paused || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;

    const timer = window.setInterval(() => {
      const labs = labsRef.current;
      if (!labs) return;
      const nextPage = (activePage + 1) % pageCount;
      const maxScroll = labs.scrollWidth - labs.clientWidth;
      labs.scrollTo({
        left: pageCount > 1 ? (maxScroll * nextPage) / (pageCount - 1) : 0,
        behavior: "smooth",
      });
    }, 5000);

    return () => window.clearInterval(timer);
  }, [activePage, pageCount, paused]);

  const goToPage = (page) => {
    const labs = labsRef.current;
    if (!labs) return;
    const maxScroll = labs.scrollWidth - labs.clientWidth;
    labs.scrollTo({
      left: pageCount > 1 ? (maxScroll * page) / (pageCount - 1) : 0,
      behavior: "smooth",
    });
  };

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
        <div
          className="workshops-labs"
          onPointerEnter={() => setPaused(true)}
          onPointerLeave={(event) => setPaused(event.currentTarget.contains(document.activeElement))}
          onFocusCapture={() => setPaused(true)}
          onBlurCapture={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) {
              setPaused(event.currentTarget.matches(":hover"));
            }
          }}
        >
          <div
            ref={labsRef}
            className="workshops-cards-grid"
            id="research-labs-grid"
            role="region"
            aria-label="Research labs. Scroll horizontally to explore all labs."
            tabIndex={0}
          >
            {researchLabs.map((lab, i) => {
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
          </div>
          {pageCount > 1 && (
            <div className="workshops-carousel-dots" role="group" aria-label="Research lab carousel pages">
              {Array.from({ length: pageCount }, (_, page) => (
                <button
                  key={page}
                  type="button"
                  className={`workshops-carousel-dot${activePage === page ? " active" : ""}`}
                  aria-label={`Show research labs page ${page + 1}`}
                  aria-current={activePage === page ? "true" : undefined}
                  onClick={() => goToPage(page)}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
