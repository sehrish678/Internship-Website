import { useState } from "react";
import { useManager } from "./ManagerData";
import ApplicationList from "./ApplicationList";
import { STATUS_COLORS } from "./helpers";
import "./Applications.css";

const FILTERS = [["all", "All", null], ["pending", "Pending", "pending"], ["rejected", "Rejected", "rejected"], ["blocked", "Blocked", "blocked"]];
const COLOR = { pending: STATUS_COLORS.pending, rejected: STATUS_COLORS.rejected, blocked: STATUS_COLORS.blocked };

export default function Applications() {
  const { instructors } = useManager();
  const [filter, setFilter] = useState("all");
  const [q, setQ] = useState("");

  const searched = instructors.filter((i) => i.applicationStatus !== "approved" && !["active", "blocked"].includes(i.status) && `${i.name || ""} ${i.email || ""} ${i.domain || ""}`.toLowerCase().includes(q.trim().toLowerCase()));
  const count = (status) => (status ? searched.filter((i) => i.status === status).length : searched.length);
  const wanted = FILTERS.find((item) => item[0] === filter)?.[2];
  const items = wanted ? searched.filter((i) => i.status === wanted) : searched;

  return (
    <section className="md-flat-card mg-applications-page">
      <div className="md-head">
        <div><span className="md-kicker">[ INSTRUCTORS ]</span><h2>Applications</h2><p>Review pending applications. Approved instructors appear in the Instructors directory.</p></div>
      </div>

      <div className="mg-controls">
        <div className="mg-chips" role="group" aria-label="Filter applications">
          {FILTERS.map(([key, label, status]) => (
            <button key={key} className={`mg-chip ${filter === key ? "on" : ""}`} style={{ "--c": COLOR[key] || "#a855f7" }} onClick={() => setFilter(key)} aria-pressed={filter === key}>
              {label}<b>{count(status)}</b>
            </button>
          ))}
        </div>
        <input className="mg-search" type="search" placeholder="Search name, email, or domain" aria-label="Search instructor applications by name, email, or domain" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>

      <ApplicationList items={items} emptyTitle="Nothing here" emptyText="No applications match this filter." />
    </section>
  );
}
