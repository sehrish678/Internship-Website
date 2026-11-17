import { FiActivity, FiArrowRight, FiCalendar, FiCheck, FiCheckCircle, FiClock, FiMessageSquare, FiSend } from "react-icons/fi";
import "./SmartLabStudentDashboard.css";

const today = () => new Date().toISOString().slice(0, 10);
const formatDate = (date) => date ? new Date(`${date}T00:00:00`).toLocaleDateString([], { month: "short", day: "numeric" }) : "No deadline";
const statusText = (task) => task.status === "submitted" ? "Submitted" : task.status === "in progress" ? "In progress" : "Pending";

export default function SmartLabStudentDashboard({ studentName = "Student", labName = "My domain", tasks = [], loading = false, onSubmitDailyUpdate, onViewProjectPlan, onReportBlocker }) {
  const openTasks = tasks.filter((task) => task.status !== "submitted");
  const completeCount = tasks.length - openTasks.length;
  const completion = tasks.length ? Math.round(completeCount / tasks.length * 100) : 0;
  const dueToday = openTasks.filter((task) => task.deadline === today()).length;
  const updates = tasks.flatMap((task) => (task.updates || []).map((update) => ({ ...update, taskTitle: task.title })));
  const todayUpdate = updates.filter((update) => (update.date || "").slice(0, 10) === today()).sort((a, b) => (b.timestamp || "").localeCompare(a.timestamp || ""))[0];
  const taskOrder = (a, b) => (a.deadline || "9999").localeCompare(b.deadline || "9999");
  const recentTasks = [...openTasks].sort(taskOrder).concat(tasks.filter((task) => task.status === "submitted").sort(taskOrder)).slice(0, 4);
  const nextTask = [...openTasks].sort((a, b) => (a.deadline || "9999").localeCompare(b.deadline || "9999"))[0];
  const averageProgress = tasks.length ? Math.round(tasks.reduce((sum, task) => sum + Number(task.progress || (task.status === "submitted" ? 100 : 0)), 0) / tasks.length) : 0;
  const latestUpdate = [...updates].sort((a, b) => (b.date || "").localeCompare(a.date || ""))[0];
  const weekly = Array.from({ length: 5 }, (_, index) => {
    const date = new Date();
    date.setDate(date.getDate() - ((date.getDay() + 6) % 7) + index);
    const key = date.toISOString().slice(0, 10);
    const dayUpdates = updates.filter((update) => (update.date || "").slice(0, 10) === key);
    return { label: date.toLocaleDateString([], { weekday: "short" }), hours: dayUpdates.reduce((sum, update) => sum + Number(update.hours || 0), 0) };
  });
  const maxHours = Math.max(1, ...weekly.map((day) => day.hours));

  return (
    <div className="sl-dashboard-root">
      <div className="sl-top-bar">
        <div className="sl-top-left-chips">
          <span className="sl-chip-pill"><FiActivity /> {labName}</span>
          <span className="sl-chip-pill"><FiCheckCircle /> {tasks.length} tasks</span>
          <span className="sl-chip-pill"><FiCalendar /> {updates.length} updates</span>
        </div>
        <button type="button" className="sl-btn-submit-update" onClick={onSubmitDailyUpdate}><FiSend /> Submit daily update</button>
      </div>

      <div className="sl-page-heading"><h2>{studentName}&apos;s Dashboard</h2><p>Track your tasks and share your learning progress.</p></div>

      <div className="sl-main-grid">
        <div className="sl-left-content">
          <div className="sl-kpi-row">
            <article className="sl-card sl-kpi-card"><div className="sl-kpi-head"><span className="sl-icon-circle sl-icon-green"><FiCheck /></span><span className="sl-kpi-label">Completed tasks</span></div><div className="sl-kpi-val">{completeCount} / {tasks.length}</div><div className="sl-kpi-progress-bar"><div className="sl-progress-fill sl-fill-green" style={{ width: `${completion}%` }} /></div><span className="sl-kpi-sub-text sl-text-green">{completion}% completed</span></article>
            <article className="sl-card sl-kpi-card"><div className="sl-kpi-head"><span className="sl-icon-circle sl-icon-purple"><FiCalendar /></span><span className="sl-kpi-label">Due today</span></div><div className="sl-kpi-val">{dueToday}</div><div className="sl-kpi-progress-bar"><div className="sl-progress-fill sl-fill-purple" style={{ width: `${Math.min(dueToday * 20, 100)}%` }} /></div><span className="sl-kpi-sub-text sl-text-purple">Open tasks due today</span></article>
            <article className="sl-card sl-kpi-card"><div className="sl-kpi-head"><span className="sl-icon-circle sl-icon-purple"><FiMessageSquare /></span><span className="sl-kpi-label">Daily update</span></div><div className="sl-kpi-val sl-val-muted">{todayUpdate ? "Submitted" : "Not submitted"}</div><div className="sl-kpi-progress-bar"><div className="sl-progress-fill sl-fill-purple" style={{ width: todayUpdate ? "100%" : "0%" }} /></div><button className="sl-link-sub-text" onClick={onSubmitDailyUpdate}>{todayUpdate ? "Add another update" : "Submit your update"}</button></article>
          </div>

          <div className="sl-charts-row">
            <article className="sl-card sl-chart-card sl-donut-card"><h3 className="sl-card-title">My project progress</h3><div className="sl-donut-wrap"><div className="sl-donut-svg-wrap"><svg viewBox="0 0 160 160" className="sl-donut-svg" aria-label={`${averageProgress}% average task progress`}><circle cx="80" cy="80" r="60" fill="none" stroke="rgba(255,255,255,.08)" strokeWidth="18"/><circle cx="80" cy="80" r="60" fill="none" stroke="#a3e635" strokeWidth="18" strokeDasharray={`${2 * Math.PI * 60}`} strokeDashoffset={`${2 * Math.PI * 60 * (1 - averageProgress / 100)}`} transform="rotate(-90 80 80)" strokeLinecap="round"/></svg><div className="sl-donut-center-text"><b>{averageProgress}%</b><span>Avg progress</span></div></div><div className="sl-donut-legend"><div className="sl-legend-row"><i className="sl-dot sl-dot-lime"/><b>{averageProgress}%</b><span>Progress</span></div><div className="sl-legend-row"><i className="sl-dot sl-dot-muted"/><b>{100 - averageProgress}%</b><span>Remaining</span></div></div></div></article>

            <article className="sl-card sl-chart-card sl-weekly-card"><div className="sl-weekly-head"><h3 className="sl-card-title">My weekly activity</h3><span className="sl-week-total">{weekly.reduce((sum, day) => sum + day.hours, 0)}h logged</span></div><div className="sl-activity-chart">{weekly.map((day) => <div className="sl-activity-day" key={day.label}><span>{day.hours}h</span><div className="sl-activity-track"><i style={{ height: `${Math.max(day.hours ? 12 : 0, day.hours / maxHours * 100)}%` }} /></div><small>{day.label}</small></div>)}</div></article>
          </div>

          <article className="sl-card sl-tasks-card"><h3 className="sl-card-title">Upcoming tasks</h3>{loading ? <p className="sl-empty">Loading your tasks…</p> : recentTasks.length ? <div className="sl-tasks-table"><div className="sl-table-head"><span className="sl-th-task">Task</span><span className="sl-th-status">Status</span><span className="sl-th-due">Due</span><span /></div>{recentTasks.map((task) => <button type="button" className="sl-table-row" key={task.id} onClick={onViewProjectPlan}><span className="sl-td-task"><FiCheckCircle className="sl-task-icon"/><b>{task.title}</b></span><span className="sl-td-status"><span className={`sl-status-pill ${task.status === "submitted" ? "sl-pill-green" : task.status === "in progress" ? "sl-pill-blue" : "sl-pill-orange"}`}>{statusText(task)}</span></span><span className={`sl-td-due ${task.status !== "submitted" && task.deadline <= today() ? "sl-due-today" : ""}`}>{formatDate(task.deadline)}</span><span className="sl-td-action"><FiArrowRight /></span></button>)}</div> : <p className="sl-empty">No tasks yet. Your assigned tasks will appear here.</p>}</article>
        </div>

        <aside className="sl-right-content">
          <article className="sl-card sl-plan-card"><h3 className="sl-card-title">My project plan</h3><div className="sl-plan-list"><div className="sl-plan-row"><FiActivity className="sl-plan-icon"/><div className="sl-plan-info"><small>Domain</small><b>{labName || "Not assigned"}</b></div></div><div className="sl-plan-row"><FiCheckCircle className="sl-plan-icon"/><div className="sl-plan-info"><small>Next task</small><b>{nextTask?.title || "No open tasks"}</b></div></div><div className="sl-plan-row"><FiClock className="sl-plan-icon"/><div className="sl-plan-info"><small>Deadline</small><b className={nextTask?.deadline === today() ? "sl-due-today" : ""}>{nextTask ? formatDate(nextTask.deadline) : "—"}</b></div></div></div><button type="button" className="sl-btn-outline-dark" onClick={onViewProjectPlan}>View my tasks</button></article>
          <article className="sl-card sl-feedback-card"><div className="sl-feedback-head"><span className="sl-icon-circle sl-icon-purple"><FiMessageSquare /></span><h3 className="sl-card-title">Latest update</h3></div><p className="sl-feedback-text">{latestUpdate ? <>{latestUpdate.work} <small>{latestUpdate.date} · {latestUpdate.taskTitle}</small></> : "Your submitted progress updates will appear here."}</p></article>
          <article className="sl-card sl-daily-update-card"><h3 className="sl-card-title">Daily update</h3><p className="sl-update-note">{todayUpdate ? "You have shared an update today." : "Share what you completed and what comes next."}</p><div className="sl-update-actions"><button type="button" className="sl-btn-add-update" onClick={onSubmitDailyUpdate}><FiSend /> {todayUpdate ? "Add update" : "Submit update"}</button><button type="button" className="sl-btn-blocker" onClick={onReportBlocker}>Report a blocker</button></div></article>
        </aside>
      </div>
    </div>
  );
}
