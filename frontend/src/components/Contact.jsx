import { useRef, useState } from "react";
import { FiMail, FiMapPin, FiClock, FiSend, FiCheckCircle, FiAlertCircle, FiArrowUpRight } from "react-icons/fi";
import { contact } from "../content";
import "./Contact.css";

const icons = { Email: FiMail, Location: FiMapPin, Hours: FiClock };
const topics = ["General question", "Collaboration", "Research inquiry", "Other"];
const MAX = 500;
const empty = { name: "", email: "", topic: topics[0], message: "" };

const LAB_ADDRESS = "National Center of Artificial Intelligence, UET Lahore, Pakistan";
const mapQuery = encodeURIComponent(LAB_ADDRESS);

/*
  Real sending: Formspree ka endpoint yahan daalein
  (formspree.io par free form banayein), e.g.
  "https://formspree.io/f/xxxxxxx"
  Khali ho to form clear error dikhayega, jhoota success nahi.
*/
const FORM_ENDPOINT = "";

async function sendMessage(data) {
  if (!FORM_ENDPOINT) {
    throw new Error("Contact form is not connected yet. Please email us directly.");
  }
  const res = await fetch(FORM_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error("Could not send your message. Please try again.");
}

export default function Contact() {
  const [form, setForm] = useState(empty);
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState("idle"); // idle | sending | sent | error
  const [serverError, setServerError] = useState("");
  const honeypot = useRef(null);

  const change = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: "" }));
    if (status !== "sending") setStatus("idle");
  };

  const validate = () => {
    const err = {};
    if (form.name.trim().length < 2) err.name = "Please enter at least 2 characters.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) err.email = "Please enter a valid email address.";
    if (form.message.trim().length < 10) err.message = "Message must contain at least 10 characters.";
    return err;
  };

  const submit = async (e) => {
    e.preventDefault();
    if (status === "sending") return;

    // Bots aksar hidden field bhar dete hain: chup chaap ignore
    if (honeypot.current?.value) {
      setStatus("sent");
      setForm(empty);
      return;
    }

    const found = validate();
    setErrors(found);
    const first = Object.keys(found)[0];
    if (first) {
      document.getElementById(`c-${first}`)?.focus();
      return;
    }

    setStatus("sending");
    setServerError("");
    try {
      await sendMessage({
        name: form.name.trim(),
        email: form.email.trim(),
        topic: form.topic,
        message: form.message.trim(),
      });
      setStatus("sent");
      setForm(empty);
    } catch (err) {
      setServerError(err.message);
      setStatus("error");
    }
  };

  return (
    <section className="contact-section" id="contact" aria-labelledby="contact-title">
      <div className="contact-glow-purple" aria-hidden="true" />
      <div className="contact-glow-cyan" aria-hidden="true" />

      <div className="contact-wave-top" aria-hidden="true">
        <svg viewBox="0 0 1440 140" preserveAspectRatio="none" className="contact-wave-svg">
          <defs>
            <linearGradient id="contact-top-glow" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#8B5CF6" stopOpacity="0.85" />
              <stop offset="50%" stopColor="#06B6D4" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#22C55E" stopOpacity="0.85" />
            </linearGradient>
          </defs>
          <path d="M0,0 L1440,0 L1440,60 C1180,130 920,25 640,95 C380,150 160,35 0,70 Z" fill="#F1F5F9" />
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
        <div className="section-head reveal">
          <span className="eyebrow">Contact</span>
          <h2 id="contact-title">
            {contact.title} <span className="grad">{contact.gradient}</span>
          </h2>
          <p>{contact.sub}</p>
        </div>

        <div className="c-card reveal">
          {/* ---------- left: form ---------- */}
          <form className="c-form" onSubmit={submit} noValidate>
            <h3>Send us a message</h3>

            {/* Honeypot: real users ko nazar nahi aata */}
            <div className="c-hp" aria-hidden="true">
              <label>
                Leave this field empty
                <input ref={honeypot} type="text" name="website" tabIndex={-1} autoComplete="off" />
              </label>
            </div>

            <div className="c-row">
              <div className="field">
                <label htmlFor="c-name">Full name</label>
                <input
                  id="c-name"
                  name="name"
                  type="text"
                  placeholder="Your full name"
                  autoComplete="name"
                  maxLength={80}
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
                  inputMode="email"
                  placeholder="you@example.com"
                  autoComplete="email"
                  maxLength={254}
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

            <button className="btn btn-primary c-submit" type="submit" disabled={status === "sending"}>
              {status === "sending" ? "Sending..." : <>Send message <FiSend aria-hidden="true" /></>}
            </button>

            {status === "sent" && (
              <p className="ok" role="status">
                <FiCheckCircle aria-hidden="true" /> Thank you! Your message has been sent. We will reply soon.
              </p>
            )}
            {status === "error" && (
              <p className="err c-form-error" role="alert">
                <FiAlertCircle aria-hidden="true" /> {serverError}
              </p>
            )}
          </form>

          {/* ---------- right: map + details ---------- */}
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

      <div className="contact-wave-bottom" aria-hidden="true">
        <svg viewBox="0 0 1440 140" preserveAspectRatio="none" className="contact-wave-svg">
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