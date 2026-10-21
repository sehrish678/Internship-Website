import { trust } from "../content";
import "./Strip.css";

// Row of 6 small icon + label items right under the hero.
export default function TrustStrip() {
  const items = trust.map(({ icon: Icon, label }) => (
    <li key={label}>
      <span className="trust-ic"><Icon /></span>
      {label}
    </li>
  ));

  return (
    <section className="trust atmo atmo-teal" aria-label="Highlights">
      <div className="container trust-shell">
        <div className="trust-track">
          <ul className="trust-row">{items}</ul>
          <ul className="trust-row trust-row-copy" aria-hidden="true">{items}</ul>
        </div>
      </div>
    </section>
  );
}
