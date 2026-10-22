import { INSTRUCTOR_NEEDS_APPROVAL } from "../config";

const KEY = "synapse.mock.users.v1";
const VERSION = "synapse.mock.version";
export const DOMAINS = ["Web Development", "Game Development", "AI Agents", "Artificial Intelligence", "Cyber Security"];
const delay = () => new Promise((resolve) => setTimeout(resolve, 300 + Math.random() * 300));
const seeded = [
  ["manager@demo.com", "Manager@123", "Manager", "manager", DOMAINS[0], "active"],
  ["instructor@demo.com", "Teacher@123", "Demo Instructor", "instructor", DOMAINS[0], "active"],
  ["blockedteacher@demo.com", "Teacher@123", "Blocked Instructor", "instructor", DOMAINS[1], "blocked"],
  ...DOMAINS.slice(1).map((domain, i) => [`instructor${i + 2}@demo.com`, "Teacher@123", `Demo Instructor ${i + 2}`, "instructor", domain, "active"]),
  ["student@demo.com", "Student@123", "Demo Student", "student", DOMAINS[0], "enrolled"],
  ["pending@demo.com", "Student@123", "Pending Student", "student", DOMAINS[1], "pending"],
  ["rejected@demo.com", "Student@123", "Rejected Student", "student", DOMAINS[2], "rejected"],
  ["blocked@demo.com", "Student@123", "Blocked Student", "student", DOMAINS[3], "blocked"],
];

// MOCK ONLY: SHA-256 in a browser is not an authentication system. Production needs a server-side password hash (for example Argon2id), transport security, and real rate limiting.
const bytesToHex = (bytes) => [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("");
async function hash(password, salt) {
  const data = new TextEncoder().encode(`${salt}:${password}`);
  return bytesToHex(await crypto.subtle.digest("SHA-256", data));
}
function salt() { return bytesToHex(crypto.getRandomValues(new Uint8Array(16))); }
function read() {
  try {
    if (localStorage.getItem(VERSION) !== "1") {
      localStorage.setItem(KEY, JSON.stringify([]));
      localStorage.setItem(VERSION, "1");
    }
    return JSON.parse(localStorage.getItem(KEY) || "[]");
  } catch { return []; }
}
async function allUsers() {
  let users = read();
  if (!users.length) {
    users = await Promise.all(seeded.map(async ([email, password, name, role, domain, status]) => {
      const userSalt = salt();
      return { id: email, email, name, role, domain, status, salt: userSalt, passwordHash: await hash(password, userSalt), mock: true };
    }));
    localStorage.setItem(KEY, JSON.stringify(users));
  }
  return users;
}
const publicUser = ({ id, email, name, role, domain, status, mock }) => ({ id, email, name, role, domain, status, mock });
export async function login(email, password) {
  await delay();
  const users = await allUsers();
  const found = users.find((u) => u.email === email.trim().toLowerCase());
  if (!found || (await hash(password, found.salt)) !== found.passwordHash) return { ok: false, error: "Email or password is incorrect" };
  return { ok: true, user: publicUser(found) };
}
export async function signup({ name, email, password, role, domain }) {
  await delay();
  const users = await allUsers();
  if (users.some((u) => u.email === email.trim().toLowerCase())) return { ok: false, error: "This email is already registered." };
  const userSalt = salt();
  const status = role === "student" ? "pending" : INSTRUCTOR_NEEDS_APPROVAL ? "pending" : "active";
  const user = { id: crypto.randomUUID(), email: email.trim().toLowerCase(), name: name.trim(), role, domain, status, salt: userSalt, passwordHash: await hash(password, userSalt), mock: false };
  localStorage.setItem(KEY, JSON.stringify([...users, user]));
  return { ok: true, user: publicUser(user) };
}
export async function getUser(id) { await delay(); const u = (await allUsers()).find((item) => item.id === id); return u ? publicUser(u) : null; }
export async function emailExists(email) { await delay(); return (await allUsers()).some((u) => u.email === email.trim().toLowerCase()); }
export async function setStatus(id, status) {
  await delay(); const users = await allUsers();
  const next = users.map((u) => u.id === id ? { ...u, status } : u);
  localStorage.setItem(KEY, JSON.stringify(next));
  return next.find((u) => u.id === id) ? publicUser(next.find((u) => u.id === id)) : null;
}
export async function logout() { await delay(); }
export async function listDemoAccounts() {
  const users = await allUsers();
  const passwords = { "manager@demo.com": "Manager@123", "instructor@demo.com": "Teacher@123", "blockedteacher@demo.com": "Teacher@123", "student@demo.com": "Student@123", "pending@demo.com": "Student@123", "rejected@demo.com": "Student@123", "blocked@demo.com": "Student@123" };
  return users.filter((u) => u.mock).map((u) => ({ ...publicUser(u), password: passwords[u.email] || "Teacher@123" }));
}
