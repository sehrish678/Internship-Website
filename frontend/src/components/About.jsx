import { useEffect, useRef, useState } from "react";
import { about } from "../content";
import aiNeuralTouchVideo from "../assets/ai-neural-touch.mp4";
import useReducedMotion from "../hooks/useReducedMotion";
import "./About.css";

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
        setN(Math.round(to * (1 - Math.pow(1 - p, 3))));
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
        
        <div className="about-interactive-side reveal" style={{ "--d": "0.15s" }}>
          <div className="about-video-card">
            <video
              src={aiNeuralTouchVideo}
              autoPlay
              loop
              muted
              playsInline
              className="about-ai-video"
            />
            <div className="about-video-overlay">
              <span className="about-video-tag">[ NEURAL INTELLIGENCE INTERFACE ]</span>
              <p className="about-video-caption">Pioneering deep learning, robotics & autonomous intelligence.</p>
            </div>
          </div>
          <div className="counters">
            {about.counters.map((c) => <Counter key={c.label} {...c} />)}
          </div>
        </div>
      </div>
    </section>
  );
}
