import { Navigate } from "react-router-dom";
import { useAuth } from "./AuthContext";

export default function ProtectedRoute({ role, children }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;              // not logged in
  if (user.role !== role) return <Navigate to={`/${user.role}`} replace />; // wrong role: send to their own page
  return children;
}