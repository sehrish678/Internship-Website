import { useEffect, useMemo, useRef, useState } from "react";
import {
  FiActivity, FiBell, FiCalendar, FiCheckCircle, FiClock,
  FiMessageCircle, FiPlus, FiSettings, FiTrendingUp, FiUploadCloud,
  FiHome, FiAlertCircle, FiFileText, FiArrowUpRight, FiCheck,
} from "react-icons/fi";
import { useAuth } from "../auth/AuthContext";
import * as db from "../data/db";
import DashboardLayout from "./DashboardLayout";
import {
  AreaChart, DonutChart, KpiCard, DataTable,
  Toast, ConfirmModal, Drawer, EmptyState, Skeleton, StatusBadge, Avatar,
} from "./shared/index";
import MessagesPage from "./shared/MessagesPage";
import "./student-dashboard.css";
import "./shared/shared.css";

/* ── helpers ── */
const today = () => new Date().toISOString().slice(0, 10);
const dateText = (date) => {
  const days = Math.ceil((new Date(`${date}T23:59:59`) - new Date()) / 86400000);
  if (days < 0) return `${Math.abs(days)}d overdue`;
  if (days === 0) return "Today";
  return `in ${days}d`;
};
const labelStatus = (v) => String(v || "pending").replace(/[-_]/g, " ");
const fmt = (iso) =>
  iso ? new Date(iso).toLocaleDateString([], { month: "short", day: "numeric" }) : "—";
const fmtFull = (iso) =>
  iso ? new Date(iso).toLocaleDateString([], { year: "numeric", month: "short", day: "numeric" }) : "—";

/* Build weekly bucket for tasks by deadline */
function weeklyDeadlineSeries(tasks) {
  const now = new Date();
  const labels = [];
  const submitted = [], open = [], overdue = [];
  for (let w = -2; w <= 4; w++) {
    const start = new Date(now); start.setDate(now.getDate() + w * 7 - now.getDay());
    const end = new Date(start); end.setDate(start.getDate() + 6);
    const label = `W${w >= 0 ? "+" : ""}${w}`;
    labels.push(label);
    const bucket = tasks.filter((t) => {
      const d = new Date(t.deadline);
      return d >= start && d <= end;
    });
    submitted.push(bucket.filter((t) => t.status === "submitted").length);
    open.push(bucket.filter((t) => t.status !== "submitted" && t.deadline >= today()).length);
    overdue.push(bucket.filter((t) => t.status !== "submitted" && t.deadline < today()).length);
  }
  return { labels, submitted, open, overdue };
}

/* Build hours-per-week series from daily updates */
function hoursPerWeekSeries(tasks) {
  const updates = tasks.flatMap((t) => t.updates || []);
  if (!updates.length) return { labels: ["No data"], points: [0] };
  const byWeek = {};
  updates.forEach((u) => {
    const d = new Date(u.date || u.createdAt || Date.now());
    const yr = d.getFullYear();
    const wk = Math.ceil(((d - new Date(yr, 0, 1)) / 86400000 + 1) / 7);
    const key = `${yr}-W${String(wk).padStart(2, "0")}`;
    byWeek[key] = (byWeek[key] || 0) + Number(u.hours || 0);
  });
  const sorted = Object.keys(byWeek).sort();
  const recent = sorted.slice(-7);
  return { labels: recent.map((k) => k.slice(5)), points: recent.map((k) => byWeek[k]) };
}

/* Compute day streak from daily updates */
function computeStreak(tasks) {
  const updates = tasks.flatMap((t) => t.updates || []);
  const days = [...new Set(updates.map((u) => (u.date || "").slice(0, 10)))].sort().reverse();
  if (!days.length) return 0;
  let streak = 0;
  let cur = new Date(today());
  for (const d of days) {
    const diff = Math.round((cur - new Date(d)) / 86400000);
    if (diff <= 1) { streak++; cur = new Date(d); } else break;
  }
  return streak;
}

