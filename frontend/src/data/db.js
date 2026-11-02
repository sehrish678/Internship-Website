
import { WORKING_DAYS } from "../config";

const API_BASE = (
  import.meta.env.VITE_API_URL || "http://localhost:5000/api"
).replace(/\/+$/, "");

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
    const message =
      result.message ||
      result.error ||
      result.errors?.[0]?.message ||
      "Request failed. Please try again.";

    const error = new Error(message);
    error.status = response.status;
    error.code = result.code || result.details?.code;
    error.details = result.errors || result.details?.errors || [];
    throw error;
  }

  return result.data ?? result;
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

    const mockData=readMock(); const dashboardAccount = mockData.students.find((student) => student.id === user.id || student.email.toLowerCase() === user.email?.toLowerCase());
    if (user.role === "student" && dashboardAccount?.status === "blocked") return { ok: false, status: "blocked", user: { ...user, status: "blocked" } };
    const dashboardInstructor=mockData.instructors.find((instructor)=>instructor.id===user.id||instructor.email.toLowerCase()===user.email?.toLowerCase());
    if(user.role==="instructor"&&dashboardInstructor?.status==="blocked")return {ok:false,status:"blocked",user:{...user,accountStatus:"blocked"}};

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
    const mockData=readMock();const dashboardAccount = mockData.students.find((student) => student.id === user.id || student.email.toLowerCase() === user.email?.toLowerCase());const dashboardInstructor=mockData.instructors.find((instructor)=>instructor.id===user.id||instructor.email.toLowerCase()===user.email?.toLowerCase());
    if ((user.role === "student" && dashboardAccount?.status === "blocked") || (user.role === "instructor" && dashboardInstructor?.status === "blocked")) return null;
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
const domains = ["Web Development", "Game Development", "AI Agents", "Artificial Intelligence", "Cyber Security"];
const MOCK_STUDENTS = Array.from({ length: 16 }, (_, index) => ({
  id: `mock-student-${String(index + 1).padStart(2, "0")}`,
  name: `Learner ${String(index + 1).padStart(2, "0")}`,
  email: `learner${String(index + 1).padStart(2, "0")}@example.test`,
  role: "student",
  domain: domains[index % domains.length],
  status: ["pending", "enrolled", "rejected", "blocked"][index % 4],
  requestedAt: new Date(Date.now() - (index + 1) * 86400000 * 3).toISOString(),
}));
const MOCK_INSTRUCTORS = domains.map((domain,index)=>({id:`mock-instructor-${index+1}`,name:`Instructor ${String(index+1).padStart(2,"0")}`,email:`instructor${index+1}@example.test`,role:"instructor",domain,status:"active",requestedAt:new Date(Date.now()-150*86400000).toISOString()}));
const SEED_HISTORY=MOCK_STUDENTS.flatMap((student,index)=>[
  {id:`history-${index}-4`,entityId:student.id,domain:student.domain,type:"student-status",who:"MOCK seed",from:null,to:"pending",timestamp:new Date(Date.now()-110*86400000).toISOString()},
  ...(["enrolled","rejected","blocked"].includes(student.status)?[{id:`history-${index}-3`,entityId:student.id,domain:student.domain,type:"student-status",who:"MOCK seed",from:"pending",to:student.status,timestamp:new Date(Date.now()-[88,58,28,4][index%4]*86400000).toISOString()}]:[]),
]);
const MOCK_DAILY_UPDATES=MOCK_STUDENTS.filter((s)=>s.status==="enrolled").map((student,index)=>({id:`mock-update-${index+1}`,studentId:student.id,domain:student.domain,taskId:`mock-task-${index+1}`,date:new Date(Date.now()-(index+1)*86400000).toISOString().slice(0,10),work:"MOCK: documented a small project milestone.",hours:1+index,timestamp:new Date(Date.now()-(index+1)*86400000).toISOString(),progress:25+index*10}));
const MOCK_LEAVES=MOCK_STUDENTS.filter((s)=>s.status==="enrolled").slice(0,2).map((student,index)=>({id:`mock-leave-${index+1}`,studentId:student.id,domain:student.domain,from:new Date(Date.now()-(22+index*5)*86400000).toISOString().slice(0,10),to:new Date(Date.now()-(21+index*5)*86400000).toISOString().slice(0,10),reason:"MOCK: scheduled personal appointment."}));
const initialMock = {
  tasks: MOCK_STUDENTS.filter((s) => s.status === "enrolled").map((student, index) => ({
    id: `mock-task-${index + 1}`, studentId: student.id, studentName: student.name, domain: student.domain,
    title: ["Prototype a small feature", "Document the project flow", "Build a first iteration"][index % 3],
    details: "MOCK project task for the dashboard preview.", deadline: new Date(Date.now() + (index % 4 - 1) * 86400000 * 2).toISOString().slice(0, 10),
    progress: index % 3 === 0 ? 0 : 35 + index * 8, status: index % 3 === 2 ? "submitted" : index % 3 ? "in progress" : "todo",
    submittedAt: index % 3 === 2 ? new Date().toISOString() : null,
    files: index % 3 === 2 ? [{ name: "project-notes.pdf", size: 86000, type: "application/pdf" }] : [],
    updates: MOCK_DAILY_UPDATES.filter((update)=>update.studentId===student.id), deadlineHistory: index%2===0?[{oldDate:new Date(Date.now()+(index+3)*86400000).toISOString().slice(0,10),newDate:new Date(Date.now()+(index+4)*86400000).toISOString().slice(0,10),timestamp:new Date(Date.now()-5*86400000).toISOString()}]:[],
  })),
  manager: { id:"mock-manager-01",name:"Manager 01",email:"manager@example.test",role:"manager" }, students: MOCK_STUDENTS, instructors: MOCK_INSTRUCTORS, updates: MOCK_DAILY_UPDATES, leaves: MOCK_LEAVES, notifications: MOCK_STUDENTS.filter((s) => s.status === "pending").map((s) => ({ id: `request-${s.id}`, kind: "request", studentId: s.id, domain: s.domain, title: "New student request", body: `${s.name} requested to join ${s.domain}`, createdAt: s.requestedAt, read: false })), history: SEED_HISTORY,
};
function readMock() {
  try { const raw = localStorage.getItem(MOCK_KEY); if (!raw) { writeMock(initialMock); return structuredClone(initialMock); } const saved=JSON.parse(raw); const seedIds=new Set(initialMock.tasks.map((task)=>task.id)); return { ...initialMock, ...saved, students:saved.students?.length?saved.students:initialMock.students, instructors:saved.instructors?.length?saved.instructors:initialMock.instructors, history:saved.history?.length?saved.history:initialMock.history, updates:saved.updates?.length?saved.updates:initialMock.updates, leaves:saved.leaves?.length?saved.leaves:initialMock.leaves, tasks:[...initialMock.tasks,...(saved.tasks||[]).filter((task)=>!seedIds.has(task.id))], notifications:[...initialMock.notifications,...(saved.notifications||[]).filter((item)=>!initialMock.notifications.some((seed)=>seed.id===item.id))] }; }
  catch { return { ...initialMock }; }
}
function writeMock(data) { localStorage.setItem(MOCK_KEY, JSON.stringify(data)); }
export async function listTasks(actor) { await wait(); if (actor?.role !== "student") throw new Error("Only students can view their own tasks."); return readMock().tasks.filter((task) => task.studentId === actor.id); }
export async function createTask(task, actor) {
  await wait(); if (!actor || actor.role !== "student" || !domains.includes(actor.domain)) throw new Error("Only students with a valid domain can create tasks.");
  if(!task.title?.trim()||!task.details?.trim()||!/^\d{4}-\d{2}-\d{2}$/.test(task.deadline)||task.deadline<new Date().toISOString().slice(0,10))throw new Error("Add a title, details and a deadline that is not in the past.");
  const data = readMock(); if (!data.students.some((student)=>student.id===actor.id)) data.students.push({ id:actor.id, name:actor.name||"Student", email:actor.email||"", role:"student", domain:actor.domain, status:"enrolled", requestedAt:new Date().toISOString() }); const created = { ...task, id: crypto.randomUUID(), studentId: actor.id, studentName:actor.name, domain: actor.domain, progress: 0, status: "todo", files: [], updates: [], deadlineHistory: [], createdAt: new Date().toISOString() };
  data.tasks.push(created); writeMock(data); return created;
}
export async function updateTask(id, changes, actor) {
  await wait(); const data = readMock(); const task = data.tasks.find((item) => item.id === id);
  if (!task || !actor || actor.role !== "student" || task.studentId !== actor.id) throw new Error("You can only edit your own task.");
  if (task.status === "submitted") throw new Error("Submitted tasks cannot be edited.");
  const allowed={};for(const key of ["title","details","deadline"])if(Object.hasOwn(changes,key))allowed[key]=changes[key];
  if(allowed.deadline&&(!/^\d{4}-\d{2}-\d{2}$/.test(allowed.deadline)||allowed.deadline<new Date().toISOString().slice(0,10)))throw new Error("Choose a valid future deadline.");
  if (allowed.deadline && allowed.deadline !== task.deadline) task.deadlineHistory.push({ oldDate: task.deadline, newDate: allowed.deadline, timestamp: new Date().toISOString() });
  Object.assign(task, allowed); writeMock(data); return task;
}
export async function deleteTask(id, actor) {
  await wait(); const data = readMock(); const task = data.tasks.find((item) => item.id === id);
  if (!task || actor?.role !== "student" || task.studentId !== actor.id) throw new Error("You can only delete your own task.");
  if (task.status === "submitted") throw new Error("Submitted tasks cannot be deleted."); data.tasks = data.tasks.filter((item) => item.id !== id); writeMock(data);
}
export async function addDailyUpdate(id, update, actor) {
  await wait(); const data = readMock(); const task = data.tasks.find((item) => item.id === id);
  if (!task || actor?.role !== "student" || task.studentId !== actor.id || task.status === "submitted") throw new Error("This task cannot be updated.");
  if(!update.work?.trim()||!Number.isFinite(Number(update.hours))||Number(update.hours)<=0||Number(update.hours)>24||!Number.isFinite(Number(update.progress))||Number(update.progress)<0||Number(update.progress)>100||!/^\d{4}-\d{2}-\d{2}$/.test(update.date)||update.date>new Date().toISOString().slice(0,10))throw new Error("Check the update text, date, hours and progress values.");
  const entry = { ...update, id: crypto.randomUUID(), timestamp: new Date().toISOString() }; task.updates.push(entry); task.progress = Math.min(99, Number(update.progress)); task.status = task.progress > 0 ? "in progress" : "todo"; data.updates.push({ ...entry, taskId: id, studentId: actor.id, domain: actor.domain }); writeMock(data); return task;
}
export async function submitTask(id, file, actor) {
  await wait(); const data = readMock(); const task = data.tasks.find((item) => item.id === id);
  if (!task || actor?.role !== "student" || task.studentId !== actor.id || task.status === "submitted") throw new Error("This task cannot be submitted.");
  if (!file || !/\.(pdf|zip|docx|png|jpg)$/i.test(file.name) || file.size > 10 * 1024 * 1024) throw new Error("Attach a supported file up to 10 MB.");
  task.files.push(file); task.status = "submitted"; task.submittedAt = new Date().toISOString(); task.progress = 100; writeMock(data); return task;
}
export async function requestLeave(leave, actor) {
  await wait(); if (actor?.role !== "student") throw new Error("Only students can request leave.");
  if (!leave.reason?.trim() || leave.reason.trim().length < 10) throw new Error("Please provide a reason of at least 10 characters.");
  const data = readMock(); const entry = { ...leave, id: crypto.randomUUID(), studentId: actor.id, domain: actor.domain, createdAt: new Date().toISOString() }; data.leaves.push(entry); data.notifications.push({ id: crypto.randomUUID(), kind: "leave", studentId:actor.id, domain:actor.domain, title: "Leave request recorded", body: `${leave.from} to ${leave.to}`, createdAt: entry.createdAt, read: false }); writeMock(data); return entry;
}
export async function listLeaves(actor) { await wait();if(actor?.role!=="student")throw new Error("Only students can view their own leave requests.");return readMock().leaves.filter((leave)=>leave.studentId===actor.id); }
export async function listNotifications(user) { await wait(); return readMock().notifications.filter((item) => !user || user.role === "manager" || (user.role === "instructor" && item.domain === user.domain) || (user.role === "student" && (item.studentId === user.id || item.studentId == null))); }
export async function markRead(id, actor) { await wait(); const data = readMock(); const item=data.notifications.find((notice)=>notice.id===id); if(!item) return; if(actor?.role==="instructor"&&item.domain!==actor.domain)throw new Error("Notification is outside your domain."); if(actor?.role==="student"&&item.studentId!==actor.id)throw new Error("This notification belongs to another student."); data.notifications = data.notifications.map((notice) => notice.id === id ? { ...notice, read: true } : notice); writeMock(data); }
export async function markAllRead(actor) { await wait(); if(!actor||!["student","instructor","manager"].includes(actor.role))throw new Error("Not authorized."); const data = readMock(); data.notifications = data.notifications.map((item) => ((actor.role==="manager"||(actor.role==="instructor"&&item.domain===actor.domain)||(actor.role==="student"&&item.studentId===actor.id)) ? {...item,read:true}:item)); writeMock(data); }

