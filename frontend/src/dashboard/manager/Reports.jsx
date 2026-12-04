import { useEffect, useMemo, useState } from "react";
import { FiAlertTriangle, FiCheckCircle, FiClock, FiFileText, FiGrid, FiTrendingUp, FiUsers, FiUserCheck, FiXCircle } from "react-icons/fi";
import * as db from "../../data/db";
import { DOMAINS } from "../../data/db";
import { useManager } from "./ManagerData";
import ConfirmModal from "./ConfirmModal";
import { monthLong, sumRows } from "./helpers";
import Avatar from "../shared/Avatar";
import "./Reports.css";

const REPORT_SECTIONS = [["monthly", "Monthly status"], ["performance", "Instructor performance"], ["missed", "Missed deadlines"], ["progress", "Verified task progress"]];
const fmt = (value) => new Intl.NumberFormat().format(value || 0);

function getChartScale(value) {
  const target = Math.max(1, Number(value) || 0);
  const roughStep = target / 4;
  const magnitude = 10 ** Math.floor(Math.log10(roughStep));
  const fraction = roughStep / magnitude;
  const step = (fraction <= 1 ? 1 : fraction <= 2 ? 2 : fraction <= 5 ? 5 : 10) * magnitude;
  const maximum = Math.ceil(target / step) * step;
  const ticks = [];
  for (let tick = 0; tick <= maximum; tick += step) ticks.push(tick);
  return { maximum, ticks };
}

export default function Reports() {
  const { user, loading, instructors, missed, months, byMonth, setInstructorStatus } = useManager();
  const [tab, setTab] = useState("monthly");
  const [month, setMonth] = useState("");
  const [domain, setDomain] = useState("All");
  const [target, setTarget] = useState(null);
  const [verifiedProgress, setVerifiedProgress] = useState({ summary: {}, tasks: [] });
  const [progressDomain, setProgressDomain] = useState("All domains");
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
    db.getManagerVerifiedProgress(user, { domain: progressDomain })
      .then((result) => { if (live) setVerifiedProgress(result); })
      .catch((error) => { if (live) setProgressError(error.message || "Could not load verified progress."); })
      .finally(() => { if (live) setProgressLoading(false); });
    return () => { live = false; };
  }, [tab, user?.id, progressDomain]);
  const missedByDomain = DOMAINS.map((name) => ({ name, count: missed.filter((task) => task.domain === name).length }));

  const instructorRows = useMemo(() => instructors.map((instructor) => {
    const assignedCount = Number(instructor.studentsCount || 0);
    return {
      ...instructor,
      assignedCount,
      enrolled: assignedCount,
      pending: 0,
      rejected: 0,
      blocked: 0,
    };
  }), [instructors]);
  const progressByDomain = useMemo(() => (verifiedProgress.domains || []).map((row) => ({
    domain: row.domain,
    tasks: Number(row.tasks || 0),
    completed: Number(row.completed || 0),
    average: Number(row.averageApprovedProgress || 0),
  })), [verifiedProgress.domains]);
  const missedByDomainSummary = useMemo(() => {
    const groups = new Map();
    feed.forEach((task) => groups.set(task.domain || "Unassigned", (groups.get(task.domain || "Unassigned") || 0) + 1));
    return [...groups.entries()].map(([domainName, count]) => ({ domain: domainName, count }));
  }, [feed]);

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
          {feed.length ? <div className="mr-domain-summary"><h4>Overdue work by domain</h4><table className="md-table"><thead><tr><th>Domain</th><th className="num">Overdue tasks</th></tr></thead><tbody>{missedByDomainSummary.map((row) => <tr key={row.domain}><td>{row.domain}</td><td className="num">{row.count}</td></tr>)}</tbody></table></div> : <div className="mr-empty"><FiCheckCircle /><b>No missed deadlines</b><span>No overdue work is recorded in this period.</span></div>}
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
          <div className="mr-card-head"><div><span className="md-kicker">INSTRUCTOR VERIFIED RECORDS</span><h3>Progress summary by domain</h3><p>Approved task progress is summarized without displaying individual student records.</p></div><label className="mr-filter">Domain<select value={progressDomain} onChange={(e) => setProgressDomain(e.target.value)}><option>All domains</option>{DOMAINS.map((item) => <option key={item}>{item}</option>)}</select></label></div>
          {progressError && <p className="mr-progress-error" role="alert">{progressError}</p>}
          {progressLoading ? <div className="md-skeleton" /> : progressByDomain.length ? <div className="mr-domain-summary"><table className="md-table"><thead><tr><th>Domain</th><th className="num">Tasks</th><th className="num">Completed</th><th className="num">Average approved progress</th></tr></thead><tbody>{progressByDomain.map((row) => <tr key={row.domain}><td>{row.domain}</td><td className="num">{row.tasks}</td><td className="num">{row.completed}</td><td className="num">{row.average}%</td></tr>)}</tbody></table></div> : <div className="mr-empty"><FiFileText/><b>No project task progress found</b><span>Verified progress summaries will appear here.</span></div>}
        </article>
      </section>}

      <ConfirmModal open={!!target} kicker="INSTRUCTOR ACCESS" title={`${target?.status === "blocked" ? "Block" : "Restore access for"} ${target?.instructor?.name}?`} body={target?.status === "blocked" ? "This instructor won’t be able to sign in or review student requests." : "This instructor will be able to sign in again."} confirmLabel={target?.status === "blocked" ? "Block instructor" : "Restore access"} tone={target?.status === "blocked" ? "danger" : "primary"} onCancel={() => setTarget(null)} onConfirm={confirm} />
    </div>
  );
}

