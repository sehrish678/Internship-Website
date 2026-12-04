import { useEffect, useState } from "react";
import { FiUser, FiBell, FiLock, FiSliders } from "react-icons/fi";
import { useAuth } from "../../auth/AuthContext";
import * as db from "../../data/db";
import { Avatar } from "../shared/index";
import "./manager.css";

const KEY = "manager-settings-v1";
const DEFAULTS = {
  notifyMissed: true,
  notifyApplications: true,
  notifyMessages: true,
  digest: "daily",
  landing: "overview",
  compact: false,
};

const load = () => {
  try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || "{}") }; }
  catch { return DEFAULTS; }
};

function Switch({ checked, onChange, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className={`st-switch ${checked ? "on" : ""}`}
      onClick={() => onChange(!checked)}
    >
      <i />
    </button>
  );
}

function Row({ title, hint, children }) {
  return (
    <div className="st-row">
      <div><b>{title}</b>{hint && <small>{hint}</small>}</div>
      <div className="st-control">{children}</div>
    </div>
  );
}

const SECTIONS = [
  { id: "profile", label: "Profile", icon: FiUser },
  { id: "notifications", label: "Notifications", icon: FiBell },
  { id: "preferences", label: "Preferences", icon: FiSliders },
  { id: "security", label: "Security", icon: FiLock },
];

export default function ManagerSettings() {
  const { user } = useAuth();
  const [section, setSection] = useState("profile");
  const [prefs, setPrefs] = useState(load);
  const [saved, setSaved] = useState("");
  const [pw, setPw] = useState({ current: "", next: "", confirm: "" });
  const [pwError, setPwError] = useState("");

  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify(prefs));
  }, [prefs]);

  const set = (patch) => {
    setPrefs((p) => ({ ...p, ...patch }));
    setSaved("Saved");
    window.clearTimeout(set.t);
    set.t = window.setTimeout(() => setSaved(""), 1800);
  };

  const changePassword = async (e) => {
    e.preventDefault();
    setPwError("");
    if (pw.next.length < 8) return setPwError("New password must be at least 8 characters.");
    if (pw.next !== pw.confirm) return setPwError("The two new passwords do not match.");
    if (typeof db.changePassword !== "function") {
      return setPwError("Password change is not connected to the database yet.");
    }
    try {
      await db.changePassword(user, pw.current, pw.next);
      setPw({ current: "", next: "", confirm: "" });
      setSaved("Password updated");
      window.setTimeout(() => setSaved(""), 2200);
    } catch (err) {
      setPwError(err.message || "Could not update the password.");
    }
  };

  return (
    <main className="md-page st-page">
      <header className="st-title">
        <div>
          <h1>Settings</h1>
          <p>Manage your account, notifications and how the dashboard behaves.</p>
        </div>
        <span className={`st-saved ${saved ? "show" : ""}`} role="status" aria-live="polite">{saved}</span>
      </header>

      <div className="st-layout">
        <nav className="st-nav" aria-label="Settings sections">
          {SECTIONS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              className={section === id ? "on" : ""}
              aria-current={section === id ? "page" : undefined}
              onClick={() => setSection(id)}
            >
              <Icon /> {label}
            </button>
          ))}
        </nav>

        <section className="st-card">
          {section === "profile" && (
            <>
              <h2>Profile</h2>
              <p className="st-lead">Your details as they appear to instructors.</p>
              <div className="st-profile">
                <Avatar name={user?.name || "Manager"} size="lg" />
                <div>
                  <b>{user?.name || "Manager"}</b>
                  <small>{user?.email}</small>
                </div>
              </div>
              <Row title="Full name" hint="Managed by your administrator">
                <input className="st-input" value={user?.name || ""} readOnly />
              </Row>
              <Row title="Email address" hint="Used to sign in and receive notices">
                <input className="st-input" value={user?.email || ""} readOnly />
              </Row>
              <Row title="Role">
                <span className="st-badge">Manager</span>
              </Row>
            </>
          )}

          {section === "notifications" && (
            <>
              <h2>Notifications</h2>
              <p className="st-lead">Choose which events need your attention.</p>
              <Row title="Missed deadlines" hint="When a student misses a task deadline">
                <Switch label="Missed deadlines" checked={prefs.notifyMissed} onChange={(v) => set({ notifyMissed: v })} />
              </Row>
              <Row title="Instructor applications" hint="When a new instructor applies">
                <Switch label="Instructor applications" checked={prefs.notifyApplications} onChange={(v) => set({ notifyApplications: v })} />
              </Row>
              <Row title="Messages" hint="When an instructor sends you a message">
                <Switch label="Messages" checked={prefs.notifyMessages} onChange={(v) => set({ notifyMessages: v })} />
              </Row>
              <Row title="Summary frequency" hint="How often to roll everything into one summary">
                <select className="st-input" value={prefs.digest} onChange={(e) => set({ digest: e.target.value })}>
                  <option value="realtime">As it happens</option>
                  <option value="daily">Daily</option>
                  <option value="weekly">Weekly</option>
                </select>
              </Row>
            </>
          )}

          {section === "preferences" && (
            <>
              <h2>Preferences</h2>
              <p className="st-lead">Personalise the dashboard.</p>
              <Row title="Default page" hint="Where you land after signing in">
                <select className="st-input" value={prefs.landing} onChange={(e) => set({ landing: e.target.value })}>
                  <option value="overview">Overview</option>
                  <option value="instructors">Instructors</option>
                  <option value="reports">Reports</option>
                  <option value="messages">Messages</option>
                </select>
              </Row>
              <Row title="Compact tables" hint="Tighter rows so more fits on screen">
                <Switch label="Compact tables" checked={prefs.compact} onChange={(v) => set({ compact: v })} />
              </Row>
            </>
          )}

          {section === "security" && (
            <>
              <h2>Security</h2>
              <p className="st-lead">Use a strong password you do not use elsewhere.</p>
              <form className="st-form" onSubmit={changePassword}>
                <label>Current password
                  <input className="st-input" type="password" autoComplete="current-password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} required />
                </label>
                <label>New password
                  <input className="st-input" type="password" autoComplete="new-password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} required />
                </label>
                <label>Confirm new password
                  <input className="st-input" type="password" autoComplete="new-password" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} required />
                </label>
                {pwError && <p className="st-error" role="alert">{pwError}</p>}
                <button type="submit" className="st-primary">Update password</button>
              </form>
            </>
          )}
        </section>
      </div>
    </main>
  );
}