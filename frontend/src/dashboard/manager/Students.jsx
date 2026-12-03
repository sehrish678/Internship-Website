import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { FiUsers } from "react-icons/fi";
import { DOMAINS } from "../../data/db";
import { useManager } from "./ManagerData";
import { STATUS_COLORS } from "./helpers";
import { Avatar } from "../shared/index";
import "./Students.css";

const FILTERS = [["all", "All"], ["pending", "Pending"], ["enrolled", "Enrolled"], ["rejected", "Rejected"], ["blocked", "Blocked"]];

export default function Students() {
  const { loading, students } = useManager();
  const navigate = useNavigate();
  const location = useLocation();
  const [q, setQ] = useState(location.state?.search || "");
  const [domain, setDomain] = useState("All");
  const [status, setStatus] = useState("all");
  useEffect(() => { if (location.state?.search != null) setQ(location.state.search); }, [location.key, location.state]);

  // counts follow the search and domain, so the chips always match what you see
  const base = students.filter((s) => (domain === "All" || s.domain === domain) && (s.name || "").toLowerCase().includes(q.trim().toLowerCase()));
  const count = (key) => (key === "all" ? base.length : base.filter((s) => s.status === key).length);
  const rows = status === "all" ? base : base.filter((s) => s.status === status);
  return (
    <section className="md-flat-card mg-students-page">
      <div className="md-head">
        <div><span className="md-kicker">[ ALL DOMAINS ]</span><h2>Students</h2><p>{students.length} students across all active domains.</p></div>
      </div>

      <div className="mg-controls">
        <div className="mg-chips" role="group" aria-label="Filter by status">
          {FILTERS.map(([key, label]) => (
            <button key={key} className={`mg-chip ${status === key ? "on" : ""}`} style={{ "--c": STATUS_COLORS[key] || "#a855f7" }} onClick={() => setStatus(key)} aria-pressed={status === key}>
              {label}<b>{count(key)}</b>
            </button>
          ))}
        </div>
        <select className="mg-select" value={domain} onChange={(e) => setDomain(e.target.value)} aria-label="Filter by domain">
          <option>All</option>{DOMAINS.map((d) => <option key={d}>{d}</option>)}
        </select>
        <input className="mg-search" type="search" placeholder="Search by name" aria-label="Search students" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>

      {loading ? <div className="md-skeleton" /> : rows.length === 0 ? (
        <div className="md-empty">
          <FiUsers /><b>No students to show</b>
          <span>{students.length === 0 ? "The data layer returned no students." : "Nothing matches these filters."}</span>
        </div>
      ) : (
        <div className="mg-people-grid">
          {rows.map((s) => (
            <article className="mg-person-card" key={s.id}>
              <div className="mg-person-top">
                <Avatar name={s.name} size="md" />
                <span className={`md-status ${s.status}`}>{s.status}</span>
              </div>
              <h3>{s.name}</h3>
              <p className="mg-person-email">{s.email}</p>
              <div className="mg-person-tags"><span>{s.domain || "No domain"}</span><span>{s.instructorName || "Unassigned"}</span></div>
              <div className="mg-person-stats"><span>Tasks submitted <b>{s.tasksSubmitted ?? "—"} / {s.tasksTotal ?? "—"}</b></span><span>Missed deadlines <b className={s.missedDeadlines ? "md-red" : ""}>{s.missedDeadlines ?? "—"}</b></span></div>
              <button type="button" className="mg-person-open" onClick={() => navigate(`/manager/students/${encodeURIComponent(s.id)}`)}>View student profile</button>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
