import { useState } from "react";
import { FiChevronDown } from "react-icons/fi";
import { faq } from "../content";
import "./FAQ.css";

// Accordion: each question is a real <button>, so Tab / Enter / Space all work.
export default function FAQ() {
  const [open, setOpen] = useState(0);
  return (
    <section className="section faq" id="faq">
      <div className="container">
        <div className="section-head reveal">
          <span className="eyebrow">FAQ</span>
          <h2>{faq.title} <span className="grad">{faq.gradient}</span></h2>
        </div>
        <div className="faq-list reveal">
          {faq.items.map((it, i) => (
            <div key={it.q} className={`faq-item ${open === i ? "open" : ""}`}>
              <h3>
                <button id={`faq-b-${i}`} aria-expanded={open === i} aria-controls={`faq-p-${i}`} onClick={() => setOpen(open === i ? -1 : i)}>
                  {it.q} <FiChevronDown />
                </button>
              </h3>
              <div id={`faq-p-${i}`} role="region" aria-labelledby={`faq-b-${i}`} className="faq-panel">
                <p>{it.a}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
