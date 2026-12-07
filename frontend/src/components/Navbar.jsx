import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { FiArrowRight, FiMenu, FiX } from "react-icons/fi";
import "./Navbar.css";
import ncaiLogo from "../assets/ncai-logo.jpeg";

/* Page ke actual order mein: Hero, About, Subjects, Programs, Contact, CtaBand */
const navItems = [
  { label: "Home", href: "#home", id: "home" },
  { label: "About", href: "#about", id: "about" },
  { label: "Research", href: "#subjects", id: "subjects" },
  { label: "Labs", href: "#programs", id: "programs" },
  { label: "Contact", href: "#contact", id: "contact" },
  { label: "Community", href: "#community", id: "community" },
];

const sectionIds = navItems.map((item) => item.id);

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState("home");
  const [scrolled, setScrolled] = useState(false);
  const headerRef = useRef(null);

  /* ---------- Scroll-spy ---------- */
  useEffect(() => {
    const visible = new Map();

    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) visible.set(e.target.id, e.intersectionRatio);
          else visible.delete(e.target.id);
        });
        if (visible.size === 0) return;
        // Jo section sab se zyada nazar aa raha ho, wohi active
        const best = [...visible.entries()].sort((a, b) => b[1] - a[1])[0][0];
        setActive(best);
      },
      { rootMargin: "-35% 0px -45% 0px", threshold: [0, 0.25, 0.5, 0.75, 1] }
    );

    sectionIds.forEach((id) => {
      const el = document.getElementById(id);
      if (el) obs.observe(el);
    });
    return () => obs.disconnect();
  }, []);

  /* ---------- Scrolled glass effect ---------- */
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  /* ---------- Mobile menu: scroll lock, Escape, outside click ---------- */
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";

    const onKey = (e) => e.key === "Escape" && setOpen(false);
    const onClick = (e) => {
      if (open && headerRef.current && !headerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };

    window.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onClick);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onClick);
    };
  }, [open]);

  /* ---------- Desktop size par aate hi menu band ---------- */
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 992px)");
    const onChange = (e) => e.matches && setOpen(false);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const closeMenu = () => setOpen(false);

  return createPortal(
    <header
      ref={headerRef}
      className={`nav-header ${scrolled ? "is-scrolled" : ""} ${open ? "menu-open" : ""}`}
    >
      <div className="nav-inner">
        <a href="#home" className="nav-logo" aria-label="NCAI, back to top" onClick={closeMenu}>
          <div className="nav-logo-badge">
            <img src={ncaiLogo} alt="" className="nav-ncai-logo" decoding="async" />
          </div>
          <div className="nav-logo-text-group">
            <span className="nav-brand-text">NCAI</span>
          </div>
        </a>

        <nav id="main-nav" className={`nav-menu ${open ? "open" : ""}`} aria-label="Main Navigation">
          {navItems.map((item) => (
            <a
              key={item.id}
              href={item.href}
              className={`nav-link ${active === item.id ? "active-pill" : ""}`}
              aria-current={active === item.id ? "location" : undefined}
              onClick={closeMenu}
            >
              {item.label}
            </a>
          ))}

          {/* Sirf mobile menu mein dikhega */}
          <Link to="/login" className="btn btn-nav-cta nav-cta-mobile" onClick={closeMenu}>
            Explore Lab <FiArrowRight className="nav-cta-arrow" aria-hidden="true" />
          </Link>
        </nav>

        {/* Desktop CTA */}
        <Link to="/login" className="btn btn-nav-cta nav-cta-desktop">
          Explore Lab <FiArrowRight className="nav-cta-arrow" aria-hidden="true" />
        </Link>

        <button
          type="button"
          className="nav-burger-btn"
          onClick={() => setOpen((v) => !v)}
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          aria-controls="main-nav"
        >
          {open ? <FiX aria-hidden="true" /> : <FiMenu aria-hidden="true" />}
        </button>
      </div>
    </header>,
    document.body
  );
}