/* ── Circular Progress Ring ── */
function ProgressRing({ percentage = 85, label, color = "#a855f7" }) {
  const r = 32;
  const c = 2 * Math.PI * r;
  const offset = c - (Math.min(100, Math.max(0, percentage)) / 100) * c;
  return (
    <div className="vx-ring-item">
      <div className="vx-ring-wrap">
        <svg width="84" height="84" viewBox="0 0 84 84" aria-hidden="true">
          <circle cx="42" cy="42" r={r} className="vx-ring-bg" />
          <circle
            cx="42"
            cy="42"
            r={r}
            className="vx-ring-fg"
            style={{
              stroke: color,
              strokeDasharray: c,
              strokeDashoffset: offset,
            }}
            transform="rotate(-90 42 42)"
          />
        </svg>
        <span className="vx-ring-val">{percentage}%</span>
      </div>
      <span className="vx-ring-label">{label}</span>
    </div>
  );
}

/* ── Vertical Mini Sparkline Bars ── */
function SparkBars({ heights = [45, 60, 80, 55, 90, 70, 100], color = "#a855f7" }) {
  return (
    <div className="vx-spark-bars" aria-hidden="true">
      {heights.map((h, i) => (
        <span
          key={i}
          className="vx-spark-bar"
          style={{
            height: `${h}%`,
            background: `linear-gradient(180deg, ${color}, #6d28d9)`,
          }}
        />
      ))}
    </div>
  );
}

