import { Link, NavLink, useNavigate } from "react-router-dom";
import { FiLogOut, FiMenu, FiBell } from "react-icons/fi";
import { useEffect, useState } from "react";
import { useAuth } from "../auth/AuthContext";
import * as db from "../data/db";
import "./DashboardLayout.css";

export default function DashboardLayout({ links, title, subtitle, children, notificationsEnabled = true }) {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [menu, setMenu] = useState(false); const [bell, setBell] = useState(false); const [notifications, setNotifications] = useState([]);
  const [activeSection, setActiveSection] = useState(links[0]?.id || "overview");
  const initials = (user?.name || "Student").split(" ").map((w) => w[0]).join("").slice(0, 2);

  const out = async () => { await signOut(); navigate("/login"); };
  useEffect(()=>{if(!notificationsEnabled)return undefined;let live=true;db.listNotifications(user).then((items)=>{if(live)setNotifications(items);}).catch(()=>{});return()=>{live=false;};},[notificationsEnabled,user?.id,user?.domain]);
  const toggleBell = async () => { const next = !bell; setBell(next); if (next) setNotifications(await db.listNotifications(user)); };
  const readNotification = async (id) => { await db.markRead(id,user); setNotifications((all)=>all.map((item)=>item.id===id?{...item,read:true}:item)); };

  return (
    <div className="dl">
      <aside className={`dl-side ${menu ? "open" : ""}`}>
        <Link to="/" className="dl-brand">Synapse<span>.</span></Link>
        <nav>
          {links.map(({ id, to, label, icon: Icon }) => (
            to ? (
              <NavLink key={id} to={to} end={to === "/manager"} className={({ isActive }) => (isActive ? "active" : "")} onClick={() => setMenu(false)}>
                <Icon /> {label}
              </NavLink>
            ) : (
              <button key={id} type="button" className={activeSection === id ? "active" : ""} aria-current={activeSection === id ? "page" : undefined} onClick={() => { setActiveSection(id); setMenu(false); window.scrollTo({ top: 0, behavior: "smooth" }); }}><Icon /> {label}</button>
            )
          ))}
        </nav>
        <button className="dl-out" onClick={out}><FiLogOut /> Log out</button>
      </aside>

      <div className="dl-main" data-active-section={activeSection}>
        <header className="dl-top">
          <div className="dl-title"><button className="dl-menu" aria-label="Toggle navigation" onClick={()=>setMenu(!menu)}><FiMenu/></button><div><h1>{title}</h1><p>{subtitle}</p></div></div>
          <div className="dl-top-actions">{notificationsEnabled&&<div className="dl-bell-wrap"><button className="dl-bell" aria-label="Notifications" aria-expanded={bell} onClick={toggleBell}><FiBell/>{notifications.filter(n=>!n.read).length>0&&<i>{notifications.filter(n=>!n.read).length}</i>}</button>{bell&&<div className="dl-notifications"><b>Notifications</b>{notifications.length?notifications.map(n=><button className={`dl-notice-item ${n.read?"read":""}`} key={n.id} onClick={()=>readNotification(n.id)}>{n.title}<small>{n.body}</small></button>):<p>No notifications yet.</p>}</div>}</div>}<div className="dl-user">
            <span className="dl-av">{initials}</span>
            <div><b>{user?.name}</b><small className="dl-role">{user?.role} · {user?.domain || ""}</small></div>
          </div></div>
        </header>
        {children}
      </div>
    </div>
  );
}
