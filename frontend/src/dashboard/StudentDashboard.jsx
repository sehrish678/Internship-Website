import { useEffect, useMemo, useState } from "react";
import {
  FiActivity, FiCalendar, FiCheckCircle, FiClock, FiFileText,
  FiLayers, FiPlus, FiSettings, FiTrendingUp, FiUploadCloud, FiUser
} from "react-icons/fi";
import { useAuth } from "../auth/AuthContext";
import * as db from "../data/db";
import DashboardLayout from "./DashboardLayout";
import { AreaChart } from "./charts";
import "./student-dashboard.css";
import "./charts.css";

const today = () => new Date().toISOString().slice(0, 10);
const dateText = (date) => {
  const days = Math.ceil((new Date(`${date}T23:59:59`) - new Date()) / 86400000);
  if (days < 0) return `${Math.abs(days)} day${days === -1 ? "" : "s"} ago`;
  if (days === 0) return "Today";
  return `in ${days} day${days === 1 ? "" : "s"}`;
};
const labelStatus = (value) => String(value || "pending").replace(/[-_]/g, " ");

export default function StudentDashboard() {
  const { user } = useAuth();
  const [tasks, setTasks] = useState([]);
  const [leaves, setLeaves] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState("");
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ title: "", details: "", deadline: "" });
  const [update, setUpdate] = useState({ taskId: "", date: today(), work: "", hours: "", progress: 0 });
  const [leave, setLeave] = useState({ from: today(), to: today(), reason: "" });
  const [upload, setUpload] = useState({});
  const [profile, setProfile] = useState({ name: user?.name || "", email: user?.email || "" });

  const refresh = async () => {
    setLoading(true);
    try {
      await db.runChecks(user);
      const [studentTasks, studentLeaves] = await Promise.all([db.listTasks(user), db.listLeaves(user)]);
      setTasks(studentTasks);
      setLeaves(studentLeaves);
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { refresh(); }, [user?.id]);
  useEffect(() => setProfile({ name: user?.name || "", email: user?.email || "" }), [user?.name, user?.email]);

  const openTasks = tasks.filter((task) => task.status !== "submitted");
  const submitted = tasks.filter((task) => task.status === "submitted");
  const next = openTasks.filter((task) => task.deadline >= today()).sort((a, b) => a.deadline.localeCompare(b.deadline))[0];
  const overdue = openTasks.filter((task) => task.deadline < today());
  const completion = tasks.length ? Math.round(submitted.length / tasks.length * 100) : 0;
  const average = tasks.length ? Math.round(tasks.reduce((sum, task) => sum + Number(task.progress || 0), 0) / tasks.length) : 0;
  const onTime = submitted.length
    ? Math.round(submitted.filter((task) => task.submittedAt?.slice(0, 10) <= task.deadline).length / submitted.length * 100)
    : 100;
  const applicationStatus = labelStatus(user?.applicationStatus || user?.status || "pending");
  const notify = (text) => { setToast(text); window.setTimeout(() => setToast(""), 3200); };

  const create = async (event) => {
    event.preventDefault(); setBusy(true);
    try {
      const task = await db.createTask(form, user);
      setTasks((all) => [...all, task]); setForm({ title: "", details: "", deadline: "" }); notify("Task created");
    } catch (error) { notify(error.message); } finally { setBusy(false); }
  };
  const saveUpdate = async (event) => {
    event.preventDefault(); setBusy(true);
    try {
      const task = await db.addDailyUpdate(update.taskId, update, user);
      setTasks((all) => all.map((item) => item.id === task.id ? task : item));
      setUpdate({ taskId: "", date: today(), work: "", hours: "", progress: 0 }); notify("Daily update saved");
    } catch (error) { notify(error.message); } finally { setBusy(false); }
  };
  const saveLeave = async (event) => {
    event.preventDefault(); setBusy(true);
    try {
      const item = await db.requestLeave(leave, user);
      setLeaves((all) => [...all, item]); setLeave({ from: today(), to: today(), reason: "" }); notify("Leave request recorded");
    } catch (error) { notify(error.message); } finally { setBusy(false); }
  };
  const chooseFile = (id, file) => {
    if (!file) return;
    if (!/\.(pdf|zip|docx|png|jpg)$/i.test(file.name)) return notify("Use a PDF, ZIP, DOCX, PNG or JPG file.");
    if (file.size > 10 * 1024 * 1024) return notify("File must be 10 MB or smaller.");
    setUpload((all) => ({ ...all, [id]: file }));
  };
  const submit = async (task) => {
    if (!upload[task.id]) return;
    if (!window.confirm("Submit this task? You will not be able to edit it afterward.")) return;
    try {
      const file = upload[task.id];
      const saved = await db.submitTask(task.id, { name: file.name, type: file.type, size: file.size, attachedAt: new Date().toISOString() }, user);
      setTasks((all) => all.map((item) => item.id === saved.id ? saved : item)); notify("Task submitted");
    } catch (error) { notify(error.message); }
  };
  const deleteTask = async (task) => {
    if (!window.confirm(`Delete ${task.title}?`)) return;
    await db.deleteTask(task.id, user);
    setTasks((all) => all.filter((item) => item.id !== task.id)); notify("Task deleted");
  };

  const links = [
    { id: "overview", label: "Overview", icon: FiLayers },
    { id: "applications", label: "My applications", icon: FiFileText },
    { id: "tasks", label: "Tasks", icon: FiCheckCircle },
    { id: "performance", label: "Performance", icon: FiTrendingUp },
    { id: "settings", label: "Settings", icon: FiSettings },
  ];
  const statCards = [
    { label: "Application status", value: applicationStatus, note: user?.domain || "Your selected domain", className: "sd-status-value" },
    { label: "Tasks status", value: `${submitted.length}/${tasks.length}`, note: `${openTasks.length} open task${openTasks.length === 1 ? "" : "s"}` },
    { label: "Performance avg.", value: `${average}%`, note: "Average task progress" },
    { label: "Next deadline", value: next ? dateText(next.deadline) : "—", note: next?.title || "No upcoming deadline" },
  ];
  const deadlineMin = useMemo(() => today(), []);
  const progressChart = tasks.length
    ? tasks.slice().sort((a, b) => a.deadline.localeCompare(b.deadline)).map((task, index) => ({
      label: `T${index + 1}`,
      value: Number(task.progress || 0),
    }))
    : [{ label: "Start", value: 0 }];

  return (
    <DashboardLayout title="Student workspace" subtitle="Stay on top of applications, tasks and your learning progress." links={links}>
      <main className="sd-content">
        {toast && <div className="sd-toast" role="status" aria-live="polite">{toast}</div>}

        <section className="sd-view sd-view-overview">
          <div className="sd-stats">{statCards.map((stat) => <article className="panel sd-stat" key={stat.label}><span>{stat.label}</span><strong className={stat.className}>{stat.value}</strong><small>{stat.note}</small></article>)}</div>
          <div className="sd-grid">
            <section className="panel sd-panel sd-wide"><div className="sd-heading"><div><span className="sd-kicker">[ PERFORMANCE OVERVIEW ]</span><h2>Progress at a glance</h2></div><b className="sd-completion">{average}%</b></div><div className="sd-overview-progress"><span style={{ width: `${average}%` }} /></div><div className="sd-overview-row"><span><FiActivity /> Average performance</span><b>{average}%</b></div><div className="sd-overview-row"><span><FiCheckCircle /> On-time submissions</span><b>{onTime}%</b></div><div className="sd-overview-row"><span><FiClock /> Current streak</span><b>{tasks.length ? "Active" : "Ready to start"}</b></div></section>
            <section className="panel sd-panel"><span className="sd-kicker">[ APPLICATION STATUS ]</span><h2>{applicationStatus}</h2><p className="sd-muted">Your {user?.domain || "program"} application is being tracked here.</p><div className="sd-status-track"><span className="is-done" /><span className={applicationStatus === "pending" ? "is-current" : "is-done"} /><span className={applicationStatus === "approved" || applicationStatus === "enrolled" ? "is-done" : ""} /></div><div className="sd-status-labels"><span>Submitted</span><span>Review</span><span>Decision</span></div></section>
            <section className="panel sd-panel"><span className="sd-kicker">[ TASKS OVERVIEW ]</span><h2>{openTasks.length ? `${openTasks.length} task${openTasks.length === 1 ? "" : "s"} in progress` : "All caught up"}</h2><p className="sd-muted">{submitted.length} submitted of {tasks.length} total tasks.</p><div className="sd-task-summary"><span><b>{completion}%</b><small>completion</small></span><span><b>{overdue.length}</b><small>overdue</small></span><span><b>{next ? dateText(next.deadline) : "—"}</b><small>next deadline</small></span></div></section>
            <section className="panel sd-panel sd-wide sd-chart-card"><div className="sd-heading"><div><span className="sd-kicker">[ TASK MOMENTUM ]</span><h2>Progress by task</h2></div><span className="sd-muted">Hover the graph</span></div><AreaChart data={progressChart} unit="%" /></section>
          </div>
        </section>

        <section className="sd-view sd-view-applications">
          <div className="sd-page-heading"><span className="sd-kicker">[ MY APPLICATIONS ]</span><h2>Application centre</h2><p>Review your application details and current admission status.</p></div>
          <div className="sd-grid">
            <section className="panel sd-panel sd-wide"><div className="sd-heading"><div><span className="sd-kicker">[ CURRENT APPLICATION ]</span><h2>{user?.domain || "Selected domain"}</h2></div><span className="sd-status approved">{applicationStatus}</span></div><div className="sd-application-details"><div><small>Applicant</small><b>{user?.name || "Student"}</b></div><div><small>Email</small><b>{user?.email || "Not available"}</b></div><div><small>Application status</small><b className="sd-highlight">{applicationStatus}</b></div></div></section>
            <section className="panel sd-panel"><span className="sd-kicker">[ NEXT STEPS ]</span><h2>Keep your profile ready</h2><ul className="sd-check-list"><li className="done"><FiCheckCircle /> Account created</li><li className={applicationStatus !== "pending" ? "done" : ""}><FiCheckCircle /> Application review</li><li className={applicationStatus === "approved" || applicationStatus === "enrolled" ? "done" : ""}><FiCheckCircle /> Enrollment decision</li></ul></section>
            <section className="panel sd-panel"><span className="sd-kicker">[ SUPPORT ]</span><h2>Need an update?</h2><p className="sd-muted">Your application status is refreshed whenever you sign in. Contact your program coordinator if any details need correcting.</p><button className="sd-button" onClick={() => notify("Your coordinator will review your request.")}>Request support</button></section>
          </div>
        </section>

        <section className="sd-view sd-view-tasks">
          <div className="sd-page-heading"><span className="sd-kicker">[ TASK WORKSPACE ]</span><h2>My tasks</h2><p>Create tasks, log progress and keep every deadline in view.</p></div>
          <div className="sd-stats">{[{ label: "Tasks total", value: tasks.length, note: "Across your projects" }, { label: "Submitted", value: submitted.length, note: "Ready for review" }, { label: "On-time rate", value: `${onTime}%`, note: "Submitted by deadline" }, { label: "Overdue", value: overdue.length, note: "Needs attention" }].map((stat) => <article className="panel sd-stat" key={stat.label}><span>{stat.label}</span><strong>{stat.value}</strong><small>{stat.note}</small></article>)}</div>
          <div className="sd-grid">
            <section className="panel sd-panel"><span className="sd-kicker">[ QUICK ADD ]</span><h2>New task</h2><form className="sd-form" onSubmit={create}><label>Task title<input required maxLength="100" value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} placeholder="e.g. Build the project dashboard" /></label><label>Project details<textarea required rows="3" value={form.details} onChange={(event) => setForm({ ...form, details: event.target.value })} placeholder="What are you working on?" /></label><div className="sd-inline"><label>Deadline<input type="date" required min={deadlineMin} value={form.deadline} onChange={(event) => setForm({ ...form, deadline: event.target.value })} /></label><label>Domain<input readOnly value={user?.domain || "Not set"} /></label></div><button className="sd-button" disabled={busy}><FiPlus /> Create task</button></form></section>
            <section className="panel sd-panel"><span className="sd-kicker">[ UP NEXT ]</span><h2>Deadlines</h2>{loading ? <div className="sd-skeleton"><i /><i /></div> : openTasks.length === 0 ? <div className="sd-empty"><FiCheckCircle /><b>All clear</b><span>No open deadlines.</span></div> : openTasks.sort((a, b) => a.deadline.localeCompare(b.deadline)).map((task) => <div className="sd-deadline" key={task.id}><span><b>{task.title}</b><small>{task.deadline}</small></span><b className={task.deadline < today() ? "sd-overdue" : ""}>{dateText(task.deadline)}</b></div>)}</section>
            <section className="panel sd-panel sd-wide"><div className="sd-heading"><div><span className="sd-kicker">[ WORKSPACE ]</span><h2>Task list</h2></div><span className="sd-count">{tasks.length} total</span></div>{loading ? <div className="sd-skeleton"><i /><i /><i /></div> : tasks.length === 0 ? <div className="sd-empty"><FiCalendar /><b>No tasks yet</b><span>Create a task to start tracking your project.</span></div> : <div className="sd-task-list">{tasks.map((task) => <article className="sd-task" key={task.id}><div className="sd-task-head"><div><h3>{task.title}</h3><p>{task.details}</p></div><span className={`sd-status ${task.status.replace(" ", "-")}`}>{labelStatus(task.status)}</span></div><div className="sd-task-meta"><span><FiCalendar /> Due {new Date(`${task.deadline}T12:00:00`).toLocaleDateString()} <em>({dateText(task.deadline)})</em></span>{task.status !== "submitted" && task.deadline < today() && <b className="sd-overdue">Overdue</b>}</div><div className="sd-progress"><span style={{ width: `${task.progress || 0}%` }} /><b>{task.progress || 0}%</b></div>{task.status === "submitted" ? <p className="sd-file">Submitted {task.files?.[0]?.name}</p> : <div className="sd-upload"><label className="sd-file-pick" onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); chooseFile(task.id, event.dataTransfer.files?.[0]); }}><FiUploadCloud /> {upload[task.id]?.name || "Attach file (PDF, ZIP, DOCX, PNG, JPG · max 10 MB)"}<input type="file" accept=".pdf,.zip,.docx,.png,.jpg" onChange={(event) => chooseFile(task.id, event.target.files?.[0])} /></label><button className="sd-button sd-secondary" disabled={!upload[task.id]} onClick={() => submit(task)}>Submit task</button><button className="sd-delete" onClick={() => deleteTask(task)}>Delete task</button></div>}</article>)}</div>}</section>
            <section className="panel sd-panel"><span className="sd-kicker">[ DAILY UPDATES ]</span><h2>Log progress</h2>{openTasks.length === 0 ? <p className="sd-muted">Create an open task to log an update.</p> : <form className="sd-form" onSubmit={saveUpdate}><label>Task<select required value={update.taskId} onChange={(event) => setUpdate({ ...update, taskId: event.target.value })}><option value="">Choose an open task</option>{openTasks.map((task) => <option key={task.id} value={task.id}>{task.title}</option>)}</select></label><div className="sd-inline"><label>Date<input required type="date" max={today()} value={update.date} onChange={(event) => setUpdate({ ...update, date: event.target.value })} /></label><label>Hours<input required type="number" min="0.25" max="24" step="0.25" value={update.hours} onChange={(event) => setUpdate({ ...update, hours: event.target.value })} /></label></div><label>What did you do?<textarea required rows="3" value={update.work} onChange={(event) => setUpdate({ ...update, work: event.target.value })} /></label><label>Progress: {update.progress}%<input type="range" min="0" max="100" step="5" value={update.progress} onChange={(event) => setUpdate({ ...update, progress: event.target.value })} /></label><button className="sd-button" disabled={busy}>Save daily update</button></form>}</section>
          </div>
        </section>

        <section className="sd-view sd-view-performance">
          <div className="sd-page-heading"><span className="sd-kicker">[ PERFORMANCE ]</span><h2>Your progress</h2><p>See how consistently you are moving your work forward.</p></div>
          <div className="sd-stats"><article className="panel sd-stat"><span>Performance average</span><strong>{average}%</strong><small>Across active tasks</small></article><article className="panel sd-stat"><span>Completion rate</span><strong>{completion}%</strong><small>Tasks submitted</small></article><article className="panel sd-stat"><span>On-time delivery</span><strong>{onTime}%</strong><small>Deadline success</small></article><article className="panel sd-stat"><span>Open workload</span><strong>{openTasks.length}</strong><small>Tasks remaining</small></article></div>
          <div className="sd-grid"><section className="panel sd-panel sd-wide"><div className="sd-heading"><div><span className="sd-kicker">[ PERFORMANCE OVERVIEW ]</span><h2>Task progress</h2></div><b className="sd-completion">{average}% avg.</b></div>{tasks.length ? <div className="sd-performance-list">{tasks.map((task) => <div key={task.id}><div><span>{task.title}</span><b>{task.progress || 0}%</b></div><div className="sd-overview-progress"><span style={{ width: `${task.progress || 0}%` }} /></div></div>)}</div> : <div className="sd-empty"><FiTrendingUp /><b>No performance data yet</b><span>Create a task and log progress to see your overview.</span></div>}</section><section className="panel sd-panel"><span className="sd-kicker">[ FEEDBACK LOOP ]</span><h2>Build your rhythm</h2><p className="sd-muted">Log daily updates regularly and submit before your deadlines to keep your performance score moving upward.</p><div className="sd-feature-line"><FiActivity /><span>Consistent updates improve visibility</span></div><div className="sd-feature-line"><FiCheckCircle /><span>On-time work builds your record</span></div></section></div>
        </section>

        <section className="sd-view sd-view-settings">
          <div className="sd-page-heading"><span className="sd-kicker">[ SETTINGS ]</span><h2>Workspace settings</h2><p>Manage your profile details and time away requests.</p></div>
          <div className="sd-grid"><section className="panel sd-panel"><span className="sd-kicker">[ PROFILE ]</span><h2>Account details</h2><form className="sd-form" onSubmit={(event) => { event.preventDefault(); notify("Profile preferences saved locally."); }}><label>Full name<input value={profile.name} onChange={(event) => setProfile({ ...profile, name: event.target.value })} /></label><label>Email<input value={profile.email} readOnly /></label><label>Domain<input value={user?.domain || "Not set"} readOnly /></label><button className="sd-button"><FiUser /> Save preferences</button></form></section><section className="panel sd-panel sd-wide"><span className="sd-kicker">[ TIME AWAY ]</span><h2>Request leave</h2><form className="sd-form sd-leave-form" onSubmit={saveLeave}><div className="sd-inline"><label>From<input required type="date" min={today()} value={leave.from} onChange={(event) => setLeave({ ...leave, from: event.target.value })} /></label><label>To<input required type="date" min={leave.from} value={leave.to} onChange={(event) => setLeave({ ...leave, to: event.target.value })} /></label></div><label>Reason <small>(required, at least 10 characters)</small><textarea required minLength="10" rows="3" value={leave.reason} onChange={(event) => setLeave({ ...leave, reason: event.target.value })} /></label><button className="sd-button" disabled={busy}><FiCalendar /> Send leave request</button></form>{leaves.map((item) => <p className="sd-leave-item" key={item.id}>{item.from} — {item.to}: {item.reason}</p>)}</section></div>
        </section>
      </main>
    </DashboardLayout>
  );
}
