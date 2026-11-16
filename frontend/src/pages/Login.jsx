import { useEffect, useRef, useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { FiActivity, FiEye, FiEyeOff, FiLock, FiMail, FiShield, FiZap } from "react-icons/fi";
import HeroBackground from "../components/HeroBackground";
import { useAuth } from "../auth/AuthContext";
import "./Auth.css";
import "./LoginDarkTheme.css";
import ncaiLogo from "../assets/WhatsApp Image 2026-11-02 at 3.02.52 PM.jpeg";

const statusText = { pending: "Your request is waiting for an instructor to enrol you.", rejected: "Your request was not accepted.", blocked: "Your instructor has blocked your access." };
export default function Login() {
  const { user, login } = useAuth(); const navigate = useNavigate();
  const [email, setEmail] = useState(""), [password, setPassword] = useState(""), [show, setShow] = useState(false), [remember, setRemember] = useState(false), [caps, setCaps] = useState(false), [loading, setLoading] = useState(false), [error, setError] = useState(""), [status, setStatus] = useState(""), [locked, setLocked] = useState(0);
  // Demo-only client lockout; real rate limiting must run on the server.
  const attempts = useRef(0); const emailRef = useRef(null);
  useEffect(() => { if (!locked) return; const timer = setInterval(() => setLocked((n) => Math.max(0, n - 1)), 1000); return () => clearInterval(timer); }, [locked]);
  if (user) return <Navigate to={`/${user.role}`} replace />;
  const submit = async (e) => {
    e.preventDefault(); setError(""); setStatus(""); setLoading(true);
    try {
      const result = await login(email, password, remember);
      if (result.ok) { attempts.current = 0; navigate(`/${result.user.role}`, { replace: true }); }
      else if (result.status) { setStatus(result.status); setError(result.status === "blocked" && result.user.role === "instructor" ? "A manager has blocked your account." : statusText[result.status]); }
      else { attempts.current += 1; setError(result.error); if (attempts.current >= 5) { setLocked(30); attempts.current = 0; } }
    } finally { setLoading(false); }
  };
  return <main className="auth-page login-page atmo atmo-blue">
    <HeroBackground density={1.4} avoid={null} />
    <Link to="/" className="auth-home"><img src={ncaiLogo} alt="NCAI logo" className="auth-logo-img" /><span>NCAI</span></Link>
    <div className="auth-shell panel panel-xl glow-blue auth-enter">
      <aside className="auth-aside"><span className="auth-eyebrow">SYNAPSE LABS</span><div className="auth-mark"><img src={ncaiLogo} alt="NCAI logo" /></div><p className="auth-kicker">RESEARCH · DEVELOPMENT · LEARNING</p><h2>Make room for<br /><em>what’s next.</em></h2><p className="auth-aside-copy">Explore ideas, develop practical skills, and keep your learning moving forward.</p>
        <div className="auth-chips"><span><FiZap /> Research <i>Explore new ideas</i></span><span><FiShield /> Projects <i>Build practical skills</i></span><span><FiActivity /> Learning <i>Make steady progress</i></span></div>
      </aside>
      <section className="auth-content"><span className="auth-eyebrow">ACCOUNT ACCESS</span><h1>Welcome back</h1><p className="auth-intro">Sign in to continue to your workspace.</p>
        <form onSubmit={submit}>
          <label className="auth-label" htmlFor="login-email">Email</label><div className="auth-input"><FiMail aria-hidden="true" /><input ref={emailRef} id="login-email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" /></div>
          <label className="auth-label" htmlFor="login-password">Password</label><div className="auth-input"><FiLock aria-hidden="true" /><input id="login-password" type={show ? "text" : "password"} autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} onKeyUp={(e) => setCaps(e.getModifierState("CapsLock"))} placeholder="Enter your password" /><button className="auth-eye" type="button" aria-label={show ? "Hide password" : "Show password"} onClick={() => setShow(!show)}>{show ? <FiEyeOff /> : <FiEye />}</button></div>
          {caps && <p className="auth-hint">Caps Lock is on.</p>}
          <div className="auth-options"><label><input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} /> Remember me</label><Link to="/signup">Create account</Link></div>
          {error && <p className={`auth-message ${status ? `status-${status}` : ""}`} role="alert">{error}{status && <span className="status-badge">{status}</span>}</p>}
          <button className="btn btn-primary auth-submit" disabled={loading || locked > 0}>{loading ? "Signing in…" : locked ? `Try again in ${locked}s` : "Sign in"}</button>
        </form>
        <p className="auth-switch">New here? <Link to="/signup">Create account <span aria-hidden="true">↗</span></Link></p>
      </section>
    </div>
  </main>;
}
