import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { FiExternalLink } from "react-icons/fi";
import { useManager } from "./ManagerData";
import MessagesPage from "../shared/MessagesPage";
import "./manager-pages.css";

export default function Messages() {
  const { instructors, user } = useManager();
  const navigate = useNavigate();
  const { state } = useLocation();
  const [target, setTarget] = useState(state?.instructorId || null);
  const activeInstructors = useMemo(
    () => instructors.filter((item) => item.status === "active"),
    [instructors]
  );

  useEffect(() => {
    if (state?.instructorId) setTarget(state.instructorId);
  }, [state?.instructorId]);

  return (
    <section className="md-manager-messages">
      <div className="md-head">
        <div>
          <span className="md-kicker">[ INSTRUCTOR INBOX ]</span>
          <h2>Messages</h2>
          <p>Select an instructor to start or continue a conversation.</p>
        </div>
        <button type="button" className="md-small md-messages-applications" onClick={() => navigate("/manager/applications")}>
          <FiExternalLink /> Applications
        </button>
      </div>
      <MessagesPage
        user={user}
        contacts={activeInstructors}
        preOpenUserId={target}
        preOpenUserName={activeInstructors.find((item) => item.id === target)?.name}
      />
    </section>
  );
}
