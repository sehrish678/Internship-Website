import { useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { FiMail, FiLock, FiArrowLeft } from "react-icons/fi";
import HeroBackground from "../components/HeroBackground";
import { useAuth } from "../auth/AuthContext";
import { USERS } from "../data/users";
import "./Login.css";

const roles = [
  { id: "student", label: "Student" },
  { id: "instructor", label: "Instructor" },
  { id: "admin", label: "Admin" },
];

export default function Login() {
  const { user, login } = useAuth();
  const [role, setRole] = useState("student");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  // Already logged in? Skip the form. This is also what redirects after a successful login.
  if (user) return <Navigate to={`/${user.role}`} replace />;

  const submit = (e) => {
    e.preventDefault();
    const res = login(email, password, role);
    if (!res.ok) setError(res.error);
  };

  const fill = (u) => { setRole(u.role); setEmail(u.email); setPassword(u.password); setError(""); };

  return (
    <div className="login-page">
      <HeroBackground count={110} />
      <Link to="/" className="login-back"><FiArrowLeft /> Back to home</Link>

      <form className="login-card" onSubmit={submit}>
        <h1>Welcome back</h1>
        <p className="login-sub">Choose your role and sign in.</p>

        <div className="login-roles" role="tablist">
          {roles.map((r) => (
            <button type="button" key={r.id} role="tab" aria-selected={role === r.id}
              className={role === r.id ? "active" : ""}
              onClick={() => { setRole(r.id); setError(""); }}>
              {r.label}
            </button>
          ))}
        </div>

        <label>Email
          <div className="login-field"><FiMail />
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
          </div>
        </label>

        <label>Password
          <div className="login-field"><FiLock />
            <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" />
          </div>
        </label>

        {error && <p className="login-error" role="alert">{error}</p>}
        <button className="btn btn-primary login-submit">Sign in</button>

        <div className="login-demo">
          <small>Demo accounts (click to fill)</small>
          {USERS.map((u) => (
            <button type="button" key={u.email} onClick={() => fill(u)}><b>{u.role}</b> {u.email}</button>
          ))}
        </div>
      </form>
    </div>
  );
}