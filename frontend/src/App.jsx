import { Routes, Route, Navigate } from "react-router-dom";
import Home from "./pages/Home";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import ProtectedRoute from "./auth/ProtectedRoute";
import { useAuth } from "./auth/AuthContext";

function PlaceholderDashboard() {
  const { user, signOut } = useAuth();
  return <main className="auth-page atmo atmo-ember"><section className="result-card panel panel-xl glow-orange"><span className="auth-eyebrow">{user?.role} workspace</span><h1>Welcome, {user?.name}</h1><p>{user?.role} · {user?.domain}</p><p className="dashboard-soon">Your dashboard is coming soon.</p><button className="btn btn-outline" onClick={async () => { await signOut(); window.location.assign("/login"); }}>Log out</button></section></main>;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/login" element={<Login />} />
      <Route path="/signup" element={<Signup />} />
      <Route path="/student" element={<ProtectedRoute role="student"><PlaceholderDashboard /></ProtectedRoute>} />
      <Route path="/instructor" element={<ProtectedRoute role="instructor"><PlaceholderDashboard /></ProtectedRoute>} />
      <Route path="/manager" element={<ProtectedRoute role="manager"><PlaceholderDashboard /></ProtectedRoute>} />
      <Route path="/admin" element={<Navigate to="/manager" replace />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
