import { useCallback, useEffect, useRef, useState } from "react";
import { FiArrowRight, FiArrowLeft, FiPause, FiPlay } from "react-icons/fi";
import { Link } from "react-router-dom";
import { subjects } from "../content";
import "./Programs.css";

const labThemes = [
  { bg: "#FAF5FF", bg2: "#F3E8FF", badge: "#EDE9FE", color: "#7C3AED", rgb: "168, 85, 247" },
  { bg: "#F0FDF4", bg2: "#DCFCE7", badge: "#DCFCE7", color: "#15803D", rgb: "34, 197, 94" },
  { bg: "#EFF6FF", bg2: "#DBEAFE", badge: "#DBEAFE", color: "#1D4ED8", rgb: "59, 130, 246" },
  { bg: "#FFFBEB", bg2: "#FEF3C7", badge: "#FEF3C7", color: "#B45309", rgb: "245, 158, 11" },
  { bg: "#ECFEFF", bg2: "#CFFAFE", badge: "#CFFAFE", color: "#0E7490", rgb: "6, 182, 212" },
  { bg: "#FFF1F2", bg2: "#FFE4E6", badge: "#FFE4E6", color: "#BE123C", rgb: "244, 63, 94" },
  { bg: "#F5F3FF", bg2: "#EDE9FE", badge: "#EDE9FE", color: "#6D28D9", rgb: "139, 92, 246" },
];

const researchLabs = subjects.items.map((lab, index) => ({
  ...lab,
  ...labThemes[index % labThemes.length],
  slug: String(lab.name).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, ""),
}));

const AUTOPLAY_MS = 5000;

