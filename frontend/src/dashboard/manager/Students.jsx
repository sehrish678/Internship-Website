import { useState } from "react";
import { FiUsers } from "react-icons/fi";
import { DOMAINS } from "../../data/db";
import { useManager } from "./ManagerData";
import { STATUS_COLORS, initials } from "./helpers";

const FILTERS = [["all", "All"], ["pending", "Pending"], ["enrolled", "Enrolled"], ["rejected", "Rejected"], ["blocked", "Blocked"]];

export default function Students() {
  const { loading, students } = useManager();
  const [q, setQ] = useState("");
  const [domain, setDomain] = useState("All");
  const [status, setStatus] = useState("all");

  // counts follow the search and domain, so the chips always match what you see
  const base = students.filter((s) => (domain === "All" || s.domain === domain) && (s.name || "").toLowerCase().includes(q.trim().toLowerCase()));
  const count = (key) => (key === "all" ? base.length : base.filter((s) => s.status === key).length);
  const rows = status === "all" ? base : base.filter((s) => s.status === status);

  return (
    <section className="mg-card g-green">
      <div className="md-head">
        <div><span className="md-kicker">[ ALL DOMAINS ]</span><h2>Students</h2><p>{students.length} students across all five domains.</p></div>
      </div>

      <div className="mg-controls">
        <div className="mg-chips" role="group" aria-label="Filter by status">
          {FILTERS.map(([key, label]) => (
            <button key={key} className={`mg-chip ${status === key ? "on" : ""}`} style={{ "--c": STATUS_COLORS[key] || "#ff6a00" }} onClick={() => setStatus(key)} aria-pressed={status === key}>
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
          <span>{students.length === 0 ? "The data layer returned no students. For a manager, listStudents(user) must return every student." : "Nothing matches these filters."}</span>
        </div>
      ) : (
        <div className="md-table-scroll">
          <table className="md-table">
            <thead><tr><th>Student</th><th>Domain</th><th>Instructor</th><th>Status</th><th>Tasks submitted</th><th>Missed</th></tr></thead>
            <tbody>
              {rows.map((s) => (
                <tr key={s.id}>
                  <td>
                    <span className="mg-cell"><span className="mg-av sm" aria-hidden="true">{initials(s.name)}</span>
                      <span><b>{s.name}</b><small>{s.email}</small></span></span>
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
    </section>
  );
}
