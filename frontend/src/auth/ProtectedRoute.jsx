
import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "./AuthContext";

export default function ProtectedRoute({ role, children, preview = false }) {
  const { user, refreshUser, authLoading } = useAuth();
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    let alive = true;

    async function verifyAccount() {
      try {
        if (preview || user?.preview) {
          return;
        }
        if (user) {
          await refreshUser();
        }
      } finally {
        if (alive) setChecked(true);
      }
    }

    verifyAccount();

    return () => {
      alive = false;
    };
  }, [user?.id, preview]);

  if (preview || user?.preview) {
    return children;
  }

  if (authLoading || !checked) {
    return (
      <div className="auth-loading" role="status">
        Checking account...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (user.accountStatus !== "active") {
    return <Navigate to="/login" replace />;
  }

  if (
    user.role === "student" &&
    ["pending", "rejected", "blocked"].includes(user.status)
  ) {
    return <Navigate to="/login" replace />;
  }

  if (user.role !== role) {
    return <Navigate to={`/${user.role}`} replace />;
  }

  return children;
}
