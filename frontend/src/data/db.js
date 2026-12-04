
import { DEFAULT_ALLOWED_LEAVES, WORKING_DAYS } from "../config";

const API_BASE = (
  import.meta.env.VITE_API_URL || "http://localhost:5000/api"
).replace(/\/+$/, "");

export function resolveApiUrl(path) {
  if (!path) return null;
  if (/^https?:\/\//i.test(path)) return path;
  const normalized = path.startsWith("/api/") ? path.slice(4) : path.startsWith("/") ? path : `/${path}`;
  return `${API_BASE}${normalized}`;
}

async function request(path, options = {}) {
  const headers = new Headers(options.headers || {});
  const method = (options.method || "GET").toUpperCase();

  if (options.body && !(options.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }

  
  // The backend requires the CSRF cookie to be echoed on write requests.
  if (["POST", "PUT", "PATCH", "DELETE"].includes(method)) {
    const csrfCookie = document.cookie
      .split("; ")
      .find((cookie) => cookie.startsWith("ims_csrf="));

    if (csrfCookie) {
      headers.set(
        "X-CSRF-Token",
        decodeURIComponent(csrfCookie.substring("ims_csrf=".length))
      );
    }
  }


  let response;

  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...options,
      method,
      headers,
      credentials: "include",
    });
  } catch {
    throw new Error(
      "Cannot connect to the server. Make sure the backend is running on port 5000."
    );
  }

  const result = await response.json().catch(() => ({}));

  if (!response.ok) {
    const errors = result.errors || result.details?.errors || [];
    const validationMessage = errors
      .map((item) => item.field ? `${item.field}: ${item.message}` : item.message)
      .filter(Boolean)
      .join("; ");
    const message = validationMessage
      ? `${result.message || "Request failed"}: ${validationMessage}`
      : result.message || result.error || "Request failed. Please try again.";
    const error = new Error(message);
    error.status = response.status;
    error.code = result.code || result.details?.code;
    error.details = errors;
    throw error;
  }

  return result.data ?? result;
}

export async function subscribeToNewsletter(email) {
  return request("/newsletter", {
    method: "POST",
    body: JSON.stringify({ email }),
  });
}

function normalizeUser(user) {
  if (!user) return null;

  const role = user.role;
  const accountStatus = user.accountStatus ?? user.account_status;
  const applicationStatus =
    user.instructor?.applicationStatus ??
    user.student?.applicationStatus ??
    user.application?.status ??
    user.applicationStatus;

  let status = accountStatus || "pending";

  if (role === "student") {
    if (applicationStatus === "selected") {
      status = "enrolled";
    } else if (applicationStatus) {
      status = applicationStatus;
    }
  }

  return {
    ...user,
    id: user.id,
    name: user.fullName ?? user.name ?? user.full_name ?? "",
    fullName: user.fullName ?? user.name ?? user.full_name ?? "",
    email: user.email,
    role,
    status,
    accountStatus,
    domain:
      user.instructor?.domain?.name ??
      user.student?.domain?.name ??
      user.domain?.name ??
      user.domain ??
      "",
  };
}

export async function listDomains() {
  const result = await request("/domains");
  const domains = result.domains ?? result;

  return domains.map((domain) => ({
    id: domain.id,
    name: domain.name,
  }));
}

export const DOMAINS = [
  "Web Development",
  "Game Development",
  "AI Agents",
  "Artificial Intelligence",
  "Cyber Security",
  "Digital Marketing",
  "Graphics",
];

