import { useEffect, useRef, useState } from "react";
import Navbar from "../components/Navbar";
import Hero from "../components/Hero";
import About from "../components/About";
import Subjects from "../components/Subjects";
import Programs from "../components/Programs";
import Contact from "../components/Contact";
import CtaBand from "../components/CtaBand";
import Footer from "../components/Footer";
import "../components/PageDesign.css";

const spotlightCards =
  ".research-card, .workshop-event-card, .community-cta-card, .building-card, .stats-capsule, .c-card";

/* ---------- Reveal on scroll (late-rendered content bhi handle hota hai) ---------- */
function useReveal(rootRef) {
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const supported = "IntersectionObserver" in window;

    const observer =
      supported && !reduceMotion
        ? new IntersectionObserver(
            (entries) => {
              entries.forEach((entry) => {
                if (!entry.isIntersecting) return;
                entry.target.classList.add("in");
                observer.unobserve(entry.target);
              });
            },
            { threshold: 0.12, rootMargin: "0px 0px -32px 0px" }
          )
        : null;

    const scan = () => {
      root
        .querySelectorAll("main > section:not(.hero) .reveal:not(.in)")
        .forEach((el) => (observer ? observer.observe(el) : el.classList.add("in")));
    };

    scan();
    const mutations = new MutationObserver(scan);
    mutations.observe(root, { childList: true, subtree: true });

    return () => {
      observer?.disconnect();
      mutations.disconnect();
    };
  }, [rootRef]);
}

/* ---------- Spotlight (rAF throttle + touch skip) ---------- */
function useSpotlight() {
  const active = useRef(null);
  const frame = useRef(0);

  const clear = () => {
    active.current?.style.removeProperty("--spot-x");
    active.current?.style.removeProperty("--spot-y");
    active.current = null;
  };

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  const onMove = (event) => {
    if (event.pointerType === "touch") return;
    const { clientX, clientY, target } = event;

    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      const card = target.closest?.(spotlightCards);
      if (!card || card.closest(".hero")) return clear();
      if (active.current && active.current !== card) clear();

      const b = card.getBoundingClientRect();
      card.style.setProperty("--spot-x", `${((clientX - b.left) / b.width) * 100}%`);
      card.style.setProperty("--spot-y", `${((clientY - b.top) / b.height) * 100}%`);
      active.current = card;
    });
  };

  const onOut = (event) => {
    const card = event.target.closest?.(spotlightCards);
    const next =
      event.relatedTarget instanceof Element
        ? event.relatedTarget.closest(spotlightCards)
        : null;
    if (card && card === active.current && next !== card) clear();
  };

  return { onMove, onOut };
}

/* ---------- Scroll progress + back to top ---------- */
function ScrollUi() {
  const bar = useRef(null);
  const [showTop, setShowTop] = useState(false);

  useEffect(() => {
    let ticking = false;
    const update = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const y = window.scrollY;
      if (bar.current) bar.current.style.transform = `scaleX(${max > 0 ? y / max : 0})`;
      setShowTop(y > 600);
      ticking = false;
    };
    const onScroll = () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(update);
      }
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <>
      <div className="scroll-progress" ref={bar} aria-hidden="true" />
      <button
        type="button"
        className={`back-to-top ${showTop ? "show" : ""}`}
        aria-label="Back to top"
        onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
      >
        ↑
      </button>
    </>
  );
}

export default function Home() {
  const pageRef = useRef(null);
  const { onMove, onOut } = useSpotlight();

  useReveal(pageRef);

  useEffect(() => {
    document.title = "NCAI | AI Research Lab, UET";
    
    let meta = document.querySelector('meta[name="description"]');
    if (!meta) {
      meta = document.createElement("meta");
      meta.name = "description";
      document.head.appendChild(meta);
    }
      meta.content = "NCAI is an AI research lab at UET focused on machine learning, computer vision and real-world AI innovation.";
  }, []);

  return (
    <div className="home-page" ref={pageRef} onPointerMove={onMove} onPointerOut={onOut}>
      <a href="#main" className="skip-link">Skip to content</a>
      <ScrollUi />
      <Navbar />
      <main id="main">
        <Hero />
        <About />
        <Subjects />
        <Programs />
        <Contact />
        <CtaBand />
      </main>
      <Footer />
    </div>
  );
}