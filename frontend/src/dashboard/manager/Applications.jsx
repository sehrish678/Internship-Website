import { useState } from "react";
import { useManager } from "./ManagerData";
import ApplicationList from "./ApplicationList";
import { STATUS_COLORS } from "./helpers";
import "./Applications.css";

// chip -> the instructor status it shows ("Approved" = active)
const FILTERS = [["all", "All", null], ["pending", "Pending", "pending"], ["approved", "Approved", "active"], ["rejected", "Rejected", "rejected"], ["blocked", "Blocked", "blocked"]];
const COLOR = { pending: STATUS_COLORS.pending, approved: STATUS_COLORS.enrolled, rejected: STATUS_COLORS.rejected, blocked: STATUS_COLORS.blocked };

export default function Applications() {
  const { instructors } = useManager();
  const [filter, setFilter] = useState("pending");
  const [q, setQ] = useState("");

  const searched = instructors.filter((i) => (i.name || "").toLowerCase().includes(q.trim().toLowerCase()));
  const count = (status) => (status ? searched.filter((i) => i.status === status).length : searched.length);
  const wanted = FILTERS.find((f) => f[0] === filter)[2];
  const items = wanted ? searched.filter((i) => i.status === wanted) : searched;

  return (
    <section className="md-flat-card mg-applications-page">
      <div className="md-head">
        <div><span className="md-kicker">[ INSTRUCTORS ]</span><h2>Applications</h2><p>Approve instructors before they can sign in.</p></div>
      </div>

      <div className="mg-controls">
        <div className="mg-chips" role="group" aria-label="Filter applications">
          {FILTERS.map(([key, label, status]) => (
            <button key={key} className={`mg-chip ${filter === key ? "on" : ""}`} style={{ "--c": COLOR[key] }} onClick={() => setFilter(key)} aria-pressed={filter === key}>
              {label}<b>{count(status)}</b>
            </button>
          ))}
        </div>
        <input className="mg-search" type="search" placeholder="Search by name" aria-label="Search applications" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>

      <ApplicationList items={items} emptyTitle="Nothing here" emptyText="No applications match this filter." />
    </section>
  );
}
