import { FaStar, FaRegStar } from "react-icons/fa";
import { testimonials } from "../content";
import "./Testimonials.css";

// "AB" from "Alex Bob" (shown when a testimonial has no photo)
const initials = (n) => n.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase();

// 5 stars: filled up to `rating`, outlined for the rest
function Stars({ rating }) {
  return (
    <div className="t-stars" role="img" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (n <= rating ? <FaStar key={n} /> : <FaRegStar key={n} />))}
    </div>
  );
}

function Card({ t, hidden }) {
  return (
    // aria-hidden on repeated cards so screen readers read each review only once
    <figure className="t-card" aria-hidden={hidden || undefined}>
      <div className="t-avatar">
        <div className="t-avatar-in">
          {t.photo ? <img src={t.photo} alt={t.name} /> : initials(t.name)}
        </div>
      </div>
      <figcaption>
        <b>{t.name}</b>
        <small>{t.role}</small>
      </figcaption>
      <Stars rating={t.rating} />
      <blockquote>{t.text}</blockquote>
    </figure>
  );
}

export default function Testimonials() {
  // Repeat the list until one "set" is at least 6 cards, so it is always wider than the screen
  const times = Math.max(1, Math.ceil(6 / testimonials.length));
  const base = Array.from({ length: times }, () => testimonials).flat();

  return (
    <section className="section atmo atmo-teal" id="testimonials">
      <div className="container">
        {/* uses the global .section-head / .eyebrow / .grad styles */}
        <div className="section-head reveal">
          <span className="eyebrow">Testimonials</span>
          <h2>What people <span className="grad">say</span></h2>
          <p>Sample text for now. Replace with real feedback before launch.</p>
        </div>
      </div>

      {/* full-width scrolling strip (outside .container so it runs edge to edge) */}
      <div className="t-marquee reveal" role="region" aria-label="Testimonials">
        {/* the track holds the same set twice; sliding it by -50% makes a seamless loop */}
        <div className="t-track" style={{ "--dur": `${base.length * 8}s` }}>
          {[0, 1].map((copy) => (
            <div className={`t-set ${copy === 1 ? "t-set--copy" : ""}`} key={copy} aria-hidden={copy === 1 || undefined}>
              {base.map((t, i) => (
                <Card key={`${copy}-${i}`} t={t} hidden={i >= testimonials.length} />
              ))}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
