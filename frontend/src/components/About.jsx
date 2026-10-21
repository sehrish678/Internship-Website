import { useEffect, useRef, useState } from "react";
import { about } from "../content";
import useReducedMotion from "../hooks/useReducedMotion";
import "./About.css";

// Counts from 0 up to "to" the first time it scrolls into view.
function Counter({ to, label }) {
  const ref = useRef(null);
  const reduced = useReducedMotion();
  const [n, setN] = useState(reduced ? to : 0);

  useEffect(() => {
    if (reduced) { setN(to); return; }
    const obs = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      obs.disconnect();
      const start = performance.now();
      const tick = (now) => {
        const p = Math.min((now - start) / 1400, 1);
        setN(Math.round(to * (1 - Math.pow(1 - p, 3)))); // ease-out
        if (p < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }, { threshold: 0.6 });
    obs.observe(ref.current);
    return () => obs.disconnect();
  }, [to, reduced]);

  return (
    <div className="counter" ref={ref}>
      <strong>{n}</strong>
      <span>{label}</span>
    </div>
  );
}

export default function About() {
  return (
    <section className="section atmo atmo-blue" id="about">
      <div className="container about-grid">
        <div className="reveal">
          <span className="eyebrow">About</span>
          <h2>{about.title} <span className="grad">{about.gradient}</span></h2>
          {about.text.map((t) => <p key={t}>{t}</p>)}
        </div>
        <div className="counters reveal" style={{ "--d": "0.15s" }}>
          {about.counters.map((c) => <Counter key={c.label} {...c} />)}
        </div>
      </div>
    </section>
  );
}
