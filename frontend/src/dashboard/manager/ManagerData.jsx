import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useAuth } from "../../auth/AuthContext";
import * as db from "../../data/db";

const Ctx = createContext(null);
export const useManager = () => useContext(Ctx);

const PREF_KEY = "manager-prefs";
const DEFAULT_PREFS = { range: 6, compact: false };
const readPrefs = () => {
  try { return { ...DEFAULT_PREFS, ...JSON.parse(localStorage.getItem(PREF_KEY)) }; }
  catch { return DEFAULT_PREFS; }
};

export function ManagerProvider({ children }) {
  const { user } = useAuth();
  const [data, setData] = useState({ dashboard: null, instructors: [], students: [], notifications: [], missed: [], months: [], byMonth: {} });
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [prefs, setPrefs] = useState(readPrefs);

  // Toast: shows for 3 seconds, announced to screen readers
  const toast = useCallback((text) => setMessage(text), []);
  useEffect(() => {
    if (!message) return undefined;
    const t = setTimeout(() => setMessage(""), 3200);
    return () => clearTimeout(t);
  }, [message]);

  // One load for everything. byMonth[month] = the per-domain rows, so the charts can switch months instantly.
  const refresh = useCallback(async () => {
    try {
      await db.runChecks(user);
      const [dashboard, first, instructors, notifications, missed, students] = await Promise.all([
        db.getManagerDashboard(user),
        db.getMonthlyStatus(user),
        db.listInstructors(user),
        db.listNotifications(user),
        db.getMissedDeadlineFeed(user, "All"),
        db.listStudents(user),
      ]);
      const months = [...first.months].sort(); // oldest first
      const byMonth = {};
      if (months.length === 1 && first.selected === months[0]) {
        byMonth[months[0]] = first.domains;
      } else {
        const monthly = await Promise.all(months.map((m) => db.getMonthlyStatus(user, m)));
        months.forEach((m, i) => { byMonth[m] = monthly[i].domains; });
      }
      setData({ dashboard, instructors, notifications, missed, students, months, byMonth });
    } catch (e) {
      setMessage(e.message || "Could not load the data");
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  useEffect(() => { refresh(); }, [refresh]);

  const setInstructorStatus = useCallback(async (id, status, okText) => {
    try {
      await db.setInstructorStatus(id, status, user);
      setMessage(okText || "Instructor updated");
      await refresh();
      return true;
    } catch (e) {
      setMessage(e.message || "That action failed");
      return false;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user.id, refresh]);

  const markRead = useCallback(async (n) => {
    await db.markRead(n.id, user);
    setData((d) => ({ ...d, notifications: d.notifications.map((x) => (x.id === n.id ? { ...x, read: true } : x)) }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user.id]);

  const markAllRead = useCallback(async () => {
    await db.markAllRead(user);
    setData((d) => ({ ...d, notifications: d.notifications.map((x) => ({ ...x, read: true })) }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user.id]);

  const setPref = useCallback((key, value) => {
    setPrefs((p) => {
      const next = { ...p, [key]: value };
      localStorage.setItem(PREF_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  return (
    <Ctx.Provider value={{ user, loading, ...data, prefs, setPref, message, toast, refresh, setInstructorStatus, markRead, markAllRead }}>
      {children}
    </Ctx.Provider>
  );
}
