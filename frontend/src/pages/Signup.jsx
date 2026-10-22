import { useRef, useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { FiArrowLeft, FiEye, FiEyeOff, FiUser, FiBookOpen } from "react-icons/fi";
import { useAuth } from "../auth/AuthContext";
import { DOMAINS, emailExists } from "../data/db";
import { INSTRUCTOR_NEEDS_APPROVAL } from "../config";
import "./Auth.css";

const passwordScore = (value) => [value.length >= 8, /[a-z]/i.test(value), /\d/.test(value)].filter(Boolean).length;
export default function Signup() {
  const { user, signup, acceptSignup } = useAuth(); const navigate = useNavigate();
  const [step, setStep] = useState(1), [role, setRole] = useState("student"), [values, setValues] = useState({ name: "", email: "", password: "", confirm: "", domain: "" }), [errors, setErrors] = useState({}), [show, setShow] = useState(false), [loading, setLoading] = useState(false), [result, setResult] = useState(null);
  const refs = { name: useRef(null), email: useRef(null), password: useRef(null), confirm: useRef(null), domain: useRef(null) };
  if (user) return <Navigate to={`/${user.role}`} replace />;
  if (result) return <main className="auth-page atmo atmo-ember"><section className="result-card panel panel-xl glow-orange"><span className="auth-eyebrow">{result.waiting ? "REQUEST UPDATE" : "ACCOUNT READY"}</span><div className="auth-mark">{result.waiting ? <FiBookOpen /> : <FiUser />}</div><h1>{result.waiting ? (role === "student" ? "Request sent" : "Waiting for approval") : "You’re all set"}</h1><p>{result.waiting ? role === "student" ? `An instructor in ${values.domain} will review your request. You can sign in once you are enrolled.` : "Your instructor account is waiting for manager approval." : "Your instructor account is active."}</p><button className="btn btn-primary auth-submit" onClick={() => result.waiting ? navigate("/login") : navigate(`/${role}`)}>{result.waiting ? "Back to sign in" : "Continue to dashboard"}</button></section></main>;
  const set = (key, value) => { setValues((old) => ({ ...old, [key]: value })); if (errors[key]) setErrors((old) => ({ ...old, [key]: "" })); };
  const validate = async (key) => {
    let message = ""; const v = values[key];
    if (["name", "email", "password", "confirm", "domain"].includes(key) && !v.trim()) message = "This field is required.";
    if (key === "email" && v && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) message = "Enter a valid email address.";
    if (key === "password" && v && (v.length < 8 || !/[a-z]/i.test(v) || !/\d/.test(v))) message = "Use at least 8 characters, including a letter and a number.";
    if (key === "confirm" && v && v !== values.password) message = "Passwords do not match.";
    if (key === "email" && !message && v && await emailExists(v)) message = "This email is already registered.";
    setErrors((old) => ({ ...old, [key]: message })); return message;
  };
  const submit = async (e) => {
    e.preventDefault(); const keys = ["name", "email", "password", "confirm", "domain"]; const found = {};
    for (const key of keys) found[key] = await validate(key);
    const first = keys.find((key) => found[key]); if (first) { refs[first].current?.focus(); return; }
    setLoading(true); const response = await signup({ ...values, role }); setLoading(false);
    if (!response.ok) { setErrors((old) => ({ ...old, email: response.error })); refs.email.current?.focus(); return; }
    const waiting = role === "student" || INSTRUCTOR_NEEDS_APPROVAL;
    if (!waiting) acceptSignup(response.user);
    setResult({ waiting });
  };
  const field = (key, label, type = "text") => <div className="auth-field" key={key}><label className="auth-label" htmlFor={`signup-${key}`}>{label}</label><div className={`auth-input ${errors[key] ? "invalid" : ""}`}><input ref={refs[key]} id={`signup-${key}`} type={key === "password" || key === "confirm" ? (show ? "text" : "password") : type} value={values[key]} onChange={(e) => set(key, e.target.value)} onBlur={() => validate(key)} autoComplete={key === "name" ? "name" : key === "email" ? "email" : "new-password"} aria-invalid={!!errors[key]} aria-describedby={errors[key] ? `${key}-error` : undefined} /></div>{errors[key] && <small id={`${key}-error`} className="field-error">{errors[key]}</small>}</div>;
  return <main className="auth-page atmo atmo-ember"><Link to="/" className="auth-home"><span className="auth-orb" />Synapse Labs</Link><section className="signup-card panel panel-xl glow-orange auth-enter">
    <span className="auth-eyebrow">CREATE YOUR ACCOUNT</span><div className="step-head"><div><h1>{step === 1 ? "Join the lab" : "Your details"}</h1><p>{step === 1 ? "Choose how you’ll use the platform." : "Set up your account and research domain."}</p></div><span className="step-count">0{step} <i>/ 02</i></span></div>
    <div className="step-track" aria-label={`Step ${step} of 2`}><span className={step === 1 ? "current" : "done"}></span><span className={step === 2 ? "current" : ""}></span></div>
    {step === 1 ? <><div className="role-cards" role="radiogroup" aria-label="Choose your role">{[{ id: "student", title: "Student", desc: "Request access to a learning domain.", Icon: FiBookOpen }, { id: "instructor", title: "Instructor", desc: "Create an account to teach in a domain.", Icon: FiUser }].map(({ id, title, desc, Icon }) => <button key={id} type="button" role="radio" aria-checked={role === id} className={role === id ? "role-card selected" : "role-card"} onClick={() => setRole(id)} onKeyDown={(e) => { if (["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp"].includes(e.key)) { e.preventDefault(); setRole(role === "student" ? "instructor" : "student"); } }}><Icon /><b>{title}</b><span>{desc}</span></button>)}</div><button className="btn btn-primary auth-submit" onClick={() => setStep(2)}>Continue <span aria-hidden="true">→</span></button></> : <form onSubmit={submit} noValidate><div className="signup-fields">{field("name", "Full name")}{field("email", "Email", "email")}{field("password", "Password", "password")}<div className="password-meter" aria-label={`Password strength ${passwordScore(values.password)} of 3`}><i className={`meter-${passwordScore(values.password)}`}></i></div><div className="password-tools"><small>At least 8 characters, with a letter and a number</small><button type="button" onClick={() => setShow(!show)}>{show ? <FiEyeOff /> : <FiEye />} {show ? "Hide" : "Show"}</button></div>{field("confirm", "Confirm password", "password")}</div><div className="auth-field"><label className="auth-label" htmlFor="signup-domain">Domain</label><div className={`auth-input auth-select ${errors.domain ? "invalid" : ""}`}><select ref={refs.domain} id="signup-domain" value={values.domain} onChange={(e) => set("domain", e.target.value)} onBlur={() => validate("domain")} aria-invalid={!!errors.domain}><option value="">Choose your domain</option>{DOMAINS.map((domain) => <option key={domain}>{domain}</option>)}</select></div>{errors.domain && <small className="field-error">{errors.domain}</small>}</div><div className="signup-actions"><button className="btn btn-outline" type="button" onClick={() => setStep(1)}><FiArrowLeft /> Back</button><button className="btn btn-primary" type="submit" disabled={loading}>{loading ? "Creating…" : "Create account"}</button></div></form>}
    <p className="auth-switch">Already registered? <Link to="/login">Sign in <span aria-hidden="true">↗</span></Link></p><div className="auth-live" aria-live="polite">{Object.values(errors).find(Boolean) || ""}</div>
  </section></main>;
}
