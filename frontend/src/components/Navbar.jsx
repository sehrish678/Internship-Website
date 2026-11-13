import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { FiArrowRight, FiMenu, FiX } from "react-icons/fi";
import "./Navbar.css";
import ncaiLogo from "../assets/WhatsApp Image 2026-11-02 at 3.02.52 PM.jpeg";

const navItems = [
  { label: "Home", href: "#home", id: "home" },
  { label: "Research", href: "#subjects", id: "subjects" },
  { label: "Projects", href: "#community", id: "community" },
  { label: "Workshops", href: "#programs", id: "programs" },
  { label: "About", href: "#about", id: "about" },
  { label: "Contact", href: "#contact", id: "contact" },
];

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState("home");

  useEffect(() => {
    const ids = ["home", "about", "subjects", "programs", "community", "contact"];
    const obs = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && setActive(e.target.id)),
      { rootMargin: "-35% 0px -45% 0px" }
    );
    ids.forEach((id) => {
      const el = document.getElementById(id);
      if (el) obs.observe(el);
    });
    return () => obs.disconnect();
  }, []);

  return createPortal(
    <header className="nav-header">
      <div className="nav-inner">
        {/* NCAI Brand Logo with Emblem Image */}
        <a href="#home" className="nav-logo">
          <div className="nav-logo-badge">
            <img src={ncaiLogo} alt="NCAI Logo" className="nav-ncai-logo" />
          </div>
          <div className="nav-logo-text-group">
            <span className="nav-brand-text">NCAI</span>
          </div>
        </a>

        {/* Navigation links */}
        <nav className={`nav-menu ${open ? "open" : ""}`} aria-label="Main Navigation">
          {navItems.map((item) => (
            <a
              key={item.id}
              href={item.href}
              className={`nav-link ${active === item.id ? "active-pill" : ""}`}
              onClick={() => setOpen(false)}
            >
              {item.label}
            </a>
          ))}
        </nav>

        {/* Right CTA button */}
        <Link to="/login" className="btn btn-nav-cta">
          Explore Lab <FiArrowRight className="nav-cta-arrow" />
        </Link>

        {/* Mobile burger button */}
        <button
          className="nav-burger-btn"
          onClick={() => setOpen(!open)}
          aria-label={open ? "Close menu" : "Open menu"}
        >
          {open ? <FiX /> : <FiMenu />}
        </button>
      </div>
    </header>,
    document.body,
  );
}
