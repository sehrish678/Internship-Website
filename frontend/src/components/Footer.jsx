import { useState } from "react";
import { FiArrowUpRight, FiMail } from "react-icons/fi";
import { FaTwitter, FaLinkedinIn, FaGithub, FaYoutube, FaFacebookF } from "react-icons/fa";
import { brand } from "../content";
import "./Footer.css";
import ncaiLogo from "../assets/WhatsApp Image 2026-11-02 at 3.02.52 PM.jpeg";

const columns = [
  { title: "Research", links: [["Research domains", "#subjects"], ["Our impact", "#impact"]] },
  { title: "Training", links: [["Programs", "#programs"], ["Free training", "#programs"]] },
  { title: "Organization", links: [["About", "#about"], ["Director’s message", "#director"], ["Contact", "#contact"]] },
];
const socials = [
  { label: "Twitter", Icon: FaTwitter },
  { label: "LinkedIn", Icon: FaLinkedinIn },
  { label: "GitHub", Icon: FaGithub },
  { label: "YouTube", Icon: FaYoutube },
  { label: "Facebook", Icon: FaFacebookF },
];

export default function Footer() {
  const [subscribed, setSubscribed] = useState(false);
  const subscribe = (event) => {
    event.preventDefault();
    const email = new FormData(event.currentTarget).get("email");
    window.location.href = `mailto:hello@synapselabs.org?subject=${encodeURIComponent("Email updates subscription")}&body=${encodeURIComponent(`Please subscribe ${email} to email updates.`)}`;
    setSubscribed(true);
  };
  return (
    <footer className="footer">
      <div className="container footer-layout">
        <div className="footer-brand">
          <a href="#home" className="footer-mark" aria-label={`${brand.name} home`}>
            <img src={ncaiLogo} alt="NCAI logo" />
          </a>
          <a href="#home" className="footer-brand-name">{brand.name}</a>
          <p>{brand.tagline}</p>
          <a className="footer-contact-link" href="#contact"><FiMail aria-hidden="true" /> Questions or collaboration? Contact us <FiArrowUpRight aria-hidden="true" /></a>
          <form className="footer-subscribe" onSubmit={subscribe}>
            <label htmlFor="footer-email">Get updates by email</label>
            <div className="footer-subscribe-row"><input id="footer-email" name="email" type="email" placeholder="Your email address" required /><button type="submit">Subscribe</button></div>
            <span className="footer-subscribe-note" aria-live="polite">{subscribed ? "Your email app will open to send the request." : ""}</span>
          </form>
        </div>
        {columns.map((column) => <nav key={column.title} className="footer-column" aria-label={column.title}>
          <h3>{column.title}</h3>
          {column.links.map(([label, href]) => <a key={label} href={href}>{label}</a>)}
        </nav>)}
      </div>
      <div className="footer-social-row">
        <div className="footer-socials" aria-label="Social media links coming soon">
          {socials.map(({ label, Icon }) => <span key={label} title={`${label} link coming soon`} aria-label={`${label} link coming soon`}><Icon aria-hidden="true" /></span>)}
        </div>
      </div>
      <div className="footer-bottom"><span>© {new Date().getFullYear()} {brand.name}</span><a href="#home">Back to top ↑</a></div>
    </footer>
  );
}
