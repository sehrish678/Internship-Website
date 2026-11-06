import { useState } from "react";
import { FiMail, FiMapPin, FiClock, FiSend, FiCheckCircle, FiArrowUpRight } from "react-icons/fi";
import { contact } from "../content";
import "./Contact.css";

const icons = { Email: FiMail, Location: FiMapPin, Hours: FiClock };
const topics = ["General question", "Collaboration", "Research inquiry", "Other"];
const MAX = 500;
const empty = { name: "", email: "", topic: topics[0], message: "" };

// Replace with your lab's real address (used for the map and the directions link)
const LAB_ADDRESS = "YOUR LAB ADDRESS, YOUR CITY, PAKISTAN";
const mapQuery = encodeURIComponent(LAB_ADDRESS);

export default function Contact() {
  const [form, setForm] = useState(empty);
  const [errors, setErrors] = useState({});
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  // update a field and clear its error while the user fixes it
  const change = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: "" }));
    setSent(false);
  };

  const validate = () => {
    const err = {};
    if (form.name.trim().length < 2) err.name = "Please enter at least 2 characters.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) err.email = "Please enter a valid email address.";
    if (form.message.trim().length < 10) err.message = "Message must contain at least 10 characters.";
    return err;
  };

  const submit = (e) => {
    e.preventDefault();
    const found = validate();
    setErrors(found);

    // focus the first invalid field
    const first = Object.keys(found)[0];
    if (first) {
      document.getElementById(`c-${first}`)?.focus();
      return;
    }

    // Demo only: replace with a real request (your API, Formspree, EmailJS...)
    setSending(true);
    window.setTimeout(() => {
      setSending(false);
      setSent(true);
      setForm(empty);
    }, 700);
  };

  return (
    <section className="contact-section" id="contact">
      {/* Ambient background glows */}
      <div className="contact-glow-purple" aria-hidden="true" />
      <div className="contact-glow-cyan" aria-hidden="true" />

      {/* Top curved wave transition from light section above */}
      <div className="contact-wave-top" aria-hidden="true">
        <svg
          viewBox="0 0 1440 140"
          preserveAspectRatio="none"
          className="contact-wave-svg"
        >
          <defs>
            <linearGradient id="contact-top-glow" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#8B5CF6" stopOpacity="0.85" />
              <stop offset="50%" stopColor="#06B6D4" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#22C55E" stopOpacity="0.85" />
            </linearGradient>
          </defs>
          <path
            d="M0,0 L1440,0 L1440,60 C1180,130 920,25 640,95 C380,150 160,35 0,70 Z"
            fill="#F1F5F9"
          />
          <path
            d="M1440,60 C1180,130 920,25 640,95 C380,150 160,35 0,70"
            fill="none"
            stroke="url(#contact-top-glow)"
            strokeWidth="3.5"
            className="contact-wave-stroke"
          />
        </svg>
      </div>

      <div className="container contact-container-inner">
        {/* heading pattern: eyebrow pill + gradient word */}
        <div className="section-head reveal">
          <span className="eyebrow">Contact</span>
          <h2>{contact.title} <span className="grad">{contact.gradient}</span></h2>
          <p>{contact.sub}</p>
        </div>

        {/* ONE joined card: form on the left, map + details on the right */}
        <div className="c-card reveal">
          {/* ---------- left: form ---------- */}
          <form className="c-form" onSubmit={submit} noValidate>
            <h3>Send us a message</h3>

            <div className="c-row">
              <div className="field">
                <label htmlFor="c-name">Full name</label>
                <input
                  id="c-name"
                  name="name"
                  type="text"
                  placeholder="Your full name"
                  autoComplete="name"
                  value={form.name}
                  onChange={change}
                  aria-invalid={!!errors.name}
                  aria-describedby={errors.name ? "e-name" : undefined}
                />
                {errors.name && <p className="err" id="e-name">{errors.name}</p>}
              </div>

              <div className="field">
                <label htmlFor="c-email">Email address</label>
                <input
                  id="c-email"
                  name="email"
                  type="email"
                  placeholder="you@example.com"
                  autoComplete="email"
                  value={form.email}
                  onChange={change}
                  aria-invalid={!!errors.email}
                  aria-describedby={errors.email ? "e-email" : undefined}
                />
                {errors.email && <p className="err" id="e-email">{errors.email}</p>}
              </div>
            </div>

            <div className="field">
              <label htmlFor="c-topic">Topic</label>
              <select id="c-topic" name="topic" value={form.topic} onChange={change}>
                {topics.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>

            {/* "grow" makes the message box fill the free height, so no gap above the button */}
            <div className="field grow">
              <label htmlFor="c-message">Message</label>
              <textarea
                id="c-message"
                name="message"
                rows={5}
                maxLength={MAX}
                placeholder="Tell us a little about your inquiry..."
                value={form.message}
                onChange={change}
                aria-invalid={!!errors.message}
                aria-describedby={errors.message ? "e-message" : undefined}
              />
              <div className="c-meta">
                {errors.message ? <p className="err" id="e-message">{errors.message}</p> : <span />}
                <small>{form.message.length}/{MAX}</small>
              </div>
            </div>

            <button className="btn btn-primary c-submit" type="submit" disabled={sending}>
              {sending ? "Sending..." : <>Send message <FiSend aria-hidden="true" /></>}
            </button>

            {sent && (
              <p className="ok" role="status">
                <FiCheckCircle aria-hidden="true" /> Demo submitted. Connect an email service to deliver your message.
              </p>
            )}
          </form>

          {/* ---------- right: map + contact details ---------- */}
          <div className="c-side">
            <div className="c-map">
              <iframe
                title="Map showing our laboratory location"
                src={`https://maps.google.com/maps?q=${mapQuery}&output=embed`}
                loading="lazy"
                allowFullScreen
                referrerPolicy="no-referrer-when-downgrade"
              />
            </div>

            <ul className="c-info">
              {contact.info.map((item) => {
                const Icon = icons[item.label] || FiMail;
                return (
                  <li key={item.label}>
                    <span className="c-ic"><Icon aria-hidden="true" /></span>
                    <div>
                      <small>{item.label}</small>
                      {item.label === "Email" ? (
                        <a href={`mailto:${item.value}`}>{item.value}</a>
                      ) : (
                        <b>{item.value}</b>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>

            <a
              className="c-directions"
              href={`https://www.google.com/maps/search/?api=1&query=${mapQuery}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              Get directions <FiArrowUpRight aria-hidden="true" />
            </a>
          </div>
        </div>
      </div>

      {/* Bottom curved wave transition into light section below */}
      <div className="contact-wave-bottom" aria-hidden="true">
        <svg
          viewBox="0 0 1440 140"
          preserveAspectRatio="none"
          className="contact-wave-svg"
        >
          <defs>
            <linearGradient id="contact-bottom-glow" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#22C55E" stopOpacity="0.85" />
              <stop offset="50%" stopColor="#06B6D4" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#8B5CF6" stopOpacity="0.85" />
            </linearGradient>
          </defs>
          <path
            d="M0,65 C320,135 580,20 880,105 C1160,165 1360,55 1440,70 L1440,140 L0,140 Z"
            fill="#F1F5F9"
          />
          <path
            d="M0,65 C320,135 580,20 880,105 C1160,165 1360,55 1440,70"
            fill="none"
            stroke="url(#contact-bottom-glow)"
            strokeWidth="3.5"
            className="contact-wave-stroke"
          />
        </svg>
      </div>
    </section>
  );
}
