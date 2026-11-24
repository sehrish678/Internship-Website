import { Link, NavLink, useNavigate } from "react-router-dom";
import { FiLogOut, FiMenu, FiBell } from "react-icons/fi";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "../auth/AuthContext";
import * as db from "../data/db";
import "./DashboardLayout.css";
import ncaiLogo from "../assets/WhatsApp Image 2026-11-02 at 3.02.52 PM.jpeg";
import dashboardBrain from "../assets/NeuroThrive___Brain_Energy___Focus_Support-removebg-preview.png";

export default function DashboardLayout({ links, title, subtitle, children, onSectionChange, onNotificationOpen, defaultSection }) {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [menu, setMenu] = useState(false);
  const [bell, setBell] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [notificationError, setNotificationError] = useState("");
  const notificationRef = useRef(null);
  const [activeSection, setActiveSection] = useState(defaultSection || links[0]?.id || "overview");
  const todayNotifications = notifications.filter((notification) => {
    if (!notification.createdAt) return false;
    const createdAt = new Date(notification.createdAt);
    const now = new Date();
    return (
      !Number.isNaN(createdAt.getTime()) &&
      createdAt.getFullYear() === now.getFullYear() &&
      createdAt.getMonth() === now.getMonth() &&
      createdAt.getDate() === now.getDate()
    );
  });
  const unreadNotifications = todayNotifications.filter((notification) => !notification.read);

  // Allow parent to control section (e.g. "Message student" button navigates to messages)
  useEffect(() => {
    if (defaultSection) setActiveSection(defaultSection);
  }, [defaultSection]);
  const [unreadMsg, setUnreadMsg] = useState(0);
  const initials = (user?.name || "Student").split(" ").map((w) => w[0]).join("").slice(0, 2);

  const out = async () => { await signOut(); navigate("/login"); };

  useEffect(() => {
    let live = true;
    db.listNotifications(user).then((items) => { if (live) setNotifications(items); }).catch(() => {});
    if (user?.role !== "manager") {
      db.unreadMessageCount(user).then((n) => { if (live) setUnreadMsg(n); }).catch(() => {});
    }
    return () => { live = false; };
  }, [user?.id, user?.domain]);

  useEffect(() => {
    if (!bell) return undefined;
    const closeOnOutsideClick = (event) => {
      if (!notificationRef.current?.contains(event.target)) setBell(false);
    };
    const closeOnEscape = (event) => {
      if (event.key === "Escape") setBell(false);
    };
    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [bell]);

  const toggleBell = async () => {
    const next = !bell;
    setBell(next);
    if (next) {
      setNotificationError("");
      try {
        setNotifications(await db.listNotifications(user));
      } catch (error) {
        setNotificationError(error.message || "Could not load notifications.");
      }
    }
  };

  const readNotification = async (id) => {
    await db.markRead(id, user);
    setNotifications((all) => all.map((item) => item.id === id ? { ...item, read: true } : item));
  };

  const openNotification = async (notification) => {
    setNotificationError("");
    try {
      await readNotification(notification.id);
    } catch (error) {
      setNotificationError(error.message);
      return;
    }
    setBell(false);

    if (notification.kind === "message") {
      if (user?.role === "manager") {
        navigate("/manager/messages", {
          state: { instructorId: notification.chatFromId },
        });
        return;
      }
      setActiveSection("messages");
      onSectionChange?.("messages");
      onNotificationOpen?.(notification);
      return;
    }

    if (user?.role === "manager" && notification.instructorId) {
      navigate(`/manager/instructors/${notification.instructorId}`);
    } else if (user?.role === "instructor" && notification.studentId) {
      navigate(`/instructor/students/${notification.studentId}`);
    } else if (notification.link?.startsWith("/")) {
      navigate(notification.link);
    }
  };

  // Resolve badge count for a sidebar link
  const badgeFor = (link) => {
    if (link.id === "messages") return unreadMsg > 0 ? unreadMsg : 0;
    if (link.badge != null) return link.badge;
    return 0;
  };

  const displayName = user?.name || (user?.role === "manager" ? "Daniel Lewis" : user?.role === "instructor" ? "Dr. Usman Ghani" : "Employee");
  const displayHandle = user?.role === "manager" ? "@danellew02" : user?.role === "instructor" ? "@instructor" : user?.role === "student" ? `Student · ${user?.domain || "Domain"}` : "AI Lab · Team A";

  return (
    <div className={`dl dl-${user?.role || "user"}`}>
      <aside className={`dl-side ${menu ? "open" : ""}`}>
        <Link to="/" className="dl-brand"><img src={ncaiLogo} alt="NCAI logo" /><span>NCAI</span></Link>
        <nav>
          {links.map((link) => {
            const { id, to, label, icon: Icon } = link;
            const badge = badgeFor(link);
            return to ? (
              <NavLink
                key={id}
                to={to}
                end={to === "/manager"}
                className={({ isActive }) => (isActive ? "active" : "")}
                onClick={() => setMenu(false)}
              >
                <Icon /> {label}
                {badge > 0 && <span className="dl-nav-badge" aria-label={`${badge} unread`}>{badge > 99 ? "99+" : badge}</span>}
              </NavLink>
            ) : (
              <button
                key={id}
                type="button"
                className={activeSection === id ? "active" : ""}
                aria-current={activeSection === id ? "page" : undefined}
                onClick={() => { setActiveSection(id); setMenu(false); onSectionChange?.(id); }}
              >
                <Icon /> {label}
                {badge > 0 && <span className="dl-nav-badge" aria-label={`${badge} unread`}>{badge > 99 ? "99+" : badge}</span>}
              </button>
            );
          })}
        </nav>

        {/* User Card at bottom of sidebar (Matching Image 1 & Image 2) */}
        <div className="dl-sidebar-user">
          <div className="dl-sidebar-avatar">{initials}<span className="dl-sidebar-online-dot" /></div>
          <div className="dl-sidebar-user-info">
            <b>{displayName}</b>
            <small>{displayHandle}</small>
          </div>
        </div>

        <button className="dl-out" onClick={out}><FiLogOut /> Log out</button>
      </aside>

      <div className="dl-main" data-active-section={activeSection}>
        <header className="dl-top">
          <img className="dl-hero-art" src={dashboardBrain} alt="" aria-hidden="true" />
          <div className="dl-title">
            <button className="dl-menu" aria-label="Toggle navigation" onClick={() => setMenu(!menu)}><FiMenu /></button>
            <div>{user?.role === "student" ? <><small className="sd-shell-greeting">Welcome back, {user?.name?.split(" ")[0] || "Student"}! <span aria-hidden="true">👋</span></small><h1>Continue <em>Learning</em></h1></> : <h1>{title}</h1>}<p>{subtitle}</p></div>
          </div>
          <div className="dl-top-actions">
            <div className="dl-bell-wrap" ref={notificationRef}>
              <button className="dl-bell" aria-label="Notifications" aria-expanded={bell} onClick={toggleBell}>
                <FiBell />
                {unreadNotifications.length > 0 && (
                  <i>{unreadNotifications.length}</i>
                )}
              </button>
              {bell && (
                <div className="dl-notifications">
                  <b>Notifications</b>
                  {notificationError && <p role="alert">{notificationError}</p>}
                  {todayNotifications.length
                    ? (
                      <>
                        {unreadNotifications.length > 0 && (
                          <>
                            <span className="dl-notification-group">Today · New</span>
                            {unreadNotifications.map((n) => (
                              <button
                                className="dl-notice-item"
                                key={n.id}
                                onClick={() => openNotification(n)}
                              >
                                {n.title}<small>{n.body}</small>
                              </button>
                            ))}
                          </>
                        )}
                        {todayNotifications.filter((notification) => notification.read).length > 0 && (
                          <>
                            <span className="dl-notification-group">Today · Read</span>
                            {todayNotifications.filter((notification) => notification.read).map((n) => (
                              <button
                                className="dl-notice-item read"
                                key={n.id}
                                onClick={() => openNotification(n)}
                              >
                                {n.title}<small>{n.body}</small>
                              </button>
                            ))}
                          </>
                        )}
                      </>
                    )
                    : <p>No notifications today.</p>
                  }
                </div>
              )}
            </div>
            {user?.role === "student" && <div className="dl-user sd-user-chip">
              <img className="sd-avatar-photo" src="https://res.cloudinary.com/demo/image/upload/woman.jpg" alt=""/><span className="sd-chev" aria-hidden="true">⌄</span>
              <div><b>{user?.name}</b><small className="dl-role">{user?.role} · {user?.domain || ""}</small></div>
            </div>}
          </div>
        </header>
        {children}
      </div>
    </div>
  );
}
