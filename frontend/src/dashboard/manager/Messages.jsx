import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { FiMessageSquare } from "react-icons/fi";
import { useManager } from "./ManagerData";
import MessagesPage from "../shared/MessagesPage";
import { Avatar } from "../shared/index";
import "./manager-pages.css";

export default function Messages() {
  const { instructors, user } = useManager();
  const navigate = useNavigate();
  const { state } = useLocation();
  const [target, setTarget] = useState(state?.instructorId || null);
  const activeInstructors = instructors.filter((item) => item.status === "active");

  useEffect(() => {
    if (state?.instructorId) setTarget(state.instructorId);
  }, [state?.instructorId]);

  return (
    <section className="vx-card md-manager-messages">
      <div className="md-head">
        <div>
          <span className="md-kicker">[ INSTRUCTOR INBOX ]</span>
          <h2>Messages</h2>
          <p>Chat with active instructors across the organization.</p>
        </div>
      </div>
      <div className="md-manager-contact-list">
        {activeInstructors.map((instructor) => (
          <button
            type="button"
            className="md-manager-contact"
            key={instructor.id}
            onClick={() => setTarget(instructor.id)}
          >
            <Avatar name={instructor.name} size="sm" />
            <span>
              <b>{instructor.name}</b>
              <small>{instructor.domain} · Active</small>
            </span>
            <FiMessageSquare />
          </button>
        ))}
        {!activeInstructors.length && (
          <p className="md-muted">No active instructors are available for chat.</p>
        )}
      </div>
      <MessagesPage
        user={user}
        preOpenUserId={target}
        preOpenUserName={activeInstructors.find((item) => item.id === target)?.name}
      />
      <button type="button" className="md-link-sm" onClick={() => navigate("/manager/applications")}>
        View instructor applications
      </button>
    </section>
  );
}
