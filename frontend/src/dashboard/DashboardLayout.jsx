import { Link, NavLink, useNavigate } from "react-router-dom";
import { FiLogOut, FiMenu, FiBell, FiSearch, FiChevronDown } from "react-icons/fi";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "../auth/AuthContext";
import * as db from "../data/db";
import { Avatar } from "./shared/index";
import "./DashboardLayout.css";
import ncaiLogo from "../assets/WhatsApp Image 2026-11-02 at 3.02.52 PM.jpeg";

export default function DashboardLayout({ links, title, subtitle, children, onSectionChange, onNotificationOpen, defaultSection }) {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [menu, setMenu] = useState(false);
  const [bell, setBell] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [notificationError, setNotificationError] = useState("");
  const [managerSearch, setManagerSearch] = useState("");
  const notificationRef = useRef(null);
  const managerSearchRef = useRef(null);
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
  const isManager = user?.role === "manager";
  const isInstructor = user?.role === "instructor";
  const isStaff = isManager || isInstructor;

  const out = async () => { await signOut(); navigate("/login"); };

  useEffect(() => {
    if (!isStaff) return undefined;
    const focusSearch = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        managerSearchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", focusSearch);
    return () => window.removeEventListener("keydown", focusSearch);
  }, [isStaff]);

  const submitManagerSearch = (event) => {
    event.preventDefault();
    if (isManager) navigate("/manager/reports", { state: { search: managerSearch.trim() } });
    else { setActiveSection("requests"); onSectionChange?.("requests"); }
  };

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

    if (user?.role === "manager") {
      navigate(notification.kind?.includes("application") ? "/manager/applications" : "/manager/reports");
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

  const displayName = user?.name?.trim() || (isManager ? "Manager" : isInstructor ? "Instructor" : user?.role === "student" ? "Student" : "Account");
  const displayHandle = user?.username || user?.handle || user?.email || (user?.role === "student" && user?.domain ? `Student · ${user.domain}` : `${user?.role || "User"} account`);
  const notificationSummary = (item) => {
    if (!isManager) return { title: item.title, body: item.body };
    const title = item.kind?.includes("application") ? "Instructor application activity" : item.kind?.includes("missed") ? "Overdue work alert" : item.kind === "message" ? "Instructor message" : "Manager activity";
    return { title, body: item.domain || "Organization update" };
  };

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
          <div className="dl-sidebar-avatar"><Avatar name={displayName} src={db.profilePictureUrl(user)} size="sm" className="dl-sidebar-avatar-inner" /><span className="dl-sidebar-online-dot" /></div>
          <div className="dl-sidebar-user-info">
            <b>{displayName}</b>
            <small>{displayHandle}</small>
          </div>
        </div>

        <button className="dl-out" onClick={out}><FiLogOut /> Log out</button>
      </aside>

      <div className="dl-main" data-active-section={activeSection}>
        <header className="dl-top">
          {(isStaff || user?.role === "student") && <div className="dl-network-art" aria-hidden="true"><svg viewBox="0 0 920 132" preserveAspectRatio="xMidYMid slice"><g fill="none" stroke="currentColor" strokeWidth="1"><path d="M0 112 74 62 142 92 214 26 278 68 345 14 410 71 482 30 556 88 634 24 704 70 778 12 846 56 920 20M74 62 96 10 214 26 278 68 300 124 410 71 482 30 505 112 634 24 704 70 726 126 846 56 878 118"/><path d="M96 10 142 92 214 26 345 14 410 71 556 88 634 24 778 12 846 56 920 20"/></g><g fill="currentColor"><circle cx="74" cy="62" r="2.8"/><circle cx="96" cy="10" r="2"/><circle cx="142" cy="92" r="2.4"/><circle cx="214" cy="26" r="3"/><circle cx="278" cy="68" r="2.4"/><circle cx="345" cy="14" r="2.8"/><circle cx="410" cy="71" r="2.5"/><circle cx="482" cy="30" r="2"/><circle cx="556" cy="88" r="3"/><circle cx="634" cy="24" r="2.5"/><circle cx="704" cy="70" r="2.8"/><circle cx="778" cy="12" r="2.2"/><circle cx="846" cy="56" r="3"/><circle cx="920" cy="20" r="2.5"/></g></svg></div>}
          <div className="dl-title">
            <button className="dl-menu" aria-label="Toggle navigation" onClick={() => setMenu(!menu)}><FiMenu /></button>
            <div>{isStaff ? isInstructor && activeSection === "requests" ? <><h1>Requests</h1><p>Review student applications and applicant details.</p></> : <><h1 className="dl-manager-greeting"><span className="dl-greeting-text">Welcome back, {user?.name || (isManager ? "Manager" : "Instructor")}!</span> <span className="dl-greeting-wave" aria-hidden="true">👋</span></h1><p>{isManager ? "Here’s an overview of your institution’s performance." : "Here’s what’s happening with your students today."}</p></> : user?.role === "student" ? <><h1 className="dl-manager-greeting"><span className="dl-greeting-text">Welcome back, {user?.name || "Student"}!</span> <span className="dl-greeting-wave" aria-hidden="true">👋</span></h1><p>Continue learning — your tasks, updates, and progress in one place.</p></> : <><h1>{title}</h1><p>{subtitle}</p></>}</div>
          </div>
          <div className="dl-top-actions">
            {isStaff && <form className="dl-manager-search" onSubmit={submitManagerSearch} role="search"><FiSearch /><input ref={managerSearchRef} type="search" value={managerSearch} onChange={(event) => setManagerSearch(event.target.value)} placeholder={isManager ? "Search reports..." : "Search students, tasks..."} aria-label={isManager ? "Search manager reports" : "Search students and tasks"} /><button type="button" onClick={() => { managerSearchRef.current?.focus(); managerSearchRef.current?.select(); }} aria-label="Focus search">Ctrl + K</button></form>}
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
                                {notificationSummary(n).title}<small>{notificationSummary(n).body}</small>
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
                                {notificationSummary(n).title}<small>{notificationSummary(n).body}</small>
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
            {isManager && <button type="button" className="dl-manager-profile" onClick={() => navigate("/manager/settings")} aria-label="Open manager profile and settings"><span><Avatar name={displayName} src={db.profilePictureUrl(user)} size="sm" /></span><b>{initials}</b><FiChevronDown /></button>}
            {isInstructor && <div className="dl-manager-profile" aria-label={`${displayName}, instructor profile`}><span><Avatar name={displayName} src={db.profilePictureUrl(user)} size="sm" /></span><b>{initials}</b><FiChevronDown /></div>}
          </div>
        </header>
        {children}
      </div>
    </div>
  );
}
