import { createContext, useContext, useState } from "react";
import * as db from "../data/db";

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);
export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem("synapse.session") || sessionStorage.getItem("synapse.session")); } catch { return null; }
  });
  const login = async (email, password, remember) => {
    const result = await db.login(email, password);
    if (!result.ok) return result;
    if (result.user.status !== "active" && result.user.status !== "enrolled") return { ok: false, status: result.user.status, user: result.user };
    const storage = remember ? localStorage : sessionStorage;
    (remember ? sessionStorage : localStorage).removeItem("synapse.session");
    storage.setItem("synapse.session", JSON.stringify(result.user)); setUser(result.user); return { ok: true, user: result.user };
  };
  const refreshUser = async () => {
    if (!user) return null;
    const current = await db.getUser(user.id);
    if (!current || (current.status !== "active" && current.status !== "enrolled")) { await signOut(); return null; }
    setUser(current); return current;
  };
  const acceptSignup = (nextUser) => { if (nextUser.role === "instructor" && nextUser.status === "active") { localStorage.setItem("synapse.session", JSON.stringify(nextUser)); setUser(nextUser); } };
  const signOut = async () => { await db.logout(); localStorage.removeItem("synapse.session"); sessionStorage.removeItem("synapse.session"); setUser(null); };
  return <AuthContext.Provider value={{ user, login, signOut, refreshUser, acceptSignup, signup: db.signup }}>{children}</AuthContext.Provider>;
}
