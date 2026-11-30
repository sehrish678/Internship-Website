import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { FaGithub, FaLinkedinIn, FaYoutube, FaXTwitter } from "react-icons/fa6";
import { FiAlertCircle, FiArrowUpRight, FiCheckCircle, FiLoader } from "react-icons/fi";
import { subscribeToNewsletter } from "../data/db";
import "./Footer.css";
import ncaiLogo from "../assets/ncai-logo.jpeg";

const quickLinks = [
  { label: "Home", href: "#home" },
  { label: "Research", href: "#subjects" },
  { label: "Research Labs", href: "#programs" },
];

const resourceLinks = [
  { label: "About NCAI", href: "#about" },
  { label: "Contact", href: "#contact" },
];

/* TODO: apne NCAI ke asli social page links yahan daalein */
const socialLinks = [
  { icon: FaGithub, href: "https://github.com/", label: "GitHub" },
  { icon: FaLinkedinIn, href: "https://www.linkedin.com/", label: "LinkedIn" },
  { icon: FaYoutube, href: "https://www.youtube.com/", label: "YouTube" },
  { icon: FaXTwitter, href: "https://x.com/", label: "X (Twitter)" },
];

const portalLinks = [
  { label: "Student Portal", role: "student" },
  { label: "Instructor Dashboard", role: "instructor" },
  { label: "Manager Console", role: "manager" },
];

export default function Footer() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState("idle");
  const [message, setMessage] = useState("");

  // Success message 6 second baad khud hat jaye
  useEffect(() => {
    if (status !== "success") return undefined;
    const t = window.setTimeout(() => {
      setStatus("idle");
      setMessage("");
    }, 6000);
    return () => window.clearTimeout(t);
  }, [status]);

  const handleSubscribe = async (event) => {
    event.preventDefault();
    if (status === "loading") return;
    setStatus("loading");
    setMessage("");

    try {
      await subscribeToNewsletter(email.trim());
      setStatus("success");
      setMessage("Thanks for subscribing!");
      setEmail("");
    } catch (error) {
      setStatus("error");
      setMessage(error?.message || "Something went wrong. Please try again.");
    }
  };

  return (
    <footer className="spin-footer" id="footer">
      <div className="footer-glow-green" aria-hidden="true" />
      <div className="footer-glow-purple" aria-hidden="true" />

      <div className="container footer-content-wrap">
        <div className="footer-grid">
          <div className="footer-brand-col">
            <a href="#home" className="footer-brand-logo" aria-label="NCAI UET Lahore, back to top">
              <div className="footer-logo-badge">
                <img
                  src={ncaiLogo}
                  alt=""
                  className="footer-ncai-logo"
                  loading="lazy"
                  decoding="async"
                />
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
                  aria-label={`${label} (opens in a new tab)`}
                >
                  <Icon aria-hidden="true" />
                </a>
              ))}
            </div>
          </div>

          <nav className="footer-nav-col" aria-label="Quick links">
            <h4 className="footer-col-title">Quick Links</h4>
            <ul className="footer-nav-list">
              {quickLinks.map((link) => (
                <li key={link.label}><a href={link.href}>{link.label}</a></li>
              ))}
            </ul>
          </nav>

          <nav className="footer-nav-col" aria-label="Resources">
            <h4 className="footer-col-title">Resources</h4>
            <ul className="footer-nav-list">
              {resourceLinks.map((link) => (
                <li key={link.label}><a href={link.href}>{link.label}</a></li>
              ))}
            </ul>
          </nav>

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
                inputMode="email"
                autoComplete="email"
                maxLength={254}
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="Enter your email"
                required
                disabled={status === "loading"}
              />
              <button className="footer-subscribe-btn" type="submit" disabled={status === "loading"}>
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
          <p>© {new Date().getFullYear()} NCAI UET Lahore. All rights reserved.</p>
          <nav className="footer-portal-links" aria-label="Portals">
            {portalLinks.map(({ label, role }) => (
              <Link key={role} to={`/login?role=${role}`}>{label}</Link>
            ))}
          </nav>
        </div>
      </div>
    </footer>
  );
}