import { FiActivity, FiArrowUpRight, FiMail } from "react-icons/fi";
import { FaTwitter, FaLinkedinIn, FaGithub, FaYoutube, FaFacebookF } from "react-icons/fa";
import { brand } from "../content";
import "./Footer.css";

const columns = [
  { title: "Research", links: [["Research domains", "#subjects"], ["Our impact", "#impact"], ["Features", "#features"]] },
  { title: "Training", links: [["Programs", "#programs"], ["How it works", "#how"], ["FAQs", "#faq"]] },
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
  return (
    <footer className="footer">
      <div className="container footer-layout">
        <div className="footer-brand">
          <a href="#home" className="footer-mark" aria-label={`${brand.name} home`}><FiActivity aria-hidden="true" /></a>
          <a href="#home" className="footer-brand-name">{brand.name}</a>
          <p>{brand.tagline}</p>
          <a className="footer-contact-link" href="#contact"><FiMail aria-hidden="true" /> Questions or collaboration? Contact us <FiArrowUpRight aria-hidden="true" /></a>
          <div className="footer-socials" aria-label="Social media links coming soon">
            {socials.map(({ label, Icon }) => <span key={label} title={`${label} link coming soon`} aria-label={`${label} link coming soon`}><Icon aria-hidden="true" /></span>)}
          </div>
        </div>
        {columns.map((column) => <nav key={column.title} className="footer-column" aria-label={column.title}>
          <h3>{column.title}</h3>
          {column.links.map(([label, href]) => <a key={label} href={href}>{label}</a>)}
        </nav>)}
      </div>
      <div className="footer-bottom"><span>© {new Date().getFullYear()} {brand.name}</span><a href="#home">Back to top ↑</a></div>
    </footer>
  );
}
