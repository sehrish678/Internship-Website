import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { FiAlertTriangle, FiArrowUpRight, FiCheckCircle, FiClock, FiExternalLink, FiFileText, FiGrid, FiTrendingUp, FiUsers, FiUserCheck, FiXCircle } from "react-icons/fi";
import * as db from "../../data/db";
import { DOMAINS } from "../../data/db";
import { useManager } from "./ManagerData";
import ConfirmModal from "./ConfirmModal";
import { monthLong, sumRows } from "./helpers";
import Avatar from "../shared/Avatar";
import "./Reports.css";

const REPORT_SECTIONS = [["monthly", "Monthly status"], ["performance", "Instructor performance"], ["missed", "Missed deadlines"], ["progress", "Verified task progress"]];
const fmt = (value) => new Intl.NumberFormat().format(value || 0);
const isEnrolled = (student) => ["enrolled", "selected"].includes(student.status);

export default function Reports() {
  const { user, loading, instructors, students, missed, months, byMonth, setInstructorStatus } = useManager();
  const [tab, setTab] = useState("monthly");
  const [month, setMonth] = useState("");
  const [domain, setDomain] = useState("All");
  const [target, setTarget] = useState(null);
  const [verifiedProgress, setVerifiedProgress] = useState({ summary: {}, tasks: [] });
  const [progressDomain, setProgressDomain] = useState("All domains");
  const [progressSearch, setProgressSearch] = useState("");
  const [progressLoading, setProgressLoading] = useState(false);
  const [progressError, setProgressError] = useState("");
  const current = month || months.at(-1) || "";
  const rows = byMonth[current] || [];
  const totals = sumRows(rows);
  const feed = domain === "All" ? missed : missed.filter((task) => task.domain === domain);
  useEffect(() => {
    if (tab !== "progress") return;
    let live = true;
    setProgressLoading(true);
    setProgressError("");
    db.getManagerVerifiedProgress(user, { domain: progressDomain, search: progressSearch })
      .then((result) => { if (live) setVerifiedProgress(result); })
      .catch((error) => { if (live) setProgressError(error.message || "Could not load verified progress."); })
      .finally(() => { if (live) setProgressLoading(false); });
    return () => { live = false; };
  }, [tab, user?.id, progressDomain, progressSearch]);
  const missedByDomain = DOMAINS.map((name) => ({ name, count: missed.filter((task) => task.domain === name).length }));

  const instructorRows = useMemo(() => instructors.map((instructor) => {
    const assigned = students.filter((student) =>
      (student.instructorId && student.instructorId === instructor.id) ||
      (!student.instructorId && student.instructorName && student.instructorName.toLowerCase() === instructor.name?.toLowerCase())
    );
    return {
      ...instructor,
      assigned,
      enrolled: assigned.filter(isEnrolled).length,
      pending: assigned.filter((student) => student.status === "pending").length,
      rejected: assigned.filter((student) => student.status === "rejected").length,
      blocked: assigned.filter((student) => student.status === "blocked").length,
    };
  }), [instructors, students]);

  const confirm = async () => {
    await setInstructorStatus(target.instructor.id, target.status, target.status === "blocked" ? "Instructor blocked" : "Instructor unblocked");
    setTarget(null);
  };

  return (
    <div className="mr-reports">
      <div className="mr-intro"><div><span className="md-kicker">MANAGER ANALYTICS</span><h2>Reports &amp; Analytics</h2><p>Review student status, instructor assignments and overdue work using current records.</p></div></div>
      <div className="mr-tabs" role="tablist" aria-label="Report type">
        {REPORT_SECTIONS.map(([id, label], index) => <button key={id} id={`mr-tab-${id}`} type="button" role="tab" aria-selected={tab === id} aria-controls={`mr-panel-${id}`} className={`mr-tab ${tab === id ? "active" : ""}`} onClick={() => setTab(id)}><span className="mr-tab-index">0{index + 1}</span>{label}</button>)}
      </div>

      {tab === "monthly" && <section className="mr-report" id="mr-panel-monthly" role="tabpanel" aria-labelledby="mr-tab-monthly">
        <div className="mr-summary-grid">
          <Summary icon={<FiCheckCircle />} label="Enrolled" value={totals.enrolled} color="blue" note="Selected across domains" />
          <Summary icon={<FiXCircle />} label="Rejected" value={totals.rejected} color="violet" note="Current report month" />
          <Summary icon={<FiAlertTriangle />} label="Blocked" value={totals.blocked} color="green" note="Access currently blocked" />
        </div>
        <article className="mr-card mr-monthly">
          <div className="mr-card-head"><div><span className="md-kicker">ALL LEARNING DOMAINS</span><h3>Monthly student status</h3><p>{fmt(totals.enrolled)} enrolled · {fmt(totals.rejected)} rejected · {fmt(totals.blocked)} blocked</p></div><label className="mr-filter">Report month<select value={current} onChange={(event) => setMonth(event.target.value)} aria-label="Choose report month">{months.map((item) => <option key={item} value={item}>{monthLong(item)}</option>)}</select></label></div>
          {loading ? <div className="md-skeleton" /> : rows.length ? <StatusDomainChart rows={rows} /> : <div className="mr-empty">No monthly student status is available for this period.</div>}
        </article>
      </section>}

      {tab === "performance" && <section className="mr-report" id="mr-panel-performance" role="tabpanel" aria-labelledby="mr-tab-performance">
        <div className="mr-summary-grid">
          <Summary icon={<FiUsers />} label="Instructors" value={instructorRows.length} color="blue" note="All recorded instructor accounts" />
          <Summary icon={<FiUserCheck />} label="Active" value={instructors.filter((item) => item.status === "active").length} color="green" note="Can access the workspace" />
          <Summary icon={<FiClock />} label="Pending applications" value={instructors.filter((item) => item.status === "pending").length} color="violet" note="Waiting for review" />
        </div>
        <article className="mr-card">
          <div className="mr-card-head"><div><span className="md-kicker">CURRENT ASSIGNMENTS</span><h3>Instructor performance</h3><p>Roster and student statuses, grouped by instructor.</p></div></div>
          {loading ? <div className="md-skeleton" /> : instructorRows.length ? <InstructorPerformanceChart rows={instructorRows} onToggleAccess={(instructor) => setTarget({ instructor, status: instructor.status === "active" ? "blocked" : "active" })} /> : <div className="mr-empty">No instructor records are available.</div>}
        </article>
      </section>}

      {tab === "missed" && <section className="mr-report" id="mr-panel-missed" role="tabpanel" aria-labelledby="mr-tab-missed">
        <div className="mr-summary-grid">
          <Summary icon={<FiAlertTriangle />} label="Missed deadlines" value={feed.length} color="violet" note={domain === "All" ? "Across all domains" : domain} />
          <Summary icon={<FiUsers />} label="Students affected" value={new Set(feed.map((task) => task.studentId || task.studentName)).size} color="blue" note="Distinct students in this report" />
          <Summary icon={<FiGrid />} label="Domains affected" value={new Set(feed.map((task) => task.domain).filter(Boolean)).size} color="green" note="Domains with overdue work" />
        </div>
        <article className="mr-card">
          <div className="mr-card-head"><div><span className="md-kicker">CROSS-DOMAIN REVIEW</span><h3>Missed deadlines</h3><p>Tasks whose due date passed without a submission.</p></div><label className="mr-filter">Domain<select value={domain} onChange={(event) => setDomain(event.target.value)} aria-label="Filter missed deadlines by domain"><option>All</option>{DOMAINS.map((item) => <option key={item}>{item}</option>)}</select></label></div>
          <MissedDomainChart rows={missedByDomain} activeDomain={domain} onSelect={setDomain} />
          {feed.length ? <div className="mr-deadline-list">{feed.map((task) => <article className="mr-deadline" key={task.id}><span className="mr-deadline-icon"><FiAlertTriangle /></span><div className="mr-deadline-info"><b>{task.title || "Overdue task"}</b><span>{task.studentName} · {task.domain || "Unassigned domain"}</span></div><time>{task.deadline ? new Date(task.deadline).toLocaleDateString() : "Date unavailable"}</time><span className="mr-overdue">Overdue</span>{task.studentId && <Link className="mr-open-link" to={`/manager/students/${encodeURIComponent(task.studentId)}`} aria-label={`Open ${task.studentName}'s profile`}><FiArrowUpRight /></Link>}</article>)}</div> : <div className="mr-empty"><FiCheckCircle /><b>No missed deadlines</b><span>Tasks appear here once a deadline passes without a submission.</span></div>}
        </article>
      </section>}

      {tab === "progress" && <section className="mr-report" id="mr-panel-progress" role="tabpanel" aria-labelledby="mr-tab-progress">
        <div className="mr-summary-grid">
          <Summary icon={<FiFileText />} label="Student tasks" value={verifiedProgress.summary?.totalTasks} color="blue" note="Assigned project tasks" />
          <Summary icon={<FiTrendingUp />} label="Average verified progress" value={`${verifiedProgress.summary?.avgApprovedProgress || 0}%`} color="green" note="Instructor approved only" />
          <Summary icon={<FiClock />} label="Pending updates" value={verifiedProgress.summary?.pendingUpdates} color="violet" note="Claims do not affect progress" />
          <Summary icon={<FiCheckCircle />} label="Approved updates" value={verifiedProgress.summary?.approvedUpdates} color="blue" note={`${fmt(verifiedProgress.summary?.rejectedUpdates)} rejected`} />
        </div>
        <article className="mr-card mr-verified-progress">
          <div className="mr-card-head"><div><span className="md-kicker">INSTRUCTOR VERIFIED RECORDS</span><h3>Student task progress</h3><p>Official completion comes only from instructor approvals. Pending claims are listed separately.</p></div><label className="mr-filter">Domain<select value={progressDomain} onChange={(e) => setProgressDomain(e.target.value)}><option>All domains</option>{DOMAINS.map((item) => <option key={item}>{item}</option>)}</select></label><label className="mr-filter">Search<input type="search" value={progressSearch} onChange={(e) => setProgressSearch(e.target.value)} placeholder="Student or task" /></label></div>
          {progressError && <p className="mr-progress-error" role="alert">{progressError}</p>}
          {progressLoading ? <div className="md-skeleton" /> : verifiedProgress.tasks?.length ? <div className="mr-verified-task-list">{verifiedProgress.tasks.map((task) => <article className="mr-verified-task" key={task.id}>
            <header><div><span>{task.studentName} · {task.domain}</span><h4>{task.title}</h4><small>{task.instructorName} · due {task.deadline}</small></div><b className="mr-verified-percent">{task.approvedProgress}%<small> verified</small></b></header>
            <div className="mr-progress-track"><i style={{ width: `${Math.max(0, Math.min(100, task.approvedProgress))}%` }}/></div>
            <div className="mr-verified-counts"><span>Approved updates <b>{task.approvedUpdatesCount}</b></span><span>Pending updates <b>{task.pendingUpdatesCount}</b>{task.latestPendingClaim != null && <small> · latest claim {task.latestPendingClaim}%</small>}</span><span>Rejected updates <b>{task.rejectedUpdatesCount}</b></span><span>Revision requested <b>{task.revisionUpdatesCount}</b></span></div>
            {!!task.updates?.length && <details className="mr-verified-history"><summary>Daily update history ({task.updates.length})</summary>{task.updates.map((update) => <div className="mr-verified-update" key={update.id}><div><b>{new Date(`${String(update.date).slice(0,10)}T12:00:00`).toLocaleDateString()} · {update.hours}h</b><span className={`md-status ${update.status}`}>{update.status.replaceAll("_", " ")}</span></div><p>{update.work}</p><small>{update.status === "approved" ? `Verified ${update.approvedProgress}%` : update.claimedProgress != null ? `Student claim ${update.claimedProgress}% · not verified` : "No progress claim"}{update.reviewerName ? ` · reviewed by ${update.reviewerName}` : ""}{update.reviewedAt ? ` on ${new Date(update.reviewedAt).toLocaleString()}` : ""}</small>{update.instructorFeedback && <p className="mr-verified-feedback">Instructor feedback: {update.instructorFeedback}</p>}{update.evidenceUrl && <a href={update.evidenceUrl} target="_blank" rel="noreferrer"><FiExternalLink/> Evidence link</a>}{update.evidenceFile?.url && <a href={db.resolveApiUrl(update.evidenceFile.url)} target="_blank" rel="noreferrer"><FiFileText/> {update.evidenceFile.name}</a>}</div>)}</details>}
            {!!task.progressHistory?.length && <details className="mr-verified-history"><summary>Verification history ({task.progressHistory.length})</summary>{task.progressHistory.map((entry) => <p key={entry.id}>{new Date(entry.createdAt).toLocaleString()} · {entry.actorName || "System"} {entry.action.replaceAll("_", " ")} {entry.previousProgress}% → {entry.newProgress}%{entry.comment ? ` · ${entry.comment}` : ""}</p>)}</details>}
          </article>)}</div> : <div className="mr-empty"><FiFileText/><b>No project task progress found</b><span>Verified student task records will appear here.</span></div>}
        </article>
      </section>}

      <ConfirmModal open={!!target} kicker="INSTRUCTOR ACCESS" title={`${target?.status === "blocked" ? "Block" : "Restore access for"} ${target?.instructor?.name}?`} body={target?.status === "blocked" ? "This instructor won’t be able to sign in or review student requests." : "This instructor will be able to sign in again."} confirmLabel={target?.status === "blocked" ? "Block instructor" : "Restore access"} tone={target?.status === "blocked" ? "danger" : "primary"} onCancel={() => setTarget(null)} onConfirm={confirm} />
    </div>
  );
}

