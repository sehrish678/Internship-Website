import { Link } from "react-router-dom";
import { FiUsers, FiMail } from "react-icons/fi";
import { useManager } from "./ManagerData";
import Avatar from "../shared/Avatar";

export default function InstructorList() {
  const { instructors, loading } = useManager();
  return <section className="md-flat-card">
    <div className="md-head"><div><span className="md-kicker">[ TEACHING TEAM ]</span><h2>Instructors</h2><p>{instructors.length} instructors</p></div></div>
    {loading ? <div className="md-skeleton" aria-label="Loading instructors"/> : instructors.length === 0 ? <div className="md-empty"><FiUsers/><b>No instructors yet</b><span>Approved instructor accounts will appear here.</span></div> : <div className="mg-people-grid">{instructors.map((item) => <article className="mg-person-card" key={item.id}>
      <div className="mg-person-top"><Avatar name={item.name || "Instructor"} size="md"/><span className={`md-status ${item.status || "pending"}`}>{item.status || "pending"}</span></div>
      <h3>{item.name || "Instructor"}</h3><p className="mg-person-email"><FiMail/> {item.email}</p>
      <div className="mg-person-stats"><span>Students assigned <b><FiUsers/> {item.studentsCount ?? 0}</b></span></div>
      <Link className="mg-person-open" to={`/manager/instructors/${encodeURIComponent(item.id)}`}>View instructor profile</Link>
    </article>)}</div>}
  </section>;
}