function Summary({ icon, label, value, color, note }) {
  return <article className={`mr-summary ${color}`}><span className="mr-summary-icon">{icon}</span><div><small>{label}</small><strong>{typeof value === "string" ? value : fmt(value)}</strong><span>{note}</span></div></article>;
}

const STATUS_COLORS = { enrolled: "#2f6fed", rejected: "#d59a32", blocked: "#d1435b" };

function StatusDomainChart({ rows }) {
  const series = [
    { key: "enrolled", label: "Enrolled", color: STATUS_COLORS.enrolled },
    { key: "rejected", label: "Rejected", color: STATUS_COLORS.rejected },
    { key: "blocked", label: "Blocked", color: STATUS_COLORS.blocked },
  ];
  const { maximum, ticks } = getChartScale(Math.max(0, ...rows.flatMap((row) => series.map((item) => Number(row[item.key] || 0)))));
  return <div className="mr-chart-card">
    <ul className="mr-chart-legend" aria-label="Chart legend">{series.map((item) => <li key={item.key}><i style={{ background: item.color }} />{item.label}</li>)}</ul>
    <div className="mr-cartesian-chart mr-status-chart" role="img" aria-label="Monthly enrolled, rejected, and blocked student counts by domain">
      <div className="mr-cartesian-axis mr-status-axis"><span>Domain</span><div className="mr-axis-scale">{ticks.map((tick) => <span key={tick} style={{ left: `${(tick / maximum) * 100}%` }}>{fmt(tick)}</span>)}</div><span>Total</span></div>
      <div className="mr-cartesian-rows">{rows.map((row) => {
        const total = series.reduce((sum, item) => sum + Number(row[item.key] || 0), 0);
        return <div className="mr-cartesian-row mr-status-row" key={row.domain} title={`${row.domain}: ${row.enrolled} enrolled, ${row.rejected} rejected, ${row.blocked} blocked`} aria-label={`${row.domain}: ${row.enrolled} enrolled, ${row.rejected} rejected, ${row.blocked} blocked`}>
          <b className="mr-axis-label">{row.domain}</b>
          <div className="mr-bar-plot" style={{ "--tick-count": ticks.length - 1 }}>{ticks.map((tick) => <i className="mr-gridline" key={tick} style={{ left: `${(tick / maximum) * 100}%` }} aria-hidden="true" />)}<div className="mr-status-bars">{series.map((item) => <span className="mr-bar-line" key={item.key} title={`${item.label}: ${fmt(row[item.key])}`}><i style={{ width: `${(Number(row[item.key] || 0) / maximum) * 100}%`, background: item.color }} /></span>)}</div></div>
          <b className="mr-axis-total">{fmt(total)}</b>
        </div>;
      })}</div>
    </div>
  </div>;
}

