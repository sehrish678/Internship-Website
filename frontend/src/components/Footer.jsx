import { useState } from "react";
import {
  FaGithub,
  FaLinkedinIn,
  FaYoutube,
  FaTwitter,
} from "react-icons/fa";
import {
  FiAlertCircle,
  FiArrowUpRight,
  FiCheckCircle,
  FiLoader,
} from "react-icons/fi";
import { subscribeToNewsletter } from "../data/db";
import "./Footer.css";
import ncaiLogo from "../assets/WhatsApp Image 2026-11-02 at 3.02.52 PM.jpeg";

const quickLinks = [
  { label: "Home", href: "#home" },
  { label: "Research", href: "#subjects" },
  { label: "Projects", href: "#community" },
];

const resourceLinks = [
  { label: "Workshops", href: "#programs" },
  { label: "Publications", href: "#subjects" },
  { label: "About NCAI", href: "#about" },
];

const socialLinks = [
  { icon: FaGithub, href: "https://github.com", label: "GitHub" },
  { icon: FaLinkedinIn, href: "https://linkedin.com", label: "LinkedIn" },
  { icon: FaYoutube, href: "https://youtube.com", label: "YouTube" },
  { icon: FaTwitter, href: "https://twitter.com", label: "Twitter" },
];

export default function Footer() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState("idle");
  const [message, setMessage] = useState("");

  const handleSubscribe = async (event) => {
    event.preventDefault();
    setStatus("loading");
    setMessage("");

    try {
      await subscribeToNewsletter(email.trim());
      setStatus("success");
      setMessage("Thanks for subscribing!");
      setEmail("");
    } catch (error) {
      setStatus("error");
      setMessage(error.message);
    }
  };

  return (
    <footer className="spin-footer" id="footer">
      <div className="footer-glow-green" aria-hidden="true" />
      <div className="footer-glow-purple" aria-hidden="true" />

      <div className="container footer-content-wrap">
        <div className="footer-grid">
          <div className="footer-brand-col">
            <a href="#home" className="footer-brand-logo">
              <div className="footer-logo-badge">
                <img src={ncaiLogo} alt="NCAI Logo" className="footer-ncai-logo" />
              </div>
              <div className="footer-brand-text-group">
                <span className="footer-brand-name">NCAI</span>
                <span className="footer-sub-brand">UET LAHORE</span>
              </div>
            </a>
            <p className="footer-tagline">
              National Center of Artificial Intelligence. Research Today. Innovate Tomorrow.
            </p>
            <div className="footer-social-icons">
              {socialLinks.map(({ icon: Icon, href, label }) => (
                <a
                  key={label}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="footer-social-btn"
                  aria-label={label}
                >
                  <Icon aria-hidden="true" />
                </a>
              ))}
            </div>
          </div>

          <div className="footer-nav-col">
            <h4 className="footer-col-title">Quick Links</h4>
            <ul className="footer-nav-list">
              {quickLinks.map((link) => (
                <li key={link.label}>
                  <a href={link.href}>{link.label}</a>
                </li>
              ))}
            </ul>
          </div>

          <div className="footer-nav-col">
            <h4 className="footer-col-title">Resources</h4>
            <ul className="footer-nav-list">
              {resourceLinks.map((link) => (
                <li key={link.label}>
                  <a href={link.href}>{link.label}</a>
                </li>
              ))}
            </ul>
          </div>

          <div className="footer-connect-col">
            <h4 className="footer-col-title">Connect With Us</h4>
            <p className="footer-connect-copy">
              Subscribe to receive updates on upcoming AI workshops, research publications, and lab openings.
            </p>

            <form className="footer-subscribe-form" onSubmit={handleSubscribe}>
              <label className="footer-sr-only" htmlFor="footer-email">Email address</label>
              <input
                id="footer-email"
                name="email"
                type="email"
                autoComplete="email"
                maxLength={254}
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="Enter your email"
                required
                disabled={status === "loading"}
              />
              <button
                className="footer-subscribe-btn"
                type="submit"
                disabled={status === "loading"}
              >
                {status === "loading" ? (
                  <>
                    <FiLoader className="footer-loading-icon" aria-hidden="true" />
                    <span>Subscribing...</span>
                  </>
                ) : (
                  <>
                    <span>Subscribe</span>
                    <FiArrowUpRight aria-hidden="true" />
                  </>
                )}
              </button>
            </form>

            {message && (
              <div
                className={`footer-subscribe-status is-${status}`}
                role={status === "error" ? "alert" : "status"}
                aria-live="polite"
              >
                {status === "success" ? (
                  <FiCheckCircle aria-hidden="true" />
                ) : (
                  <FiAlertCircle aria-hidden="true" />
                )}
                <span>{message}</span>
              </div>
            )}
          </div>
        </div>

        <div className="footer-bottom-line">
          <p>© 2026 NCAI UET Lahore. All rights reserved.</p>
          <nav className="footer-portal-links" aria-label="Portals">
            <a href="/login?role=student">Student Portal</a>
            <a href="/login?role=instructor">Instructor Dashboard</a>
            <a href="/login?role=manager">Manager Console</a>
          </nav>
        </div>
      </div>
    </footer>
  );
}