function Summary({ icon, label, value, color, note }) {
  return <article className={`mr-summary ${color}`}><span className="mr-summary-icon">{icon}</span><div><small>{label}</small><strong>{typeof value === "string" ? value : fmt(value)}</strong><span>{note}</span></div></article>;
}

const STATUS_COLORS = { enrolled: "#168ff0", pending: "#ffb52e", rejected: "#a34df0", blocked: "#11bd94" };

function StatusDomainChart({ rows }) {
  const max = Math.max(1, ...rows.map((row) => row.enrolled + row.rejected + row.blocked));
  return <div className="mr-graph-card">
    <div className="mr-graph-legend">{[["enrolled","Enrolled"],["rejected","Rejected"],["blocked","Blocked"]].map(([key,label])=><span key={key}><i style={{background:STATUS_COLORS[key]}}/>{label}</span>)}</div>
    <div className="mr-domain-chart" role="img" aria-label="Stacked monthly student status by learning domain">
      <div className="mr-domain-y">{[max,Math.round(max*.66),Math.round(max*.33),0].map((value,index)=><span key={index}>{value}</span>)}</div>
      <div className="mr-domain-plot">{[0,1,2].map((line)=><i key={line} className={`line-${line}`}/>)}
        <div className="mr-domain-columns">{rows.map((row)=><div className="mr-domain-column" key={row.domain} title={`${row.domain}: ${row.enrolled} enrolled, ${row.rejected} rejected, ${row.blocked} blocked`}>
          <b>{row.enrolled+row.rejected+row.blocked}</b><div className="mr-domain-stack" style={{height:`${(row.enrolled+row.rejected+row.blocked)/max*100}%`}}>
            {[["enrolled",row.enrolled],["rejected",row.rejected],["blocked",row.blocked]].map(([key,value])=><i key={key} style={{flex:Number(value),background:STATUS_COLORS[key]}}/>)}
          </div><span>{row.domain}</span>
        </div>)}</div>
      </div>
    </div>
  </div>;
}