function InstructorPerformanceChart({ rows, onToggleAccess }) {
  const { maximum, ticks } = getChartScale(Math.max(0, ...rows.map((row) => Number(row.assignedCount || 0))));
  return <div className="mr-chart-card">
    <ul className="mr-chart-legend" aria-label="Chart legend"><li><i style={{ background: STATUS_COLORS.enrolled }} />Enrolled students</li></ul>
    <div className="mr-instructor-chart">
      <div className="mr-instructor-axis"><span>Instructor</span><div className="mr-axis-scale">{ticks.map((tick) => <span key={tick} style={{ left: `${(tick / maximum) * 100}%` }}>{fmt(tick)}</span>)}</div><span>Access</span><span /></div>
      <div className="mr-instructor-rows">{rows.map((row) => <div className="mr-instructor-row" key={row.id}>
        <div className="mr-instructor-label"><Avatar name={row.name || "Instructor"} size="sm" /><span><b>{row.name || "Instructor"}</b><small>{row.domain || "No domain"}</small></span></div>
        <div className="mr-bar-plot" style={{ "--tick-count": ticks.length - 1 }} role="img" aria-label={`${row.assignedCount} students assigned`}>
          {ticks.map((tick) => <i className="mr-gridline" key={tick} style={{ left: `${(tick / maximum) * 100}%` }} aria-hidden="true" />)}
          <span className="mr-instructor-bar" style={{ width: `${(Number(row.assignedCount || 0) / maximum) * 100}%` }} />
        </div>
        <b className="mr-instructor-total">{fmt(row.assignedCount)}</b>
        <span className={`md-status ${row.status}`}>{row.status}</span>
        {row.status === "active" || row.status === "blocked" ? <button type="button" className="mr-action-icon" aria-label={`${row.status === "active" ? "Block" : "Restore access for"} ${row.name}`} onClick={() => onToggleAccess(row)}>{row.status === "active" ? "Block" : "Restore"}</button> : <span className="mr-action-placeholder">{row.status}</span>}
      </div>)}</div>
    </div>
  </div>;
}

function MissedDomainChart({ rows, activeDomain, onSelect }) {
  const { maximum, ticks } = getChartScale(Math.max(0, ...rows.map((row) => Number(row.count || 0))));
  return <div className="mr-chart-card mr-missed-chart-card">
    <div className="mr-chart-title"><div><span className="md-kicker">OVERDUE TASK DISTRIBUTION</span><h4>Missed deadlines by domain</h4></div><span>Select a row to filter tasks</span></div>
    <div className="mr-cartesian-chart mr-missed-chart" role="group" aria-label="Overdue task count by learning domain">
      <div className="mr-cartesian-axis mr-missed-axis"><span>Domain</span><div className="mr-axis-scale">{ticks.map((tick) => <span key={tick} style={{ left: `${(tick / maximum) * 100}%` }}>{fmt(tick)}</span>)}</div><span>Overdue</span></div>
      <div className="mr-cartesian-rows">{rows.map((row) => <button type="button" key={row.name} className={`mr-cartesian-row mr-missed-row ${activeDomain === row.name ? "selected" : ""}`} aria-pressed={activeDomain === row.name} aria-label={`${row.name}: ${row.count} overdue tasks`} onClick={() => onSelect(activeDomain === row.name ? "All" : row.name)}>
        <b className="mr-axis-label">{row.name}</b>
        <div className="mr-bar-plot" style={{ "--tick-count": ticks.length - 1 }}>{ticks.map((tick) => <i className="mr-gridline" key={tick} style={{ left: `${(tick / maximum) * 100}%` }} aria-hidden="true" />)}<span className="mr-overdue-bar" style={{ width: `${(Number(row.count || 0) / maximum) * 100}%` }} /></div>
        <b className="mr-axis-total">{fmt(row.count)}</b>
      </button>)}</div>
    </div>
  </div>;
}
