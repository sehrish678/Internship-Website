import { createContext, useContext, useState } from "react";
import { USERS } from "../data/users";

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem("user")); } catch { return null; }
  });

  const login = (email, password, role) => {
    const found = USERS.find((u) => u.email === email.trim().toLowerCase() && u.password === password);
    if (!found) return { ok: false, error: "Wrong email or password." };
    if (found.role !== role) return { ok: false, error: `This account is not ${role === "admin" ? "an" : "a"} ${role} account.` };

    const safe = { ...found };
    delete safe.password;
    localStorage.setItem("user", JSON.stringify(safe));
    setUser(safe);
    return { ok: true };
  };

  const logout = () => {
    localStorage.removeItem("user");
    setUser(null);
  };

  return <AuthContext.Provider value={{ user, login, logout }}>{children}</AuthContext.Provider>;
}