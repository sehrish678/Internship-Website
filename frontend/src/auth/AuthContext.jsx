
import {
  createContext,
  useContext,
  useEffect,
  useState,
} from "react";
import * as db from "../data/db";

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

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
  const [user, setUser] = useState(readSavedUser);
  const [authLoading, setAuthLoading] = useState(true);

  useEffect(() => {
    let alive = true;

    async function restoreSession() {
      try {
        const current = await db.getUser();

        if (!alive) return;

        if (current) {
          setUser(current);
          saveUser(current, Boolean(localStorage.getItem("synapse.session")));
        } else {
          localStorage.removeItem("synapse.session");
          sessionStorage.removeItem("synapse.session");
          setUser(null);
        }
      } catch {
        // Keep the existing screen usable if the API is temporarily offline.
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
        acceptSignup,
        signup,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
