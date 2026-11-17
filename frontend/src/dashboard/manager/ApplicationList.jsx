import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { FiCheck, FiX, FiUserCheck, FiMessageSquare } from "react-icons/fi";
import { useManager } from "./ManagerData";
import ConfirmModal from "./ConfirmModal";
import { Avatar } from "../shared/index";

const when = (v) => (v ? new Date(v).toLocaleDateString(undefined, { day: "numeric", month: "short" }) : null);

export default function ApplicationList({ items, emptyTitle, emptyText }) {
  const { setInstructorStatus } = useManager();
  const navigate = useNavigate();
  const [rejecting, setRejecting] = useState(null);

  const confirmReject = async () => {
    await setInstructorStatus(rejecting.id, "rejected", `${rejecting.name}'s application was rejected`);
    setRejecting(null);
  };

  return (
    <>
      {items.length === 0 ? (
        <div className="md-empty"><FiUserCheck /><b>{emptyTitle}</b><span>{emptyText}</span></div>
      ) : (
        <ul className="mg-apps">
          {items.map((i) => (
            <li className="mg-app" key={i.id}>
              <Link to={`/manager/instructors/${encodeURIComponent(i.id)}`} className="mg-app-profile">
                <Avatar name={i.name || "Instructor"} size="md" />
                <span className="mg-app-info">
                  <b>{i.name}</b>
                  <small>{[i.domain, i.email, when(i.createdAt) && `applied ${when(i.createdAt)}`].filter(Boolean).join(" · ")}</small>
                </span>
              </Link>
              <div className="mg-actions">
                {i.status === "pending" && (
                  <>
                    <button className="mg-btn ok" onClick={() => setInstructorStatus(i.id, "active", `${i.name} approved`)}><FiCheck /> Approve</button>
                    <button className="mg-btn warn" onClick={() => setRejecting(i)}><FiX /> Reject</button>
                  </>
                )}
                {i.status === "rejected" && (
                  <button className="mg-btn ok" onClick={() => setInstructorStatus(i.id, "active", `${i.name} approved`)}><FiCheck /> Reconsider</button>
                )}
                {i.status !== "pending" && i.status !== "rejected" && <span className={`md-status ${i.status}`}>{i.status}</span>}
                {i.status === "active" && (
                  <button className="mg-btn ok" onClick={() => navigate("/manager/messages", { state: { instructorId: i.id } })}>
                    <FiMessageSquare /> Chat
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      <ConfirmModal
        open={!!rejecting}
        kicker="[ APPLICATION ]"
        title={`Reject ${rejecting?.name || ""}?`}
        body="They won't be able to sign in. You can approve them again later from the Instructor applications page."
        confirmLabel="Reject application"
        onCancel={() => setRejecting(null)}
        onConfirm={confirmReject}
      />
    </>
  );
}
