import { Link, useNavigate } from "react-router-dom";
import { FiLogOut } from "react-icons/fi";
import { useAuth } from "../auth/AuthContext";
import "./DashboardLayout.css";

export default function DashboardLayout({ links, title, subtitle, children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const initials = user.name.split(" ").map((w) => w[0]).join("").slice(0, 2);

  const out = () => { logout(); navigate("/"); };

  return (
    <div className="dl">
      <aside className="dl-side">
        <Link to="/" className="dl-brand">Brand<span>.</span></Link>
        <nav>
          {links.map(({ id, label, icon: Icon }) => (
            <a key={id} href={`#${id}`}><Icon /> {label}</a>
          ))}
        </nav>
        <button className="dl-out" onClick={out}><FiLogOut /> Log out</button>
      </aside>

      <div className="dl-main">
        <header className="dl-top">
          <div><h1>{title}</h1><p>{subtitle}</p></div>
          <div className="dl-user">
            <span className="dl-av">{initials}</span>
            <div><b>{user.name}</b><small className="dl-role">{user.role}</small></div>
          </div>
        </header>
        {children}
      </div>
    </div>
  );
}