import { useEffect, useRef } from "react";
import Navbar from "../components/Navbar";
import Hero from "../components/Hero";
import TrustStrip from "../components/TrustStrip";
import Marquee from "../components/Marquee";
import Features from "../components/Features";
import Subjects from "../components/Subjects";
import HowItWorks from "../components/HowItWorks";
import Testimonials from "../components/Testimonials";
import About from "../components/About";
import FAQ from "../components/FAQ";
import Contact from "../components/Contact";
import CtaBand from "../components/CtaBand";
import Footer from "../components/Footer";
import Programs from "../components/Programs";
import Director from "../components/Director";
import StatsBand from "../components/StatsBand";
import Impact from "../components/Impact";
import "../components/PageDesign.css";

const spotlightCards = ".trust-row li, .dm-card, .sb-card, .im-panel, .pg-card, .counter, .c-card, .c-info li, .t-card, .tile .tilted-card__body, .cta-inner";

export default function Home() {
  const spotlight = useRef(null);

  useEffect(() => {
    const elements = document.querySelectorAll(".home-page main > section:not(.hero) .reveal");
    if (!("IntersectionObserver" in window)) {
      elements.forEach((element) => element.classList.add("in"));
      return undefined;
    }
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("in");
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -32px 0px" });
    elements.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, []);

  const clearSpotlight = () => {
    spotlight.current?.style.removeProperty("--spot-x");
    spotlight.current?.style.removeProperty("--spot-y");
    spotlight.current = null;
  };

  const moveSpotlight = (event) => {
    const card = event.target.closest?.(spotlightCards);
    if (!card || card.closest(".hero")) {
      clearSpotlight();
      return;
    }
    if (spotlight.current && spotlight.current !== card) clearSpotlight();
    const bounds = card.getBoundingClientRect();
    card.style.setProperty("--spot-x", `${((event.clientX - bounds.left) / bounds.width) * 100}%`);
    card.style.setProperty("--spot-y", `${((event.clientY - bounds.top) / bounds.height) * 100}%`);
    spotlight.current = card;
  };

  const leaveSpotlight = (event) => {
    const card = event.target.closest?.(spotlightCards);
    const next = event.relatedTarget instanceof Element ? event.relatedTarget.closest(spotlightCards) : null;
    if (card && card === spotlight.current && next !== card) clearSpotlight();
  };

  return (
    <div className="home-page" onPointerMove={moveSpotlight} onPointerOut={leaveSpotlight}>
      <Navbar />
      <main>
        <Hero />
        <TrustStrip />
        <Director />
        <StatsBand />
        <Impact />
        <Subjects />
        <Programs />
        <About />
        <Contact />
        <CtaBand />
      </main>
      <Footer />
    </div>
  );
}
