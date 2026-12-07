import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FiCheck, FiClock, FiExternalLink, FiFileText, FiRefreshCw, FiX } from "react-icons/fi";
import { useAuth } from "../auth/AuthContext";
import * as db from "../data/db";
import { Avatar } from "./shared/index";

const STATUSES = ["all", "pending", "approved", "rejected", "revision_requested"];
const label = (status) => ({ revision_requested: "Revision requested" }[status] || status[0]?.toUpperCase() + status.slice(1));
const dateLabel = (value, options = { dateStyle: "medium" }) => value ? new Intl.DateTimeFormat(undefined, options).format(new Date(value)) : "Date unavailable";
const statusCounts = (rows) => ({
  total: rows.length,
  pending: rows.filter((row) => row.status === "pending").length,
  approved: rows.filter((row) => row.status === "approved").length,
  rejected: rows.filter((row) => row.status === "rejected").length,
});

export default function InstructorDailyUpdates({ notify, onReviewed, focusUpdateId = null }) {
  const { user } = useAuth();
  const notifyRef = useRef(notify);
  notifyRef.current = notify;
  const [updates, setUpdates] = useState([]);
  const [allUpdates, setAllUpdates] = useState([]);
  const [counts, setCounts] = useState({ total: 0, pending: 0, approved: 0, rejected: 0 });
  const [filters, setFilters] = useState({ status: "all", studentId: "", taskId: "", fromDate: "", toDate: "", search: "" });
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [drafts, setDrafts] = useState({});
  const [selected, setSelected] = useState(null);
  const [validationMessage, setValidationMessage] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [filteredResult, allResult] = await Promise.all([
        db.listInstructorDailyUpdates(user, filters),
        db.listInstructorDailyUpdates(user, { status: "all" }),
      ]);
      const rows = filteredResult.updates || filteredResult.items || [];
      const allRows = allResult.updates || allResult.items || [];
      setUpdates(rows);
      setAllUpdates(allRows);
      const serverCounts = allResult.counts || filteredResult.counts;
      setCounts(serverCounts || statusCounts(allRows));
      setSelected((current) => current ? rows.find((item) => item.id === current.id) || null : null);
    } catch (error) {
      notifyRef.current(error.message);
      setUpdates([]);
      setAllUpdates([]);
      setCounts({ total: 0, pending: 0, approved: 0, rejected: 0 });
    } finally { setLoading(false); }
  }, [user?.id, filters]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (!focusUpdateId || loading) return;
    const match = allUpdates.find((item) => item.id === focusUpdateId);
    if (match) setSelected(match);
  }, [focusUpdateId, allUpdates, loading]);
  useEffect(() => {
    if (!selected) return undefined;
    const close = (event) => {
      if (event.key !== "Escape") return;
      if (validationMessage) setValidationMessage("");
      else setSelected(null);
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [selected, validationMessage]);

  const students = useMemo(() => [...new Map(allUpdates.map((item) => [item.studentId, { id: item.studentId, name: item.studentName }])).values()], [allUpdates]);
  const tasks = useMemo(() => [...new Map(allUpdates.map((item) => [item.taskId, { id: item.taskId, name: item.taskTitle }])).values()], [allUpdates]);
  const patchFilter = (key, value) => setFilters((old) => ({ ...old, [key]: value }));
  const setDraft = (id, key, value) => setDrafts((old) => ({ ...old, [id]: { ...old[id], [key]: value } }));

  const review = async (decision) => {
    if (!selected) return;
    const item = selected;
    const draft = drafts[item.id] || {};
    const payload = { decision, feedback: draft.feedback || "" };
    if (decision === "approve") {
      const value = draft.approvedProgress ?? item.claimedProgress ?? item.taskApprovedProgress;
      payload.approvedProgress = Number(value);
      if (value === "" || value === null || value === undefined || !Number.isInteger(payload.approvedProgress) || payload.approvedProgress < 0 || payload.approvedProgress > 100) {
        setValidationMessage("Enter a whole-number verified progress value from 0 to 100 before approving.");
        return;
      }
    }
    if (decision !== "approve" && payload.feedback.trim().length < 5) {
      setValidationMessage("Feedback is required to reject or request a revision. Enter at least 5 characters and try again.");
      return;
    }
    setBusyId(item.id);
    try {
      await db.reviewDailyUpdate(item.id, payload, user);
      notifyRef.current(`Daily update ${label(decision === "request_revision" ? "revision_requested" : decision).toLowerCase()}.`);
      setSelected(null);
      await load();
      await onReviewed?.();
    } catch (error) { notifyRef.current(error?.message || "The update could not be reviewed. Please try again."); }
    finally { setBusyId(""); }
  };

  return <section className="panel id-panel id-updates-review" id="daily-updates">
    <div className="id-section-head id-updates-head">
      <div><span className="id-kicker">[ STUDENT SUBMISSIONS ]</span><h2>Daily update verification</h2><p className="id-muted">Review each submitted work log. Only your approval changes verified task progress.</p></div>
      <button type="button" className="id-deadline-action" onClick={load} disabled={loading}><FiRefreshCw /> Refresh</button>
    </div>
    {user?.preview && <p className="id-preview-note">Preview mode: only updates submitted in this browser appear here. Live review requires a signed-in instructor account.</p>}

    <div className="id-update-stats" aria-label="Daily update submission totals">
      <Stat label="Total submissions" value={counts.total} />
      <Stat label="Pending reviews" value={counts.pending} tone="pending" />
      <Stat label="Approved updates" value={counts.approved} tone="approved" />
      <Stat label="Rejected updates" value={counts.rejected} tone="rejected" />
    </div>

    <div className="id-review-filters">
      <label>Status<select value={filters.status} onChange={(e) => patchFilter("status", e.target.value)}>{STATUSES.map((value) => <option key={value} value={value}>{value === "all" ? "All statuses" : label(value)}</option>)}</select></label>
      <label>Student<select value={filters.studentId} onChange={(e) => patchFilter("studentId", e.target.value)}><option value="">All students</option>{students.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
      <label>Task<select value={filters.taskId} onChange={(e) => patchFilter("taskId", e.target.value)}><option value="">All tasks</option>{tasks.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
      <label>Date from<input type="date" value={filters.fromDate} onChange={(e) => patchFilter("fromDate", e.target.value)} /></label>
      <label>Date to<input type="date" value={filters.toDate} onChange={(e) => patchFilter("toDate", e.target.value)} /></label>
      <label className="id-review-search">Search<input value={filters.search} onChange={(e) => patchFilter("search", e.target.value)} placeholder="Student, task, or work" /></label>
    </div>

    {loading ? <div className="id-skeleton"><i/><i/><i/></div> : updates.length === 0 ? <div className="id-updates-empty"><FiClock/><b>{counts.total ? "No submissions match these filters" : "No daily updates have been submitted"}</b><span>{counts.total ? "Change or clear the filters to see submissions." : "Student work reports will appear here after submission."}</span></div> : <div className="id-review-list" aria-label="Daily update submissions">
      {updates.map((item) => <button type="button" className="id-review-row" key={item.id} onClick={() => setSelected(item)}>
        <Avatar name={item.studentName || "Student"} size="sm" />
        <span className="id-review-row-main"><b>{item.studentName} <small>· {item.taskTitle}</small></b><span>{String(item.work || "").replace(/\s+/g, " ")}</span></span>
        <span className="id-review-row-date">{dateLabel(item.date)}<small>{item.hours}h</small></span>
        <span className="id-review-row-progress"><small>Claimed {item.claimedProgress == null ? "—" : `${item.claimedProgress}%`}</small><small>Approved {item.taskApprovedProgress ?? 0}%</small></span>
        <span className={`id-review-status ${item.status}`}>{label(item.status)}</span>
      </button>)}
    </div>}

    {selected && <div className="id-review-drawer-backdrop" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && setSelected(null)}>
      <aside className="id-review-drawer" role="dialog" aria-modal="true" aria-labelledby="id-review-drawer-title">
        <header><div><span className="id-kicker">[ SUBMISSION DETAILS ]</span><h2 id="id-review-drawer-title">{selected.taskTitle}</h2><p>{selected.studentName}</p></div><button type="button" aria-label="Close details" onClick={() => setSelected(null)}><FiX/></button></header>
        <div className="id-review-drawer-scroll">
          <div className="id-review-detail-grid"><span><small>Submitted</small><b>{dateLabel(selected.timestamp || selected.date, { dateStyle: "medium", timeStyle: "short" })}</b></span><span><small>Hours spent</small><b>{selected.hours} hours</b></span><span><small>Previous approved</small><b>{selected.previousApprovedProgress ?? selected.taskApprovedProgress ?? 0}%</b></span><span><small>Student claim</small><b>{selected.claimedProgress == null ? "Not provided" : `${selected.claimedProgress}%`}</b></span></div>
          <section><h3>Work completed</h3><p className="id-review-full-work">{selected.work}</p></section>
          {selected.taskDetails && <section><h3>Task details</h3><p>{selected.taskDetails}</p></section>}
          <section><h3>Evidence</h3><div className="id-review-evidence">{selected.evidenceUrl && <a href={selected.evidenceUrl} target="_blank" rel="noreferrer"><FiExternalLink/> Open evidence link</a>}{selected.evidenceFile?.url && <a href={db.resolveApiUrl(selected.evidenceFile.url)} target="_blank" rel="noreferrer"><FiFileText/> {selected.evidenceFile.name}</a>}{!selected.evidenceUrl && !selected.evidenceFile?.url && <span>No evidence attached</span>}</div></section>
          {selected.instructorFeedback && <section><h3>Previous instructor feedback</h3><p>{selected.instructorFeedback}</p></section>}
          {!!selected.previousApprovedUpdates?.length && <details className="id-review-history"><summary>Earlier approved updates ({selected.previousApprovedUpdates.length})</summary>{selected.previousApprovedUpdates.map((previous) => <p key={previous.id}>{dateLabel(previous.date)} · {previous.approvedProgress}% verified — {previous.work}</p>)}</details>}
          {!!selected.taskVerificationHistory?.length && <details className="id-review-history"><summary>Task verification history ({selected.taskVerificationHistory.length})</summary>{selected.taskVerificationHistory.map((entry) => <p key={entry.id}>{dateLabel(entry.createdAt)} · {entry.action.replaceAll("_", " ")} {entry.previousProgress}% → {entry.newProgress}%{entry.comment ? ` · ${entry.comment}` : ""}</p>)}</details>}
        </div>
        {selected.status === "pending" && <div className="id-review-drawer-actions">
          <label>Verified task completion (%)<input type="number" min={selected.taskApprovedProgress ?? 0} max="100" value={drafts[selected.id]?.approvedProgress ?? selected.claimedProgress ?? selected.taskApprovedProgress ?? 0} onChange={(e) => setDraft(selected.id, "approvedProgress", e.target.value)} /></label>
          <label>Feedback<input value={drafts[selected.id]?.feedback ?? ""} onChange={(e) => setDraft(selected.id, "feedback", e.target.value)} placeholder="Required when rejecting or requesting revision" /></label>
          <div><button type="button" disabled={busyId === selected.id} onClick={() => review("approve")}><FiCheck/> Approve</button><button type="button" className="revision" disabled={busyId === selected.id} onClick={() => review("request_revision")}>Request revision</button><button type="button" className="reject" disabled={busyId === selected.id} onClick={() => review("reject")}><FiX/> Reject</button></div>
        </div>}
      </aside>
    </div>}
    {validationMessage && <div className="id-validation-backdrop" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && setValidationMessage("")}>
      <section className="id-validation-dialog" role="alertdialog" aria-modal="true" aria-labelledby="id-validation-title" aria-describedby="id-validation-message">
        <span className="id-kicker">[ REQUIRED INFORMATION ]</span>
        <h2 id="id-validation-title">Complete this field</h2>
        <p id="id-validation-message">{validationMessage}</p>
        <button type="button" autoFocus onClick={() => setValidationMessage("")}>Got it</button>
      </section>
    </div>}
  </section>;
}

function Stat({ label, value, tone = "" }) {
  return <article className={`id-update-stat ${tone}`}><span>{label}</span><b>{value}</b></article>;
}
