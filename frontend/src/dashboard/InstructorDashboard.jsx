import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  FiBarChart2,
  FiCheckCircle,
  FiClock,
  FiDownload,
  FiFileText,
  FiHome,
  FiSearch,
  FiUsers,
  FiX,
} from "react-icons/fi";
import { useAuth } from "../auth/AuthContext";
import * as db from "../data/db";
import DashboardLayout from "./DashboardLayout";
import useInView from "../hooks/useInView";
import { AreaChart } from "./charts";
import "./instructor-dashboard.css";
import "./charts.css";

const FILTERS = ["All", "Pending", "Enrolled", "Rejected", "Blocked"];
const TASK_FILTERS = ["All", "Open", "Past deadline"];
const today = () => new Date().toISOString().slice(0, 10);
const ago = (date) => date
  ? new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(date))
  : "—";
const localDateTimeValue = (date) => {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
};

function Donut({ students }) {
  const colors = { enrolled: "#34d399", rejected: "#ff8a1f", blocked: "#ff4d6d" };
  const counts = ["enrolled", "rejected", "blocked"].map((status) => ({
    status,
    count: students.filter((student) => student.status === status).length,
    color: colors[status],
  }));
  const total = counts.reduce((sum, item) => sum + item.count, 0) || 1;
  const radius = 64;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;
  const [chartRef, chartSeen] = useInView(0.18);

  return (
    <div className="id-chart-wrap">
      <svg ref={chartRef} className="id-donut" viewBox="0 0 180 180" role="img"
        aria-label={counts.map((item) => `${item.status} ${item.count}`).join(", ")}>
        <circle cx="90" cy="90" r={radius} fill="none" stroke="rgba(255,255,255,.08)" strokeWidth="20" />
        {counts.map(({ status, count, color }) => {
          const length = count / total * circumference;
          const dashOffset = offset;
          offset += length;
          return (
            <circle key={status} cx="90" cy="90" r={radius} fill="none" stroke={color} strokeWidth="20"
              strokeDasharray={chartSeen ? `${Math.max(length - 3, 0)} ${circumference}` : `0 ${circumference}`}
              strokeDashoffset={-dashOffset} transform="rotate(-90 90 90)" className="id-slice" />
          );
        })}
        <text x="90" y="88" textAnchor="middle" className="id-donut-number">{counts.reduce((sum, item) => sum + item.count, 0)}</text>
        <text x="90" y="108" textAnchor="middle" className="id-donut-label">STUDENTS</text>
      </svg>
      <div className="id-legend" role="list" aria-label="Students by status">
        {counts.map((item) => (
          <div key={item.status} className="id-legend-item">
            <i style={{ background: item.color }} />{item.status}<b>{item.count}</b>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function InstructorDashboard() {
  const { user } = useAuth();
  const [dashboard, setDashboard] = useState(null);
  const [students, setStudents] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [filter, setFilter] = useState("All");
  const [query, setQuery] = useState("");
  const [taskFilter, setTaskFilter] = useState("All");
  const [selected, setSelected] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [review, setReview] = useState(null);
  const [toast, setToast] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [savingTask, setSavingTask] = useState(false);
  const [savingAction, setSavingAction] = useState(false);
  const [savingReview, setSavingReview] = useState(false);
  const [taskForm, setTaskForm] = useState({
    title: "",
    description: "",
    instructions: "",
    deadline: localDateTimeValue(new Date(Date.now() + 86400000)),
    maxMarks: "100",
    domainId: "",
  });
  const drawerRef = useRef(null);
  const refresh = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true);
    setError("");
    try {
      const [snapshot, roster, taskList] = await Promise.all([
        db.getInstructorDashboard(user),
        db.listStudents(user, { status: "all" }),
        db.listDomainTasks(user),
      ]);
      const taskSubmissions = await Promise.all(
        taskList.map(async (task) => {
          const rows = await db.listInstructorSubmissions(task.id, user);
          return rows.map((row) => ({
            ...row,
            taskTitle: task.title,
            taskDeadline: task.deadline,
            maxMarks: task.maxMarks,
          }));
        })
      );
      setDashboard(snapshot);
      setStudents(roster);
      setTasks(taskList);
      setSubmissions(taskSubmissions.flat());
    } catch (loadError) {
      setError(loadError.message || "Unable to load instructor dashboard data.");
      setToast(loadError.message || "Unable to load instructor dashboard data.");
    } finally {
      if (!quiet) setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    if (!dashboard?.domains?.length) return;
    setTaskForm((form) => ({
      ...form,
      domainId: form.domainId || (dashboard.domains.length === 1 ? dashboard.domains[0].id : ""),
    }));
  }, [dashboard?.domains]);

  const counts = useMemo(() => Object.fromEntries(
    ["Pending", "Enrolled", "Rejected", "Blocked"].map((status) => [
      status,
      students.filter((student) => student.status === status.toLowerCase()).length,
    ])
  ), [students]);
  const filtered = useMemo(() => students.filter((student) =>
    (filter === "All" || student.status === filter.toLowerCase()) &&
    `${student.name} ${student.email}`.toLowerCase().includes(query.toLowerCase())
  ), [students, filter, query]);
  const latestSubmissions = useMemo(() => {
    const latest = new Map();
    for (const submission of [...submissions].sort(
      (a, b) => new Date(b.submittedAt) - new Date(a.submittedAt)
    )) {
      const key = `${submission.taskId}:${submission.studentId}`;
      if (!latest.has(key)) latest.set(key, submission);
    }
    return [...latest.values()];
  }, [submissions]);
  const pendingReviews = latestSubmissions.filter((submission) => submission.status !== "reviewed");
  const visibleTasks = useMemo(() => tasks.filter((task) => {
    if (taskFilter === "Open") return new Date(task.deadline) >= new Date();
    if (taskFilter === "Past deadline") return new Date(task.deadline) < new Date();
    return true;
  }), [tasks, taskFilter]);
  const report = useMemo(() => students
    .filter((student) => student.applicationStatus === "selected")
    .map((student) => {
      const assigned = tasks.filter((task) =>
        task.domainId === student.domainId &&
        (!student.decidedAt || new Date(task.assignedAt) > new Date(student.decidedAt))
      );
      const studentSubmissions = latestSubmissions.filter((submission) =>
        assigned.some((task) => task.id === submission.taskId) &&
        submission.studentId === student.id
      );
      const submittedTaskIds = new Set(studentSubmissions.map((submission) => submission.taskId));
      const nextTask = assigned
        .filter((task) => !submittedTaskIds.has(task.id) && new Date(task.deadline) >= new Date())
        .sort((a, b) => new Date(a.deadline) - new Date(b.deadline))[0];
      return {
        ...student,
        tasksTotal: assigned.length,
        tasksSubmitted: submittedTaskIds.size,
        pendingReviews: studentSubmissions.filter((submission) => submission.status !== "reviewed").length,
        nextDeadline: nextTask ? new Date(nextTask.deadline).toLocaleString() : "—",
      };
    })
    .filter((student) =>
      (filter === "All" || student.status === filter.toLowerCase()) &&
      `${student.name} ${student.email}`.toLowerCase().includes(query.toLowerCase())
    ), [students, tasks, latestSubmissions, filter, query]);
  const learnerProgress = report.length
    ? report.slice(0, 8).map((student) => ({
      label: student.name.split(" ").at(-1)?.slice(0, 8) || "Learner",
      value: student.tasksTotal ? Math.round(student.tasksSubmitted / student.tasksTotal * 100) : 0,
    }))
    : [];
  const activity = useMemo(() => [
    ...tasks.map((task) => ({
      id: `task-${task.id}`,
      date: task.assignedAt,
      title: `Task created: ${task.title}`,
      detail: `${task.domainName || task.domain} · due ${new Date(task.deadline).toLocaleString()}`,
    })),
    ...submissions.map((submission) => ({
      id: `submission-${submission.id}`,
      date: submission.submittedAt,
      title: `${submission.studentName} submitted ${submission.taskTitle}`,
      detail: `${submission.status}${submission.originalFilename ? ` · ${submission.originalFilename}` : ""}`,
    })),
  ].filter((item) => item.date)
    .sort((a, b) => new Date(b.date) - new Date(a.date))
    .slice(0, 10), [tasks, submissions]);
  const toastMsg = (message) => {
    setToast(message);
    window.setTimeout(() => setToast(""), 3200);
  };

  const changeStatus = async (student, status) => {
    if (!student?.id || savingAction) return;
    setSavingAction(true);
    try {
      await db.setStudentStatus(student.id, status, user);
      setConfirm(null);
      await refresh(true);
      toastMsg(`${student.name} set to ${status}`);
    } catch (actionError) {
      toastMsg(actionError.message);
    } finally {
      setSavingAction(false);
    }
  };

  const openStudent = async (student) => {
    try {
      const details = await db.getStudentDetails(student.id, user);
      setSelected({
        ...details,
        id: details.studentId,
        name: details.fullName,
        domain: details.domainName,
        status: details.accessStatus === "blocked" ? "blocked" : details.status,
        report: report.find((item) => item.id === student.id),
      });
    } catch (detailError) {
      toastMsg(detailError.message);
    }
  };

  const saveTask = async (event) => {
    event.preventDefault();
    if (savingTask) return;
    setSavingTask(true);
    try {
      await db.createInstructorTask({
        ...taskForm,
        deadline: new Date(taskForm.deadline).toISOString(),
        maxMarks: Number(taskForm.maxMarks),
      }, user);
      setTaskForm((form) => ({
        ...form,
        title: "",
        description: "",
        instructions: "",
      }));
      await refresh(true);
      toastMsg("Task created");
    } catch (saveError) {
      toastMsg(saveError.message);
    } finally {
      setSavingTask(false);
    }
  };

  const saveReview = async (event) => {
    event.preventDefault();
    if (!review || savingReview) return;
    setSavingReview(true);
    try {
      await db.reviewTaskSubmission(review.submission.id, {
        marks: Number(review.marks),
        comments: review.comments.trim(),
      }, user);
      setReview(null);
      await refresh(true);
      toastMsg("Feedback saved");
    } catch (reviewError) {
      toastMsg(reviewError.message);
    } finally {
      setSavingReview(false);
    }
  };

  const exportCsv = () => {
    const headers = ["Name", "Email", "Status", "Assigned tasks", "Submitted tasks", "Pending reviews", "Next deadline"];
    const rows = report.map((student) => [
      student.name,
      student.email,
      student.status,
      student.tasksTotal,
      student.tasksSubmitted,
      student.pendingReviews,
      student.nextDeadline,
    ]);
    const csv = [headers, ...rows].map((row) =>
      row.map((value) => `"${String(value ?? "").replaceAll('"', '""')}"`).join(",")
    ).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "instructor-student-report.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  const domains = dashboard?.domains ?? [];
  const links = [
    { id: "overview", label: "Overview", icon: FiHome },
    { id: "requests", label: "Students", icon: FiUsers },
    { id: "report", label: "Student report", icon: FiBarChart2 },
    { id: "tasks", label: "Assigned tasks", icon: FiFileText },
    { id: "activity", label: "Recent activity", icon: FiClock },
  ];

  return (
    <DashboardLayout
      links={links}
      title="Instructor workspace"
      subtitle="Manage your students, assigned tasks and reviews."
      notificationsEnabled={false}
    >
      <main className="id-page" id="overview">
        {toast && <div className="id-toast" role="status" aria-live="polite">{toast}</div>}
        {error && (
          <div className="id-error" role="alert">
            <span>{error}</span>
            <button type="button" onClick={() => refresh()}>Retry</button>
          </div>
        )}

        <section className="panel id-panel id-profile">
          <div>
            <span className="id-kicker">[ INSTRUCTOR PROFILE ]</span>
            <h2>{user?.name || "Instructor"}</h2>
            <p>{user?.email || "Email unavailable"}</p>
          </div>
          <div className="id-domain-list">
            <span className="id-muted">Assigned domain{domains.length === 1 ? "" : "s"}</span>
            {domains.length
              ? domains.map((domain) => <span className="id-domain-chip" key={domain.id}>{domain.name}</span>)
              : <span className="id-muted">No active domain assignments</span>}
          </div>
        </section>

        <div className="id-topstats">
          <article className="panel id-stat"><span>Relevant students</span><b>{loading ? "—" : students.length}</b><small>Visible to your account</small></article>
          <article className="panel id-stat"><span>Pending requests</span><b className="pending">{loading ? "—" : counts.Pending || 0}</b><small>Awaiting a decision</small></article>
          <article className="panel id-stat"><span>Assigned tasks</span><b>{loading ? "—" : tasks.length}</b><small>{loading ? "Loading" : `${tasks.filter((task) => new Date(task.deadline) >= new Date()).length} with future deadlines`}</small></article>
          <article className="panel id-stat"><span>Pending reviews</span><b>{loading ? "—" : pendingReviews.length}</b><small>{loading ? "Loading" : `${submissions.length} total submissions`}</small></article>
        </div>

        <div className="id-layout">
          <section className="panel id-panel id-request-panel" id="requests">
            <div className="id-section-head">
              <div><span className="id-kicker">[ STUDENT ACCESS ]</span><h2>Requests and roster</h2></div>
              <label className="id-search"><FiSearch /><input aria-label="Search students" placeholder="Search name or email" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
            </div>
            <div className="id-filters" role="group" aria-label="Filter student statuses">
              {FILTERS.map((item) => <button type="button" key={item} className={filter === item ? "active" : ""} onClick={() => setFilter(item)}>{item}<b>{item === "All" ? students.length : counts[item] || 0}</b></button>)}
            </div>
            {loading ? <div className="id-skeleton"><i /><i /><i /></div>
              : filtered.length === 0 ? <div className="id-empty"><FiUsers /><b>No students match</b><span>Try a different status or search.</span></div>
                : <div className="id-request-list">{filtered.map((student) => (
                  <article className="id-student-row" key={student.id}>
                    <button type="button" className="id-student-main" onClick={() => openStudent(student)}>
                      <span className="id-avatar">{student.name.split(" ").at(-1)}</span>
                      <span><b>{student.name}</b><small>{student.email} · Applied {ago(student.appliedAt)}</small></span>
                    </button>
                    <span className={`id-badge ${student.status}`}>{student.status}</span>
                    <div className="id-actions">
                      {student.status === "pending" && <>
                        <button type="button" className="enrol" disabled={savingAction} onClick={() => changeStatus(student, "enrolled")}>Enrol</button>
                        <button type="button" className="reject" disabled={savingAction} onClick={() => setConfirm({ student, status: "rejected" })}>Reject</button>
                      </>}
                      {student.status === "enrolled" && <button type="button" className="block" disabled={savingAction} onClick={() => setConfirm({ student, status: "blocked" })}>Block</button>}
                      {student.status === "blocked" && <button type="button" className="enrol" disabled={savingAction} onClick={() => changeStatus(student, "unblocked")}>Unblock</button>}
                    </div>
                  </article>
                ))}</div>}
          </section>

          <section className="panel id-panel id-chart-panel">
            <span className="id-kicker">[ DOMAIN SNAPSHOT ]</span><h2>Students by status</h2>
            {loading ? <div className="id-skeleton"><i /><i /></div> : <Donut students={students} />}
          </section>

          <section className="panel id-panel id-wide id-chart-card">
            <div className="id-section-head"><div><span className="id-kicker">[ LEARNER PROGRESS ]</span><h2>Assigned task submissions</h2></div><span className="id-muted">Submitted tasks / assigned tasks</span></div>
            {loading ? <div className="id-skeleton"><i /><i /></div>
              : learnerProgress.length ? <AreaChart data={learnerProgress} unit="%" />
                : <div className="id-empty"><FiBarChart2 /><b>No enrolled-student task data yet</b><span>Progress appears after students receive an assigned task.</span></div>}
          </section>

          <section className="panel id-panel id-wide" id="report">
            <div className="id-section-head"><div><span className="id-kicker">[ REPORTING ]</span><h2>Student task progress</h2></div><button type="button" className="id-export" disabled={!report.length} onClick={exportCsv}><FiDownload /> Download CSV</button></div>
            <p className="id-shared-filter">Counts use your assigned tasks and each student’s latest submission.</p>
            <div className="id-table-scroll"><table className="id-table">
              <thead><tr><th>Name</th><th>Status</th><th>Assigned tasks</th><th>Submitted</th><th>Pending reviews</th><th>Next deadline</th></tr></thead>
              <tbody>
                {loading ? <tr><td colSpan="6">Loading student report…</td></tr>
                  : report.length === 0 ? <tr><td colSpan="6">No selected students are currently visible to this instructor.</td></tr>
                    : report.map((student) => <tr key={student.id}>
                      <td><button type="button" className="id-row-link" onClick={() => openStudent(student)}>{student.name}</button></td>
                      <td><span className={`id-badge ${student.status}`}>{student.status}</span></td>
                      <td>{student.tasksTotal}</td><td>{student.tasksSubmitted}</td><td>{student.pendingReviews}</td><td>{student.nextDeadline}</td>
                    </tr>)}
              </tbody>
            </table></div>
          </section>

          <section className="panel id-panel id-wide" id="tasks">
            <div className="id-section-head"><div><span className="id-kicker">[ INSTRUCTOR-ASSIGNED TASKS ]</span><h2>Create a task</h2></div></div>
            {domains.length === 0
              ? <div className="id-empty"><FiFileText /><b>No assigned domain available</b><span>Ask a manager to assign an active domain before creating tasks.</span></div>
              : <form className="id-task-form" onSubmit={saveTask}>
                <label>Task title<input required minLength="2" maxLength="200" value={taskForm.title} onChange={(event) => setTaskForm({ ...taskForm, title: event.target.value })} /></label>
                <label>Description<textarea required maxLength="5000" rows="3" value={taskForm.description} onChange={(event) => setTaskForm({ ...taskForm, description: event.target.value })} /></label>
                <label>Instructions <span className="id-muted">(optional)</span><textarea maxLength="5000" rows="2" value={taskForm.instructions} onChange={(event) => setTaskForm({ ...taskForm, instructions: event.target.value })} /></label>
                <div className="id-task-form-row">
                  <label>Deadline<input required type="datetime-local" min={localDateTimeValue(new Date())} value={taskForm.deadline} onChange={(event) => setTaskForm({ ...taskForm, deadline: event.target.value })} /></label>
                  <label>Maximum marks<input required type="number" min="0.01" max="1000" step="0.01" value={taskForm.maxMarks} onChange={(event) => setTaskForm({ ...taskForm, maxMarks: event.target.value })} /></label>
                  {domains.length > 1 && <label>Assigned domain<select required value={taskForm.domainId} onChange={(event) => setTaskForm({ ...taskForm, domainId: event.target.value })}><option value="">Choose a domain</option>{domains.map((domain) => <option key={domain.id} value={domain.id}>{domain.name}</option>)}</select></label>}
                </div>
                <button type="submit" className="id-primary-button" disabled={savingTask}>{savingTask ? "Creating…" : "Create assigned task"}</button>
              </form>}
          </section>

          <section className="panel id-panel id-wide">
            <div className="id-section-head"><div><span className="id-kicker">[ TASK MANAGEMENT ]</span><h2>Your assigned tasks</h2></div></div>
            <div className="id-filters" role="group" aria-label="Filter assigned tasks">{TASK_FILTERS.map((item) => <button type="button" key={item} className={taskFilter === item ? "active" : ""} onClick={() => setTaskFilter(item)}>{item}</button>)}</div>
            {loading ? <div className="id-skeleton"><i /><i /></div>
              : visibleTasks.length === 0 ? <div className="id-empty"><FiFileText /><b>No assigned tasks</b><span>Tasks you create for your assigned domains will appear here.</span></div>
                : <div className="id-table-scroll"><table className="id-table">
                  <thead><tr><th>Title</th><th>Domain</th><th>Deadline</th><th>Maximum marks</th><th>Submitted students</th><th>Expected students</th></tr></thead>
                  <tbody>{visibleTasks.map((task) => <tr key={task.id}>
                    <td>
                      {task.title}
                      <small className="id-cell-detail">{task.description}</small>
                      {task.instructions && <small className="id-cell-detail">Instructions: {task.instructions}</small>}
                    </td>
                    <td>{task.domainName || task.domain || "—"}</td>
                    <td>{new Date(task.deadline).toLocaleString()}</td>
                    <td>{task.maxMarks}</td>
                    <td>{task.studentsSubmitted ?? task.submissionCount}</td>
                    <td>{task.studentsExpected ?? task.studentCount}</td>
                  </tr>)}</tbody>
                </table></div>}
          </section>

          <section className="panel id-panel id-wide" id="reviews">
            <div className="id-section-head"><div><span className="id-kicker">[ SUBMISSIONS ]</span><h2>Pending reviews</h2></div><span className="id-count">{pendingReviews.length}</span></div>
            {loading ? <div className="id-skeleton"><i /><i /></div>
              : pendingReviews.length === 0 ? <div className="id-empty"><FiCheckCircle /><b>No pending reviews</b><span>New student submissions for your tasks will appear here.</span></div>
                : <div className="id-table-scroll"><table className="id-table">
                  <thead><tr><th>Student</th><th>Task</th><th>Submitted</th><th>Status</th><th>Work</th><th>Review</th></tr></thead>
                  <tbody>{pendingReviews.map((submission) => <tr key={submission.id}>
                    <td>{submission.studentName}</td><td>{submission.taskTitle}</td>
                    <td>{new Date(submission.submittedAt).toLocaleString()}</td>
                    <td><span className={`id-badge ${submission.status}`}>{submission.status}</span></td>
                    <td>{submission.repositoryUrl
                      ? <a href={submission.repositoryUrl} target="_blank" rel="noreferrer">Repository</a>
                      : submission.hasFile
                        ? <a href={db.getSubmissionFileUrl(submission.id)}>Download {submission.originalFilename || "file"}</a>
                        : "—"}</td>
                    <td><button type="button" className="id-primary-button" onClick={() => setReview({ submission, marks: "", comments: "" })}>Review</button></td>
                  </tr>)}</tbody>
                </table></div>}
          </section>

          <section className="panel id-panel id-wide" id="activity">
            <div className="id-section-head"><div><span className="id-kicker">[ RECENT ACTIVITY ]</span><h2>Task and submission activity</h2></div></div>
            {loading ? <div className="id-skeleton"><i /><i /></div>
              : activity.length === 0 ? <p className="id-muted">Task creation and student submission activity will appear here.</p>
                : <div className="id-activity-list">{activity.map((item) => <article className="id-activity-item" key={item.id}>
                  <span><b>{item.title}</b><small>{item.detail}</small></span><time>{ago(item.date)}</time>
                </article>)}</div>}
          </section>
        </div>

        {confirm && <div className="id-backdrop" onMouseDown={(event) => event.target === event.currentTarget && setConfirm(null)}>
          <section className="id-modal" role="dialog" aria-modal="true" aria-labelledby="id-confirm-title">
            <button type="button" className="id-close" aria-label="Close" onClick={() => setConfirm(null)}><FiX /></button>
            <span className="id-kicker">[ CONFIRM ACTION ]</span>
            <h2 id="id-confirm-title">{confirm.status === "blocked" ? `Block ${confirm.student.name}?` : `Reject ${confirm.student.name}?`}</h2>
            <p>{confirm.status === "blocked" ? "They will lose access to their student account." : "This student application will be rejected."}</p>
            <div className="id-modal-actions">
              <button type="button" className="quiet" disabled={savingAction} onClick={() => setConfirm(null)}>Cancel</button>
              <button type="button" className={confirm.status === "blocked" ? "block" : "reject"} disabled={savingAction} onClick={() => changeStatus(confirm.student, confirm.status)}>
                {savingAction ? "Saving…" : confirm.status === "blocked" ? "Block student" : "Reject application"}
              </button>
            </div>
          </section>
        </div>}

        {review && <div className="id-backdrop" onMouseDown={(event) => event.target === event.currentTarget && !savingReview && setReview(null)}>
          <section className="id-modal id-review-modal" role="dialog" aria-modal="true" aria-labelledby="id-review-title">
            <button type="button" className="id-close" aria-label="Close review" disabled={savingReview} onClick={() => setReview(null)}><FiX /></button>
            <span className="id-kicker">[ SUBMISSION REVIEW ]</span>
            <h2 id="id-review-title">{review.submission.taskTitle}</h2>
            <p>{review.submission.studentName} · {ago(review.submission.submittedAt)}</p>
            <form className="id-review-form" onSubmit={saveReview}>
              <label>Marks (maximum {review.submission.maxMarks})<input required type="number" min="0" max={review.submission.maxMarks} step="0.01" value={review.marks} onChange={(event) => setReview({ ...review, marks: event.target.value })} /></label>
              <label>Feedback<textarea maxLength="5000" rows="4" value={review.comments} onChange={(event) => setReview({ ...review, comments: event.target.value })} /></label>
              <div className="id-modal-actions">
                <button type="button" className="quiet" disabled={savingReview} onClick={() => setReview(null)}>Cancel</button>
                <button type="submit" className="enrol" disabled={savingReview}>{savingReview ? "Saving…" : "Save feedback"}</button>
              </div>
            </form>
          </section>
        </div>}

        {selected && <div className="id-backdrop" onMouseDown={(event) => event.target === event.currentTarget && setSelected(null)}>
          <aside ref={drawerRef} className="id-drawer" role="dialog" aria-modal="true" aria-labelledby="id-drawer-title">
            <button type="button" className="id-close" aria-label="Close student details" onClick={() => setSelected(null)}><FiX /></button>
            <span className="id-kicker">[ STUDENT DETAILS ]</span><h2 id="id-drawer-title">{selected.name}</h2>
            <p>{selected.email} · {selected.domain}</p><span className={`id-badge ${selected.status}`}>{selected.status}</span>
            <h3>Assigned task progress</h3>
            {selected.report
              ? <article className="id-detail-card"><b>{selected.report.tasksSubmitted} of {selected.report.tasksTotal} tasks submitted</b><p>{selected.report.pendingReviews} pending reviews · next deadline {selected.report.nextDeadline}</p></article>
              : <p className="id-muted">No assigned-task progress is available for this student.</p>}
            <h3>Application history</h3>
            {selected.history?.length
              ? selected.history.map((item, index) => <p className="id-detail-line" key={`${item.createdAt}-${index}`}>{item.newStatus} · {ago(item.createdAt)}{item.reason ? ` · ${item.reason}` : ""}</p>)
              : <p className="id-muted">No application history.</p>}
          </aside>
        </div>}
      </main>
    </DashboardLayout>
  );
}
