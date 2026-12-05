import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { FiSearch, FiUsers } from "react-icons/fi";
import { useManager } from "./ManagerData";
import Avatar from "../shared/Avatar";

export default function InstructorList() {
  const { instructors, loading } = useManager();
  const [search, setSearch] = useState("");
  const active = useMemo(() => instructors.filter((item) => item.status === "active"), [instructors]);
  const visible = useMemo(() => active.filter((item) => `${item.name || ""} ${item.domain || ""}`.toLowerCase().includes(search.trim().toLowerCase())), [active, search]);

  return <section className="md-flat-card mg-instructors-summary">
    <div className="md-head"><div><span className="md-kicker">[ TEACHING TEAM ]</span><h2>Active instructors</h2><p>{active.length} approved instructors. Pending applications are reviewed separately.</p></div></div>
    <label className="mg-instructor-search"><FiSearch /><span className="sr-only">Search instructors</span><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search active instructors" /></label>
    {loading ? <div className="md-skeleton" aria-label="Loading active instructors" /> : visible.length === 0 ? <div className="md-empty"><FiUsers /><b>{active.length ? "No matching instructors" : "No active instructors"}</b><span>{active.length ? "Try another name or domain." : "Pending applicants do not appear in this list."}</span></div> : (
      <div className="mg-people-grid">{visible.map((item) => <article className="mg-person-card" key={item.id}>
        <div className="mg-person-top"><Avatar name={item.name || "Instructor"} src={item.avatarUrl} size="md" /><span className="md-status active">Active</span></div>
        <h3>{item.name || "Instructor"}</h3><p className="mg-person-email">{item.domain || "No domain assigned"}</p>
        <div className="mg-person-stats"><span>Enrolled students <b><FiUsers /> {item.studentsCount ?? 0}</b></span></div>
        <Link className="mg-person-open" to={`/manager/instructors/${encodeURIComponent(item.id)}`}>View performance summary</Link>
      </article>)}</div>
    )}
  </section>;
}
