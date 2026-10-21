import { features } from "../content";
import "./Features.css";

export default function Features() {
  return (
    <section className="section glow-section features" id="features" style={{ "--haze": "var(--orange)" }}>
      <div className="container">
        <div className="section-head reveal">
          <span className="eyebrow">Features</span>
          <h2>{features.title} <span className="grad">{features.gradient}</span></h2>
          <p>{features.sub}</p>
        </div>

        {/* Bento grid: first card is the big one */}
        <div className="bento">
          {features.items.map(({ icon: Icon, title, text, big }, i) => (
            <article key={title} className={`bento-card panel ${i % 3 === 0 ? "glow-cyan" : i % 3 === 1 ? "glow-violet" : "glow-green"} reveal ${big ? "big panel-xl" : ""}`} style={{ "--d": `${i * 0.07}s` }}>
              <span className="bento-ic panel-ic"><Icon /></span>
              <h3>{title}</h3>
              <p>{text}</p>
              {big && (
                <div className="snap" aria-hidden="true">
                  <div className="snap-photo"><span /><span /><span /></div>
                  <div className="snap-arrow">→</div>
                  <div className="snap-steps"><i>1</i><b /><i>2</i><b /><i>3</i><b /></div>
                </div>
              )}
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
