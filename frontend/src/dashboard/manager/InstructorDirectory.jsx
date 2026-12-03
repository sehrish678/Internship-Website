import { Link } from "react-router-dom";
import { FiArrowUpRight, FiUsers } from "react-icons/fi";
import Avatar from "../shared/Avatar";
import { useManager } from "./ManagerData";

export default function InstructorDirectory() {
  const { instructors, loading } = useManager();

  return (
    <aside className="mo-panel mo-instructor-directory">
      <div className="mo-panel-heading">
        <div>
          <span className="mo-eyebrow">TEACHING TEAM</span>
          <h3>Instructors</h3>
        </div>
        <Link className="mo-text-link" to="/manager/instructors">
          View all <FiArrowUpRight />
        </Link>
      </div>

      {loading ? (
        <div className="mo-empty">Loading instructors…</div>
      ) : instructors.length === 0 ? (
        <div className="mo-empty">No instructors are available yet.</div>
      ) : (
        <div className="mo-instructor-list" aria-label="Instructor list">
          {instructors.filter((instructor) => instructor.id).map((instructor) => (
            <Link
              className="mo-instructor-choice"
              key={instructor.id}
              to={`/manager/instructors/${encodeURIComponent(instructor.id)}`}
            >
              <Avatar name={instructor.name || "Instructor"} size="sm" />
              <span>
                <b>{instructor.name || "Instructor"}</b>
                <small>{instructor.domain || "No domain assigned"}</small>
              </span>
              <em title="Assigned students"><FiUsers /> {instructor.studentsCount ?? 0}</em>
              <FiArrowUpRight className="mo-instructor-arrow" aria-hidden="true" />
            </Link>
          ))}
        </div>
      )}
    </aside>
  );
}
