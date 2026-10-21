import { useState } from "react";
import { FiCheck } from "react-icons/fi";
import { Link } from "react-router-dom";
import { pricing } from "../content";
import "./Pricing.css";

export default function Pricing() {
  const [yearly, setYearly] = useState(false); // monthly / yearly toggle
  return (
    <section className="section pricing" id="pricing">
      <div className="container">
        <div className="section-head reveal">
          <span className="eyebrow">Pricing</span>
          <h2>{pricing.title} <span className="grad">{pricing.gradient}</span></h2>
          <p>{pricing.sub}</p>
        </div>

        <div className="switch reveal">
          <span className={!yearly ? "on" : ""}>Monthly</span>
          <button role="switch" aria-checked={yearly} aria-label="Bill yearly" onClick={() => setYearly(!yearly)} className={yearly ? "yearly" : ""}><i /></button>
          <span className={yearly ? "on" : ""}>Yearly <small>cheaper per month</small></span>
        </div>

        <div className="plans">
          {pricing.tiers.map((t, i) => (
            <article key={t.name} className={`plan reveal ${t.featured ? "featured" : ""}`} style={{ "--d": `${i * 0.1}s` }}>
              {t.featured && <span className="badge">Most popular</span>}
              <h3>{t.name}</h3>
              <p className="plan-text">{t.text}</p>
              <p className="price"><small>PKR</small> {(yearly ? t.yearly : t.monthly).toLocaleString()}<span>/month</span></p>
              <ul>{t.perks.map((p) => <li key={p}><FiCheck />{p}</li>)}</ul>
              <Link to="/login" className={`btn ${t.featured ? "btn-primary" : "btn-ghost"}`}>Choose {t.name}</Link>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