function InstructorPerformanceChart({ rows, onToggleAccess }) {
  const max = Math.max(1, ...rows.map((row) => row.assigned.length));
  return <div className="mr-graph-card">
    <div className="mr-graph-legend">{Object.entries(STATUS_COLORS).map(([key,color])=><span key={key}><i style={{background:color}}/>{key[0].toUpperCase()+key.slice(1)}</span>)}</div>
    <div className="mr-instructor-graph">
      <div className="mr-instructor-axis"><span>Instructor</span><div><i>0</i><i>{Math.round(max/2)}</i><i>{max} students</i></div><span>Access</span></div>
      {rows.map((row)=><div className="mr-instructor-graph-row" key={row.id}>
        <Link className="mr-instructor-label" to={`/manager/instructors/${row.id}`}><Avatar name={row.name || "Instructor"} size="sm"/><span><b>{row.name || "Instructor"}</b><small>{row.domain || "No domain"}</small></span><FiArrowUpRight/></Link>
        <div className="mr-instructor-track" role="img" aria-label={`${row.assigned.length} students: ${row.enrolled} enrolled, ${row.pending} pending, ${row.rejected} rejected, ${row.blocked} blocked`}>
          {Object.keys(STATUS_COLORS).map((status)=><i key={status} style={{width:`${row[status]/max*100}%`,background:STATUS_COLORS[status]}}/>)}
        </div>
        <b className="mr-instructor-total">{fmt(row.assigned.length)}</b>
        <span className={`md-status ${row.status}`}>{row.status}</span>
        {row.status === "active" || row.status === "blocked" ? <button type="button" className="mr-action-icon" aria-label={`${row.status === "active" ? "Block" : "Restore access for"} ${row.name}`} onClick={()=>onToggleAccess(row)}>{row.status === "active" ? "Block" : "Restore"}</button> : <span className="mr-action-placeholder">Pending</span>}
      </div>)}
    </div>
  </div>;
}

function MissedDomainChart({ rows, activeDomain, onSelect }) {
  const max = Math.max(1, ...rows.map((row) => row.count));
  return <div className="mr-graph-card mr-missed-graph-card">
    <div className="mr-chart-title"><div><span className="md-kicker">OVERDUE TASK DISTRIBUTION</span><h4>Missed deadlines by domain</h4></div><span>Click a bar to filter tasks</span></div>
    <div className="mr-missed-chart" role="group" aria-label="Overdue task count by learning domain">
      <div className="mr-missed-grid"><i/><i/><i/><i/></div>
      <div className="mr-missed-columns">{rows.map((row)=><button type="button" key={row.name} className={`mr-missed-column ${activeDomain===row.name?"selected":""}`} aria-pressed={activeDomain===row.name} onClick={()=>onSelect(activeDomain===row.name?"All":row.name)} title={`${row.name}: ${row.count} overdue tasks`}><b>{row.count}</b><span className="mr-missed-bar" style={{height:`${row.count/max*100}%`}}/><small>{row.name}</small></button>)}</div>
    </div>
  </div>;
}

