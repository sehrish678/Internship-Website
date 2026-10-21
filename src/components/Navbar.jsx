import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { FiArrowRight, FiMenu, FiX } from "react-icons/fi";
import { brand, navLinks } from "../content";
import "./Navbar.css";
import logo from "../assets/logo.png";
export default function Navbar() {
  const [open, setOpen] = useState(false);       // mobile menu
  const [active, setActive] = useState("home");  // which section is on screen

  // Active link highlight: watch which section crosses the middle of the screen
  useEffect(() => {
    const ids = ["home", ...navLinks.map((l) => l.id)];
    const obs = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && setActive(e.target.id)),
      { rootMargin: "-45% 0px -50% 0px" }
    );
    ids.forEach((id) => {
      const el = document.getElementById(id);
      if (el) obs.observe(el);
    });
    return () => obs.disconnect();
  }, []);

  // Esc closes the mobile menu
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <header className="nav">
      <div className="nav-inner">
<a href="#home" className="nav-logo"><span className="nav-orb" />{brand.name}</a>
        <nav id="main-menu" className={`nav-links ${open ? "open" : ""}`} aria-label="Main">
          {navLinks.map((l) => (
            <a
              key={l.id}
              href={`#${l.id}`}
              className={active === l.id ? "active" : ""}
              onClick={() => setOpen(false)}
            >
              {l.label}
            </a>
          ))}
        </nav>

        <Link to="/login" className="btn btn-primary nav-cta">
          Login <FiArrowRight />
        </Link>

        <button
          className="nav-burger"
          onClick={() => setOpen(!open)}
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          aria-controls="main-menu"
        >
          {open ? <FiX size={24} /> : <FiMenu size={24} />}
        </button>
      </div>
    </header>
  );
}