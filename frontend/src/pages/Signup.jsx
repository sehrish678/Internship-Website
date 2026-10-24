
import { useEffect, useRef, useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import {
  FiArrowLeft,
  FiEye,
  FiEyeOff,
  FiUser,
  FiBookOpen,
} from "react-icons/fi";
import { useAuth } from "../auth/AuthContext";
import { listDomains } from "../data/db";
import "./Auth.css";

const passwordScore = (value) =>
  [
    value.length >= 8,
    /[a-z]/.test(value),
    /[A-Z]/.test(value),
    /\d/.test(value),
  ].filter(Boolean).length;

export default function Signup() {
  const { user, signup } = useAuth();
  const navigate = useNavigate();

  const [step, setStep] = useState(1);
  const [role, setRole] = useState("student");
  const [values, setValues] = useState({
    name: "",
    fatherName: "",
    contactNumber: "",
    email: "",
    password: "",
    confirm: "",
    domainId: "",
    qualifications: "",
    education: "",
  });

  const [cv, setCv] = useState(null);
  const [domains, setDomains] = useState([]);
  const [domainsLoading, setDomainsLoading] = useState(true);
  const [domainError, setDomainError] = useState("");
  const [errors, setErrors] = useState({});
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);

  const refs = {
    name: useRef(null),
    fatherName: useRef(null),
    contactNumber: useRef(null),
    email: useRef(null),
    password: useRef(null),
    confirm: useRef(null),
    domainId: useRef(null),
    cv: useRef(null),
  };

  useEffect(() => {
    let alive = true;

    async function loadDomains() {
      try {
        const data = await listDomains();

        if (alive) {
          setDomains(data);
          setDomainError("");
        }
      } catch (error) {
        if (alive) {
          setDomainError(error.message || "Unable to load domains.");
        }
      } finally {
        if (alive) setDomainsLoading(false);
      }
    }

    loadDomains();

    return () => {
      alive = false;
    };
  }, []);

  if (user) {
    return <Navigate to={`/${user.role}`} replace />;
  }

  const selectedDomain = domains.find(
    (domain) => domain.id === values.domainId
  );

  const set = (key, value) => {
    setValues((old) => ({ ...old, [key]: value }));
    setErrors((old) => ({ ...old, [key]: "" }));
  };

  const validate = (key) => {
    const value = values[key] ?? "";
    let message = "";

    if (
      ["name", "fatherName", "contactNumber", "email", "password", "confirm", "domainId"].includes(key) &&
      !value.trim()
    ) {
      message = "This field is required.";
    }

    if (["name", "fatherName"].includes(key) && value.trim().length < 2) {
      message = "Enter at least 2 characters.";
    }

    if (
      key === "contactNumber" &&
      value &&
      !/^\+?[0-9\s\-()]{7,20}$/.test(value.trim())
    ) {
      message = "Enter a valid contact number.";
    }

    if (
      key === "email" &&
      value &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())
    ) {
      message = "Enter a valid email address.";
    }

    if (
      key === "password" &&
      value &&
      (
        value.length < 8 ||
        value.length > 128 ||
        !/[a-z]/.test(value) ||
        !/[A-Z]/.test(value) ||
        !/\d/.test(value)
      )
    ) {
      message =
        "Use 8–128 characters, including uppercase, lowercase and a number.";
    }

    if (key === "confirm" && value && value !== values.password) {
      message = "Passwords do not match.";
    }

    setErrors((old) => ({ ...old, [key]: message }));
    return message;
  };

  const validateForm = () => {
    const keys = [
      "name",
      "fatherName",
      "contactNumber",
      "email",
      "password",
      "confirm",
      "domainId",
    ];

    const nextErrors = {};

    keys.forEach((key) => {
      const value = values[key] ?? "";
      let message = "";

      if (!value.trim()) {
        message = "This field is required.";
      } else if (
        ["name", "fatherName"].includes(key) &&
        value.trim().length < 2
      ) {
        message = "Enter at least 2 characters.";
      } else if (
        key === "contactNumber" &&
        !/^\+?[0-9\s\-()]{7,20}$/.test(value.trim())
      ) {
        message = "Enter a valid contact number.";
      } else if (
        key === "email" &&
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())
      ) {
        message = "Enter a valid email address.";
      } else if (
        key === "password" &&
        (
          value.length < 8 ||
          value.length > 128 ||
          !/[a-z]/.test(value) ||
          !/[A-Z]/.test(value) ||
          !/\d/.test(value)
        )
      ) {
        message =
          "Use 8–128 characters, including uppercase, lowercase and a number.";
      } else if (key === "confirm" && value !== values.password) {
        message = "Passwords do not match.";
      }

      if (message) nextErrors[key] = message;
    });

    if (role === "instructor" && !cv) {
      nextErrors.cv = "Please upload your CV (PDF, DOC, or DOCX).";
    }

    if (
      cv &&
      !["application/pdf", "application/msword",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
      ].includes(cv.type)
    ) {
      nextErrors.cv = "Only PDF, DOC, and DOCX files are allowed.";
    }

    if (cv && cv.size > 5 * 1024 * 1024) {
      nextErrors.cv = "The CV must not exceed 5 MB.";
    }

    setErrors(nextErrors);

    const firstError = Object.keys(nextErrors)[0];

    if (firstError) {
      refs[firstError]?.current?.focus();
      return false;
    }

    return true;
  };

  const submit = async (event) => {
    event.preventDefault();

    if (loading || !validateForm()) return;

    setLoading(true);

    try {
      const response = await signup({
        ...values,
        email: values.email.trim().toLowerCase(),
        role,
        cv,
      });

      if (!response.ok) {
        setErrors((old) => ({
          ...old,
          email: response.error || "Registration failed. Please try again.",
        }));
        return;
      }

      setResult({
        waiting: true,
        message: response.message,
      });
    } catch (error) {
      setErrors((old) => ({
        ...old,
        email: error.message || "Registration failed. Please try again.",
      }));
    } finally {
      setLoading(false);
    }
  };

  const field = (key, label, type = "text", autoComplete = "off") => {
    const isPassword = key === "password" || key === "confirm";
    const visible = key === "password" ? showPassword : showConfirmPassword;
    const setVisible = key === "password" ? setShowPassword : setShowConfirmPassword;

    return <div className="auth-field" key={key}>
      <label className="auth-label" htmlFor={`signup-${key}`}>
        {label}
      </label>

      <div className={`auth-input ${errors[key] ? "invalid" : ""}`}>
        <input
          ref={refs[key]}
          id={`signup-${key}`}
          type={
            isPassword
              ? visible
                ? "text"
                : "password"
              : type
          }
          value={values[key]}
          onChange={(event) => set(key, event.target.value)}
          onBlur={() => validate(key)}
          autoComplete={autoComplete}
          aria-invalid={!!errors[key]}
          aria-describedby={errors[key] ? `${key}-error` : undefined}
        />
        {isPassword && (
          <button
            className="auth-eye"
            type="button"
            aria-label={`${visible ? "Hide" : "Show"} ${key === "password" ? "password" : "confirm password"}`}
            onClick={() => setVisible(!visible)}
          >
            {visible ? <FiEyeOff /> : <FiEye />}
            <span>{visible ? "Hide" : "Show"}</span>
          </button>
        )}
      </div>

      {errors[key] && (
        <small id={`${key}-error`} className="field-error">
          {errors[key]}
        </small>
      )}
    </div>;
  };

  if (result) {
    return (
      <main className="auth-page atmo atmo-ember">
        <section className="result-card panel panel-xl glow-orange">
          <span className="auth-eyebrow">APPLICATION SUBMITTED</span>

          <div className="auth-mark">
            <FiBookOpen />
          </div>

          <h1>
            {role === "student"
              ? "Request submitted"
              : "Waiting for approval"}
          </h1>

          <p>
            {role === "student"
              ? `Your request for ${selectedDomain?.name || "your selected domain"} has been submitted. Your application must be reviewed before you can access the student dashboard.`
              : "Your instructor application and CV have been submitted. You can sign in after the manager approves your account."}
          </p>

          <button
            className="btn btn-primary auth-submit"
            onClick={() => navigate("/login")}
          >
            Back to sign in
          </button>
        </section>
      </main>
    );
  }

  return (
    <main className="auth-page atmo atmo-ember">
      <Link to="/" className="auth-home">
        <span className="auth-orb" />
        Synapse Labs
      </Link>

      <section className="signup-card panel panel-xl glow-orange auth-enter">
        <span className="auth-eyebrow">CREATE YOUR ACCOUNT</span>

        <div className="step-head">
          <div>
            <h1>{step === 1 ? "Join the lab" : "Your details"}</h1>
            <p>
              {step === 1
                ? "Choose how you'll use the platform."
                : "Set up your account and research domain."}
            </p>
          </div>

          <span className="step-count">
            0{step} <i>/ 02</i>
          </span>
        </div>

        <div className="step-track" aria-label={`Step ${step} of 2`}>
          <span className={step === 1 ? "current" : "done"} />
          <span className={step === 2 ? "current" : ""} />
        </div>

        {step === 1 ? (
          <>
            <div
              className="role-cards"
              role="radiogroup"
              aria-label="Choose your role"
            >
              {[
                {
                  id: "student",
                  title: "Student",
                  desc: "Request access to a learning domain.",
                  Icon: FiBookOpen,
                },
                {
                  id: "instructor",
                  title: "Instructor",
                  desc: "Create an account to teach in a domain.",
                  Icon: FiUser,
                },
              ].map(({ id, title, desc, Icon }) => (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={role === id}
                  className={
                    role === id ? "role-card selected" : "role-card"
                  }
                  onClick={() => setRole(id)}
                  onKeyDown={(event) => {
                    if (
                      ["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp"].includes(
                        event.key
                      )
                    ) {
                      event.preventDefault();
                      setRole(role === "student" ? "instructor" : "student");
                    }
                  }}
                >
                  <Icon />
                  <b>{title}</b>
                  <span>{desc}</span>
                </button>
              ))}
            </div>

            <button
              className="btn btn-primary auth-submit"
              onClick={() => setStep(2)}
            >
              Continue <span aria-hidden="true">→</span>
            </button>
          </>
        ) : (
          <form onSubmit={submit} noValidate>
            <div className="signup-fields">
              {field("name", "Full name", "text", "name")}
              {field("fatherName", "Father's name")}
              {field("contactNumber", "Contact number", "tel", "tel")}
              {field("email", "Email", "email", "email")}
              {field("password", "Password", "password", "new-password")}

              <div
                className="password-meter"
                aria-label={`Password strength ${passwordScore(values.password)} of 4`}
              >
                <i className={`meter-${Math.min(passwordScore(values.password), 3)}`} />
              </div>

              <div className="password-tools">
                <small>8+ characters, uppercase, lowercase and a number</small>
              </div>

              {field("confirm", "Confirm password", "password", "new-password")}
            </div>

            <div className="auth-field">
              <label className="auth-label" htmlFor="signup-domainId">
                Domain
              </label>

              <div
                className={`auth-input auth-select ${
                  errors.domainId ? "invalid" : ""
                }`}
              >
                <select
                  ref={refs.domainId}
                  id="signup-domainId"
                  value={values.domainId}
                  onChange={(event) => set("domainId", event.target.value)}
                  onBlur={() => validate("domainId")}
                  aria-invalid={!!errors.domainId}
                  disabled={domainsLoading || domains.length === 0}
                >
                  <option value="">
                    {domainsLoading ? "Loading domains..." : "Choose your domain"}
                  </option>

                  {domains.map((domain) => (
                    <option key={domain.id} value={domain.id}>
                      {domain.name}
                    </option>
                  ))}
                </select>
              </div>

              {errors.domainId && (
                <small className="field-error">{errors.domainId}</small>
              )}

              {domainError && (
                <small className="field-error">
                  {domainError} Refresh the page and try again.
                </small>
              )}
            </div>

            {role === "student" && (
              <div className="auth-field">
                <label className="auth-label" htmlFor="signup-education">
                  Education (optional)
                </label>
                <div className="auth-input">
                  <input
                    id="signup-education"
                    value={values.education}
                    onChange={(event) => set("education", event.target.value)}
                    placeholder="Your current education"
                  />
                </div>
              </div>
            )}

            {role === "instructor" && (
              <>
                <div className="auth-field">
                  <label
                    className="auth-label"
                    htmlFor="signup-qualifications"
                  >
                    Qualifications (optional)
                  </label>
                  <div className="auth-input">
                    <input
                      id="signup-qualifications"
                      value={values.qualifications}
                      onChange={(event) =>
                        set("qualifications", event.target.value)
                      }
                      placeholder="Degree, certifications, experience"
                    />
                  </div>
                </div>

                <div className="auth-field">
                  <label className="auth-label" htmlFor="signup-cv">
                    Upload CV (PDF, DOC, DOCX) *
                  </label>
                  <div className={`auth-input ${errors.cv ? "invalid" : ""}`}>
                    <input
                      ref={refs.cv}
                      id="signup-cv"
                      type="file"
                      accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                      onChange={(event) => {
                        setCv(event.target.files?.[0] || null);
                        setErrors((old) => ({ ...old, cv: "" }));
                      }}
                      aria-invalid={!!errors.cv}
                    />
                  </div>

                  {cv && <small>{cv.name}</small>}
                  {errors.cv && (
                    <small className="field-error">{errors.cv}</small>
                  )}
                </div>
              </>
            )}

            <div className="signup-actions">
              <button
                className="btn btn-outline"
                type="button"
                onClick={() => setStep(1)}
                disabled={loading}
              >
                <FiArrowLeft /> Back
              </button>

              <button
                className="btn btn-primary"
                type="submit"
                disabled={loading || domainsLoading || domains.length === 0}
              >
                {loading ? "Submitting..." : "Create account"}
              </button>
            </div>
          </form>
        )}

        <p className="auth-switch">
          Already registered? <Link to="/login">Sign in ↗</Link>
        </p>

        <div className="auth-live" aria-live="polite">
          {Object.values(errors).find(Boolean) || ""}
        </div>
      </section>
    </main>
  );
}
