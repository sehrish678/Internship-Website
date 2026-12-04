import { Routes, Route, Navigate } from "react-router-dom";
import Home from "./pages/Home";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import ProtectedRoute from "./auth/ProtectedRoute";
import { enableDashboardPreview, useAuth } from "./auth/AuthContext";
import StudentDashboard from "./dashboard/StudentDashboard";
import InstructorDashboard from "./dashboard/InstructorDashboard";
import InstructorStudentProfile from "./dashboard/InstructorStudentProfile";
import ManagerLayout from "./dashboard/manager/ManagerLayout";
import Overview from "./dashboard/manager/Overview";
import Reports from "./dashboard/manager/Reports";
import Applications from "./dashboard/manager/Applications";
import Students from "./dashboard/manager/Students";
import StudentProfile from "./dashboard/manager/StudentProfile";
import Settings from "./dashboard/manager/Settings";
import ManagerDashboard from "./dashboard/manager/ManagerDashboard";
import ManagerMessages from "./dashboard/manager/Messages";
import InstructorPerformance from "./dashboard/manager/InstructorPerformance";
import InstructorList from "./dashboard/manager/InstructorList";

function PreviewPage() {
  return (
    <main className="preview-page">
      <section className="preview-card">
        <span className="preview-eyebrow">DASHBOARD PREVIEW</span>
        <h1>Explore all three workspaces</h1>
        <p>
          These preview dashboards use local sample data and do not require an
          account. This is separate from the protected API.
        </p>
        <div className="preview-links">
          <a href="/student" onClick={enableDashboardPreview}>Student dashboard</a>
          <a href="/instructor" onClick={enableDashboardPreview}>Instructor dashboard</a>
          <a href="/manager" onClick={enableDashboardPreview}>Manager dashboard</a>
        </div>
        <small>
          To view live records, sign in with an account for the relevant
          workspace. Preview dashboards never show database data.
        </small>
      </section>
    </main>
  );
}

function PlaceholderDashboard() {
  const { user, signOut } = useAuth();
  return <main className="auth-page atmo atmo-blue"><section className="result-card panel panel-xl glow-blue"><span className="auth-eyebrow">{user?.role} workspace</span><h1>Welcome, {user?.name}</h1><p>{user?.role} · {user?.domain}</p><p className="dashboard-soon">Your dashboard is coming soon.</p><button className="btn btn-outline" onClick={async () => { await signOut(); window.location.assign("/login"); }}>Log out</button></section></main>;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/login" element={<Login />} />
      <Route path="/signup" element={<Signup />} />
      <Route path="/preview" element={<PreviewPage />} />
      <Route path="/student" element={<ProtectedRoute role="student"><StudentDashboard /></ProtectedRoute>} />
      <Route path="/instructor" element={<ProtectedRoute role="instructor"><InstructorDashboard /></ProtectedRoute>} />
      <Route path="/instructor/students/:id" element={<ProtectedRoute role="instructor"><InstructorStudentProfile /></ProtectedRoute>} />
      <Route path="/manager" element={<ProtectedRoute role="manager"><ManagerLayout /></ProtectedRoute>}>
      
        <Route index element={<Overview />} />
        <Route path="reports" element={<Reports />} />
        <Route path="applications" element={<Applications />} />
        <Route path="students" element={<Students />} />
        <Route path="instructors" element={<InstructorList />} />
        <Route path="students/:id" element={<StudentProfile />} />
        <Route path="settings" element={<Settings />} />
        <Route path="messages" element={<ManagerMessages />} />
      </Route>
      <Route path="/manager/instructors/:id" element={<ProtectedRoute role="manager"><InstructorPerformance /></ProtectedRoute>} />
      <Route path="/admin" element={<Navigate to="/manager" replace />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
