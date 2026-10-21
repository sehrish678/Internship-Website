import { Link } from "react-router-dom";
import { brand, footerLinks } from "../content";
import "./Footer.css";

export default function Footer() {
  return (
    <footer className="footer">
      <div className="container footer-grid">
        <div>
          <a href="#home" className="nav-logo f-logo">{brand.name}<span>.</span></a>
          <p>{brand.tagline}</p>
        </div>
        {footerLinks.map((col) => (
          <nav key={col.head} aria-label={col.head}>
            <h4>{col.head}</h4>
            {col.links.map((l) => <a key={l} href={`#${l.toLowerCase()}`}>{l}</a>)}
          </nav>
        ))}
        <nav aria-label="Account"><h4>Account</h4><Link to="/login">Login</Link></nav>
      </div>
      <div className="container footer-bottom">© {new Date().getFullYear()} {brand.name}. All rights reserved.</div>
    </footer>
  );
}
