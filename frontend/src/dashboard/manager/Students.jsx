import { useState } from "react";
import { FiUsers } from "react-icons/fi";
import { DOMAINS } from "../../data/db";
import { useManager } from "./ManagerData";
import { useAuth } from "../../auth/AuthContext";
import * as db from "../../data/db";
import { STATUS_COLORS } from "./helpers";
import { Avatar } from "../shared/index";

const FILTERS = [["all", "All"], ["pending", "Pending"], ["enrolled", "Enrolled"], ["rejected", "Rejected"], ["blocked", "Blocked"]];

export default function Students() {
  const { loading, students } = useManager();
  const { user } = useAuth();
  const [selected, setSelected] = useState(null);
  const [error, setError] = useState("");
  const [q, setQ] = useState("");
  const [domain, setDomain] = useState("All");
  const [status, setStatus] = useState("all");

  // counts follow the search and domain, so the chips always match what you see
  const base = students.filter((s) => (domain === "All" || s.domain === domain) && (s.name || "").toLowerCase().includes(q.trim().toLowerCase()));
  const count = (key) => (key === "all" ? base.length : base.filter((s) => s.status === key).length);
  const rows = status === "all" ? base : base.filter((s) => s.status === status);
  const openStudent = async (student) => {
    try {
      setError("");
      setSelected(await db.getManagerStudentDetails(student.id, user));
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <section className="md-flat-card">
      <div className="md-head">
        <div><span className="md-kicker">[ ALL DOMAINS ]</span><h2>Students</h2><p>{students.length} students across all five domains.</p></div>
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
        <div className="md-table-scroll">
          <table className="md-table">
            <thead><tr><th>Student</th><th>Domain</th><th>Instructor</th><th>Status</th><th>Tasks submitted</th><th>Missed</th></tr></thead>
            <tbody>
              {rows.map((s) => (
                <tr key={s.id}>
                  <td>
                    <span className="mg-cell">
                      <button type="button" className="mg-profile-button" onClick={() => openStudent(s)}>
                        <Avatar name={s.name} size="sm" />
                        <span><b>{s.name}</b><small>{s.email}</small></span>
                      </button>
                    </span>
                  </td>
                  <td>{s.domain}</td>
                  <td>{s.instructorName || "—"}</td>
                  <td><span className={`md-status ${s.status}`}>{s.status}</span></td>
                  <td>{s.tasksSubmitted ?? "—"} / {s.tasksTotal ?? "—"}</td>
                  <td className={s.missedDeadlines ? "md-red" : ""}>{s.missedDeadlines ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {error && <p className="md-error">{error}</p>}
      {selected && (
        <div className="md-modal-backdrop" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && setSelected(null)}>
          <section className="md-modal" role="dialog" aria-modal="true" aria-labelledby="manager-student-title">
            <button type="button" className="md-modal-close" onClick={() => setSelected(null)} aria-label="Close student details">×</button>
            <Avatar name={selected.name} size="lg" />
            <h2 id="manager-student-title">{selected.name}</h2>
            <p>{selected.email}</p>
            <p><b>Domain:</b> {selected.domain || "—"}</p>
            <p><b>Instructor:</b> {selected.instructorName || "Unassigned"}</p>
            <p><b>Status:</b> {selected.status}</p>
            <p><b>Education:</b> {selected.education || "—"}</p>
          </section>
        </div>
      )}
    </section>
  );
}