export default function Programs() {
  const labsRef = useRef(null);
  const [pageCount, setPageCount] = useState(1);
  const [activePage, setActivePage] = useState(0);
  const [hoverPaused, setHoverPaused] = useState(false);
  const [userPaused, setUserPaused] = useState(false);

  const reduceMotion =
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const paused = hoverPaused || userPaused || reduceMotion;

  /* ---------- Page maths (gap-safe) ---------- */
  const measure = useCallback(() => {
    const labs = labsRef.current;
    if (!labs) return;
    const maxScroll = labs.scrollWidth - labs.clientWidth;
    if (maxScroll <= 2) {
      setPageCount(1);
      setActivePage(0);
      return;
    }
    const card = labs.firstElementChild;
    const gap = parseFloat(getComputedStyle(labs).columnGap) || 0;
    const step = card ? card.getBoundingClientRect().width + gap : labs.clientWidth;
    const perPage = Math.max(1, Math.floor((labs.clientWidth + gap) / step));
    const pages = Math.max(1, Math.ceil(labs.children.length / perPage));
    setPageCount(pages);
    setActivePage(Math.round((labs.scrollLeft / maxScroll) * (pages - 1)));
  }, []);

  useEffect(() => {
    const labs = labsRef.current;
    if (!labs) return undefined;

    measure();
    labs.addEventListener("scroll", measure, { passive: true });
    const observer = new ResizeObserver(measure);
    observer.observe(labs);
    Array.from(labs.children).forEach((card) => observer.observe(card));

    return () => {
      labs.removeEventListener("scroll", measure);
      observer.disconnect();
    };
  }, [measure]);

  /* ---------- Scroll to page ---------- */
  const goToPage = useCallback(
    (page) => {
      const labs = labsRef.current;
      if (!labs) return;
      const maxScroll = labs.scrollWidth - labs.clientWidth;
      const target = ((page % pageCount) + pageCount) % pageCount;
      labs.scrollTo({
        left: pageCount > 1 ? (maxScroll * target) / (pageCount - 1) : 0,
        behavior: reduceMotion ? "auto" : "smooth",
      });
    },
    [pageCount, reduceMotion]
  );

  /* ---------- Autoplay ---------- */
  useEffect(() => {
    if (pageCount <= 1 || paused) return undefined;
    const timer = window.setInterval(() => goToPage(activePage + 1), AUTOPLAY_MS);
    return () => window.clearInterval(timer);
  }, [activePage, pageCount, paused, goToPage]);

  /* ---------- Keyboard arrows on the region ---------- */
  const onKeyDown = (e) => {
    if (e.key === "ArrowRight") { e.preventDefault(); goToPage(activePage + 1); }
    if (e.key === "ArrowLeft") { e.preventDefault(); goToPage(activePage - 1); }
  };

  return (
    <section className="workshops-section" id="programs" aria-labelledby="labs-title">
      <div className="workshops-glow-purple" aria-hidden="true" />
      <div className="workshops-glow-green" aria-hidden="true" />

      <div className="container workshops-container">
        <div className="workshops-copy reveal">
          <div className="workshops-badge">
            <span className="workshops-badge-dot" aria-hidden="true" />
            <span>Research Labs</span>
          </div>

          <h2 className="workshops-title" id="labs-title">
            Explore Our<br />
            <span className="hl-workshops-purple">Research Labs</span>
          </h2>

          <p className="workshops-sub">
            Explore our research teams and find a lab to learn, build, and grow with.
          </p>

          <Link to="/login" className="btn btn-view-events">
            Join NCAI <FiArrowRight className="btn-events-arrow" aria-hidden="true" />
          </Link>
        </div>

        <div
          className="workshops-labs"
          onPointerEnter={() => setHoverPaused(true)}
          onPointerLeave={(e) =>
            setHoverPaused(e.currentTarget.contains(document.activeElement))
          }
          onFocusCapture={() => setHoverPaused(true)}
          onBlurCapture={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget)) {
              setHoverPaused(e.currentTarget.matches(":hover"));
            }
          }}
        >
          <div
            ref={labsRef}
            className="workshops-cards-grid"
            id="research-labs-grid"
            role="region"
            aria-label="Research labs. Use left and right arrow keys to browse."
            aria-live={paused ? "polite" : "off"}
            tabIndex={0}
            onKeyDown={onKeyDown}
          >
            {researchLabs.map((lab) => {
              const Icon = lab.icon;
              return (
                <article
                  key={lab.name}
                  className="workshop-event-card in"
                  style={{
                    "--bg": lab.bg,
                    "--bg2": lab.bg2,
                    "--badge": lab.badge,
                    "--lab": lab.color,
                    "--lab-rgb": lab.rgb,
                  }}
                >
                  <div className="event-card-top">
                    <span className="event-badge">Research Lab</span>
                    <div className="event-graphic-box" aria-hidden="true">
                      <Icon />
                    </div>
                  </div>

                  <div className="event-card-body">
                    <h3 className="event-card-title">{lab.name}</h3>
                    <p className="event-card-description">{lab.text}</p>
                  </div>

                  <div className="event-card-footer">
                    <Link
                      to={`/login?lab=${lab.slug}`}
                      className="event-register-link"
                      aria-label={`Register for ${lab.name}`}
                    >
                      Register <FiArrowRight className="event-link-arrow" aria-hidden="true" />
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>

          {pageCount > 1 && (
            <div className="workshops-carousel-controls">
              <button
                type="button"
                className="wk-ctrl"
                aria-label="Previous labs"
                onClick={() => goToPage(activePage - 1)}
              >
                <FiArrowLeft />
              </button>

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

              <button
                type="button"
                className="wk-ctrl"
                aria-label="Next labs"
                onClick={() => goToPage(activePage + 1)}
              >
                <FiArrowRight />
              </button>

              {!reduceMotion && (
                <button
                  type="button"
                  className="wk-ctrl wk-ctrl-play"
                  aria-label={userPaused ? "Play automatic scrolling" : "Pause automatic scrolling"}
                  aria-pressed={userPaused}
                  onClick={() => setUserPaused((v) => !v)}
                >
                  {userPaused ? <FiPlay /> : <FiPause />}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}