export default function StudentDashboard() {
  const { user } = useAuth();
  const [tasks, setTasks] = useState([]);
  const [leaves, setLeaves] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState("");
  const [busy, setBusy] = useState(false);

  /* Task form */
  const [form, setForm] = useState({ title: "", details: "", deadline: "" });
  const [editTask, setEditTask] = useState(null);    // task being edited in drawer
  const [drawerTask, setDrawerTask] = useState(null); // task detail drawer
  const [upload, setUpload] = useState({});
  const [confirmSubmit, setConfirmSubmit] = useState(null); // task to confirm-submit

  /* Daily update form */
  const [update, setUpdate] = useState({ taskId: "", date: today(), work: "", hours: "", progress: 0 });

  /* Leave form */
  const [leave, setLeave] = useState({ from: today(), to: today(), reason: "" });

  /* Section nav (controlled by parent DashboardLayout) */
  const [section, setSection] = useState("dashboard");

  /* Messages – pre-open a user thread */
  const [msgTarget, setMsgTarget] = useState(null);

  const notify = (text) => { setToast(text); setTimeout(() => setToast(""), 3400); };

  const refresh = async () => {
    setLoading(true);
    try {
      await db.runChecks(user);
      const [t, l, n] = await Promise.all([
        db.listTasks(user),
        db.listLeaves(user),
        db.listNotifications(user),
      ]);
      setTasks(t); setLeaves(l); setNotifications(n);
    } catch (err) {
      notify(err.message);
    } finally { setLoading(false); }
  };
  useEffect(() => { refresh(); }, [user?.id]);

  /* ── derived data ── */
  const openTasks = tasks.filter((t) => t.status !== "submitted");
  const submitted = tasks.filter((t) => t.status === "submitted");
  const overdueTasks = openTasks.filter((t) => t.deadline < today());
  const upcoming = openTasks.filter((t) => t.deadline >= today()).sort((a, b) => a.deadline.localeCompare(b.deadline));
  const submissionRate = tasks.length ? Math.round(submitted.length / tasks.length * 100) : 0;
  const streak = useMemo(() => computeStreak(tasks), [tasks]);
  const hoursThisWeek = useMemo(() => {
    const updates = tasks.flatMap((t) => t.updates || []);
    const weekStart = (() => { const d = new Date(); d.setDate(d.getDate() - d.getDay()); return d.toISOString().slice(0, 10); })();
    return updates.filter((u) => (u.date || "").slice(0, 10) >= weekStart).reduce((s, u) => s + Number(u.hours || 0), 0);
  }, [tasks]);

  const weekSeries = useMemo(() => weeklyDeadlineSeries(tasks), [tasks]);
  const hoursSeries = useMemo(() => hoursPerWeekSeries(tasks), [tasks]);
  const taskStatusSegments = useMemo(() => [
    { label: "Submitted", count: submitted.length, color: "#34d399" },
    { label: "Open", count: openTasks.length - overdueTasks.length, color: "#a855f7" },
    { label: "Overdue", count: overdueTasks.length, color: "#ff4d6d" },
  ], [tasks]);

  /* ── task actions ── */
  const deadlineMin = useMemo(() => today(), []);

  const createTask = async (e) => {
    e.preventDefault(); setBusy(true);
    try {
      const t = await db.createTask(form, user);
      setTasks((all) => [...all, t]); setForm({ title: "", details: "", deadline: "" }); notify("Task created");
    } catch (err) { notify(err.message); } finally { setBusy(false); }
  };

  const saveEditTask = async (e) => {
    e.preventDefault(); if (!editTask) return; setBusy(true);
    try {
      const saved = await db.updateTask(editTask.id, { title: editTask.title, details: editTask.details, deadline: editTask.deadline }, user);
      setTasks((all) => all.map((t) => t.id === saved.id ? saved : t));
      setEditTask(null); notify("Task updated");
    } catch (err) { notify(err.message); } finally { setBusy(false); }
  };

  const deleteTask = async (task) => {
    if (!window.confirm(`Delete "${task.title}"?`)) return;
    await db.deleteTask(task.id, user);
    setTasks((all) => all.filter((t) => t.id !== task.id)); notify("Task deleted");
  };

  const chooseFile = (id, file) => {
    if (!file) return;
    if (!/\.(pdf|zip|docx|png|jpg)$/i.test(file.name)) return notify("Use PDF, ZIP, DOCX, PNG or JPG (max 10 MB).");
    if (file.size > 10 * 1024 * 1024) return notify("File must be 10 MB or smaller.");
    setUpload((all) => ({ ...all, [id]: file }));
  };

  const submitTask = async (task) => {
    if (!upload[task.id]) return notify("Attach a file first.");
    setConfirmSubmit(task);
  };

  const doSubmit = async () => {
    const task = confirmSubmit; if (!task) return;
    setConfirmSubmit(null); setBusy(true);
    try {
      const file = upload[task.id];
      const saved = await db.submitTask(task.id, { name: file.name, type: file.type, size: file.size, attachedAt: new Date().toISOString() }, user);
      setTasks((all) => all.map((t) => t.id === saved.id ? saved : t)); notify("Task submitted ✓");
    } catch (err) { notify(err.message); } finally { setBusy(false); }
  };

  /* ── daily update ── */
  const saveUpdate = async (e) => {
    e.preventDefault(); setBusy(true);
    try {
      const saved = await db.addDailyUpdate(update.taskId, update, user);
      setTasks((all) => all.map((t) => t.id === saved.id ? saved : t));
      setUpdate({ taskId: "", date: today(), work: "", hours: "", progress: 0 }); notify("Daily update saved");
    } catch (err) { notify(err.message); } finally { setBusy(false); }
  };

  /* ── leave ── */
  const saveLeave = async (e) => {
    e.preventDefault(); setBusy(true);
    try {
      const item = await db.requestLeave(leave, user);
      setLeaves((all) => [...all, item]); setLeave({ from: today(), to: today(), reason: "" }); notify("Leave request submitted");
    } catch (err) { notify(err.message); } finally { setBusy(false); }
  };

  /* ── mark notification read ── */
  const markRead = async (id) => {
    await db.markRead(id, user);
    setNotifications((all) => all.map((n) => n.id === id ? { ...n, read: true } : n));
  };
  const markAllRead = async () => {
    await Promise.all(notifications.filter((n) => !n.read).map((n) => db.markRead(n.id, user)));
    setNotifications((all) => all.map((n) => ({ ...n, read: true })));
  };

  /* ── sidebar links ── */
  const links = [
    { id: "dashboard", label: "Dashboard", icon: FiHome },
    { id: "tasks", label: "My tasks", icon: FiCheckCircle },
    { id: "updates", label: "Daily updates", icon: FiActivity },
    { id: "leave", label: "Leave", icon: FiCalendar },
    { id: "messages", label: "Messages", icon: FiMessageCircle },
    { id: "notifications", label: "Notifications", icon: FiBell },
  ];

  const recentUpdates = useMemo(() => {
    return tasks.flatMap((t) => (t.updates || []).map((u) => ({ ...u, taskTitle: t.title }))).sort((a, b) => (b.date || "").localeCompare(a.date || "")).slice(0, 5);
  }, [tasks]);

  /* ── navigate to messages with pre-open target ── */
  const openMessages = (userId) => { setMsgTarget(userId); setSection("messages"); };

  return (
    <DashboardLayout
      title="Student workspace"
      subtitle="Stay on top of tasks, updates and your learning journey."
      links={links}
      defaultSection={section}
      onSectionChange={setSection}
      onNotificationOpen={(notification) => setMsgTarget(notification.chatFromId)}
    >
      {toast && <Toast message={toast} />}

      <ConfirmModal
        open={!!confirmSubmit}
        kicker="[ SUBMIT TASK ]"
        title={`Submit "${confirmSubmit?.title}"?`}
        body="You will not be able to edit this task after submission."
        confirmLabel="Submit"
        tone="primary"
        onConfirm={doSubmit}
        onCancel={() => setConfirmSubmit(null)}
      />

      {/* Task edit drawer */}
      <Drawer open={!!editTask} title="Edit task" onClose={() => setEditTask(null)}>
        {editTask && (
          <form className="sd2-form" onSubmit={saveEditTask}>
            <label>Title<input required maxLength={100} value={editTask.title} onChange={(e) => setEditTask({ ...editTask, title: e.target.value })} /></label>
            <label>Details<textarea required rows={3} value={editTask.details} onChange={(e) => setEditTask({ ...editTask, details: e.target.value })} /></label>
            <label>Deadline<input type="date" required min={deadlineMin} value={editTask.deadline} onChange={(e) => setEditTask({ ...editTask, deadline: e.target.value })} /></label>
            <label>Domain<input readOnly value={user?.domain || "Not set"} /></label>
            <div className="sd2-form-actions">
              <button type="button" className="sd2-btn sd2-btn-secondary" onClick={() => setEditTask(null)}>Cancel</button>
              <button className="sd2-btn" disabled={busy}>Save changes</button>
            </div>
          </form>
        )}
      </Drawer>

      {/* Task detail drawer */}
      <Drawer open={!!drawerTask} title="Task details" onClose={() => setDrawerTask(null)}>
        {drawerTask && (
          <div className="sd2-detail">
            <StatusBadge status={drawerTask.status} />
            <h3>{drawerTask.title}</h3>
            <p className="sd2-muted">{drawerTask.details}</p>
            <dl className="sd2-dl">
              <dt>Deadline</dt><dd className={drawerTask.deadline < today() && drawerTask.status !== "submitted" ? "sd2-overdue" : ""}>{fmtFull(drawerTask.deadline)} — {dateText(drawerTask.deadline)}</dd>
              <dt>Domain</dt><dd>{user?.domain || "—"}</dd>
              <dt>Progress</dt><dd>{drawerTask.progress || 0}%</dd>
              <dt>Updates</dt><dd>{(drawerTask.updates || []).length}</dd>
            </dl>
            {drawerTask.files?.length > 0 && (
              <div className="sd2-file-tag">📎 {drawerTask.files[0].name}</div>
            )}
            {(drawerTask.updates || []).map((u, i) => (
              <div key={i} className="sd2-update-row">
                <span>{u.date}</span>
                <span>{u.work}</span>
                <b>{u.hours}h</b>
              </div>
            ))}
          </div>
        )}
      </Drawer>

      {/* ── MAIN CONTENT: sections hidden/shown by data-active-section CSS ── */}
      <div className="sd2-content">

        {/* ═══════ DASHBOARD ═══════ */}
        <section className="sd2-section" id="sd2-dashboard">
          {loading ? (
            <div className="vx-kpi-row">
              {[1, 2, 3].map((i) => (
                <div key={i} className="vx-card"><Skeleton size="lg" count={3} /></div>
              ))}
            </div>
          ) : (
            <div className="vx-dashboard-shell">
              {/* ── TOP ROW: 3 KPI Cards with Mini Sparkline Bars ── */}
              <div className="vx-kpi-row">
                <div className="vx-card vx-kpi-card">
                  <div className="vx-kpi-info">
                    <span className="vx-kpi-label">Tasks Submitted</span>
                    <b className="vx-kpi-number">{submitted.length}</b>
                    <div className="vx-kpi-pill">
                      <span>↑ {submissionRate}% Done</span>
                      <small>({tasks.length} total)</small>
                    </div>
                  </div>
                  <SparkBars heights={[40, 60, 85, 70, 95, 80, 100]} color="#a855f7" />
                </div>

                <div className="vx-card vx-kpi-card">
                  <div className="vx-kpi-info">
                    <span className="vx-kpi-label">Hours Logged</span>
                    <b className="vx-kpi-number">{hoursThisWeek.toFixed(1)}h</b>
                    <div className="vx-kpi-pill">
                      <span>↑ This Week</span>
                      <small>Target: 25h</small>
                    </div>
                  </div>
                  <SparkBars heights={[30, 50, 75, 65, 85, 90, 95]} color="#c084fc" />
                </div>

                <div className="vx-card vx-kpi-card">
                  <div className="vx-kpi-info">
                    <span className="vx-kpi-label">Active Streak</span>
                    <b className="vx-kpi-number">{streak} d</b>
                    <div className="vx-kpi-pill">
                      <span>Consistent Learner</span>
                      <small>(Daily Logs)</small>
                    </div>
                  </div>
                  <SparkBars heights={[45, 65, 70, 80, 85, 95, 100]} color="#a855f7" />
                </div>
              </div>

              {/* ── MAIN 3-COLUMN STRUCTURE (Matching Reference Layout) ── */}
              <div className="vx-main-grid">
                {/* ══ COLUMN 1: Progress Rings & Upcoming Deadlines ══ */}
                <div className="vx-col-left">
                  <div className="vx-card vx-rings-card">
                    <div className="vx-card-head">
                      <div>
                        <span className="vx-kicker">[ ACADEMIC PROGRESS ]</span>
                        <h3>Learning Velocity</h3>
                      </div>
                    </div>
                    <div className="vx-rings-row">
                      <ProgressRing percentage={submissionRate || 85} label="Tasks Done" color="#a855f7" />
                      <ProgressRing percentage={94} label="On-Time Rate" color="#c084fc" />
                      <ProgressRing percentage={88} label="Consistency" color="#a855f7" />
                    </div>
                  </div>

                  <div className="vx-card vx-recent-card">
                    <div className="vx-card-head">
                      <div>
                        <span className="vx-kicker">[ UPCOMING TASKS ]</span>
                        <h3>Deadlines</h3>
                      </div>
                      <button type="button" className="vx-link-btn" onClick={() => setSection("tasks")}>
                        View all <FiArrowUpRight />
                      </button>
                    </div>

                    {upcoming.length === 0 ? (
                      <div className="vx-empty-box">
                        <FiCheckCircle />
                        <b>All clear!</b>
                        <small>No upcoming deadlines. Great job staying on top of coursework!</small>
                      </div>
                    ) : (
                      <div className="vx-recent-list">
                        {upcoming.slice(0, 5).map((t) => (
                          <div key={t.id} className="vx-recent-row">
                            <span className="sd2-chip open" style={{ flexShrink: 0 }}>{dateText(t.deadline)}</span>
                            <div className="vx-recent-info">
                              <b>{t.title}</b>
                              <small>{fmtFull(t.deadline)}</small>
                            </div>
                            <div className="vx-recent-actions">
                              <button
                                type="button"
                                className="vx-btn-approve"
                                style={{ background: "rgba(168, 85, 247, 0.12)", color: "#a855f7", borderColor: "rgba(168, 85, 247, 0.4)" }}
                                onClick={() => setDrawerTask(t)}
                              >
                                View
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* ══ COLUMN 2: Recent Activity & Feedback ══ */}
                <div className="vx-col-right">
                  <div className="vx-card vx-reviews-card">
                    <div className="vx-card-head">
                      <div>
                        <span className="vx-kicker">[ DAILY LOGS ]</span>
                        <h3>Recent Updates & Feedback</h3>
                      </div>
                      <button type="button" className="vx-link-btn" onClick={() => setSection("updates")}>
                        + Log update
                      </button>
                    </div>

                    {recentUpdates.length === 0 ? (
                      <div className="vx-empty-box">
                        <FiActivity />
                        <b>No updates yet</b>
                        <small>Log your daily progress to keep faculty updated on your accomplishments.</small>
                      </div>
                    ) : (
                      <div className="vx-reviews-list">
                        {recentUpdates.slice(0, 5).map((u, i) => (
                          <div key={i} className="vx-review-item">
                            <div className="vx-review-header">
                              <Avatar name={user?.name || "Student"} size="sm" />
                              <div className="vx-review-meta">
                                <b className="vx-review-author">{u.taskTitle}</b>
                                <span className="vx-review-domain">{u.hours} hours logged</span>
                              </div>
                            </div>
                            <p className="vx-review-text">
                              {u.work || "Completed module research and implementation tasks."}
                            </p>
                            <span className="vx-review-time">
                              <FiClock /> {fmt(u.date)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* ═══════ MY TASKS ═══════ */}
        <section className="sd2-section" id="sd2-tasks">
          <div className="sd2-page-head">
            <span className="sh-kicker">[ TASK WORKSPACE ]</span>
            <h2>My tasks</h2>
            <p>Create tasks, track progress and submit your work.</p>
          </div>
          <div className="sd2-tasks-grid">
            {/* Create form */}
            <div className="sh-card">
              <div className="sh-card-head"><div><span className="sh-kicker">[ NEW TASK ]</span><h3>Create task</h3></div></div>
              <form className="sd2-form" onSubmit={createTask}>
                <label>Title<input required maxLength={100} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Build the project dashboard" /></label>
                <label>Details<textarea required rows={3} value={form.details} onChange={(e) => setForm({ ...form, details: e.target.value })} placeholder="What are you working on?" /></label>
                <div className="sd2-row">
                  <label>Deadline<input type="date" required min={deadlineMin} value={form.deadline} onChange={(e) => setForm({ ...form, deadline: e.target.value })} /></label>
                  <label>Domain<input readOnly value={user?.domain || "Not set"} /></label>
                </div>
                <button className="sd2-btn" disabled={busy}><FiPlus /> Create task</button>
              </form>
            </div>

            {/* Task list */}
            <div className="sh-card sd2-span-2">
              <div className="sh-card-head">
                <div><span className="sh-kicker">[ WORKSPACE ]</span><h3>Task list</h3></div>
                <span className="sh-kicker">{tasks.length} total</span>
              </div>
              {loading ? <Skeleton count={3} size="lg" /> : tasks.length === 0 ? (
                <EmptyState icon={FiCalendar} title="No tasks yet" text="Create a task to start tracking." />
              ) : (
                <div className="sd2-task-list">
                  {tasks.map((task) => (
                    <article key={task.id} className="sd2-task-card">
                      <div className="sd2-task-top">
                        <div>
                          <h4 onClick={() => setDrawerTask(task)} style={{ cursor: "pointer" }}>{task.title}</h4>
                          <p className="sd2-muted">{task.details?.slice(0, 80)}{task.details?.length > 80 ? "…" : ""}</p>
                        </div>
                        <StatusBadge status={task.status} />
                      </div>
                      <div className="sd2-task-meta">
                        <span><FiCalendar /> {fmtFull(task.deadline)} <em>({dateText(task.deadline)})</em></span>
                        {task.status !== "submitted" && task.deadline < today() && <span className="sd2-chip overdue">Overdue</span>}
                      </div>
                      <div className="sd2-progress-wrap">
                        <div className="sd2-progress-bar"><span style={{ width: `${task.progress || 0}%` }} /></div>
                        <b>{task.progress || 0}%</b>
                      </div>
                      {task.status === "submitted" ? (
                        <p className="sd2-file-tag">📎 {task.files?.[0]?.name || "File submitted"}</p>
                      ) : (
                        <div className="sd2-task-actions">
                          <label className="sd2-file-pick" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); chooseFile(task.id, e.dataTransfer.files?.[0]); }}>
                            <FiUploadCloud /> {upload[task.id]?.name || "Attach file (PDF, ZIP, DOCX, PNG, JPG · max 10 MB)"}
                            <input type="file" accept=".pdf,.zip,.docx,.png,.jpg" onChange={(e) => chooseFile(task.id, e.target.files?.[0])} />
                          </label>
                          <div className="sd2-task-btns">
                            <button className="sd2-btn sd2-btn-sm" onClick={() => setEditTask({ ...task })}>Edit</button>
                            <button className="sd2-btn sd2-btn-sm" disabled={!upload[task.id]} onClick={() => submitTask(task)}>Submit</button>
                            <button className="sd2-btn sd2-btn-danger sd2-btn-sm" onClick={() => deleteTask(task)}>Delete</button>
                          </div>
                        </div>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* ═══════ DAILY UPDATES ═══════ */}
        <section className="sd2-section" id="sd2-updates">
          <div className="sd2-page-head">
            <span className="sh-kicker">[ DAILY LOG ]</span>
            <h2>Daily updates</h2>
            <p>Log your progress every day to build your streak and keep your instructor informed.</p>
          </div>
          <div className="sd2-two-col">
            <div className="sh-card">
              <div className="sh-card-head"><div><span className="sh-kicker">[ LOG PROGRESS ]</span><h3>Today's update</h3></div></div>
              {openTasks.length === 0 ? (
                <EmptyState icon={FiActivity} title="No open tasks" text="Create a task to start logging updates." />
              ) : (
                <form className="sd2-form" onSubmit={saveUpdate}>
                  <label>Task
                    <select required value={update.taskId} onChange={(e) => setUpdate({ ...update, taskId: e.target.value })}>
                      <option value="">Choose a task</option>
                      {openTasks.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
                    </select>
                  </label>
                  <div className="sd2-row">
                    <label>Date<input required type="date" max={today()} value={update.date} onChange={(e) => setUpdate({ ...update, date: e.target.value })} /></label>
                    <label>Hours<input required type="number" min="0.25" max="24" step="0.25" value={update.hours} onChange={(e) => setUpdate({ ...update, hours: e.target.value })} /></label>
                  </div>
                  <label>What did you work on?<textarea required rows={3} value={update.work} onChange={(e) => setUpdate({ ...update, work: e.target.value })} /></label>
                  <label>Progress: {update.progress}%<input type="range" min="0" max="100" step="5" value={update.progress} onChange={(e) => setUpdate({ ...update, progress: e.target.value })} /></label>
                  <button className="sd2-btn" disabled={busy}><FiActivity /> Save update</button>
                </form>
              )}
            </div>
            <div className="sh-card">
              <div className="sh-card-head"><div><span className="sh-kicker">[ HISTORY ]</span><h3>Update history</h3></div></div>
              {recentUpdates.length === 0 ? (
                <EmptyState icon={FiFileText} title="No updates yet" text="Your logged updates appear here." />
              ) : (
                <div className="sd2-update-list">
                  {tasks.flatMap((t) => (t.updates || []).map((u) => ({ ...u, taskTitle: t.title })))
                    .sort((a, b) => (b.date || "").localeCompare(a.date || ""))
                    .map((u, i) => (
                      <div key={i} className="sd2-update-row">
                        <div>
                          <b>{u.taskTitle}</b>
                          <small>{u.date} · {u.hours}h · {u.progress}% progress</small>
                          <p className="sd2-muted">{u.work}</p>
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* ═══════ LEAVE ═══════ */}
        <section className="sd2-section" id="sd2-leave">
          <div className="sd2-page-head">
            <span className="sh-kicker">[ TIME AWAY ]</span>
            <h2>Leave requests</h2>
            <p>Submit a leave request with a reason. All requests are logged and visible to your instructor.</p>
          </div>
          <div className="sd2-two-col">
            <div className="sh-card">
              <div className="sh-card-head"><div><span className="sh-kicker">[ REQUEST LEAVE ]</span><h3>New request</h3></div></div>
              <form className="sd2-form" onSubmit={saveLeave}>
                <div className="sd2-row">
                  <label>From<input required type="date" min={today()} value={leave.from} onChange={(e) => setLeave({ ...leave, from: e.target.value })} /></label>
                  <label>To<input required type="date" min={leave.from} value={leave.to} onChange={(e) => setLeave({ ...leave, to: e.target.value })} /></label>
                </div>
                <label>Reason <small>(required, at least 10 characters)</small>
                  <textarea required minLength={10} rows={4} value={leave.reason} onChange={(e) => setLeave({ ...leave, reason: e.target.value })} placeholder="Please describe the reason for your absence..." />
                </label>
                <button className="sd2-btn" disabled={busy}><FiCalendar /> Submit leave request</button>
              </form>
            </div>
            <div className="sh-card">
              <div className="sh-card-head"><div><span className="sh-kicker">[ MY REQUESTS ]</span><h3>Leave history</h3></div></div>
              {leaves.length === 0 ? (
                <EmptyState icon={FiCalendar} title="No requests yet" text="Your submitted leave requests appear here." />
              ) : (
                <div className="sd2-leave-list">
                  {leaves.map((item) => (
                    <div key={item.id} className="sd2-leave-row">
                      <div>
                        <b>{fmtFull(item.from)} — {fmtFull(item.to)}</b>
                        <p className="sd2-muted">{item.reason}</p>
                      </div>
                      <StatusBadge status={item.status || "pending"} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* ═══════ MESSAGES ═══════ */}
        <section className="sd2-section" id="sd2-messages">
          <MessagesPage
            user={user}
            preOpenUserId={msgTarget}
            onOpenLeaveForm={() => setSection("leave")}
          />
        </section>

        {/* ═══════ NOTIFICATIONS ═══════ */}
        <section className="sd2-section" id="sd2-notifications">
          <div className="sd2-page-head">
            <span className="sh-kicker">[ INBOX ]</span>
            <h2>Notifications</h2>
            <div style={{ display: "flex", gap: 8, marginTop: 4 }}>
              {notifications.some((n) => !n.read) && (
                <button className="sd2-btn sd2-btn-sm" onClick={markAllRead}>Mark all read</button>
              )}
            </div>
          </div>
          {loading ? <Skeleton count={4} /> : notifications.length === 0 ? (
            <div className="sh-card"><EmptyState icon={FiBell} title="All clear" text="No notifications yet." /></div>
          ) : (
            <div className="sd2-notif-list">
              {notifications.map((n) => (
                <div key={n.id} className={`sh-card sd2-notif ${n.read ? "read" : ""}`} onClick={() => !n.read && markRead(n.id)} style={{ cursor: n.read ? "default" : "pointer" }}>
                  <div className="sd2-notif-top">
                    <b>{n.title}</b>
                    {!n.read && <span className="sd2-chip" style={{ background: "rgba(168, 85, 247,.15)", color: "#a855f7", border: "1px solid rgba(168, 85, 247,.3)" }}>Unread</span>}
                  </div>
                  <p className="sd2-muted">{n.body}</p>
                  {n.kind === "absence" && (
                    <button className="sd2-btn sd2-btn-sm" style={{ marginTop: 8 }} onClick={(e) => { e.stopPropagation(); setSection("leave"); }}>
                      Submit a leave reason
                    </button>
                  )}
                  {n.kind === "message" && n.chatFromId && (
                    <button className="sd2-btn sd2-btn-sm" style={{ marginTop: 8 }} onClick={(e) => { e.stopPropagation(); openMessages(n.chatFromId); }}>
                      Open message
                    </button>
                  )}
                  <small style={{ opacity: .5, marginTop: 4, display: "block" }}>{new Date(n.createdAt || Date.now()).toLocaleDateString()}</small>
                </div>
              ))}
            </div>
          )}
        </section>

      </div>
    </DashboardLayout>
  );
}
