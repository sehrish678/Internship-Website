import { useNavigate } from "react-router-dom";
import { FiLogOut } from "react-icons/fi";
import { useAuth } from "../../auth/AuthContext";
import { useManager } from "./ManagerData";
import { initials } from "./helpers";

export default function Settings() {
  const { user, logout } = useAuth();
  const { prefs, setPref } = useManager();
  const nav = useNavigate();

  const signOut = () => Promise.resolve(logout()).then(() => nav("/login"));

  return (
    <div className="mg-set">
      <section className="mg-card g-violet">
        <div className="md-head"><div><span className="md-kicker">[ PROFILE ]</span><h2>Your account</h2></div></div>
        <div className="mg-profile">
          <span className="mg-av lg" aria-hidden="true">{initials(user.name)}</span>
          <div><b>{user.name}</b><small>{user.email}</small></div>
        </div>
        <div className="mg-row"><span>Role</span><b>Manager</b></div>
        <div className="mg-row"><span>Access</span><b>All five domains</b></div>
      </section>

      <section className="mg-card g-orange">
        <div className="md-head"><div><span className="md-kicker">[ PREFERENCES ]</span><h2>This dashboard</h2><p>Saved on this device.</p></div></div>
        <div className="mg-row">
          <label htmlFor="range">Months shown on the overview graph</label>
          <select id="range" className="mg-select" value={prefs.range} onChange={(e) => setPref("range", Number(e.target.value))}>
            <option value={3}>Last 3 months</option><option value={6}>Last 6 months</option><option value={12}>Last 12 months</option>
          </select>
        </div>
        <div className="mg-row">
          <span id="dens">Compact tables</span>
          <button role="switch" aria-checked={prefs.compact} aria-labelledby="dens" className={`mg-switch ${prefs.compact ? "on" : ""}`} onClick={() => setPref("compact", !prefs.compact)} />
        </div>
      </section>

      <section className="mg-card g-red mg-span">
        <div className="md-head"><div><span className="md-kicker">[ SESSION ]</span><h2>Sign out</h2><p>You will need to sign in again to reach this dashboard.</p></div></div>
        <button className="mg-btn bad" onClick={signOut}><FiLogOut /> Log out</button>
      </section>
    </div>
  );
}
