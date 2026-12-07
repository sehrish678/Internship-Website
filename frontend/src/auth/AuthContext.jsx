import {
  createContext,
  useContext,
  useEffect,
  useState,
} from "react";
import * as db from "../data/db";

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);
const PREVIEW_MODE_KEY = "synapse.dashboard-preview";

function previewUserForPath() {
  try {
    if (sessionStorage.getItem(PREVIEW_MODE_KEY) !== "true") return null;
  } catch {
    return null;
  }

  const path = window.location.pathname;

  if (path === "/student" || path.startsWith("/student/")) {
    return {
      id: "mock-student-06",
      name: "Learner 06",
      email: "learner06@example.test",
      role: "student",
      status: "enrolled",
      accountStatus: "active",
      domain: "Web Development",
      preview: true,
    };
  }

  if (path === "/instructor" || path.startsWith("/instructor/")) {
    return {
      id: "mock-instructor-1",
      name: "Ayesha Khan",
      email: "ayesha.khan@example.test",
      role: "instructor",
      status: "active",
      accountStatus: "active",
      domain: "Web Development",
      preview: true,
    };
  }

  if (path === "/manager" || path.startsWith("/manager/")) {
    return {
      id: "mock-manager-01",
      name: "Manager 01",
      email: "manager@example.test",
      role: "manager",
      status: "active",
      accountStatus: "active",
      preview: true,
    };
  }

  return null;
}

export function enableDashboardPreview() {
  sessionStorage.setItem(PREVIEW_MODE_KEY, "true");
}

function readSavedUser() {
  try {
    const saved =
      localStorage.getItem("synapse.session") ||
      sessionStorage.getItem("synapse.session");

    return saved ? JSON.parse(saved) : null;
  } catch {
    return null;
  }
}

function saveUser(user, remember = true) {
  const storage = remember ? localStorage : sessionStorage;
  const otherStorage = remember ? sessionStorage : localStorage;

  otherStorage.removeItem("synapse.session");
  storage.setItem("synapse.session", JSON.stringify(user));
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => readSavedUser() || previewUserForPath());
  const [authLoading, setAuthLoading] = useState(true);

  useEffect(() => {
    let alive = true;

    
async function restoreSession() {
  try {
    const current = await db.getUser();

    if (!alive) return;

    if (current) {
      setUser(current);
      saveUser(
        current,
        Boolean(localStorage.getItem("synapse.session"))
      );
    } else if (user?.preview && !readSavedUser()) {
      // Keep the preview user when no live backend session cookie exists.
    } else {
      localStorage.removeItem("synapse.session");
      sessionStorage.removeItem("synapse.session");
      setUser(null);
    }
  } catch (error) {
    if (!alive) return;

    if (user?.preview && !readSavedUser()) {
      return;
    }
    console.error("Session restoration failed:", error);
    setUser(null);
    localStorage.removeItem("synapse.session");
    sessionStorage.removeItem("synapse.session");
  } finally {
    if (alive) setAuthLoading(false);
  }
}

    restoreSession();

    return () => {
      alive = false;
    };
  }, []);

  const login = async (email, password, remember = false) => {
    const result = await db.login(email, password);

    if (!result.ok) return result;

    saveUser(result.user, remember);
    setUser(result.user);

    return result;
  };

  const signup = db.signup;

  const refreshUser = async () => {
    if (!user) return null;

    const current = await db.getUser();

    if (!current) {
      localStorage.removeItem("synapse.session");
      sessionStorage.removeItem("synapse.session");
      setUser(null);
      return null;
    }

    const allowed =
      current.accountStatus === "active" &&
      (current.role !== "student" ||
        !["blocked", "rejected", "pending"].includes(current.status));

    if (!allowed) {
      await signOut();
      return null;
    }

    setUser(current);
    saveUser(
      current,
      Boolean(localStorage.getItem("synapse.session"))
    );

    return current;
  };

  const updateUser = (patch) => {
    if (!user) return;
    const next = { ...user, ...patch };
    setUser(next);
    saveUser(next, Boolean(localStorage.getItem("synapse.session")));
  };

  const acceptSignup = () => {
    // New accounts are not automatically signed in.
    // Students and instructors must use the real backend login flow.
  };

  const signOut = async () => {
    try {
      await db.logout();
    } finally {
      localStorage.removeItem("synapse.session");
      sessionStorage.removeItem("synapse.session");
      sessionStorage.removeItem(PREVIEW_MODE_KEY);
      setUser(null);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        authLoading,
        login,
        signOut,
        refreshUser,
        updateUser,
        acceptSignup,
        signup,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
