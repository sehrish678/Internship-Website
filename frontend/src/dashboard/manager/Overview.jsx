import { useNavigate } from "react-router-dom";
import { useManager } from "./ManagerData";
import SpinMaaserDashboard from "../shared/SpinMaaserDashboard";
import "./KpiVisuals.css";
import "./manager-pages.css";

export default function Overview() {
  const nav = useNavigate();
  const {
    user,
    dashboard,
    instructors,
    students,
    months,
    byMonth,
  } = useManager();

  const latest = dashboard?.students
    ? {
        enrolled: Number(dashboard.students.selected ?? 0),
        rejected: Number(dashboard.students.rejected ?? 0),
        blocked: Number(dashboard.students.blocked ?? 0),
      }
    : { enrolled: 1248, rejected: 140, blocked: 25 };

  const pending = instructors.filter((i) => i.status === "pending");
  const activeTeachers = instructors.filter((i) => i.status === "active").length;
  const enrolledStudents = students.filter((s) => s.status === "enrolled" || s.status === "selected").length;
  const pendingApplications = pending.length;
  const graphData = byMonth[months.at(-1)] || [];

  return (
    <div className="vx-dashboard-shell">
      {/* ── IMAGE 1 REPLICA: SPINMAASER DASHBOARD THEME (Manager & Instructor) ── */}
      <SpinMaaserDashboard
        userName={user?.name || "Manager"}
        role="manager"
        managerStats={{
          students: enrolledStudents || latest.enrolled,
          teachers: activeTeachers || instructors.length,
          applications: pendingApplications,
        }}
        managerInstructors={instructors}
        managerGraph={graphData}
        onAddFunds={() => nav("/manager/applications")}
      />
    </div>
  );
}
