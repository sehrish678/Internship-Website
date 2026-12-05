import { Link } from "react-router-dom";
import { FiArrowRight, FiArrowUpRight, FiUsers } from "react-icons/fi";
import { useManager } from "./ManagerData";
import Avatar from "../shared/Avatar";

export default function InstructorDirectory() {
  const { instructors, loading } = useManager();
  const activeInstructors = instructors.filter((instructor) => instructor.status === "active" && instructor.id);

  return (
    <aside className="mo-panel mo-instructor-directory">
      <div className="mo-panel-heading"><div><span className="mo-eyebrow">TEACHING TEAM</span><h3>Active instructors</h3></div>
        <Link className="mo-text-link" to="/manager/reports">View reports <FiArrowUpRight /></Link>
      </div>
      {loading ? <div className="mo-empty">Loading instructors…</div> : <>
        {activeInstructors.length ? <div className="mo-instructor-list" aria-label="Active instructors">
          {activeInstructors.map((instructor) => <Link
            className="mo-instructor-choice"
            key={instructor.id}
            to={`/manager/instructors/${encodeURIComponent(instructor.id)}`}
            aria-label={`View performance summary for ${instructor.name || "instructor"}`}
          >
            <Avatar name={instructor.name || "Instructor"} src={instructor.avatarUrl} size="sm" />
            <span><b>{instructor.name || "Instructor"}</b><small>{instructor.domain || "No domain assigned"}</small></span>
            <em><FiUsers /> {instructor.studentsCount ?? 0}</em>
            <FiArrowRight className="mo-instructor-arrow" />
          </Link>)}
        </div> : <div className="mo-empty">No active instructors yet.</div>}
        <Link className="mo-text-link mo-application-link" to="/manager/applications">Review instructor applications <FiArrowUpRight /></Link>
      </>}
    </aside>
  );
}
