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
    <section className="section atmo atmo-ember flip" id="contact">
      <div className="container">
        {/* same heading pattern as every other section: eyebrow pill + gradient word */}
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
              <svg className="c-map-art" viewBox="0 0 480 260" aria-hidden="true">
                <defs>
                  <radialGradient id="contact-globe-glow"><stop stopColor="#ff6a00" stopOpacity=".3" /><stop offset="1" stopColor="#ff6a00" stopOpacity="0" /></radialGradient>
                </defs>
                <circle cx="240" cy="130" r="105" fill="url(#contact-globe-glow)" />
                <circle className="c-map-globe" cx="240" cy="130" r="76" />
                <ellipse className="c-map-latitude" cx="240" cy="130" rx="76" ry="30" />
                <ellipse className="c-map-latitude" cx="240" cy="130" rx="76" ry="54" />
                <path className="c-map-longitude" d="M240 54 C201 86 201 174 240 206 M240 54 C279 86 279 174 240 206 M164 130 H316" />
                <path className="c-map-route" d="M187 155 C212 110 252 163 293 100" />
                <circle className="c-map-ping" cx="293" cy="100" r="5" />
              </svg>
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
    </section>
  );
}