export async function listStudents(actor, filters = {}) {
  if (actor?.role !== "instructor") {
    throw new Error("Only instructors can view their student roster.");
  }

  const params = new URLSearchParams({
    status: filters.status || "pending",
    page: String(filters.page || 1),
    limit: String(filters.limit || 100),
  });

  if (filters.search?.trim()) {
    params.set("search", filters.search.trim());
  }

  const result = await request(
    `/instructor/students?${params.toString()}`
  );

  console.log(
    "RAW INSTRUCTOR STUDENTS RESPONSE:",
    JSON.stringify(result, null, 2)
  );

  const items = Array.isArray(result)
    ? result
    : result?.items ?? result?.data?.items ?? [];

  return items.map((item) => ({
    id: item.studentId ?? item.student_id,
    student_id: item.studentId ?? item.student_id,

    applicationId: item.applicationId ?? item.application_id,

    name: item.fullName ?? item.full_name ?? "",
    fullName: item.fullName ?? item.full_name ?? "",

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
  const result = await request("/manager/instructor-applications?limit=100");

  const applications = Array.isArray(result)
    ? result
    : result.items ?? result.data?.items ?? [];

  return applications.map((item) => ({
  id: item.instructor_id ?? item.instructorId,
  applicationId: item.id,
  name: item.full_name ?? item.fullName ?? "",
  email: item.email ?? "",
  role: "instructor",
  domain: item.domain_name ?? item.domainName ?? "",
  status: item.account_status ?? item.accountStatus ?? "pending",
  applicationStatus: item.status ?? "pending",
}));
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

export async function getStatusHistory(actor) { await wait(); if(actor?.role!=="manager")throw new Error("Only managers can view cross-domain status history."); return readMock().history; }
export async function getMonthlyStatus(actor,month) { await wait();if(actor?.role!=="manager")throw new Error("Only managers can view monthly status.");const data=readMock();const months=Array.from({length:4},(_,i)=>{const date=new Date();date.setDate(1);date.setMonth(date.getMonth()-(3-i));return date.toISOString().slice(0,7);});const selected=month||months.at(-1);return {months,selected,domains:domains.map((domain)=>{const counts={enrolled:0,rejected:0,blocked:0};for(const student of data.students.filter((s)=>s.domain===domain)){const events=data.history.filter((h)=>h.entityId===student.id&&h.type==="student-status"&&h.timestamp.slice(0,7)<=selected).sort((a,b)=>a.timestamp.localeCompare(b.timestamp));const status=events.at(-1)?.to||student.status;if(counts[status]!=null)counts[status]++;}return {domain,...counts};})}; }
export async function getMissedDeadlineFeed(actor,domain="All") { await wait();if(actor?.role!=="manager")throw new Error("Only managers can view the cross-domain deadline feed.");return readMock().tasks.filter((task)=>task.status!=="submitted"&&task.deadline<new Date().toISOString().slice(0,10)&&(domain==="All"||task.domain===domain)).map((task)=>({...task,studentName:task.studentName||readMock().students.find((s)=>s.id===task.studentId)?.name||"Student"})).sort((a,b)=>a.deadline.localeCompare(b.deadline)); }
export async function getStudentDetails(id, actor) {
  await wait(); if (actor?.role !== "instructor") throw new Error("Only instructors can view student details.");
  const data = readMock(); const student = data.students.find((item) => item.id === id);
  if (!student || student.domain !== actor.domain) throw new Error("Student is outside your domain.");
  return { ...student, tasks: data.tasks.filter((task) => task.studentId === id), updates: data.updates.filter((item) => item.studentId === id), leaves: data.leaves.filter((item) => item.studentId === id) };
}
export async function listDomainTasks(actor) { await wait(); if (actor?.role !== "instructor") throw new Error("Only instructors can view domain tasks."); return readMock().tasks.filter((task) => task.domain === actor.domain && readMock().students.some((student) => student.id === task.studentId && student.status === "enrolled")); }
export async function getInstructorReport(actor) { await wait(); if(actor?.role!=="instructor")throw new Error("Only instructors can view their student report.");const data=readMock();const students=data.students.filter((s)=>s.domain===actor.domain);return students.map((student)=>{const tasks=data.tasks.filter((task)=>task.studentId===student.id);const updates=data.updates.filter((update)=>update.studentId===student.id);const upcoming=tasks.filter((task)=>task.status!=="submitted").sort((a,b)=>a.deadline.localeCompare(b.deadline))[0];return {...student,tasksTotal:tasks.length,tasksSubmitted:tasks.filter((task)=>task.status==="submitted").length,nextDeadline:upcoming?.deadline||"â€”",lastUpdate:updates.sort((a,b)=>b.timestamp.localeCompare(a.timestamp))[0]?.date||"â€”",missedDeadlines:tasks.filter((task)=>task.status!=="submitted"&&task.deadline<new Date().toISOString().slice(0,10)).length,leaveDays:data.leaves.filter((item)=>item.studentId===student.id).reduce((total,item)=>total+Math.max(1,Math.ceil((new Date(item.to)-new Date(item.from))/86400000)+1),0),tasks};}); }
export async function getManagerInstructorReports(actor) { await wait();if(actor?.role!=="manager")throw new Error("Only managers can view instructor reports.");const data=readMock();return data.instructors.map((instructor)=>{const students=data.students.filter((s)=>s.domain===instructor.domain);const ids=new Set(students.map((s)=>s.id));const tasks=data.tasks.filter((t)=>ids.has(t.studentId));const submitted=tasks.filter((t)=>t.status==="submitted");const terminal=students.filter((s)=>["enrolled","rejected","blocked"].includes(s.status));const changes=data.history.filter((h)=>h.domain===instructor.domain&&h.type==="student-status"&&h.from==="pending");const avgResponse=changes.length?Math.round(changes.reduce((total,h)=>{const request=data.history.find((r)=>r.entityId===h.entityId&&r.to==="pending");return total+(request?new Date(h.timestamp)-new Date(request.timestamp):0);},0)/changes.length/3600000):0;return {...instructor,studentsCount:students.length,enrollmentRate:terminal.length?Math.round(students.filter((s)=>s.status==="enrolled").length/terminal.length*100):0,onTimeRate:submitted.length?Math.round(submitted.filter((t)=>t.submittedAt?.slice(0,10)<=t.deadline).length/submitted.length*100):0,avgResponseHours:avgResponse};}); }
export async function getInstructorStudents(instructorId,actor) { await wait();if(actor?.role!=="manager")throw new Error("Only managers can view instructor performance.");const data=readMock();const instructor=data.instructors.find((i)=>i.id===instructorId);if(!instructor)throw new Error("Instructor not found.");const students=data.students.filter((s)=>s.domain===instructor.domain);return {instructor,students:students.map((student)=>{const tasks=data.tasks.filter((t)=>t.studentId===student.id);const submitted=tasks.filter((t)=>t.status==="submitted");return {...student,tasksTotal:tasks.length,deadlineCompliance:submitted.length?Math.round(submitted.filter((t)=>t.submittedAt?.slice(0,10)<=t.deadline).length/submitted.length*100):0};}),history:data.history.filter((h)=>h.domain===instructor.domain&&h.type==="student-status")}; }
export async function runChecks(actor) {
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
    // Thread 1 – "Web Development" instructor ↔ Learner 02 (enrolled)
    // This is an absence-inquiry thread (Learner 02 is enrolled & status lets them chat)
    {
      id: "thread-wd-01",
      instructorId: "mock-instructor-1",
      studentId: "mock-student-02",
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
          ...found,
          messages: [
            ...seed.messages,
            ...(found.messages || []).filter((m) => !seedMsgIds.has(m.id)),
          ],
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

/**
 * List all chat threads for the current user (instructor or student).
 * Returns threads sorted by latest message desc.
 */
export async function listThreads(actor) {
  await chatWait();
  if (!actor) throw new Error("Not signed in.");
  if (actor.role === "manager") throw new Error("Managers do not have access to chat.");

  const chatData = readChat();
  const mockData = readMock();

  const threads = chatData.filter((t) =>
    actor.role === "instructor"
      ? t.instructorId === actor.id
      : t.studentId === actor.id
  );

  return threads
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
    });
}

/**
 * Get all messages between actor and otherUserId.
 * Also marks the thread as read for actor.
 */
export async function getMessages(actor, otherUserId) {
  await chatWait();
  const chatData = readChat();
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
    messages: thread.messages,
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

  const chatData = readChat();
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
  if (!actor || actor.role === "manager") return 0;
  const chatData = readChat();
  return chatData
    .filter((t) => actor.role === "instructor" ? t.instructorId === actor.id : t.studentId === actor.id)
    .reduce((sum, t) => sum + (actor.role === "instructor" ? t.unreadForInstructor : t.unreadForStudent), 0);
}
