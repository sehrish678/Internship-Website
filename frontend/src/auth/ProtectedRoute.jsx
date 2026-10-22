import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "./AuthContext";
export default function ProtectedRoute({ role, children }) {
  const { user, refreshUser } = useAuth();
  const [checked, setChecked] = useState(false);
  useEffect(() => { let alive = true; if (user) refreshUser().finally(() => alive && setChecked(true)); else setChecked(true); return () => { alive = false; }; }, [user?.id]);
  if (!user) return <Navigate to="/login" replace />;
  if (!checked) return <div className="auth-loading" role="status">Checking account…</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== role) return <Navigate to={`/${user.role}`} replace />;
  return children;
}