export async function login(email, password) {
  try {
    const result = await request("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });

    const user = normalizeUser(result.user);

    if (!user) {
      return { ok: false, error: "The server did not return a user account." };
    }

    if (user.accountStatus === "deactivated") {
      return { ok: false, status: "deactivated", user };
    }

    // Instructors must wait until a manager approves their application.
    if (user.role === "instructor" && user.accountStatus !== "active") {
      return { ok: false, status: user.accountStatus, user };
    }

    // A blocked or rejected student must not enter the dashboard.
    if (
      user.role === "student" &&
      ["blocked", "rejected", "pending"].includes(user.status)
    ) {
      return { ok: false, status: user.status, user };
    }

    return { ok: true, user };
  } catch (error) {
    return { ok: false, error: error.message, status: error.status };
  }
}

export async function signup(values) {
  try {
    const role = values.role;
    const domainId = values.domainId;

    if (!domainId) {
      return { ok: false, error: "Please select a valid domain." };
    }

    const body = {
      fullName: (values.fullName ?? values.name ?? "").trim(),
      fatherName: (values.fatherName ?? "").trim(),
      contactNumber: (values.contactNumber ?? "").trim(),
      email: values.email.trim().toLowerCase(),
      password: values.password,
      confirmPassword: values.confirmPassword ?? values.confirm ?? "",
      domainId,
    };

    let result;

    if (role === "instructor") {
      const formData = new FormData();

      Object.entries(body).forEach(([key, value]) => {
        formData.append(key, value);
      });

      if (values.qualifications) {
        formData.append("qualifications", values.qualifications);
      }

      result = await request("/auth/register/instructor", {
        method: "POST",
        body: formData,
      });
    } else if (role === "student") {
      if (values.education) body.education = values.education;

      result = await request("/auth/register/student", {
        method: "POST",
        body: JSON.stringify(body),
      });
    } else {
      return { ok: false, error: "Invalid account type." };
    }

    const registered = result.user || {};
    const user = normalizeUser({
      ...registered,
      fullName: registered.fullName ?? registered.full_name ?? body.fullName,
      email: registered.email ?? body.email,
      role,
      accountStatus:
        registered.accountStatus ??
        registered.account_status ??
        (role === "instructor" ? "pending" : "active"),
      application:
        result.application
          ? { status: result.application.status }
          : undefined,
    });

    return {
      ok: true,
      user,
      application: result.application,
      message: result.message,
    };
  } catch (error) {
    return { ok: false, error: error.message, status: error.status };
  }
}

export async function getUser() {
  try {
    const result = await request("/auth/me");
    const user = normalizeUser(result.user);
    if (!user) return null;
    return user;
  } catch {
    return null;
  }
}

export async function emailExists() {
  // The backend has no public email-existence endpoint.
  // Duplicate emails are detected safely during registration.
  return false;
}

export async function setStatus() {
  throw new Error(
    "Account status must be changed through the manager API."
  );
}

export async function logout() {
  try {
    await request("/auth/logout", { method: "POST" });
  } catch (error) {
    console.error("Server logout failed:", error.message);
  }
}

export async function listDemoAccounts() {
  return [];
}

// MOCK dashboard data. Stored locally until a real dashboard API is available.
const MOCK_KEY = "synapse.dashboard.mock.v1";
const wait = () => new Promise((resolve) => setTimeout(resolve, 120));
const domains = ["Web Development", "Game Development", "AI Agents", "Artificial Intelligence", "Cyber Security", "Digital Marketing", "Graphics"];
const MOCK_STUDENTS = Array.from({ length: 16 }, (_, index) => ({
  id: `mock-student-${String(index + 1).padStart(2, "0")}`,
  name: `Learner ${String(index + 1).padStart(2, "0")}`,
  email: `learner${String(index + 1).padStart(2, "0")}@example.test`,
  role: "student",
  domain: domains[index % domains.length],
  status: ["pending", "enrolled", "rejected", "blocked"][index % 4],
  requestedAt: new Date(Date.now() - (index + 1) * 86400000 * 3).toISOString(),
}));
const MOCK_INSTRUCTOR_NAMES = ["Ayesha Khan", "Hamza Ali", "Sara Ahmed", "Mariam Noor", "Usman Tariq", "Bilal Ahmed", "Noor Fatima"];
const MOCK_INSTRUCTORS = domains.map((domain, index) => ({
  id: `mock-instructor-${index + 1}`,
  name: MOCK_INSTRUCTOR_NAMES[index],
  email: `${MOCK_INSTRUCTOR_NAMES[index].toLowerCase().replaceAll(" ", ".")}@example.test`,
  role: "instructor",
  domain,
  status: "active",
  requestedAt: new Date(Date.now() - 150 * 86400000).toISOString(),
}));
const SEED_HISTORY=MOCK_STUDENTS.flatMap((student,index)=>[
  {id:`history-${index}-4`,entityId:student.id,domain:student.domain,type:"student-status",who:"MOCK seed",from:null,to:"pending",timestamp:new Date(Date.now()-110*86400000).toISOString()},
  ...(["enrolled","rejected","blocked"].includes(student.status)?[{id:`history-${index}-3`,entityId:student.id,domain:student.domain,type:"student-status",who:"MOCK seed",from:"pending",to:student.status,timestamp:new Date(Date.now()-[88,58,28,4][index%4]*86400000).toISOString()}]:[]),
]);
const MOCK_LEAVES=MOCK_STUDENTS.filter((s)=>s.status==="enrolled").slice(0,2).map((student,index)=>({id:`mock-leave-${index+1}`,studentId:student.id,domain:student.domain,from:new Date(Date.now()-(22+index*5)*86400000).toISOString().slice(0,10),to:new Date(Date.now()-(21+index*5)*86400000).toISOString().slice(0,10),reason:"MOCK: scheduled personal appointment."}));
const initialMock = {
  tasks: MOCK_STUDENTS.filter((s) => s.status === "enrolled").flatMap((student, studentIndex) =>
    ["Prototype a small feature", "Document the project flow", "Build a first iteration"].map((title, taskIndex) => {
      const index = studentIndex * 3 + taskIndex;
      const submitted = taskIndex === 2;
      return {
        id: `mock-task-${index + 1}`, studentId: student.id, studentName: student.name, domain: student.domain,
        title, details: "MOCK project task for the dashboard preview.",
        deadline: new Date(Date.now() + (taskIndex + 1) * 86400000 + studentIndex * 86400000).toISOString().slice(0, 10),
        progress: 0, status: submitted ? "submitted" : taskIndex ? "in progress" : "todo",
        submittedAt: submitted ? new Date().toISOString() : null,
        files: submitted ? [{ name: "project-notes.pdf", size: 86000, type: "application/pdf" }] : [],
        updates: [],
        deadlineHistory: index % 2 === 0
          ? [{ oldDate: new Date(Date.now() + (index + 3) * 86400000).toISOString().slice(0, 10), newDate: new Date(Date.now() + (index + 4) * 86400000).toISOString().slice(0, 10), timestamp: new Date(Date.now() - 5 * 86400000).toISOString() }]
          : [],
      };
    })
  ),
  manager: { id:"mock-manager-01",name:"Manager 01",email:"manager@example.test",role:"manager" }, students: MOCK_STUDENTS, instructors: MOCK_INSTRUCTORS, updates: [], leaves: MOCK_LEAVES, history: SEED_HISTORY, notifications: [],
};
function readMock() {
  try {
    const raw = localStorage.getItem(MOCK_KEY);
    if (!raw) { writeMock(initialMock); return structuredClone(initialMock); }
    const saved = JSON.parse(raw);
    const seedIds = new Set(initialMock.tasks.map((task) => task.id));
    const savedTasks = new Map((saved.tasks || []).map((task) => [task.id, task]));
    const savedInstructors = new Map((saved.instructors || []).map((item) => [item.id, item]));
    return {
      ...initialMock,
      ...saved,
      students: saved.students?.length ? saved.students : initialMock.students,
      instructors: initialMock.instructors.map((seed) => ({
        ...seed,
        ...savedInstructors.get(seed.id),
        name: seed.name,
        email: seed.email,
      })),
      history: saved.history?.length ? saved.history : initialMock.history,
      updates: saved.updates?.length ? saved.updates : initialMock.updates,
      leaves: saved.leaves?.length ? saved.leaves : initialMock.leaves,
      tasks: [
        ...initialMock.tasks.map((seed) => {
          const prior = savedTasks.get(seed.id);
          const hasVerifiedHistory = prior?.progressHistory?.some((entry) => ["approved", "corrected"].includes(entry.action));
          return prior ? {
            ...seed,
            ...prior,
            progress: hasVerifiedHistory ? Number(prior.progress || 0) : 0,
            updates: (prior.updates || []).filter((update) => !String(update.id || "").startsWith("mock-update-") && !String(update.work || "").startsWith("MOCK:")),
          } : seed;
        }),
        ...(saved.tasks || []).filter((task) => !seedIds.has(task.id)),
      ],
    };
  }
  catch { return { ...initialMock }; }
}
function writeMock(data) { localStorage.setItem(MOCK_KEY, JSON.stringify(data)); }
function previewInstructorUpdates(actor, data) {
  const students = new Map(data.students.map((student) => [student.id, student]));
  return data.tasks
    .filter((task) => {
      const student = students.get(task.studentId);
      return student?.status === "enrolled" && student.domain === actor.domain;
    })
    .flatMap((task) => {
      const student = students.get(task.studentId);
      return (task.updates || []).map((update) => {
        const status = update.status || "pending";
        return {
          ...update,
          id: `${update.id}::${task.id}`,
          sourceUpdateId: update.id,
          taskId: task.id,
          taskTitle: task.title,
          taskDetails: task.details,
          taskDeadline: task.deadline,
          taskApprovedProgress: Number(task.progress || 0),
          previousApprovedProgress: Number(update.previousApprovedProgress ?? task.progress ?? 0),
          claimedProgress: update.claimedProgress ?? update.progress ?? null,
          approvedProgress: status === "approved" ? (update.approvedProgress ?? update.progress ?? null) : null,
          progress: status === "approved" ? (update.approvedProgress ?? update.progress ?? null) : null,
          status,
          studentId: task.studentId,
          studentName: student.name,
          studentEmail: student.email,
          domain: student.domain,
          timestamp: update.timestamp || update.createdAt || update.date,
          evidenceUrl: update.evidenceUrl || null,
          evidenceFile: update.evidenceName ? { name: update.evidenceName, url: null } : null,
          instructorFeedback: update.instructorFeedback || null,
          previousApprovedUpdates: (task.updates || []).filter((item) => item.status === "approved").map((item) => ({ ...item, approvedProgress: item.approvedProgress ?? item.progress })),
          taskVerificationHistory: task.progressHistory || [],
        };
      });
    });
}

function findPreviewUpdate(data, compositeId) {
  const separator = String(compositeId).lastIndexOf("::");
  if (separator < 0) return null;
  const sourceUpdateId = compositeId.slice(0, separator);
  const taskId = compositeId.slice(separator + 2);
  const task = data.tasks.find((item) => item.id === taskId);
  const update = task?.updates?.find((item) => item.id === sourceUpdateId);
  return task && update ? { task, update } : null;
}

async function requestAllPages(path) {
  const items = [];
  let page = 1;
  let totalPages = 1;
  do {
    const separator = path.includes("?") ? "&" : "?";
    const result = await request(`${path}${separator}page=${page}&limit=100`);
    items.push(...(result.items ?? []));
    totalPages = result.pagination?.totalPages ?? page;
    page += 1;
  } while (page <= totalPages);
  return items;
}

function requireStudent(actor) {
  if (actor?.role !== "student") throw new Error("Only students can manage their own tasks.");
}

export async function listTasks(actor) {
  requireStudent(actor);
  if (actor.preview) {
    await wait();
    return readMock().tasks.filter((task) => task.studentId === actor.id);
  }
  const result = await request("/student/project-tasks");
  return result.tasks ?? [];
}

export async function createTask(task, actor) {
  requireStudent(actor);
  if (!task.title?.trim() || !task.details?.trim() ||
      !/^\d{4}-\d{2}-\d{2}$/.test(task.deadline) ||
      task.deadline < new Date().toISOString().slice(0, 10)) {
    throw new Error("Add a title, details and a deadline that is not in the past.");
  }
  const result = await request("/student/project-tasks", {
    method: "POST",
    body: JSON.stringify({
      title: task.title,
      details: task.details,
      deadline: task.deadline,
    }),
  });
  return result.task;
}

export async function updateTask(id, changes, actor) {
  requireStudent(actor);
  const result = await request(`/student/project-tasks/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(Object.fromEntries(Object.entries(changes).filter(([key]) => key !== "deadline"))),
  });
  return result.task;
}

export async function deleteTask(id, actor) {
  requireStudent(actor);
  await request(`/student/project-tasks/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

function buildDailyUpdateFormData(update) {
  const hasFile = update?.file instanceof File || update?.file instanceof Blob;
  const evidenceUrl = typeof update?.evidenceUrl === "string" ? update.evidenceUrl.trim() : "";
  if (!hasFile && !evidenceUrl) {
    throw new Error("Attach a work screenshot/file or provide an evidence link before submitting.");
  }
  const body = new FormData();
  if (update.date !== undefined) body.append("date", update.date);
  body.append("work", String(update.work || "").trim());
  body.append("hours", String(update.hours));
  if (update.claimedProgress !== undefined && update.claimedProgress !== null && update.claimedProgress !== "") {
    body.append("claimedProgress", String(update.claimedProgress));
  }
  if (evidenceUrl) {
    body.append("evidenceUrl", evidenceUrl);
  }
  if (hasFile) {
    body.append("evidence", update.file);
  }
  return body;
}

export async function addDailyUpdate(id, update, actor) {
  requireStudent(actor);
  const body = buildDailyUpdateFormData(update);
  if (actor.preview) {
    await wait();
    const data = readMock();
    let updatedTask = null;
    data.tasks = data.tasks.map((task) => {
      if (task.id !== id) return task;
      const entry = {
        id: crypto.randomUUID(),
        date: update.date,
        work: update.work,
        hours: Number(update.hours),
        claimedProgress: update.claimedProgress !== undefined && update.claimedProgress !== "" ? Number(update.claimedProgress) : null,
        approvedProgress: null,
        previousApprovedProgress: task.progress ?? 0,
        status: "pending",
        evidenceUrl: update.evidenceUrl?.trim() || null,
        evidenceName: update.file?.name || null,
        createdAt: new Date().toISOString(),
      };
      updatedTask = {
        ...task,
        pendingUpdatesCount: (task.pendingUpdatesCount || 0) + 1,
        latestPendingClaim: entry.claimedProgress ?? task.latestPendingClaim ?? null,
        updates: [entry, ...(task.updates || [])],
      };
      return updatedTask;
    });
    if (!updatedTask) throw new Error("Task not found.");
    writeMock(data);
    return updatedTask;
  }
  const result = await request(`/student/project-tasks/${encodeURIComponent(id)}/updates`, {
    method: "POST",
    body,
  });
  return result.task;
}

export async function resubmitDailyUpdate(updateId, update, actor) {
  requireStudent(actor);
  const body = buildDailyUpdateFormData(update);
  if (actor.preview) {
    await wait();
    return null;
  }
  const result = await request(`/student/project-tasks/updates/${encodeURIComponent(updateId)}/resubmit`, {
    method: "PATCH",
    body,
  });
  return result.task;
}

export async function submitTask(id, file, actor) {
  requireStudent(actor);
  if (!file || !/\.(pdf|zip|docx|png|jpg)$/i.test(file.name) || file.size > 10 * 1024 * 1024) {
    throw new Error("Attach a supported file up to 10 MB.");
  }
  const body = new FormData();
  body.append("file", file);
  const result = await request(`/student/project-tasks/${encodeURIComponent(id)}/submission`, {
    method: "POST",
    body,
  });
  return result.task;
}
function toDateOnly(value) {
  if (!value) return "";
  if (typeof value === "string") return value.slice(0, 10);
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value).slice(0, 10);
}

function expandLeaveDates(fromVal, toVal) {
  const fromStr = toDateOnly(fromVal);
  const toStr = toDateOnly(toVal);
  if (!fromStr || !toStr || toStr < fromStr) return [];
  const start = new Date(`${fromStr}T00:00:00Z`);
  const end = new Date(`${toStr}T00:00:00Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return [];
  const days = [];
  const cursor = new Date(start);
  while (cursor <= end && days.length < 3660) {
    days.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return days;
}

export function computeLeaveBalance(leaves = [], maxAllowed = DEFAULT_ALLOWED_LEAVES) {
  const approvedSet = new Set();
  let approvedCount = 0;
  let pendingCount = 0;
  let rejectedCount = 0;
  for (const leave of leaves) {
    if (leave.status === "approved") {
      approvedCount += 1;
      for (const d of expandLeaveDates(leave.from ?? leave.fromDate ?? leave.from_date, leave.to ?? leave.toDate ?? leave.to_date)) {
        approvedSet.add(d);
      }
    } else if (leave.status === "pending") {
      pendingCount += 1;
    } else if (leave.status === "rejected") {
      rejectedCount += 1;
    }
  }
  const allowedLeaves = Number(maxAllowed) > 0 ? Number(maxAllowed) : DEFAULT_ALLOWED_LEAVES;
  const approvedDays = approvedSet.size;
  return {
    allowedLeaves,
    approvedDays,
    remainingLeaves: Math.max(0, allowedLeaves - approvedDays),
    approvedCount,
    pendingCount,
    rejectedCount,
  };
}

function normalizeLeave(leave) {
  const from = toDateOnly(leave.from ?? leave.fromDate ?? leave.from_date);
  const to = toDateOnly(leave.to ?? leave.toDate ?? leave.to_date);
  const days = leave.daysCount ?? leave.days_count ?? expandLeaveDates(from, to).length;
  return {
    ...leave,
    id: leave.id,
    from,
    to,
    days,
    reason: leave.reason,
    status: leave.status ?? "pending",
    studentId: leave.studentId ?? leave.student_id,
    studentName: leave.studentName ?? leave.student_name ?? "",
    studentEmail: leave.studentEmail ?? leave.student_email ?? "",
    domain: leave.domain ?? leave.domainName ?? leave.domain_name ?? "",
    instructorName: leave.instructorName ?? leave.instructor_name ?? "",
    reviewedAt: leave.reviewedAt ?? leave.reviewed_at ?? null,
    createdAt: leave.createdAt ?? leave.created_at,
  };
}

export function getProjectTaskFileUrl(taskId) {
  return `${API_BASE}/student/project-tasks/${encodeURIComponent(taskId)}/file`;
}

async function syncLegacyLeaveRequests(actor) {
  const data = readMock();
  const legacy = data.leaves.filter((leave) => leave.studentId === actor.id);
  for (const leave of legacy) {
    await request("/student/leave-requests", {
      method: "POST",
      body: JSON.stringify({
        from: leave.from,
        to: leave.to,
        reason: leave.reason,
        clientRequestId: leave.id,
      }),
    });
  }
  if (legacy.length) {
    const legacyIds = new Set(legacy.map((leave) => leave.id));
    data.leaves = data.leaves.filter((leave) => !legacyIds.has(leave.id));
    writeMock(data);
  }
}

export async function requestLeave(leave, actor) {
  if (actor?.role !== "student") throw new Error("Only students can request leave.");
  if (!leave.reason?.trim() || leave.reason.trim().length < 10) {
    throw new Error("Please provide a reason of at least 10 characters.");
  }
  if (actor.preview) {
    await wait();
    const data = readMock();
    const entry = {
      ...leave,
      id: crypto.randomUUID(),
      studentId: actor.id,
      domain: actor.domain,
      createdAt: new Date().toISOString(),
      status: "pending",
    };
    data.leaves.push(entry);
    writeMock(data);
    return entry;
  }
  const result = await request("/student/leave-requests", {
    method: "POST",
    body: JSON.stringify({ ...leave, clientRequestId: crypto.randomUUID() }),
  });
  return normalizeLeave(result.leave ?? result);
}

export async function listLeaveSummary(actor) {
  if (actor?.role !== "student") {
    throw new Error("Only students can view their own leave requests.");
  }
  if (actor.preview) {
    await wait();
    const leaves = readMock().leaves.filter((leave) => leave.studentId === actor.id).map(normalizeLeave);
    return { leaves, balance: computeLeaveBalance(leaves, DEFAULT_ALLOWED_LEAVES) };
  }
  await syncLegacyLeaveRequests(actor);
  const result = await request("/student/leave-requests");
  const leaves = (result.leaves ?? []).map(normalizeLeave);
  const balance = result.balance ?? computeLeaveBalance(leaves, DEFAULT_ALLOWED_LEAVES);
  return { leaves, balance };
}

export async function listLeaves(actor) {
  const { leaves } = await listLeaveSummary(actor);
  return leaves;
}
export async function listNotifications(user) {
  if (!user || !["manager", "instructor", "student"].includes(user.role)) {
    throw new Error("You must be signed in to view notifications.");
  }

  if (user.preview) {
    await wait();
    return readMock().notifications.filter((item) => {
      if (item.kind === "message") return item.chatToId === user.id;
      if (user.role === "manager") return true;
      return user.role === "student"
        ? item.studentId === user.id
        : item.domain === user.domain;
    });
  }

  const result = await request("/notifications");

  const notifications = Array.isArray(result)
    ? result
    : result.notifications ?? result.items ?? [];

  return notifications
    .map((item) => ({
    ...item,
    id: item.id,
    kind: item.kind ?? item.type ?? "general",
    title: item.title,
    body: item.body,
    createdAt: item.createdAt ?? item.created_at,
    read: Boolean(item.read),
    instructorId: item.instructorId ?? item.instructor_id,
    studentId: item.studentId ?? item.student_id,
    domain: item.domain,
      chatFromId: item.chatFromId ?? item.chat_from_id ?? item.metadata?.chatFromId,
      chatToId: item.chatToId ?? item.chat_to_id ?? item.metadata?.chatToId,
      link: item.link,
    }))
    .filter((item) => user.role !== "manager" || item.kind !== "message" || item.chatToId === user.id);
}



export async function markRead(id, actor) {
  if (!actor?.preview) {
    await request(`/notifications/${encodeURIComponent(id)}/read`, { method: "PATCH" });
    return;
  }
  await wait();
  const data = readMock();
  const item = data.notifications.find((notice) => notice.id === id);
  if (!item) return;
  if (item.kind === "message" && item.chatToId !== actor?.id) {
    throw new Error("This notification belongs to another user.");
  }
  if (actor?.role === "instructor" && item.kind !== "message" && item.domain !== actor.domain) {
    throw new Error("Notification is outside your domain.");
  }
  if (actor?.role === "student" && item.kind !== "message" && item.studentId !== actor.id) {
    throw new Error("This notification belongs to another student.");
  }
  data.notifications = data.notifications.map((notice) =>
    notice.id === id ? { ...notice, read: true } : notice
  );
  writeMock(data);
}

export async function markAllRead(actor) {
  if (!actor?.preview) {
    await request("/notifications/read-all", { method: "PATCH" });
    return;
  }
  await wait();
  if (!actor || !["student", "instructor", "manager"].includes(actor.role)) {
    throw new Error("Not authorized.");
  }
  const data = readMock();
  data.notifications = data.notifications.map((item) => {
    const ownsMessage = item.kind === "message" && item.chatToId === actor.id;
    const ownsOther = item.kind !== "message" && (
      actor.role === "manager" ||
      (actor.role === "instructor" && item.domain === actor.domain) ||
      (actor.role === "student" && item.studentId === actor.id)
    );
    return ownsMessage || ownsOther ? { ...item, read: true } : item;
  });
  writeMock(data);
}

export async function listStudents(actor, filters = {}) {
  if (actor?.role === "manager" && !actor.preview) {
    const params = new URLSearchParams();
    if (filters.status && filters.status !== "all") params.set("status", filters.status === "enrolled" ? "selected" : filters.status);
    if (filters.search?.trim()) params.set("search", filters.search.trim());
    const qs = params.toString();
    const items = await requestAllPages(qs ? `/manager/students?${qs}` : "/manager/students");
    return items.map((item) => ({
      id: item.studentId ?? item.student_id,
      applicationId: item.applicationId ?? item.application_id,
      name: item.fullName ?? item.full_name ?? "",
      email: item.email ?? "",
      domain: item.domainName ?? item.domain_name ?? "",
      instructorId: item.instructorId ?? item.instructor_id,
      instructorName: item.instructorName ?? item.instructor_name ?? "",
      status:
        item.status === "selected"
          ? (item.accessStatus ?? item.access_status) === "blocked" ? "blocked" : "enrolled"
          : item.status,
      accessStatus: item.accessStatus ?? item.access_status,
      requestedAt: item.appliedAt ?? item.applied_at,
    }));
  }
  if (actor?.role !== "instructor") {
    throw new Error("Only instructors can view their student roster.");
  }

  if (actor.preview) {
    await wait();
    const data = readMock();
    return data.students
      .filter((student) => student.domain === actor.domain)
      .filter((student) => student.status !== "rejected")
      .filter((student) => !filters.search?.trim() || student.name.toLowerCase().includes(filters.search.trim().toLowerCase()))
      .map((student) => ({ ...student, role: "student", applicationStatus: student.status }));
  }

  const params = new URLSearchParams({ status: filters.status || "pending" });
  if (filters.search?.trim()) {
    params.set("search", filters.search.trim());
  }

  const items = await requestAllPages(`/instructor/students?${params.toString()}`);

  return items.map((item) => ({
    id: item.studentId ?? item.student_id,
    applicationId: item.applicationId ?? item.application_id,
    name: item.fullName ?? item.full_name ?? "",
    email: item.email ?? "",
    contactNumber: item.contactNumber ?? item.contact_number ?? "",
    domainId: item.domainId ?? item.domain_id,
    domain: item.domainName ?? item.domain_name ?? "",
    role: "student",
    status:
      item.status === "selected"
        ? (item.accessStatus ?? item.access_status) === "blocked"
          ? "blocked"
          : "enrolled"
        : item.status,

    applicationStatus: item.status,
    accessStatus: item.accessStatus ?? item.access_status,
    appliedAt: item.appliedAt ?? item.applied_at,
    requestedAt: item.appliedAt ?? item.applied_at,
    decidedAt: item.decidedAt ?? item.decided_at,
  }));
}

export async function setStudentStatus(id, status, actor, reason = "") {
  if (actor?.role !== "instructor") {
    throw new Error("Only instructors can change student status.");
  }

  const studentId = encodeURIComponent(id);

  // Select or reject a pending student application.
  if (status === "enrolled" || status === "rejected") {
    const result = await request(
      `/instructor/students/${studentId}/decision`,
      {
        method: "PATCH",
        body: JSON.stringify({
          decision: status === "enrolled" ? "select" : "reject",
          reason,
        }),
      }
    );

    return result.student ?? result;
  }

  // Block or unblock a previously selected student.
  if (status === "blocked" || status === "unblocked") {
    const result = await request(
      `/instructor/students/${studentId}/block`,
      {
        method: "PATCH",
        body: JSON.stringify({
          blocked: status === "blocked",
          reason,
        }),
      }
    );

    return result.student ?? result;
  }

  throw new Error("Invalid student status.");
}



export async function listInstructors(actor) {
  if (actor?.role !== "manager") {
    throw new Error("Only managers can view instructors.");
  }
  if (actor.preview) {
    await wait();
    const data = readMock();
    return data.instructors.map((item) => ({
      ...item,
      studentsCount: data.students.filter((student) => student.domain === item.domain && student.status === "enrolled").length,
      applicationId: item.id,
      applicationStatus: item.status,
    }));
  }
  const [applicationsResult, activeResult] = await Promise.all([
    request("/manager/instructor-applications?limit=100"),
    request("/manager/instructors"),
  ]);
  const applications = Array.isArray(applicationsResult)
    ? applicationsResult
    : applicationsResult.items ?? applicationsResult.data?.items ?? [];
  const activeInstructors = Array.isArray(activeResult)
    ? activeResult
    : activeResult.instructors ?? activeResult.items ?? activeResult.data?.instructors ?? [];

  const normalizedApplications = applications.map((item) => ({
    id: item.instructor_id ?? item.instructorId,
    applicationId: item.applicationId ?? item.application_id ?? item.id,
    name: item.full_name ?? item.fullName ?? "",
    email: item.email ?? "",
    role: "instructor",
    domain: item.domain_name ?? item.domainName ?? "",
    status:
      item.account_status === "deactivated"
        ? "blocked"
        : item.account_status === "active" || item.status === "approved"
          ? "active"
          : item.status ?? "pending",
    applicationStatus: item.status ?? "pending",
    createdAt: item.submitted_at ?? item.createdAt ?? item.created_at,
    decidedAt: item.decided_at ?? item.decidedAt,
  }));
  const byId = new Map(normalizedApplications.map((item) => [item.id, item]));
  for (const item of activeInstructors) {
    const id = item.id ?? item.instructorId ?? item.instructor_id;
    if (!id) continue;
    const existing = byId.get(id);
    byId.set(id, {
      ...existing,
      id,
      applicationId: existing?.applicationId ?? item.applicationId ?? item.application_id,
      name: existing?.name || item.full_name || item.fullName || "",
      email: existing?.email || item.email || "",
      role: "instructor",
      domain: existing?.domain || item.domain_name || item.domainName || "",
      studentsCount: Number(item.students_count ?? item.studentsCount ?? 0),
      status: "active",
      applicationStatus: existing?.applicationStatus || "approved",
    });
  }
  return [...byId.values()];
}

export async function getInstructorProfile(instructorId, actor) {
  if (actor?.role !== "manager") {
    throw new Error("Only managers can view instructor profiles.");
  }
  if (actor.preview) {
    await wait();
    const data = readMock();
    const instructor = data.instructors.find((item) => item.id === instructorId);
    if (!instructor) throw new Error("Instructor not found.");
    return {
      ...instructor,
      fullName: instructor.name,
      accountStatus: instructor.status === "blocked" ? "deactivated" : "active",
      applicationStatus: instructor.applicationStatus ?? "approved",
      registeredAt: instructor.requestedAt,
      assignedStudents: data.students.filter(
        (student) => student.domain === instructor.domain && student.status === "enrolled"
      ).length,
      cvDownloadPath: null,
    };
  }
  const result = await request(`/manager/instructors/${encodeURIComponent(instructorId)}`);
  const instructor = result.instructor ?? result;
  return {
    ...instructor,
    id: instructor.id ?? instructor.instructorId ?? instructor.instructor_id,
    fullName: instructor.fullName ?? instructor.full_name ?? "",
    accountStatus: instructor.accountStatus ?? instructor.account_status ?? "",
    applicationId: instructor.applicationId ?? instructor.application_id,
    applicationStatus: instructor.applicationStatus ?? instructor.application_status,
    domainName: instructor.domainName ?? instructor.domain_name ?? "",
    fatherName: instructor.fatherName ?? instructor.father_name ?? "",
    contactNumber: instructor.contactNumber ?? instructor.contact_number ?? "",
    assignedStudents: Number(instructor.assignedStudents ?? instructor.assigned_students ?? 0),
    registeredAt: instructor.registeredAt ?? instructor.registered_at,
    cvDownloadPath: instructor.cvDownloadPath ?? instructor.cv_download_path,
  };
}

export function getInstructorCvUrl(applicationId) {
  return `${API_BASE}/manager/instructor-applications/${encodeURIComponent(applicationId)}/cv`;
}

export async function getManagerDashboard(actor) {
  if (actor?.role !== "manager") {
    throw new Error("Only managers can view the manager dashboard.");
  }
  if (actor.preview) return null;
  return request("/manager/dashboard");
}

export async function getManagerStudentDetails(id, actor) {
  if (actor?.role !== "manager") throw new Error("Only managers can view student details.");
  if (actor.preview) {
    const student = readMock().students.find((item) => item.id === id);
    if (!student) throw new Error("Student not found.");
    return {
      ...student,
      instructorName: readMock().instructors.find((item) => item.domain === student.domain)?.name || "",
      tasks: readMock().tasks.filter((task) => task.studentId === id),
    };
  }
  const result = await request(`/manager/students/${encodeURIComponent(id)}`);
  const student = result.student ?? result;
  return {
    ...student,
    id: student.id ?? student.studentId ?? student.student_id,
    name: student.name ?? student.fullName ?? student.full_name ?? "",
    domain: student.domain ?? student.domainName ?? student.domain_name ?? "",
    fatherName: student.fatherName ?? student.father_name ?? "",
    contactNumber: student.contactNumber ?? student.contact_number ?? "",
    education: student.education ?? "",
    registeredAt: student.registeredAt ?? student.registered_at,
    status:
      student.status === "selected"
        ? student.accessStatus === "blocked" || student.access_status === "blocked" ? "blocked" : "enrolled"
        : student.status,
    instructorName: student.instructorName ?? student.instructor_name ?? "",
    tasks: Array.isArray(student.tasks) ? student.tasks : [],
  };
}

export async function decideInstructorApplication(id, decision, note = "", actor) {
  if (actor?.role !== "manager") {
    throw new Error("Only managers can approve instructor applications.");
  }

  if (!id || !["approve", "reject"].includes(decision)) {
    throw new Error("Invalid instructor application decision.");
  }

  if (decision === "reject" && note.trim().length < 3) {
    throw new Error("Please provide a rejection reason.");
  }

  return request(
    `/manager/instructor-applications/${encodeURIComponent(id)}/decision`,
    {
      method: "PATCH",
      body: JSON.stringify({ decision, note: note.trim() }),
    }
  );
}

export async function setInstructorStatus(id, status, actor) {
  if (actor?.role !== "manager") {
    throw new Error("Only managers can change instructor status.");
  }

  if (!["active", "rejected", "blocked"].includes(status)) {
    throw new Error("Invalid instructor status.");
  }

  if (status === "active" || status === "rejected") {
    const applications = await listInstructors(actor);
    const application = applications.find((item) => item.id === id || item.applicationId === id);
    if (application?.applicationId && application.applicationStatus === "pending") {
      const result = await decideInstructorApplication(
        application.applicationId,
        status === "active" ? "approve" : "reject",
        status === "rejected" ? "Application rejected by manager" : "",
        actor
      );
      return result.application ?? result;
    }
  }

  const result = await request(
    `/manager/instructors/${encodeURIComponent(id)}/status`,
    {
      method: "PATCH",
      body: JSON.stringify({
        status: status === "blocked" ? "deactivated" : "active",
        reason:
          status === "blocked"
            ? "Deactivated by manager"
            : "Reactivated by manager",
      }),
    }
  );

  return {
    id,
    status:
      result.account_status ??
      result.accountStatus ??
      (status === "blocked" ? "deactivated" : "active"),
  };
}

export async function getStatusHistory(actor) {
  if (actor?.role !== "manager") throw new Error("Only managers can view cross-domain status history.");
  if (!actor.preview) return [];
  await wait();
  return readMock().history;
}

export async function getMonthlyStatus(actor, month) {
  if (actor?.role !== "manager") throw new Error("Only managers can view monthly status.");
  if (!actor.preview) {
    const result = await request("/manager/domains");
    const rows = result.domains ?? result.items ?? [];
    const current = new Date().toISOString().slice(0, 7);
    return {
      months: [current],
      selected: month || current,
      domains: rows.map((row) => ({
        domain: row.name ?? row.domain,
        enrolled: Number(row.studentsSelected ?? row.students_selected ?? 0),
        rejected: Number(row.studentsRejected ?? row.students_rejected ?? 0),
        blocked: Number(row.studentsBlocked ?? row.students_blocked ?? 0),
      })),
    };
  }
  await wait();
  const data = readMock();
  const months = Array.from({ length: 4 }, (_, i) => {
    const date = new Date();
    date.setDate(1);
    date.setMonth(date.getMonth() - (3 - i));
    return date.toISOString().slice(0, 7);
  });
  const selected = month || months.at(-1);
  return {
    months,
    selected,
    domains: domains.map((domain) => {
      const counts = { enrolled: 0, rejected: 0, blocked: 0 };
      for (const student of data.students.filter((s) => s.domain === domain)) {
        const events = data.history
          .filter((h) => h.entityId === student.id && h.type === "student-status" && h.timestamp.slice(0, 7) <= selected)
          .sort((a, b) => a.timestamp.localeCompare(b.timestamp));
        const status = events.at(-1)?.to || student.status;
        if (counts[status] != null) counts[status]++;
      }
      return { domain, ...counts };
    }),
  };
}

export async function getMissedDeadlineFeed(actor, domain = "All") {
  if (actor?.role !== "manager") throw new Error("Only managers can view the cross-domain deadline feed.");
  if (!actor.preview) {
    const result = await request("/manager/missing-work?limit=100");
    const items = result.items ?? result.data?.items ?? [];
    return items
      .map((item) => ({
        ...item,
        id: item.id ?? `${item.taskId ?? item.task_id}-${item.studentId ?? item.student_id}`,
        studentId: item.studentId ?? item.student_id,
        studentName: item.studentName ?? item.student_name ?? "Student",
        title: item.title ?? item.taskTitle ?? item.task_title ?? "Task",
        deadline: item.deadline,
        domain: item.domainName ?? item.domain ?? "",
      }))
      .filter((item) => domain === "All" || item.domain === domain);
  }
  await wait();
  return readMock().tasks
    .filter((task) => task.status !== "submitted" && task.deadline < new Date().toISOString().slice(0, 10) && (domain === "All" || task.domain === domain))
    .map((task) => ({ ...task, studentName: task.studentName || readMock().students.find((s) => s.id === task.studentId)?.name || "Student" }))
    .sort((a, b) => a.deadline.localeCompare(b.deadline));
}
export async function getInstructorDashboard(actor) {
  if (actor?.role !== "instructor") {
    throw new Error("Only instructors can view their dashboard.");
  }
  return request("/instructor/dashboard");
}

export async function getStudentDetails(id, actor) {
  if (actor?.role !== "instructor") {
    throw new Error("Only instructors can view student details.");
  }
  if (actor.preview) {
    await wait();
    const data = readMock();
    const student = data.students.find((item) => item.id === id && item.domain === actor.domain);
    if (!student) throw new Error("Student not found.");
    return {
      ...student,
      tasks: data.tasks.filter((task) => task.studentId === id),
      updates: data.updates.filter((update) => update.studentId === id),
      leaves: data.leaves.filter((leave) => leave.studentId === id),
    };
  }
  const result = await request(`/instructor/students/${encodeURIComponent(id)}`);
  const student = result.student ?? result;
  const savedLeaves = Array.isArray(student.leaves) ? student.leaves.map(normalizeLeave) : [];
  return {
    ...student,
    id: student.id ?? student.studentId ?? student.student_id,
    name: student.name ?? student.fullName ?? student.full_name ?? "",
    email: student.email ?? "",
    domain: student.domain ?? student.domainName ?? student.domain_name ?? "",
    status:
      student.status === "selected"
        ? student.accessStatus === "blocked" || student.access_status === "blocked"
          ? "blocked"
          : "enrolled"
        : student.status,
    tasks: Array.isArray(student.tasks) ? student.tasks : [],
    updates: Array.isArray(student.updates) ? student.updates : [],
    leaves: savedLeaves,
  };
}

export async function listDomainTasks(actor) {
  if (actor?.role !== "instructor") {
    throw new Error("Only instructors can view their assigned tasks.");
  }
  if (actor.preview) {
    await wait();
    return readMock().tasks
      .filter((task) => task.domain === actor.domain)
      .map((task) => ({
        ...task,
        studentCount: 1,
        submissionCount: task.status === "submitted" ? 1 : 0,
      }));
  }
  const tasks = await requestAllPages("/tasks");
  return tasks.map((task) => ({
    ...task,
    domain: task.domainName ?? "",
    studentCount: Number(task.studentsExpected || 0),
    submissionCount: Number(task.studentsSubmitted || 0),
  }));
}

export async function getInstructorReport(actor) {
  if (actor?.role !== "instructor") {
    throw new Error("Only instructors can view their student report.");
  }
  if (!actor.preview) {
    const result = await request("/reports/monthly?limit=100");
    const rows = result.items ?? result.data?.items ?? [];
    return rows.map((item) => ({
      id: item.studentId ?? item.student_id,
      name: item.studentName ?? item.student_name ?? "",
      email: item.email ?? "",
      domain: item.domain?.name ?? item.domainName ?? "",
      status: "enrolled",
      tasksTotal: Number(item.tasks?.assigned ?? 0),
      tasksSubmitted: Number(item.tasks?.submitted ?? 0),
      nextDeadline: item.nextDeadline ?? "—",
      lastUpdate: item.lastUpdate ?? "—",
      missedDeadlines: Number(item.tasks?.missing ?? 0),
      leaveDays: Number(item.leaveDays ?? 0),
      tasks: [],
    }));
  }
  await wait();
  const data = readMock();
  const students = data.students.filter((student) => student.domain === actor.domain);
  return students.map((student) => {
    const tasks = data.tasks.filter((task) => task.studentId === student.id);
    const updates = data.updates.filter((update) => update.studentId === student.id);
    const upcoming = tasks
      .filter((task) => task.status !== "submitted")
      .sort((a, b) => a.deadline.localeCompare(b.deadline))[0];
    return {
      ...student,
      tasksTotal: tasks.length,
      tasksSubmitted: tasks.filter((task) => task.status === "submitted").length,
      nextDeadline: upcoming?.deadline || "—",
      lastUpdate: updates.sort((a, b) => b.timestamp.localeCompare(a.timestamp))[0]?.date || "—",
      missedDeadlines: tasks.filter(
        (task) => task.status !== "submitted" && task.deadline < new Date().toISOString().slice(0, 10)
      ).length,
      leaveDays: data.leaves
        .filter((item) => item.studentId === student.id)
        .reduce(
          (total, item) =>
            total + Math.max(1, Math.ceil((new Date(item.to) - new Date(item.from)) / 86400000) + 1),
          0
        ),
      tasks,
    };
  });
}

export async function listInstructorSubmissions(taskId, actor) {
  if (actor?.role !== "instructor") {
    throw new Error("Only instructors can view submissions for their tasks.");
  }
  return requestAllPages(`/tasks/${encodeURIComponent(taskId)}/submissions`);
}

export async function createInstructorTask(task, actor) {
  if (actor?.role !== "instructor") {
    throw new Error("Only instructors can create assigned tasks.");
  }
  const result = await request("/tasks", {
    method: "POST",
    body: JSON.stringify({
      title: task.title,
      description: task.description,
      instructions: task.instructions || undefined,
      deadline: task.deadline,
      maxMarks: task.maxMarks,
      ...(task.domainId ? { domainId: task.domainId } : {}),
    }),
  });
  return result.task;
}

export async function reviewTaskSubmission(submissionId, feedback, actor) {
  if (actor?.role !== "instructor") {
    throw new Error("Only instructors can review task submissions.");
  }
  const result = await request(
    `/tasks/submissions/${encodeURIComponent(submissionId)}/feedback`,
    {
      method: "PUT",
      body: JSON.stringify(feedback),
    }
  );
  return result.feedback;
}

export async function updateInstructorTaskDeadline(taskId, deadline, actor) {
  if (actor?.role !== "instructor") throw new Error("Only instructors can change task deadlines.");
  const result = await request(`/instructor/student-project-tasks/${encodeURIComponent(taskId)}/deadline`, {
    method: "PATCH", body: JSON.stringify({ deadline }),
  });
  return result.task;
}

export async function listInstructorProjectTasks(actor) {
  if (actor?.role !== "instructor") throw new Error("Only instructors can view assigned student tasks.");
  if (actor.preview) {
    await wait();
    const data = readMock();
    const students = new Map(data.students.map((student) => [student.id, student]));
    const updates = previewInstructorUpdates(actor, data);
    return data.tasks.filter((task) => students.get(task.studentId)?.domain === actor.domain && students.get(task.studentId)?.status === "enrolled")
      .map((task) => {
        const taskUpdates = updates.filter((update) => update.taskId === task.id);
        return {
          ...task,
          studentName: students.get(task.studentId)?.name,
          approvedProgress: Number(task.progress || 0),
          pendingUpdatesCount: taskUpdates.filter((update) => update.status === "pending").length,
          rejectedUpdatesCount: taskUpdates.filter((update) => update.status === "rejected").length,
          approvedUpdatesCount: taskUpdates.filter((update) => update.status === "approved").length,
          latestPendingClaim: taskUpdates.find((update) => update.status === "pending" && update.claimedProgress != null)?.claimedProgress ?? null,
          updates: taskUpdates,
        };
      });
  }
  const result = await request("/instructor/student-project-tasks");
  return result.tasks ?? [];
}

export async function listInstructorLeaveRequests(actor, filters = {}) {
  if (actor?.role !== "instructor") {
    throw new Error("Only instructors can view student leave requests.");
  }
  if (actor.preview) {
    await wait();
    const data = readMock();
    const studentsById = new Map(data.students.map((s) => [s.id, s]));
    const statusFilter = filters.status && filters.status !== "all" ? filters.status : null;
    const q = filters.search?.trim().toLowerCase() || "";
    return data.leaves
      .map((leave) => {
        const student = studentsById.get(leave.studentId);
        return normalizeLeave({
          ...leave,
          studentName: student?.name ?? leave.studentName ?? "Student",
          studentEmail: student?.email ?? leave.studentEmail ?? "",
          domain: student?.domain ?? leave.domain ?? actor.domain,
        });
      })
      .filter((leave) => {
        if (leave.domain && actor.domain && leave.domain !== actor.domain) return false;
        if (statusFilter && leave.status !== statusFilter) return false;
        if (q && !`${leave.studentName} ${leave.studentEmail} ${leave.reason}`.toLowerCase().includes(q)) return false;
        return true;
      });
  }
  const params = new URLSearchParams();
  if (filters.status && filters.status !== "all") params.set("status", filters.status);
  if (filters.search?.trim()) params.set("search", filters.search.trim());
  const qs = params.toString();
  const items = await requestAllPages(qs ? `/instructor/leave-requests?${qs}` : "/instructor/leave-requests");
  return items.map(normalizeLeave);
}

export async function decideLeaveRequest(leaveId, decision, actor) {
  if (actor?.role !== "instructor") {
    throw new Error("Only instructors can decide student leave requests.");
  }
  const normalizedDecision = decision === "approved" || decision === "approve" ? "approve" : "reject";
  if (actor.preview) {
    await wait();
    const data = readMock();
    const nextStatus = normalizedDecision === "approve" ? "approved" : "rejected";
    let updatedLeave = null;
    data.leaves = data.leaves.map((item) => {
      if (item.id !== leaveId) return item;
      updatedLeave = { ...item, status: nextStatus, reviewedAt: new Date().toISOString() };
      return updatedLeave;
    });
    if (!updatedLeave) throw new Error("Leave request not found.");
    const student = data.students.find((s) => s.id === updatedLeave.studentId);
    data.notifications.unshift({
      id: crypto.randomUUID(),
      kind: "student-leave-decision",
      title: nextStatus === "approved" ? "Leave request approved" : "Leave request rejected",
      body: `Your leave request from ${updatedLeave.from} to ${updatedLeave.to} was ${nextStatus}.`,
      createdAt: new Date().toISOString(),
      read: false,
      studentId: updatedLeave.studentId,
      domain: updatedLeave.domain || student?.domain || actor.domain,
    });
    writeMock(data);
    return normalizeLeave({
      ...updatedLeave,
      studentName: student?.name ?? "",
      studentEmail: student?.email ?? "",
      domain: updatedLeave.domain || student?.domain || actor.domain,
    });
  }
  const result = await request(`/instructor/leave-requests/${encodeURIComponent(leaveId)}/decision`, {
    method: "PATCH",
    body: JSON.stringify({ decision: normalizedDecision }),
  });
  return normalizeLeave(result.leave ?? result);
}

export function getSubmissionFileUrl(submissionId) {
  return `${API_BASE}/tasks/submissions/${encodeURIComponent(submissionId)}/file`;
}

export async function listInstructorDailyUpdates(actor, filters = {}) {
  if (actor?.role !== "instructor") {
    throw new Error("Only instructors can review student daily updates.");
  }
  if (actor.preview) {
    await wait();
    const data = readMock();
    const rows = previewInstructorUpdates(actor, data);
    const q = filters.search?.trim().toLowerCase() || "";
    const updates = rows.filter((item) =>
      (!filters.status || filters.status === "all" || item.status === filters.status) &&
      (!filters.studentId || filters.studentId === "all" || item.studentId === filters.studentId) &&
      (!filters.taskId || filters.taskId === "all" || item.taskId === filters.taskId) &&
      (!filters.fromDate || item.date >= filters.fromDate) &&
      (!filters.toDate || item.date <= filters.toDate) &&
      (!q || `${item.studentName} ${item.taskTitle} ${item.work}`.toLowerCase().includes(q))
    );
    return {
      updates,
      counts: Object.fromEntries(["pending", "approved", "rejected", "revision_requested"].map((status) => [status, rows.filter((item) => item.status === status).length])),
    };
  }
  const params = new URLSearchParams();
  if (filters.status && filters.status !== "all") params.set("status", filters.status);
  if (filters.studentId && filters.studentId !== "all") params.set("studentId", filters.studentId);
  if (filters.taskId && filters.taskId !== "all") params.set("taskId", filters.taskId);
  if (filters.fromDate) params.set("fromDate", filters.fromDate);
  if (filters.toDate) params.set("toDate", filters.toDate);
  if (filters.search?.trim()) params.set("search", filters.search.trim());
  const qs = params.toString();
  return request(qs ? `/instructor/daily-updates?${qs}` : "/instructor/daily-updates");
}

export async function reviewDailyUpdate(updateId, payload, actor) {
  if (actor?.role !== "instructor") {
    throw new Error("Only instructors can verify student progress.");
  }
  if (actor.preview) {
    await wait();
    const data = readMock();
    const found = findPreviewUpdate(data, updateId);
    if (!found) throw new Error("Daily update not found in the preview data.");
    if ((found.update.status || "pending") !== "pending") throw new Error("This daily update has already been reviewed.");
    const previousProgress = Number(found.task.progress || 0);
    const claimedProgress = found.update.claimedProgress ?? found.update.progress ?? null;
    const decision = payload.decision;
    const newProgress = decision === "approve" ? Number(payload.approvedProgress) : previousProgress;
    if (decision === "approve" && (!Number.isInteger(newProgress) || newProgress < previousProgress || newProgress > 100)) {
      throw new Error(`Verified progress must be between ${previousProgress}% and 100%.`);
    }
    if (decision !== "approve" && String(payload.feedback || "").trim().length < 5) throw new Error("Add at least 5 characters of feedback.");
    const status = decision === "approve" ? "approved" : decision === "reject" ? "rejected" : "revision_requested";
    Object.assign(found.update, {
      status,
      claimedProgress,
      previousApprovedProgress: previousProgress,
      approvedProgress: decision === "approve" ? newProgress : null,
      progress: decision === "approve" ? newProgress : null,
      instructorFeedback: payload.feedback || null,
      reviewedBy: actor.id,
      reviewerName: actor.name,
      reviewedAt: new Date().toISOString(),
    });
    if (decision === "approve") found.task.progress = newProgress;
    found.task.progressHistory = [...(found.task.progressHistory || []), {
      id: crypto.randomUUID(), taskId: found.task.id, updateId: found.update.id, actorId: actor.id,
      actorName: actor.name, actorRole: "instructor", action: decision === "request_revision" ? "revision_requested" : status,
      previousProgress, claimedProgress,
      newProgress, comment: payload.feedback || null, createdAt: new Date().toISOString(),
    }];
    writeMock(data);
    return { ...found.update, id: updateId, taskId: found.task.id, taskApprovedProgress: Number(found.task.progress || 0) };
  }
  return request(`/instructor/daily-updates/${encodeURIComponent(updateId)}/review`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function correctTaskProgress(taskId, payload, actor) {
  if (actor?.role !== "instructor") {
    throw new Error("Only instructors can apply progress corrections.");
  }
  if (actor.preview) {
    await wait();
    const data = readMock();
    const task = data.tasks.find((item) => item.id === taskId);
    const student = data.students.find((item) => item.id === task?.studentId);
    if (!task || student?.domain !== actor.domain) throw new Error("Task is not assigned to this instructor.");
    if (!Number.isInteger(Number(payload.newProgress)) || Number(payload.newProgress) < 0 || Number(payload.newProgress) > 100 || String(payload.reason || "").trim().length < 10) {
      throw new Error("Enter progress from 0 to 100 and a reason of at least 10 characters.");
    }
    const previousProgress = Number(task.progress || 0);
    task.progress = Number(payload.newProgress);
    task.progressHistory = [...(task.progressHistory || []), {
      id: crypto.randomUUID(), taskId, actorId: actor.id, actorName: actor.name, actorRole: "instructor",
      action: "corrected", previousProgress, claimedProgress: null, newProgress: task.progress,
      comment: payload.reason, createdAt: new Date().toISOString(),
    }];
    writeMock(data);
    return task;
  }
  return request(`/instructor/student-project-tasks/${encodeURIComponent(taskId)}/progress-correction`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function getManagerVerifiedProgress(actor, filters = {}) {
  if (actor?.role !== "manager") {
    throw new Error("Only managers can view verified student progress.");
  }
  if (actor.preview) {
    await wait();
    const data = readMock();
    const students = new Map(data.students.map((student) => [student.id, student]));
    const updates = data.tasks.flatMap((task) => previewInstructorUpdates({ ...actor, domain: students.get(task.studentId)?.domain }, data).filter((item) => item.taskId === task.id));
    const q = filters.search?.trim().toLowerCase() || "";
    const tasks = data.tasks.filter((task) => {
      const student = students.get(task.studentId);
      return student?.status === "enrolled" && (!filters.domain || filters.domain === "All domains" || student.domain === filters.domain) &&
        (!q || `${student.name} ${task.title}`.toLowerCase().includes(q));
    }).map((task) => {
      const student = students.get(task.studentId);
      const taskUpdates = updates.filter((update) => update.taskId === task.id);
      return {
        ...task, studentId: task.studentId, studentName: student.name, studentEmail: student.email, domain: student.domain,
        instructorName: MOCK_INSTRUCTORS.find((instructor) => instructor.domain === student.domain)?.name || "Unassigned",
        approvedProgress: Number(task.progress || 0),
        latestPendingClaim: taskUpdates.find((item) => item.status === "pending" && item.claimedProgress != null)?.claimedProgress ?? null,
        approvedUpdatesCount: taskUpdates.filter((item) => item.status === "approved").length,
        pendingUpdatesCount: taskUpdates.filter((item) => item.status === "pending").length,
        rejectedUpdatesCount: taskUpdates.filter((item) => item.status === "rejected").length,
        revisionUpdatesCount: taskUpdates.filter((item) => item.status === "revision_requested").length,
        updates: taskUpdates, progressHistory: task.progressHistory || [],
      };
    });
    const count = (status) => updates.filter((item) => item.status === status).length;
    return {
      summary: { totalTasks: tasks.length, completedTasks: tasks.filter((task) => task.approvedProgress >= 100).length,
        avgApprovedProgress: tasks.length ? Math.round(tasks.reduce((sum, task) => sum + task.approvedProgress, 0) / tasks.length) : 0,
        approvedUpdates: count("approved"), pendingUpdates: count("pending"), rejectedUpdates: count("rejected"), revisionUpdates: count("revision_requested") },
      tasks,
    };
  }
  const params = new URLSearchParams();
  if (filters.domain && filters.domain !== "All domains") params.set("domain", filters.domain);
  if (filters.search?.trim()) params.set("search", filters.search.trim());
  const qs = params.toString();
  return request(qs ? `/manager/progress?${qs}` : "/manager/progress");
}
export async function getManagerInstructorReports(actor) { await wait();if(actor?.role!=="manager")throw new Error("Only managers can view instructor reports.");const data=readMock();return data.instructors.map((instructor)=>{const students=data.students.filter((s)=>s.domain===instructor.domain);const ids=new Set(students.map((s)=>s.id));const tasks=data.tasks.filter((t)=>ids.has(t.studentId));const submitted=tasks.filter((t)=>t.status==="submitted");const terminal=students.filter((s)=>["enrolled","rejected","blocked"].includes(s.status));const changes=data.history.filter((h)=>h.domain===instructor.domain&&h.type==="student-status"&&h.from==="pending");const avgResponse=changes.length?Math.round(changes.reduce((total,h)=>{const request=data.history.find((r)=>r.entityId===h.entityId&&r.to==="pending");return total+(request?new Date(h.timestamp)-new Date(request.timestamp):0);},0)/changes.length/3600000):0;return {...instructor,studentsCount:students.length,enrollmentRate:terminal.length?Math.round(students.filter((s)=>s.status==="enrolled").length/terminal.length*100):0,onTimeRate:submitted.length?Math.round(submitted.filter((t)=>t.submittedAt?.slice(0,10)<=t.deadline).length/submitted.length*100):0,avgResponseHours:avgResponse};}); }
export async function getInstructorStudents(instructorId, actor) {
  if (actor?.role !== "manager") {
    throw new Error("Only managers can view instructor performance.");
  }
  if (actor.preview) {
    await wait();
    const data = readMock();
    const instructor = data.instructors.find((item) => item.id === instructorId);
    if (!instructor) throw new Error("Instructor not found.");
    const students = data.students.filter((student) => student.domain === instructor.domain && ["enrolled", "blocked"].includes(student.status));
    return {
      instructor,
      students: students.map((student) => {
        const tasks = student.status === "blocked" ? [] : data.tasks.filter((task) => task.studentId === student.id);
        const submitted = tasks.filter((task) => task.status === "submitted");
        return {
          ...student,
          tasksTotal: tasks.length,
          tasksCompleted: submitted.length,
          tasks,
          deadlineCompliance: submitted.length
            ? Math.round(submitted.filter((task) => task.submittedAt?.slice(0, 10) <= task.deadline).length / submitted.length * 100)
            : 0,
        };
      }),
      history: data.history.filter((item) => item.domain === instructor.domain && item.type === "student-status"),
    };
  }
  const items = await requestAllPages(`/manager/instructors/${encodeURIComponent(instructorId)}/students`);
  return {
    students: items.map((student) => ({
      ...student,
      id: student.id ?? student.studentId ?? student.student_id,
      name: student.name ?? student.fullName ?? student.full_name,
      email: student.email,
      accessStatus: student.accessStatus ?? student.access_status,
      tasksTotal: student.accessStatus === "blocked" || student.access_status === "blocked" ? 0 : Number(student.tasksTotal ?? student.tasks_total ?? 0),
      tasksCompleted: student.accessStatus === "blocked" || student.access_status === "blocked" ? 0 : Number(student.tasksCompleted ?? student.tasks_completed ?? 0),
      tasksInProgress: student.accessStatus === "blocked" || student.access_status === "blocked" ? 0 : Number(student.tasksInProgress ?? student.tasks_in_progress ?? 0),
      tasksOverdue: student.accessStatus === "blocked" || student.access_status === "blocked" ? 0 : Number(student.tasksOverdue ?? student.tasks_overdue ?? 0),
      tasksTodo: student.accessStatus === "blocked" || student.access_status === "blocked" ? 0 : Number(student.tasksTodo ?? student.tasks_todo ?? 0),
      status: student.accessStatus === "blocked" || student.access_status === "blocked"
        ? "blocked"
        : student.status === "selected"
          ? "enrolled"
          : student.status,
    })),
    history: [],
  };
}

export async function getInstructorPendingStudents(instructorId, actor) {
  if (actor?.role !== "manager") {
    throw new Error("Only managers can view instructor-domain requests.");
  }
  if (actor.preview) {
    await wait();
    const data = readMock();
    const instructor = data.instructors.find((item) => item.id === instructorId);
    if (!instructor) throw new Error("Instructor not found.");
    return data.students
      .filter((student) => student.domain === instructor.domain && student.status === "pending")
      .map((student) => ({
        ...student,
        applicationId: student.applicationId ?? student.id,
        status: "pending",
      }));
  }
  const items = await requestAllPages(
    `/manager/instructors/${encodeURIComponent(instructorId)}/pending-students`
  );
  return items.map((student) => ({
    ...student,
    id: student.studentId ?? student.student_id,
    applicationId: student.applicationId ?? student.application_id,
    name: student.fullName ?? student.full_name ?? "",
    email: student.email ?? "",
    domain: student.domainName ?? student.domain_name ?? "",
    requestedAt: student.appliedAt ?? student.applied_at,
    status: student.status ?? "pending",
  }));
}

export async function runChecks(actor) {
  if (!actor?.preview) return [];
  await wait(); const data=readMock(); const now=new Date(); const day=now.toISOString().slice(0,10); const target=actor?.role==="instructor"?data.students.filter((s)=>s.domain===actor.domain):data.students;
  for(const task of data.tasks){const inScope=!actor||actor.role==="manager"||(actor.role==="instructor"&&task.domain===actor.domain)||(actor.role==="student"&&task.studentId===actor.id);if(inScope&&task.status!=="submitted"&&task.deadline<day){const id=`missed-${task.id}`;if(!data.notifications.some((n)=>n.id===id))data.notifications.push({id,kind:"missed-deadline",studentId:task.studentId,domain:task.domain,title:"Student missed a deadline",body:`${task.studentName||data.students.find((s)=>s.id===task.studentId)?.name||"Student"}: ${task.title}`,createdAt:new Date().toISOString(),read:false,taskId:task.id});}else if(actor?.role==="student"&&task.studentId===actor.id&&task.status!=="submitted"&&task.deadline>=day&&task.deadline<=new Date(Date.now()+2*86400000).toISOString().slice(0,10)){const id=`due-${task.id}`;if(!data.notifications.some((n)=>n.id===id))data.notifications.push({id,kind:"due-soon",studentId:task.studentId,domain:task.domain,title:"Task due soon",body:`${task.title} is due ${task.deadline}`,createdAt:new Date().toISOString(),read:false,taskId:task.id});}}
  if(actor?.role==="instructor"&&WORKING_DAYS.includes(now.getDay()))for(const student of target.filter((s)=>s.status==="enrolled")){const updated=data.updates.some((u)=>u.studentId===student.id&&u.date===day);const excused=data.leaves.some((l)=>l.studentId===student.id&&l.from<=day&&l.to>=day);const id=`absent-${student.id}-${day}`;if(!updated&&!excused&&!data.notifications.some((n)=>n.id===id))data.notifications.push({id,kind:"absence",studentId:student.id,domain:student.domain,title:"No daily update or leave",body:`${student.name} has no update recorded today.`,createdAt:new Date().toISOString(),read:false});}
  if(actor?.role==="manager")for(const student of data.students.filter((s)=>s.status==="pending"&&Date.now()-new Date(s.requestedAt).getTime()>14*86400000)){const id=`waiting-${student.id}`;if(!data.notifications.some((n)=>n.id===id))data.notifications.push({id,kind:"request-waiting",studentId:student.id,domain:student.domain,instructorId:data.instructors.find((i)=>i.domain===student.domain)?.id,title:"Student request waiting",body:`${student.name}'s request in ${student.domain} has been pending for over two weeks.`,createdAt:new Date().toISOString(),read:false});}
  writeMock(data);return data.notifications;
}


// ============================================================
// CHAT — MOCK data layer (all MOCK, stored in localStorage)
// ============================================================
// Rules enforced in the data layer (not just UI):
// - Only instructor↔student of the SAME domain.
// - Instructors can only message ENROLLED students.
// - Students can only message ACTIVE instructors of their domain.
// - Pending / rejected / blocked participants cannot send or receive.
// - Managers cannot access chat (CHAT_MANAGER_CAN_READ = false).

const CHAT_KEY = "synapse.chat.mock.v1";
const chatWait = () => new Promise((r) => setTimeout(r, 80));

// ── Seed conversations ──────────────────────────────────────
const SEED_THREADS = (() => {
  const now = Date.now();
  const d = (ms) => new Date(now - ms).toISOString();
  return [
    // Thread 1 – "Web Development" instructor ↔ Learner 06 (enrolled)
    // This is an absence-inquiry thread.
    {
      id: "thread-wd-01",
      instructorId: "mock-instructor-1",
      studentId: "mock-student-06",
      domain: "Web Development",
      messages: [
        {
          id: "msg-wd-01-a",
          fromId: "mock-instructor-1",
          toId: "mock-student-02",
          text: "I noticed no update from you on " + new Date(now - 86400000).toISOString().slice(0, 10) + ". Is everything okay? Please share a reason or request leave.",
          kind: "absence",
          timestamp: d(86400000 * 1.5),
          seenAt: d(86400000 * 1.2),
        },
        // Student has NOT replied yet — intentionally left open
      ],
      unreadForStudent: 1,
      unreadForInstructor: 0,
    },
    // Thread 2 – "Game Development" instructor ↔ Learner 06 (enrolled)
    {
      id: "thread-gd-01",
      instructorId: "mock-instructor-2",
      studentId: "mock-student-06",
      domain: "Game Development",
      messages: [
        {
          id: "msg-gd-01-a",
          fromId: "mock-instructor-2",
          toId: "mock-student-06",
          text: "Hi! How is the Game Dev project going? Need any clarification on the requirements?",
          kind: "normal",
          timestamp: d(86400000 * 3),
          seenAt: d(86400000 * 2.8),
        },
        {
          id: "msg-gd-01-b",
          fromId: "mock-student-06",
          toId: "mock-instructor-2",
          text: "Going well! I am stuck on the collision detection part though. Could you point me to some resources?",
          kind: "normal",
          timestamp: d(86400000 * 2.7),
          seenAt: d(86400000 * 2.5),
        },
        {
          id: "msg-gd-01-c",
          fromId: "mock-instructor-2",
          toId: "mock-student-06",
          text: "Sure — check the Unity docs on Physics.OverlapSphere. Happy to do a quick call too if that helps.",
          kind: "normal",
          timestamp: d(86400000 * 2.4),
          seenAt: null,
        },
      ],
      unreadForStudent: 1,
      unreadForInstructor: 0,
    },
    // Thread 3 – "AI Agents" instructor ↔ Learner 10 (enrolled) — unread for instructor
    {
      id: "thread-ai-01",
      instructorId: "mock-instructor-3",
      studentId: "mock-student-10",
      domain: "AI Agents",
      messages: [
        {
          id: "msg-ai-01-a",
          fromId: "mock-student-10",
          toId: "mock-instructor-3",
          text: "Hello! I missed yesterday's daily update because I was unwell. Should I submit a leave request?",
          kind: "normal",
          timestamp: d(3600000 * 5),
          seenAt: null,
        },
      ],
      unreadForStudent: 0,
      unreadForInstructor: 1,
    },
    // Thread 4 – "Artificial Intelligence" instructor ↔ Learner 14 (enrolled)
    {
      id: "thread-artai-01",
      instructorId: "mock-instructor-4",
      studentId: "mock-student-14",
      domain: "Artificial Intelligence",
      messages: [
        {
          id: "msg-artai-01-a",
          fromId: "mock-instructor-4",
          toId: "mock-student-14",
          text: "Your last submission was excellent! Keep it up. The deadline for the next milestone is coming up next week.",
          kind: "normal",
          timestamp: d(86400000 * 5),
          seenAt: d(86400000 * 4.8),
        },
        {
          id: "msg-artai-01-b",
          fromId: "mock-student-14",
          toId: "mock-instructor-4",
          text: "Thank you! I already started working on it. Will submit well before the deadline.",
          kind: "normal",
          timestamp: d(86400000 * 4.6),
          seenAt: d(86400000 * 4.4),
        },
      ],
      unreadForStudent: 0,
      unreadForInstructor: 0,
    },
  ];
})();

function readChat() {
  try {
    const raw = localStorage.getItem(CHAT_KEY);
    if (!raw) { writeChat(SEED_THREADS); return structuredClone(SEED_THREADS); }
    const saved = JSON.parse(raw);
    // Merge: keep seed threads, append any new ones
    const seedIds = new Set(SEED_THREADS.map((t) => t.id));
    return [
      ...SEED_THREADS.map((seed) => {
        const found = saved.find((t) => t.id === seed.id);
        if (!found) return seed;
        // merge messages: seed messages + any new user messages
        const seedMsgIds = new Set(seed.messages.map((m) => m.id));
        return {
          ...seed,
          messages: [
            ...seed.messages,
            ...(found.messages || []).filter((m) =>
              !seedMsgIds.has(m.id) &&
              ((m.fromId === seed.instructorId && m.toId === seed.studentId) ||
                (m.fromId === seed.studentId && m.toId === seed.instructorId))
            ),
          ],
          unreadForStudent: found.unreadForStudent ?? seed.unreadForStudent,
          unreadForInstructor: found.unreadForInstructor ?? seed.unreadForInstructor,
        };
      }),
      ...(saved.filter((t) => !seedIds.has(t.id))),
    ];
  } catch { return structuredClone(SEED_THREADS); }
}
function writeChat(threads) { localStorage.setItem(CHAT_KEY, JSON.stringify(threads)); }

/** Validate that `actor` can chat with `otherUserId` and return {thread,other,instructor,student} */
function resolveThread(chatData, actor, otherUserId) {
  if (!actor) throw new Error("You must be signed in to use chat.");
  if (actor.role === "manager") throw new Error("Managers do not have access to the chat.");
  if (actor.status === "blocked" || actor.status === "pending" || actor.status === "rejected") {
    throw new Error("Your account does not have permission to send messages.");
  }

  const mockData = readMock();

  let instructorId, studentId, domain;
  if (actor.role === "instructor") {
    instructorId = actor.id;
    studentId = otherUserId;
    domain = actor.domain;
  } else {
    // student
    instructorId = otherUserId;
    studentId = actor.id;
    const instructor = mockData.instructors.find((i) => i.id === otherUserId);
    if (!instructor) throw new Error("Instructor not found.");
    domain = instructor.domain;
  }

  // Domain check
  const instructor = mockData.instructors.find((i) => i.id === instructorId);
  const student = mockData.students.find((s) => s.id === studentId);

  if (!instructor) throw new Error("Instructor not found.");
  if (!student) throw new Error("Student not found.");

  if (instructor.domain !== student.domain) {
    throw new Error("You can only message someone in your own domain.");
  }
  if (actor.role === "instructor" && actor.domain !== instructor.domain) {
    throw new Error("You can only message students in your domain.");
  }
  if (actor.role === "student" && actor.domain && actor.domain !== instructor.domain) {
    throw new Error("You can only message the instructor of your domain.");
  }

  // Status checks
  if (instructor.status !== "active") {
    throw new Error("The instructor account is not currently active.");
  }
  if (student.status !== "enrolled") {
    throw new Error("Only enrolled students can participate in chat.");
  }

  const thread = chatData.find(
    (t) => t.instructorId === instructorId && t.studentId === studentId
  );

  return { thread, instructor, student, instructorId, studentId, domain };
}

async function resolveManagerThread(chatData, actor, otherUserId) {
  const instructors = await listInstructors(actor);
  const instructor = instructors.find(
    (item) => item.id === otherUserId && item.status === "active"
  );
  if (!instructor) throw new Error("Only active instructors can be contacted.");
  const thread = chatData.find(
    (item) => item.managerId === actor.id && item.instructorId === otherUserId
  );
  return { thread, instructor, domain: instructor.domain };
}

/**
 * List all chat threads for the current user (instructor or student).
 * Returns threads sorted by latest message desc.
 */
export async function listThreads(actor) {
  await chatWait();
  if (!actor) throw new Error("Not signed in.");
  if (!actor.preview) {
    const result = await request("/messages");
    const threads = result.threads ?? result.items ?? [];
    return threads.map((thread) => ({
      ...thread,
      threadId: thread.threadId ?? thread.otherId,
      lastMessage: thread.lastMessage
        ? {
            ...thread.lastMessage,
            timestamp: thread.lastMessage.timestamp ?? thread.lastMessage.createdAt,
          }
        : null,
    }));
  }

  const chatData = readChat();
  const mockData = readMock();

  if (actor.role === "manager") {
    const instructors = await listInstructors(actor);
    const active = new Map(
      instructors.filter((item) => item.status === "active").map((item) => [item.id, item])
    );
    return chatData
      .filter((thread) => thread.managerId === actor.id && active.has(thread.instructorId))
      .map((thread) => {
        const instructor = active.get(thread.instructorId);
        const last = thread.messages[thread.messages.length - 1] || null;
        return {
          threadId: thread.id,
          otherId: thread.instructorId,
          otherName: instructor.name,
          otherRole: "instructor",
          domain: instructor.domain,
          otherStatus: instructor.status,
          lastMessage: last
            ? { text: last.text, timestamp: last.timestamp, fromSelf: last.fromId === actor.id }
            : null,
          unreadCount: thread.unreadForManager || 0,
          riskFlags: null,
        };
      })
      .sort((a, b) => (b.lastMessage?.timestamp || "").localeCompare(a.lastMessage?.timestamp || ""));
  }

  const managerThreads = actor.role === "instructor"
    ? chatData
        .filter((thread) => thread.managerId && thread.instructorId === actor.id)
        .map((thread) => {
          const manager = mockData.manager;
          const last = thread.messages[thread.messages.length - 1] || null;
          return {
            threadId: thread.id,
            otherId: thread.managerId,
            otherName: manager?.name || "Manager",
            otherRole: "manager",
            domain: actor.domain,
            otherStatus: "active",
            lastMessage: last
              ? { text: last.text, timestamp: last.timestamp, fromSelf: last.fromId === actor.id }
              : null,
            unreadCount: thread.unreadForInstructor || 0,
            riskFlags: null,
          };
        })
    : [];

  const threads = chatData.filter((t) => {
    const instructor = mockData.instructors.find((item) => item.id === t.instructorId);
    const student = mockData.students.find((item) => item.id === t.studentId);
    if (!instructor || !student || instructor.domain !== student.domain) return false;
    if (instructor.status !== "active" || student.status !== "enrolled") return false;
    return actor.role === "instructor"
      ? t.instructorId === actor.id && instructor.domain === actor.domain
      : t.studentId === actor.id && student.domain === actor.domain;
  });

  return [...managerThreads, ...threads
    .map((t) => {
      const last = t.messages[t.messages.length - 1] || null;
      const unread = actor.role === "instructor" ? t.unreadForInstructor : t.unreadForStudent;
      const otherId = actor.role === "instructor" ? t.studentId : t.instructorId;
      const otherUser =
        actor.role === "instructor"
          ? mockData.students.find((s) => s.id === t.studentId)
          : mockData.instructors.find((i) => i.id === t.instructorId);
      const student = mockData.students.find((s) => s.id === t.studentId);
      // Risk flags for instructor view
      const studentTasks = mockData.tasks.filter((task) => task.studentId === t.studentId);
      const today = new Date().toISOString().slice(0, 10);
      const missedDeadlines = studentTasks.filter((task) => task.status !== "submitted" && task.deadline < today).length;
      const lastDailyUpdate = mockData.updates.filter((u) => u.studentId === t.studentId).sort((a, b) => b.date.localeCompare(a.date))[0];
      const isAbsentToday = !mockData.updates.some((u) => u.studentId === t.studentId && u.date === today) && !mockData.leaves.some((l) => l.studentId === t.studentId && l.from <= today && l.to >= today);

      return {
        threadId: t.id,
        otherId,
        otherName: otherUser?.name || "Unknown",
        otherRole: actor.role === "instructor" ? "student" : "instructor",
        domain: t.domain,
        otherStatus: otherUser?.status || "unknown",
        lastMessage: last ? { text: last.text, timestamp: last.timestamp, fromSelf: last.fromId === actor.id } : null,
        unreadCount: unread,
        // Risk flags (only relevant when actor is instructor)
        riskFlags: actor.role === "instructor" ? {
          missedDeadlines,
          lastDailyUpdate: lastDailyUpdate?.date || null,
          absentToday: isAbsentToday,
        } : null,
      };
    })
    .sort((a, b) => {
      const ta = a.lastMessage?.timestamp || "";
      const tb = b.lastMessage?.timestamp || "";
      return tb.localeCompare(ta);
    })]
}

/**
 * Get all messages between actor and otherUserId.
 * Also marks the thread as read for actor.
 */
export async function getMessages(actor, otherUserId) {
  await chatWait();
  if (!actor.preview) {
    const result = await request(`/messages/${encodeURIComponent(otherUserId)}`);
    return {
      messages: (result.messages ?? []).map((message) => ({
        id: message.id,
        fromId: message.senderId,
        toId: message.recipientId,
        text: message.body,
        kind: message.kind,
        timestamp: message.createdAt,
        seenAt: message.readAt,
      })),
      other: result.other,
    };
  }
  const chatData = readChat();
  if (actor.role === "manager") {
    const { thread } = await resolveManagerThread(chatData, actor, otherUserId);
    if (!thread) return { messages: [], student: null };
    const updated = chatData.map((item) =>
      item.id === thread.id
        ? {
            ...item,
            unreadForManager: 0,
            messages: item.messages.map((message) =>
              message.toId === actor.id && !message.seenAt
                ? { ...message, seenAt: new Date().toISOString() }
                : message
            ),
          }
        : item
    );
    writeChat(updated);
    return {
      messages: thread.messages.filter(
        (message) =>
          (message.fromId === actor.id && message.toId === otherUserId) ||
          (message.fromId === otherUserId && message.toId === actor.id)
      ),
      student: null,
    };
  }
  if (actor.role === "instructor" && otherUserId === readMock().manager?.id) {
    const thread = chatData.find(
      (item) => item.managerId === otherUserId && item.instructorId === actor.id
    );
    if (!thread) return { messages: [], student: null };
    const now = new Date().toISOString();
    writeChat(chatData.map((item) =>
      item.id === thread.id
        ? {
            ...item,
            unreadForInstructor: 0,
            messages: item.messages.map((message) =>
              message.toId === actor.id && !message.seenAt
                ? { ...message, seenAt: now }
                : message
            ),
          }
        : item
    ));
    return {
      messages: thread.messages.filter(
        (message) =>
          (message.fromId === actor.id && message.toId === otherUserId) ||
          (message.fromId === otherUserId && message.toId === actor.id)
      ),
      student: null,
    };
  }
  const { thread, student, riskFlags: _rf } = resolveThread(chatData, actor, otherUserId);

  if (!thread) return { messages: [], student };

  // Mark read
  const updated = chatData.map((t) => {
    if (t.id !== thread.id) return t;
    return {
      ...t,
      unreadForInstructor: actor.role === "instructor" ? 0 : t.unreadForInstructor,
      unreadForStudent: actor.role === "student" ? 0 : t.unreadForStudent,
      messages: t.messages.map((m) => {
        if (m.toId === actor.id && !m.seenAt) return { ...m, seenAt: new Date().toISOString() };
        return m;
      }),
    };
  });
  writeChat(updated);

  return {
    messages: thread.messages.filter((message) =>
      (message.fromId === actor.id && message.toId === otherUserId) ||
      (message.fromId === otherUserId && message.toId === actor.id)
    ),
    student,
  };
}

/**
 * Send a message from actor to toUserId.
 * `kind` is "normal" | "absence" (default "normal").
 */
export async function sendMessage(actor, toUserId, text, kind = "normal") {
  await chatWait();

  const trimmed = (text || "").trim();
  if (!trimmed) throw new Error("Message cannot be empty.");
  if (trimmed.length > 1000) throw new Error("Message must be 1000 characters or fewer.");
  if (!actor.preview) {
    const result = await request("/messages", {
      method: "POST",
      body: JSON.stringify({ recipientId: toUserId, body: trimmed, kind }),
    });
    const message = result.message ?? result;
    return {
      id: message.id,
      fromId: message.senderId,
      toId: message.recipientId,
      text: message.body,
      kind: message.kind,
      timestamp: message.createdAt,
      seenAt: message.readAt,
    };
  }

  const chatData = readChat();
  if (actor.role === "manager") {
    const { thread, instructor, domain } = await resolveManagerThread(chatData, actor, toUserId);
    const newMsg = {
      id: crypto.randomUUID(),
      fromId: actor.id,
      toId: toUserId,
      text: trimmed,
      kind,
      timestamp: new Date().toISOString(),
      seenAt: null,
    };
    const nextThread = thread
      ? {
          ...thread,
          messages: [...thread.messages, newMsg],
          unreadForManager: thread.unreadForManager || 0,
        }
      : {
          id: crypto.randomUUID(),
          managerId: actor.id,
          instructorId: toUserId,
          instructorName: instructor.name,
          domain,
          messages: [newMsg],
          unreadForManager: 0,
        };
    writeChat(thread ? chatData.map((item) => item.id === thread.id ? nextThread : item) : [...chatData, nextThread]);
    const mockData = readMock();
    const notifId = `chat-msg-${newMsg.id}`;
    if (!mockData.notifications.some((item) => item.id === notifId)) {
        mockData.notifications.push({
          id: notifId,
          kind: "message",
          domain,
          title: "New message from Manager",
          body: trimmed.length > 60 ? `${trimmed.slice(0, 57)}…` : trimmed,
          createdAt: newMsg.timestamp,
          read: false,
          chatFromId: actor.id,
          chatToId: toUserId,
        });
        writeMock(mockData);
    }
    return newMsg;
  }
  if (actor.role === "instructor" && toUserId === readMock().manager?.id) {
    const thread = chatData.find(
      (item) => item.managerId === toUserId && item.instructorId === actor.id
    );
    if (!thread) throw new Error("No manager conversation exists yet.");
    const newMsg = {
      id: crypto.randomUUID(),
      fromId: actor.id,
      toId: toUserId,
      text: trimmed,
      kind,
      timestamp: new Date().toISOString(),
      seenAt: null,
    };
    writeChat(chatData.map((item) =>
      item.id === thread.id
        ? {
            ...item,
            messages: [...item.messages, newMsg],
            unreadForManager: (item.unreadForManager || 0) + 1,
          }
        : item
    ));
    return newMsg;
  }
  const { thread, instructor, student, instructorId, studentId, domain } = resolveThread(chatData, actor, toUserId);

  const newMsg = {
    id: crypto.randomUUID(),
    fromId: actor.id,
    toId: toUserId,
    text: trimmed,
    kind,
    timestamp: new Date().toISOString(),
    seenAt: null,
  };

  let updatedThreads;
  if (thread) {
    updatedThreads = chatData.map((t) => {
      if (t.id !== thread.id) return t;
      return {
        ...t,
        messages: [...t.messages, newMsg],
        unreadForInstructor: actor.role === "student" ? t.unreadForInstructor + 1 : t.unreadForInstructor,
        unreadForStudent: actor.role === "instructor" ? t.unreadForStudent + 1 : t.unreadForStudent,
      };
    });
  } else {
    // Create new thread
    const newThread = {
      id: crypto.randomUUID(),
      instructorId,
      studentId,
      domain,
      messages: [newMsg],
      unreadForInstructor: actor.role === "student" ? 1 : 0,
      unreadForStudent: actor.role === "instructor" ? 1 : 0,
    };
    updatedThreads = [...chatData, newThread];
  }

  writeChat(updatedThreads);

  // Create a notification for the receiver
  const mockData = readMock();
  const senderName = actor.role === "instructor" ? instructor.name : student.name;
  const notifId = `chat-msg-${newMsg.id}`;
  if (!mockData.notifications.some((n) => n.id === notifId)) {
    mockData.notifications.push({
      id: notifId,
      kind: "message",
      studentId: studentId,
      recipientId: toUserId,
      domain,
      title: `New message from ${senderName}`,
      body: trimmed.length > 60 ? trimmed.slice(0, 57) + "…" : trimmed,
      createdAt: newMsg.timestamp,
      read: false,
      chatFromId: actor.id,
      chatToId: toUserId,
    });
    writeMock(mockData);
  }

  return newMsg;
}

/** Mark entire thread as read for actor */
export async function markThreadRead(actor, otherUserId) {
  await chatWait();
  const chatData = readChat();
  try {
    if (actor.role === "manager") {
      const { thread } = await resolveManagerThread(chatData, actor, otherUserId);
      if (!thread) return;
      writeChat(chatData.map((item) => item.id === thread.id ? { ...item, unreadForManager: 0 } : item));
      return;
    }
    const { thread } = resolveThread(chatData, actor, otherUserId);
    if (!thread) return;
    const updated = chatData.map((t) => {
      if (t.id !== thread.id) return t;
      return {
        ...t,
        unreadForInstructor: actor.role === "instructor" ? 0 : t.unreadForInstructor,
        unreadForStudent: actor.role === "student" ? 0 : t.unreadForStudent,
        messages: t.messages.map((m) => {
          if (m.toId === actor.id && !m.seenAt) return { ...m, seenAt: new Date().toISOString() };
          return m;
        }),
      };
    });
    writeChat(updated);
  } catch { /* silent — thread may not exist yet */ }
}

/** Total unread message count for actor */
export async function unreadMessageCount(actor) {
  await chatWait();
  if (!actor) return 0;
  if (!actor.preview) {
    const threads = await listThreads(actor);
    return threads.reduce((sum, thread) => sum + (thread.unreadCount || 0), 0);
  }
  const chatData = readChat();
  if (actor.role === "manager") {
    return chatData
      .filter((thread) => thread.managerId === actor.id)
      .reduce((sum, thread) => sum + (thread.unreadForManager || 0), 0);
  }
  return chatData
    .filter((t) => actor.role === "instructor"
      ? t.instructorId === actor.id
      : t.studentId === actor.id)
    .reduce((sum, t) => sum + (actor.role === "instructor" ? t.unreadForInstructor : t.unreadForStudent), 0);
}
