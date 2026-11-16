export const STATUS_COLORS = { enrolled: "#9dc53a", rejected: "#8a2ece", blocked: "#464ed4", pending: "#7338d0" };

export const monthShort = (m) => new Date(`${m}-01T12:00:00`).toLocaleDateString(undefined, { month: "short" });
export const monthLong = (m) => new Date(`${m}-01T12:00:00`).toLocaleDateString(undefined, { month: "long", year: "numeric" });

// Adds up the per-domain rows into one total per status
export const sumRows = (rows = []) =>
  rows.reduce(
    (t, r) => ({ enrolled: t.enrolled + r.enrolled, rejected: t.rejected + r.rejected, blocked: t.blocked + r.blocked }),
    { enrolled: 0, rejected: 0, blocked: 0 }
  );

export const initials = (name = "") =>
  name.split(" ").filter(Boolean).map((w) => w[0]).join("").slice(0, 2).toUpperCase();

export const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
