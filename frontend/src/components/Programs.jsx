import { FiCheck } from "react-icons/fi";
import { Link } from "react-router-dom";
import spellbookImg from "../assets/Glowing_Ornate_Open_Spellbook-removebg-preview.png";
import { programs } from "../content";
import "./Programs.css";

export default function Programs() {
  return (
    <section className="section programs atmo atmo-violet flip" id="programs">
      <div className="container">
        <div className="section-head reveal">
          <span className="eyebrow">Programs</span>
          <h2>{programs.title} <span className="grad">{programs.gradient}</span></h2>
          <p>{programs.sub}</p>
        </div>

        <div className="pg-grid">
          {programs.items.map(({ name, icon: Icon, tag, free, featured, text, perks, cta, to }, i) => (
            <article key={name} className={`pg-card reveal ${featured ? "featured" : ""}`} style={{ "--d": `${i * 0.1}s` }}>
              {featured && <span className="pg-ribbon">Most popular</span>}
              <span className="pg-ic"><Icon /></span>
              <h3>{name}</h3>

              {/* Free plans get the big "Free" label, the others get a small tag */}
              {free ? <p className="pg-free">Free</p> : <span className="pg-tag">{tag}</span>}

              <p className="pg-text">{text}</p>
              <ul>{perks.map((p) => <li key={p}><FiCheck />{p}</li>)}</ul>

              {/* "/login" is a page, "#features" is a spot on this page */}
              {to.startsWith("/")
                ? <Link to={to} className="pg-btn">{cta}</Link>
                : <a href={to} className="pg-btn">{cta}</a>}
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
