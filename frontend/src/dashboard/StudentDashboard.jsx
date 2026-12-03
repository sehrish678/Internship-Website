import StudentOverview from "./StudentOverview";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  FiActivity, FiCalendar, FiCheckCircle, FiClock,
  FiMessageCircle, FiPlus, FiSettings, FiTrendingUp, FiUploadCloud,
  FiHome, FiAlertCircle, FiFileText, FiArrowUpRight, FiCheck,
  FiSearch, FiImage, FiArrowRight, FiLink, FiPaperclip,
  FiExternalLink, FiRefreshCw, FiShield, FiX,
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
function ProgressRing({ percentage = 85, label, color = "#5aa2fa" }) {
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
function SparkBars({ heights = [45, 60, 80, 55, 90, 70, 100], color = "#5aa2fa" }) {
  return (
    <div className="vx-spark-bars" aria-hidden="true">
      {heights.map((h, i) => (
        <span
          key={i}
          className="vx-spark-bar"
          style={{
            height: `${h}%`,
            background: `linear-gradient(180deg, ${color}, #0147a3)`,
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
  const [leaveSummary, setLeaveSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState("");
  const [busy, setBusy] = useState(false);

  /* Task form */
  const [form, setForm] = useState({ title: "", details: "", deadline: "" });
  const [showCreateTask, setShowCreateTask] = useState(false);
  const [taskTab, setTaskTab] = useState("active");
  const [taskSearch, setTaskSearch] = useState("");
  const [drawerTask, setDrawerTask] = useState(null); // task detail drawer
  const [upload, setUpload] = useState({});
  const [confirmSubmit, setConfirmSubmit] = useState(null); // task to confirm-submit
  const [imgErrorId, setImgErrorId] = useState(null);
  const [drawerImgSrc, setDrawerImgSrc] = useState(null);

  /* Daily update form */
  const emptyUpdateForm = () => ({
    taskId: "",
    date: today(),
    work: "",
    hours: "",
    claimedProgress: "",
    evidenceUrl: "",
    file: null,
    resubmitUpdateId: null,
  });
  const [update, setUpdate] = useState(emptyUpdateForm);
  const [evidencePreview, setEvidencePreview] = useState(null);

  /* Leave form */
  const [leave, setLeave] = useState({ from: today(), to: today(), reason: "" });

  /* Section nav (controlled by parent DashboardLayout) */
  const [section, setSection] = useState("dashboard");

  /* Messages – pre-open a user thread */
  const [msgTarget, setMsgTarget] = useState(null);

  const notify = (text) => { setToast(text); setTimeout(() => setToast(""), 3400); };

  const refreshLeaves = async () => {
    try {
      const summary = await db.listLeaveSummary(user);
      setLeaves(summary.leaves);
      setLeaveSummary(summary.balance);
    } catch (_) {
      // Leave refresh error handled during main refresh
    }
  };

  const refresh = async () => {
    setLoading(true);
    try {
      await db.runChecks(user);
      const [t, summary] = await Promise.all([
        db.listTasks(user),
        db.listLeaveSummary(user),
      ]);
      setTasks(t);
      setLeaves(summary.leaves);
      setLeaveSummary(summary.balance);
    } catch (err) {
      notify(err.message);
    } finally { setLoading(false); }
  };
  useEffect(() => { refresh(); }, [user?.id]);
  useEffect(() => {
    if (section === "leave" || section === "settings") {
      refreshLeaves();
    }
  }, [section]);

  /* ── derived data ── */
  const isTaskDone = (t) => t.status === "submitted" || t.status === "completed";
  const openTasks = tasks.filter((t) => !isTaskDone(t));
  const submitted = tasks.filter(isTaskDone);
  const scopedTasks = taskTab === "submitted" ? submitted : openTasks;
  const visibleTasks = scopedTasks.filter((task) =>
    `${task.title} ${task.details || ""} ${task.status || ""}`
      .toLowerCase()
      .includes(taskSearch.trim().toLowerCase())
  );
  const leaveBalance = useMemo(
    () => leaveSummary ?? db.computeLeaveBalance(leaves),
    [leaveSummary, leaves]
  );

  /* ── task actions ── */
  const deadlineMin = useMemo(() => today(), []);

  const createTask = async (e) => {
    e.preventDefault(); setBusy(true);
    try {
      const t = await db.createTask(form, user);
      setTasks((all) => [...all, t]); setForm({ title: "", details: "", deadline: "" }); setShowCreateTask(false); notify("Task created");
    } catch (err) { notify(err.message); } finally { setBusy(false); }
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
      const saved = await db.submitTask(task.id, file, user);
      setTasks((all) => all.map((t) => t.id === saved.id ? saved : t));
      setUpload((all) => {
        const next = { ...all };
        delete next[task.id];
        return next;
      });
      if (drawerTask?.id === saved.id) setDrawerTask(null);
      notify("Task submitted ✓");
    } catch (err) { notify(err.message); } finally { setBusy(false); }
  };

  /* ── daily update ── */
  const chooseEvidenceFile = (file) => {
    if (!file) return;
    if (!/\.(pdf|zip|docx|png|jpg|jpeg|txt)$/i.test(file.name)) {
      return notify("Use PNG, JPG, PDF, DOCX, ZIP, or TXT (max 10 MB).");
    }
    if (file.size > 10 * 1024 * 1024) return notify("Evidence file must be 10 MB or smaller.");
    setUpdate((current) => ({ ...current, file }));
  };

  const openEvidence = async (entry) => {
    if (entry.evidenceFileUrl) {
      try {
        const res = await fetch(db.resolveApiUrl(entry.evidenceFileUrl), { credentials: "include" });
        if (!res.ok) throw new Error("Unable to load evidence attachment.");
        const blob = await res.blob();
        const objectUrl = URL.createObjectURL(blob);
        const isImage =
          (entry.evidenceMimeType || blob.type || "").startsWith("image/") ||
          /\.(png|jpe?g|webp|gif)$/i.test(entry.evidenceName || "");
        if (isImage) {
          setEvidencePreview((prev) => {
            if (prev?.objectUrl) URL.revokeObjectURL(prev.objectUrl);
            return { objectUrl, name: entry.evidenceName || "Work evidence" };
          });
        } else {
          window.open(objectUrl, "_blank", "noopener,noreferrer");
          setTimeout(() => URL.revokeObjectURL(objectUrl), 60000);
        }
      } catch (err) {
        notify(err.message);
      }
      return;
    }
    if (entry.evidenceUrl) {
      window.open(entry.evidenceUrl, "_blank", "noopener,noreferrer");
    }
  };

  const closeEvidencePreview = () => {
    setEvidencePreview((prev) => {
      if (prev?.objectUrl) URL.revokeObjectURL(prev.objectUrl);
      return null;
    });
  };

  const startRevision = (entry) => {
    setUpdate({
      taskId: entry.taskId || "",
      date: (entry.date || today()).slice(0, 10),
      work: entry.work || "",
      hours: entry.hours ?? "",
      claimedProgress: entry.claimedProgress ?? "",
      evidenceUrl: entry.evidenceUrl || "",
      file: null,
      resubmitUpdateId: entry.id,
    });
    setDrawerTask(null);
    setSection("updates");
  };

  const saveUpdate = async (e) => {
    e.preventDefault();
    if (!update.file && !update.evidenceUrl?.trim()) {
      notify("Attach a screenshot/file or add a work evidence link before submitting.");
      return;
    }
    setBusy(true);
    try {
      const payload = {
        date: update.date,
        work: update.work,
        hours: update.hours,
        claimedProgress: update.claimedProgress,
        evidenceUrl: update.evidenceUrl,
        file: update.file,
      };
      const saved = update.resubmitUpdateId
        ? await db.resubmitDailyUpdate(update.resubmitUpdateId, payload, user)
        : await db.addDailyUpdate(update.taskId, payload, user);
      if (saved) {
        setTasks((all) => all.map((t) => (t.id === saved.id ? saved : t)));
      }
      const wasResubmit = Boolean(update.resubmitUpdateId);
      setUpdate(emptyUpdateForm());
      notify(
        wasResubmit
          ? "Revision resubmitted — awaiting instructor verification."
          : "Daily update submitted — awaiting instructor verification."
      );
    } catch (err) {
      notify(err.message);
    } finally {
      setBusy(false);
    }
  };

  /* ── leave ── */
  const saveLeave = async (e) => {
    e.preventDefault(); setBusy(true);
    try {
      const item = await db.requestLeave(leave, user);
      setLeaves((all) => [item, ...all]);
      if (item.balance) setLeaveSummary(item.balance);
      setLeave({ from: today(), to: today(), reason: "" }); notify("Leave request submitted");
    } catch (err) { notify(err.message); } finally { setBusy(false); }
  };

  /* ── mark notification read ── */

  /* ── sidebar links ── */
  const links = [
    { id: "dashboard", label: "Dashboard", icon: FiHome },
    { id: "tasks", label: "My tasks", icon: FiCheckCircle },
    { id: "updates", label: "Daily updates", icon: FiActivity },
    { id: "leave", label: "Leave", icon: FiCalendar },
    { id: "messages", label: "Messages", icon: FiMessageCircle },
    { id: "settings", label: "Settings", icon: FiSettings },
  ];

  const allUpdates = useMemo(() => {
    return tasks
      .flatMap((t) => (t.updates || []).map((u) => ({ ...u, taskTitle: t.title, taskId: t.id })))
      .sort((a, b) => new Date(b.timestamp || b.date) - new Date(a.timestamp || a.date));
  }, [tasks]);

  const requestedLeaveDays = useMemo(() => {
    if (!leave.from || !leave.to || leave.to < leave.from) return 0;
    const ms = new Date(`${leave.to}T00:00:00Z`) - new Date(`${leave.from}T00:00:00Z`);
    return Math.max(1, Math.round(ms / 86400000) + 1);
  }, [leave.from, leave.to]);

  const goToDailyLogs = (task) => {
    setUpdate((current) => ({
      ...current,
      taskId: !isTaskDone(task) ? task.id : current.taskId,
      resubmitUpdateId: null,
    }));
    setDrawerTask(null);
    setSection("updates");
  };

  const openTaskDetails = (task) => {
    setImgErrorId(null);
    setDrawerImgSrc(null);
    setDrawerTask(task);
  };

  useEffect(() => {
    let active = true;
    let objectUrl = null;
    if (!drawerTask) {
      setDrawerImgSrc(null);
      return () => {};
    }
    const attached = drawerTask.files?.[0];
    const isImage =
      attached &&
      (/\.(png|jpe?g|webp|gif)$/i.test(attached.name || "") ||
        attached.type?.startsWith("image/"));
    if (!isImage) {
      setDrawerImgSrc(null);
      return () => {};
    }
    if (attached.previewUrl) {
      setDrawerImgSrc(attached.previewUrl);
      return () => {};
    }
    if (user?.preview) {
      setDrawerImgSrc(attached.url || null);
      return () => {};
    }
    fetch(db.getProjectTaskFileUrl(drawerTask.id), { credentials: "include" })
      .then((res) => {
        if (!res.ok) throw new Error("Failed to load image");
        return res.blob();
      })
      .then((blob) => {
        if (!active) return;
        objectUrl = URL.createObjectURL(blob);
        setDrawerImgSrc(objectUrl);
      })
      .catch(() => {
        if (active) setImgErrorId(drawerTask.id);
      });
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [drawerTask?.id, user?.preview]);

  /* ── navigate to messages with pre-open target ── */
  const openMessages = (userId) => { setMsgTarget(userId); setSection("messages"); };

  return (
    <DashboardLayout
      title="Continue Learning"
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

      {evidencePreview && (
        <div className="sd2-evidence-modal" role="dialog" aria-modal="true" onClick={closeEvidencePreview}>
          <div className="sd2-evidence-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="sd2-evidence-modal-head">
              <b>{evidencePreview.name}</b>
              <button type="button" onClick={closeEvidencePreview} aria-label="Close preview">
                <FiX />
              </button>
            </div>
            <img src={evidencePreview.objectUrl} alt={evidencePreview.name} />
          </div>
        </div>
      )}

      {/* Task detail drawer */}
      <Drawer open={!!drawerTask} title="Task details" onClose={() => setDrawerTask(null)}>
        {drawerTask && (() => {
          const attachedFile = drawerTask.files?.[0];
          const isImageFile = attachedFile && (
            /\.(png|jpe?g|webp|gif)$/i.test(attachedFile.name || "") ||
            attachedFile.type?.startsWith("image/")
          );
          const imageSrc = isImageFile && imgErrorId !== drawerTask.id ? drawerImgSrc : null;
          const isSubmitted = isTaskDone(drawerTask);

          return (
            <div className="sd2-detail">
              <div className="sd2-drawer-head">
                <StatusBadge status={drawerTask.status} />
                {!isSubmitted && drawerTask.deadline < today() && (
                  <span className="sd2-chip overdue">Overdue</span>
                )}
              </div>

              <h3>{drawerTask.title}</h3>

              <div className="sd2-drawer-media">
                {imageSrc ? (
                  <img
                    src={imageSrc}
                    alt={`${drawerTask.title} attachment`}
                    onError={() => setImgErrorId(drawerTask.id)}
                  />
                ) : (
                  <div className="sd2-drawer-placeholder">
                    <FiImage />
                    <b>No task image uploaded</b>
                    <span>
                      {attachedFile
                        ? `Attached document: ${attachedFile.name}`
                        : "Attach an image when submitting or keep tracking daily progress."}
                    </span>
                  </div>
                )}
              </div>

              <div className="sd2-drawer-section">
                <span className="sd2-drawer-label">Description & instructions</span>
                <p className="sd2-drawer-desc">{drawerTask.details || "No description provided."}</p>
              </div>

              <dl className="sd2-dl">
                <dt>Deadline</dt>
                <dd className={drawerTask.deadline < today() && !isSubmitted ? "sd2-overdue" : ""}>
                  {fmtFull(drawerTask.deadline)} ({dateText(drawerTask.deadline)})
                </dd>
                <dt>Domain</dt>
                <dd>{drawerTask.domain || user?.domain || "—"}</dd>
                <dt>Approved progress</dt>
                <dd>
                  <strong className="sd2-verified-pct">{drawerTask.progress || 0}%</strong>
                  <span className="sd2-muted"> (Instructor verified)</span>
                </dd>
                {(drawerTask.pendingUpdatesCount > 0 || drawerTask.latestPendingClaim !== null && drawerTask.latestPendingClaim !== undefined) && (
                  <>
                    <dt>Pending claim</dt>
                    <dd>
                      <span className="sd2-pending-pill">
                        {drawerTask.latestPendingClaim !== null && drawerTask.latestPendingClaim !== undefined
                          ? `${drawerTask.latestPendingClaim}% claimed`
                          : "Update submitted"}
                        {" · "}Awaiting verification
                      </span>
                    </dd>
                  </>
                )}
                <dt>Daily logs</dt>
                <dd>{(drawerTask.updates || []).length} entries</dd>
                {isSubmitted && drawerTask.submittedAt && (
                  <>
                    <dt>Submitted</dt>
                    <dd>{fmtFull(drawerTask.submittedAt.slice(0, 10))}</dd>
                  </>
                )}
              </dl>

              <div className="sd2-drawer-actions">
                <button
                  type="button"
                  className="sd2-btn sd2-drawer-log-btn"
                  onClick={() => goToDailyLogs(drawerTask)}
                >
                  <FiActivity /> Go to Daily Logs <FiArrowRight />
                </button>

                {!isSubmitted && (
                  <div className="sd2-drawer-submit-box">
                    <label
                      className="sd2-file-pick"
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => { e.preventDefault(); chooseFile(drawerTask.id, e.dataTransfer.files?.[0]); }}
                    >
                      <FiUploadCloud />
                      <span>{upload[drawerTask.id]?.name || "Attach deliverable (PDF, ZIP, DOCX, PNG, JPG · max 10 MB)"}</span>
                      <input
                        type="file"
                        accept=".pdf,.zip,.docx,.png,.jpg,.jpeg"
                        onChange={(e) => chooseFile(drawerTask.id, e.target.files?.[0])}
                      />
                    </label>
                    <button
                      type="button"
                      className="sd2-btn sd2-btn-submit"
                      disabled={!upload[drawerTask.id] || busy}
                      onClick={() => submitTask(drawerTask)}
                    >
                      <FiCheck /> Submit task
                    </button>
                  </div>
                )}
              </div>

              {(drawerTask.updates || []).length > 0 && (
                <div className="sd2-drawer-section">
                  <span className="sd2-drawer-label">Daily progress history</span>
                  <div className="sd2-drawer-logs">
                    {(drawerTask.updates || []).slice(0, 6).map((u, i) => {
                      const status = (u.status || "pending").toLowerCase();
                      return (
                        <div key={u.id || i} className="sd2-update-row">
                          <div className="sd2-update-row-top">
                            <b>{fmtFull((u.date || "").slice(0, 10))} · {u.hours}h</b>
                            <span className={`sd2-upd-status ${status}`}>{labelStatus(status)}</span>
                          </div>
                          <div className="sd2-update-pct-line">
                            {u.claimedProgress !== null && u.claimedProgress !== undefined && (
                              <span>Claimed: {u.claimedProgress}%</span>
                            )}
                            {status === "approved" && u.approvedProgress !== null && u.approvedProgress !== undefined && (
                              <strong>Verified: {u.approvedProgress}%</strong>
                            )}
                          </div>
                          <p className="sd2-muted">{u.work}</p>
                          {(u.evidenceFileUrl || u.evidenceUrl) && (
                            <div className="sd2-evidence-links">
                              {u.evidenceFileUrl && (
                                <button type="button" className="sd2-ev-btn" onClick={() => openEvidence(u)}>
                                  <FiPaperclip /> {u.evidenceName || "View attachment"}
                                </button>
                              )}
                              {u.evidenceUrl && (
                                <a className="sd2-ev-btn" href={u.evidenceUrl} target="_blank" rel="noopener noreferrer">
                                  <FiExternalLink /> Evidence link
                                </a>
                              )}
                            </div>
                          )}
                          {u.instructorFeedback && (
                            <div className="sd2-feedback-box">
                              <small>Instructor feedback:</small>
                              <span>{u.instructorFeedback}</span>
                            </div>
                          )}
                          {status === "revision_requested" && (
                            <button type="button" className="sd2-resubmit-btn" onClick={() => startRevision({ ...u, taskId: drawerTask.id })}>
                              <FiRefreshCw /> Revise & resubmit
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          );
        })()}
      </Drawer>

      {/* ── MAIN CONTENT: sections hidden/shown by data-active-section CSS ── */}
      <div className="sd2-content">

        {/* ═══════ DASHBOARD ═══════ */}
        <section className="sd2-section" id="sd2-dashboard">
          <StudentOverview
            studentName={user?.name || "Student"}
            domain={user?.domain || "My domain"}
            tasks={tasks}
            leaves={leaves}
            loading={loading}
            onUpdate={(taskId) => { setUpdate((current) => ({ ...current, taskId })); setSection("updates"); }}
            onTasks={(taskId) => {
              setSection("tasks");
              if (taskId) {
                const match = tasks.find((t) => t.id === taskId);
                if (match) {
                  setTaskTab(isTaskDone(match) ? "submitted" : "active");
                  openTaskDetails(match);
                }
              }
            }}
          />
        </section>

        {/* ═══════ MY TASKS ═══════ */}
        <section className="sd2-section" id="sd2-tasks">
          <div className="sd2-unified-panel sd2-tasks-panel">
            <div className="sd2-unified-head">
              <div>
                <span className="sh-kicker">[ TASK WORKSPACE ]</span>
                <h2>My tasks</h2>
                <p>Click any task to review instructions, log updates, or submit your deliverable.</p>
              </div>
              <div className="sd2-tasks-head-actions">
                <div className="sd2-segmented" role="tablist" aria-label="Task status view">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={taskTab === "active"}
                    className={taskTab === "active" ? "active" : ""}
                    onClick={() => setTaskTab("active")}
                  >
                    Active ({openTasks.length})
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={taskTab === "submitted"}
                    className={taskTab === "submitted" ? "active" : ""}
                    onClick={() => setTaskTab("submitted")}
                  >
                    Completed ({submitted.length})
                  </button>
                </div>
                <button
                  type="button"
                  className="sd2-btn sd2-create-toggle"
                  onClick={() => setShowCreateTask((shown) => !shown)}
                >
                  <FiPlus /> {showCreateTask ? "Close form" : "New task"}
                </button>
              </div>
            </div>

            <div className="sd2-tasks-controls">
              <label className="sd2-task-search">
                <FiSearch />
                <input
                  type="search"
                  value={taskSearch}
                  onChange={(e) => setTaskSearch(e.target.value)}
                  placeholder="Search tasks by title, description, or status…"
                  aria-label="Search tasks"
                />
              </label>
              <span className="sd2-tasks-count">
                Showing {visibleTasks.length} of {scopedTasks.length} {taskTab} tasks
              </span>
            </div>

            {showCreateTask && (
              <form className="sd2-form sd2-inline-create" onSubmit={createTask}>
                <div className="sd2-inline-create-head">
                  <h3>Create new task</h3>
                  <small>Domain: {user?.domain || "Not assigned"}</small>
                </div>
                <div className="sd2-row">
                  <label>
                    Title
                    <input
                      required
                      maxLength={100}
                      value={form.title}
                      onChange={(e) => setForm({ ...form, title: e.target.value })}
                      placeholder="e.g. Build analytics dashboard"
                    />
                  </label>
                  <label>
                    Deadline
                    <input
                      type="date"
                      required
                      min={deadlineMin}
                      value={form.deadline}
                      onChange={(e) => setForm({ ...form, deadline: e.target.value })}
                    />
                  </label>
                </div>
                <label>
                  Details
                  <textarea
                    required
                    rows={2}
                    value={form.details}
                    onChange={(e) => setForm({ ...form, details: e.target.value })}
                    placeholder="Describe deliverables and goals for this task..."
                  />
                </label>
                <div className="sd2-inline-create-foot">
                  <button type="button" className="sd2-btn sd2-btn-secondary" onClick={() => setShowCreateTask(false)}>
                    Cancel
                  </button>
                  <button className="sd2-btn" disabled={busy}>
                    <FiPlus /> Create task
                  </button>
                </div>
              </form>
            )}

            <div className="sd2-tasks-body">
              {loading ? (
                <Skeleton count={3} size="lg" />
              ) : scopedTasks.length === 0 ? (
                <EmptyState
                  icon={taskTab === "submitted" ? FiCheckCircle : FiCalendar}
                  title={taskTab === "submitted" ? "No submitted tasks yet" : "No active tasks"}
                  text={
                    taskTab === "submitted"
                      ? "Completed and submitted tasks will appear here."
                      : "Create a new task to get started."
                  }
                />
              ) : visibleTasks.length === 0 ? (
                <EmptyState icon={FiSearch} title="No matching tasks" text="Try another search keyword." />
              ) : (
                <div className="sd2-task-list">
                  {visibleTasks.map((task) => {
                    const isOverdue = !isTaskDone(task) && task.deadline < today();
                    const hasPending = task.pendingUpdatesCount > 0 || (task.latestPendingClaim !== null && task.latestPendingClaim !== undefined);
                    return (
                      <article
                        key={task.id}
                        className={`sd2-task-card ${drawerTask?.id === task.id ? "selected" : ""}`}
                        role="button"
                        tabIndex={0}
                        onClick={() => openTaskDetails(task)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            openTaskDetails(task);
                          }
                        }}
                      >
                        <div className="sd2-task-top">
                          <div className="sd2-task-title-wrap">
                            <h4>{task.title}</h4>
                            <p className="sd2-task-snippet">
                              {task.details || "No description provided."}
                            </p>
                          </div>
                          <StatusBadge status={task.status} />
                        </div>

                        <div className="sd2-task-meta">
                          <span>
                            <FiCalendar /> {fmtFull(task.deadline)} <em>({dateText(task.deadline)})</em>
                          </span>
                          {isOverdue && <span className="sd2-chip overdue">Overdue</span>}
                          {task.files?.[0]?.name && (
                            <span className="sd2-task-meta-file">
                              <FiFileText /> {task.files[0].name}
                            </span>
                          )}
                        </div>

                        <div className="sd2-progress-dual">
                          <div className="sd2-progress-wrap">
                            <span className="sd2-progress-kind">Approved</span>
                            <div className="sd2-progress-bar">
                              <span style={{ width: `${task.progress || 0}%` }} />
                            </div>
                            <b>{task.progress || 0}%</b>
                          </div>
                          {hasPending && (
                            <div className="sd2-pending-row">
                              <span className="sd2-pending-pill">
                                <FiClock />
                                {task.latestPendingClaim !== null && task.latestPendingClaim !== undefined
                                  ? `Pending claim: ${task.latestPendingClaim}%`
                                  : `${task.pendingUpdatesCount} pending review`}
                              </span>
                            </div>
                          )}
                        </div>

                        <div className="sd2-task-foot">
                          <span>{(task.updates || []).length} daily log{(task.updates || []).length === 1 ? "" : "s"}</span>
                          <span className="sd2-task-open-hint">
                            View details <FiArrowRight />
                          </span>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* ═══════ DAILY UPDATES ═══════ */}
        <section className="sd2-section" id="sd2-updates">
          <div className="sd2-unified-panel sd2-updates-panel">
            <div className="sd2-unified-head">
              <div>
                <span className="sh-kicker">[ DAILY LOG ]</span>
                <h2>Daily updates</h2>
                <p>Submit evidence of daily progress. Official task percentage updates once your instructor verifies it.</p>
              </div>
              <div className="sd2-head-stat">
                <span>Total logs</span>
                <strong>{allUpdates.length}</strong>
              </div>
            </div>

            <div className="sd2-unified-split sd2-updates-split">
              <div className="sd2-updates-form-pane">
                <div className="sd2-pane-head">
                  <h3>{update.resubmitUpdateId ? "Revise & resubmit update" : "Log daily progress"}</h3>
                  <span className="sd2-muted">{openTasks.length} active task{openTasks.length === 1 ? "" : "s"} available</span>
                </div>
                {openTasks.length === 0 && !update.resubmitUpdateId ? (
                  <EmptyState
                    icon={FiActivity}
                    title="No active tasks"
                    text="Create an active task in My tasks to log daily updates."
                  />
                ) : (
                  <form className="sd2-form" onSubmit={saveUpdate}>
                    <div className="sd2-form-fields">
                    {update.resubmitUpdateId && (
                      <div className="sd2-revision-banner">
                        <div>
                          <FiRefreshCw />
                          <span>Updating a revision-requested submission. Upload improved evidence and resubmit for review.</span>
                        </div>
                        <button type="button" onClick={() => setUpdate(emptyUpdateForm())}>Cancel</button>
                      </div>
                    )}

                    <label>
                      Task
                      <select
                        required
                        disabled={Boolean(update.resubmitUpdateId)}
                        value={update.taskId}
                        onChange={(e) => setUpdate({ ...update, taskId: e.target.value })}
                      >
                        <option value="">Choose an active task</option>
                        {openTasks.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.title} (Approved: {t.progress || 0}%)
                          </option>
                        ))}
                      </select>
                    </label>

                    {(() => {
                      const selectedTask = tasks.find((t) => t.id === update.taskId);
                      if (!selectedTask) return null;
                      return (
                        <div className="sd2-selected-progress-strip">
                          <span className="sd2-approved-badge">
                            <FiShield /> Official approved progress: <strong>{selectedTask.progress || 0}%</strong>
                          </span>
                          {selectedTask.pendingUpdatesCount > 0 && (
                            <span className="sd2-pending-pill">
                              <FiClock />
                              {selectedTask.latestPendingClaim !== null && selectedTask.latestPendingClaim !== undefined
                                ? `Pending claim: ${selectedTask.latestPendingClaim}%`
                                : `${selectedTask.pendingUpdatesCount} pending review`}
                            </span>
                          )}
                        </div>
                      );
                    })()}

                    <div className="sd2-row">
                      <label>
                        Date
                        <input
                          required
                          type="date"
                          max={today()}
                          value={update.date}
                          onChange={(e) => setUpdate({ ...update, date: e.target.value })}
                        />
                      </label>
                      <label>
                        Hours spent
                        <input
                          required
                          type="number"
                          min="0.25"
                          max="24"
                          step="0.25"
                          placeholder="e.g. 2.5"
                          value={update.hours}
                          onChange={(e) => setUpdate({ ...update, hours: e.target.value })}
                        />
                      </label>
                    </div>

                    <div className="sd2-row">
                      <label>
                        Work evidence attachment (screenshot / file)
                        <div className="sd2-evidence-picker">
                          <label className="sd2-file-pick sd2-file-pick-compact">
                            <FiPaperclip />
                            <span>{update.file ? update.file.name : "Attach PNG, JPG, PDF, DOCX, ZIP (max 10 MB)"}</span>
                            <input
                              type="file"
                              accept=".png,.jpg,.jpeg,.pdf,.docx,.zip,.txt"
                              onChange={(e) => chooseEvidenceFile(e.target.files?.[0])}
                            />
                          </label>
                          {update.file && (
                            <button
                              type="button"
                              className="sd2-clear-file"
                              onClick={() => setUpdate((c) => ({ ...c, file: null }))}
                              aria-label="Remove attached evidence"
                            >
                              <FiX />
                            </button>
                          )}
                        </div>
                      </label>
                      <label>
                        Evidence link (GitHub PR, doc, demo URL)
                        <div className="sd2-url-input-wrap">
                          <FiLink />
                          <input
                            type="url"
                            placeholder="https://..."
                            value={update.evidenceUrl}
                            onChange={(e) => setUpdate({ ...update, evidenceUrl: e.target.value })}
                          />
                        </div>
                      </label>
                    </div>
                    <p className="sd2-field-hint">At least one work evidence file or URL link is required. Submissions enter <b>Pending</b> status until reviewed.</p>

                    <label>
                      Optional self-reported progress (%)
                      <div className="sd2-claim-row">
                        <input
                          type="number"
                          min="0"
                          max="100"
                          step="1"
                          placeholder="Optional estimate (0-100)"
                          value={update.claimedProgress}
                          onChange={(e) => {
                            const raw = e.target.value;
                            if (raw === "") {
                              setUpdate({ ...update, claimedProgress: "" });
                              return;
                            }
                            const clamped = Math.max(0, Math.min(100, Math.round(Number(raw) || 0)));
                            setUpdate({ ...update, claimedProgress: clamped });
                          }}
                        />
                        <span className="sd2-claim-note">Claim only — instructor sets official completion %.</span>
                      </div>
                    </label>

                    <label>
                      What did you accomplish today?
                      <textarea
                        required
                        minLength={5}
                        rows={2}
                        placeholder="Summarize what you built, studied, or resolved today..."
                        value={update.work}
                        onChange={(e) => setUpdate({ ...update, work: e.target.value })}
                      />
                    </label>
                    </div>
                    <div className="sd2-form-actions">
                      <button className="sd2-btn" disabled={busy}>
                        <FiActivity /> {update.resubmitUpdateId ? "Resubmit for review" : "Submit for verification"}
                      </button>
                    </div>
                  </form>
                )}
              </div>

              <aside className="sd2-updates-history-pane" aria-label="Update history">
                <div className="sd2-pane-head">
                  <h3>Update history</h3>
                  <span className="sd2-pane-count">{allUpdates.length}</span>
                </div>
                {allUpdates.length === 0 ? (
                  <EmptyState icon={FiFileText} title="No updates yet" text="Your logged updates appear here." />
                ) : (
                  <div className="sd2-history-scroll">
                    {allUpdates.map((u, i) => {
                      const status = (u.status || "pending").toLowerCase();
                      return (
                        <div key={u.id || i} className="sd2-history-item">
                          <div className="sd2-history-item-head">
                            <b>{u.taskTitle}</b>
                            <span className={`sd2-upd-status ${status}`}>{labelStatus(status)}</span>
                          </div>
                          <div className="sd2-history-subrow">
                            <small>{fmtFull((u.date || "").slice(0, 10))} · {u.hours}h</small>
                            <div className="sd2-history-pcts">
                              {u.claimedProgress !== null && u.claimedProgress !== undefined && (
                                <span className="sd2-pct-tag">Claimed {u.claimedProgress}%</span>
                              )}
                              {status === "approved" && u.approvedProgress !== null && u.approvedProgress !== undefined && (
                                <span className="sd2-pct-tag verified">Verified {u.approvedProgress}%</span>
                              )}
                            </div>
                          </div>
                          <p>{u.work}</p>
                          {(u.evidenceFileUrl || u.evidenceUrl) && (
                            <div className="sd2-evidence-links">
                              {u.evidenceFileUrl && (
                                <button type="button" className="sd2-ev-btn" onClick={() => openEvidence(u)}>
                                  <FiPaperclip /> {u.evidenceName || "Attachment"}
                                </button>
                              )}
                              {u.evidenceUrl && (
                                <a className="sd2-ev-btn" href={u.evidenceUrl} target="_blank" rel="noopener noreferrer">
                                  <FiExternalLink /> Evidence URL
                                </a>
                              )}
                            </div>
                          )}
                          {u.instructorFeedback && (
                            <div className="sd2-feedback-box">
                              <small>Instructor feedback:</small>
                              <span>{u.instructorFeedback}</span>
                            </div>
                          )}
                          {status === "revision_requested" && (
                            <button type="button" className="sd2-resubmit-btn" onClick={() => startRevision(u)}>
                              <FiRefreshCw /> Revise & resubmit
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </aside>
            </div>
          </div>
        </section>

        {/* ═══════ LEAVE ═══════ */}
        <section className="sd2-section" id="sd2-leave">
          <div className="sd2-unified-panel sd2-leave-panel">
            <div className="sd2-unified-head">
              <div>
                <span className="sh-kicker">[ TIME AWAY ]</span>
                <h2>Leave requests</h2>
                <p>Submit leave requests and track review decisions from your instructor.</p>
              </div>
              <div className="sd2-leave-balance-strip" aria-label="Leave balance summary">
                <div className="sd2-balance-pill">
                  <span>Total Allowed</span>
                  <strong>{leaveBalance.allowedLeaves}</strong>
                </div>
                <div className="sd2-balance-pill taken">
                  <span>Approved Taken</span>
                  <strong>{leaveBalance.approvedDays}</strong>
                </div>
                <div className="sd2-balance-pill remaining">
                  <span>Remaining</span>
                  <strong>{leaveBalance.remainingLeaves}</strong>
                </div>
              </div>
            </div>

            <div className="sd2-unified-split sd2-leave-split">
              <div className="sd2-leave-form-pane">
                <div className="sd2-pane-head">
                  <h3>New leave request</h3>
                  {requestedLeaveDays > 0 && (
                    <span className="sd2-pane-count">{requestedLeaveDays} day{requestedLeaveDays === 1 ? "" : "s"}</span>
                  )}
                </div>
                <form className="sd2-form" onSubmit={saveLeave}>
                  <div className="sd2-row">
                    <label>
                      From date
                      <input
                        required
                        type="date"
                        min={today()}
                        value={leave.from}
                        onChange={(e) => {
                          const nextFrom = e.target.value;
                          setLeave((prev) => ({
                            ...prev,
                            from: nextFrom,
                            to: prev.to < nextFrom ? nextFrom : prev.to,
                          }));
                        }}
                      />
                    </label>
                    <label>
                      To date
                      <input
                        required
                        type="date"
                        min={leave.from}
                        value={leave.to}
                        onChange={(e) => setLeave({ ...leave, to: e.target.value })}
                      />
                    </label>
                  </div>
                  {requestedLeaveDays > leaveBalance.remainingLeaves && (
                    <p className="sd2-leave-note warn">
                      Request spans {requestedLeaveDays} day{requestedLeaveDays === 1 ? "" : "s"}, while your remaining balance is {leaveBalance.remainingLeaves}. Only approved requests affect your leave balance.
                    </p>
                  )}
                  <label>
                    Reason <small>(required, at least 10 characters)</small>
                    <textarea
                      required
                      minLength={10}
                      rows={4}
                      value={leave.reason}
                      onChange={(e) => setLeave({ ...leave, reason: e.target.value })}
                      placeholder="Please describe the reason for your absence..."
                    />
                  </label>
                  <div className="sd2-form-actions">
                    <button className="sd2-btn" disabled={busy}>
                      <FiCalendar /> Submit leave request
                    </button>
                  </div>
                </form>
              </div>

              <aside className="sd2-leave-history-pane" aria-label="Leave request history">
                <div className="sd2-pane-head">
                  <h3>Request history</h3>
                  <span className="sd2-pane-count">{leaves.length}</span>
                </div>
                {leaves.length === 0 ? (
                  <EmptyState icon={FiCalendar} title="No requests yet" text="Your submitted leave requests appear here." />
                ) : (
                  <div className="sd2-history-scroll">
                    {leaves.map((item) => {
                      const status = (item.status || "pending").toLowerCase();
                      return (
                        <div key={item.id} className="sd2-leave-row">
                          <div className="sd2-leave-row-main">
                            <div className="sd2-leave-row-top">
                              <b>{fmtFull(item.from)} — {fmtFull(item.to)}</b>
                              <small>{item.days || 1} day{(item.days || 1) === 1 ? "" : "s"}</small>
                            </div>
                            <p>{item.reason}</p>
                            {item.reviewedAt && (
                              <span className="sd2-leave-reviewed">
                                Reviewed on {fmtFull(item.reviewedAt.slice(0, 10))}
                              </span>
                            )}
                          </div>
                          <span className={`sd2-leave-status ${status}`}>
                            {status === "approved" ? "Approved" : status === "rejected" ? "Rejected" : "Pending"}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </aside>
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

        <section className="sd2-section" id="sd2-notifications"><div className="sd2-page-head"><span className="sh-kicker">[ UPDATES ]</span><h2>Notifications</h2><p>Stay up to date with messages and task activity.</p></div><div className="sh-card"><p>Open the bell in the header to read your notifications.</p></div></section>
        <section className="sd2-section" id="sd2-settings">
          <div className="sd2-unified-panel sd2-settings-panel">
            <div className="sd2-unified-head">
              <div>
                <span className="sh-kicker">[ ACCOUNT ]</span>
                <h2>Profile & settings</h2>
                <p>Review your student profile details and current leave allowance.</p>
              </div>
            </div>
            <div className="sd2-settings-card sd2-settings-inline">
              <div className="sd2-settings-avatar" aria-hidden="true">{(user?.name || "S").trim().charAt(0).toUpperCase()}</div>
              <div className="sd2-settings-intro">
                <span className="sd2-settings-eyebrow">STUDENT PROFILE</span>
                <h3>{user?.name || "Student"}</h3>
                <p>Your learning account is active.</p>
              </div>
              <div className="sd2-settings-details">
                <div><span>Full name</span><strong>{user?.name || "Not provided"}</strong></div>
                <div><span>Learning domain</span><strong>{user?.domain || "Not assigned"}</strong></div>
                <div><span>Account type</span><strong>Student</strong></div>
                <div><span>Total allowed leaves</span><strong>{leaveBalance.allowedLeaves} days</strong></div>
                <div><span>Approved leaves taken</span><strong>{leaveBalance.approvedDays} days</strong></div>
                <div><span>Remaining leaves</span><strong>{leaveBalance.remainingLeaves} days</strong></div>
              </div>
              <p className="sd2-settings-note">Need to update your account information? Contact your program instructor.</p>
            </div>
          </div>
        </section>

        {/* ═══════ NOTIFICATIONS ═══════ */}
      </div>
    </DashboardLayout>
  );
}
