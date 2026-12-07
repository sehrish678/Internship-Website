import { useEffect, useMemo, useState } from "react";
import { FiAlertTriangle, FiCheckCircle, FiFileText } from "react-icons/fi";
import * as db from "../../data/db";
import { DOMAINS } from "../../data/db";
import { useManager } from "./ManagerData";
import ConfirmModal from "./ConfirmModal";
import { monthLong, sumRows } from "./helpers";
import Avatar from "../shared/Avatar";
import "./Reports.css";

const TABS = [
  ["monthly", "Monthly status"],
  ["performance", "Instructor performance"],
  ["missed", "Missed deadlines"],
  ["progress", "Verified progress"],
];
const fmt = (v) => new Intl.NumberFormat().format(v || 0);
const COLORS = { enrolled: "#2563eb", rejected: "#d9922b", blocked: "#d1435b" };
const pct = (value, max) => (max ? Math.round((value / max) * 100) : 0);

/* One slim card with dividers instead of three tall tiles */
function Strip({ items }) {
  return (
    <section className="rp-strip" aria-label="Summary">
      {items.map((it) => (
        <div key={it.label}>
          <span>{it.label}</span>
          <b className={it.tone || ""}>{typeof it.value === "string" ? it.value : fmt(it.value)}</b>
          <small>{it.note}</small>
        </div>
      ))}
    </section>
  );
}

function Select({ label, value, onChange, children, ...rest }) {
  return (
    <label className="rp-field">
      <span>{label}</span>
      <select value={value} onChange={onChange} {...rest}>{children}</select>
    </label>
  );
}

export default function Reports() {
  const { user, loading, instructors, missed, months, byMonth, setInstructorStatus } = useManager();
  const [tab, setTab] = useState("monthly");
  const [month, setMonth] = useState("");
  const [domain, setDomain] = useState("All");
  const [target, setTarget] = useState(null);
  const [verified, setVerified] = useState({ summary: {}, tasks: [] });
  const [progressDomain, setProgressDomain] = useState("All domains");
  const [progressLoading, setProgressLoading] = useState(false);
  const [progressError, setProgressError] = useState("");

  const current = month || months.at(-1) || "";
  const rows = byMonth[current] || [];
  const totals = sumRows(rows);
  const feed = domain === "All" ? missed : missed.filter((t) => t.domain === domain);

  useEffect(() => {
    if (tab !== "progress") return undefined;
    let live = true;
    setProgressLoading(true);
    setProgressError("");
    db.getManagerVerifiedProgress(user, { domain: progressDomain })
      .then((r) => live && setVerified(r))
      .catch((e) => live && setProgressError(e.message || "Could not load verified progress."))
      .finally(() => live && setProgressLoading(false));
    return () => { live = false; };
  }, [tab, user?.id, progressDomain]);

  const missedByDomain = DOMAINS.map((name) => ({ name, count: missed.filter((t) => t.domain === name).length }));
  const progressByDomain = useMemo(
    () => (verified.domains || []).map((r) => ({
      domain: r.domain,
      tasks: Number(r.tasks || 0),
      completed: Number(r.completed || 0),
      average: Number(r.averageApprovedProgress || 0),
    })),
    [verified.domains]
  );

  const confirm = async () => {
    await setInstructorStatus(target.instructor.id, target.status, target.status === "blocked" ? "Instructor blocked" : "Instructor unblocked");
    setTarget(null);
  };

  /* ---------- Monthly: only domains that have records get a row ---------- */
  const withTotal = rows.map((r) => ({ ...r, total: (r.enrolled || 0) + (r.rejected || 0) + (r.blocked || 0) }));
  const active = withTotal.filter((r) => r.total > 0).sort((a, b) => b.total - a.total);
  const empty = withTotal.filter((r) => r.total === 0);
  const maxTotal = Math.max(1, ...active.map((r) => r.total));

  /* ---------- Performance ---------- */
  const maxStudents = Math.max(1, ...instructors.map((i) => Number(i.studentsCount || 0)));
  const activeInstructors = instructors.filter((i) => i.status === "active").length;
  const pendingInstructors = instructors.filter((i) => i.status === "pending").length;

  /* ---------- Missed ---------- */
  const maxMissed = Math.max(1, ...missedByDomain.map((r) => r.count));
  const byDomainSummary = (() => {
    const g = new Map();
    feed.forEach((t) => g.set(t.domain || "Unassigned", (g.get(t.domain || "Unassigned") || 0) + 1));
    return [...g.entries()].map(([name, count]) => ({ name, count }));
  })();

  return (
    <div className="rp">
      <header className="rp-title">
        <h2>Reports &amp; Analytics</h2>
        <p>Student status, instructor workload and overdue work, from current records.</p>
      </header>

      <div className="rp-tabs" role="tablist" aria-label="Report type">
        {TABS.map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} className={tab === id ? "on" : ""} onClick={() => setTab(id)}>
            {label}
          </button>
        ))}
      </div>

      {/* ============ MONTHLY ============ */}
      {tab === "monthly" && (
        <>
          <Strip items={[
            { label: "Enrolled", value: totals.enrolled, note: "Across all domains" },
            { label: "Rejected", value: totals.rejected, note: "This report month" },
            { label: "Blocked", value: totals.blocked, tone: totals.blocked ? "bad" : "", note: "Access blocked" },
            { label: "Total records", value: totals.enrolled + totals.rejected + totals.blocked, note: monthLong(current) || "—" },
          ]} />

          <article className="rp-card">
            <header className="rp-head">
              <div>
                <h3>Student status by domain</h3>
                <p>{active.length} of {rows.length} domains have records this month.</p>
              </div>
              <Select label="Report month" value={current} onChange={(e) => setMonth(e.target.value)} aria-label="Choose report month">
                {months.map((m) => <option key={m} value={m}>{monthLong(m)}</option>)}
              </Select>
            </header>

            {loading ? <div className="md-skeleton" /> : rows.length === 0 ? (
              <div className="rp-empty">No monthly student status is available for this period.</div>
            ) : (
              <>
                <ul className="rp-legend" aria-label="Legend">
                  <li><i style={{ background: COLORS.enrolled }} />Enrolled</li>
                  <li><i style={{ background: COLORS.rejected }} />Rejected</li>
                  <li><i style={{ background: COLORS.blocked }} />Blocked</li>
                </ul>

                {active.length === 0 ? (
                  <div className="rp-empty"><b>No student activity</b><span>Nothing was recorded in {monthLong(current)}.</span></div>
                ) : (
                  <div className="rp-table-wrap">
                    <table className="rp-table">
                      <thead>
                        <tr>
                          <th>Domain</th>
                          <th className="rp-plot-col">Distribution</th>
                          <th className="num">Enrolled</th>
                          <th className="num">Rejected</th>
                          <th className="num">Blocked</th>
                          <th className="num">Total</th>
                        </tr>
                      </thead>
                      <tbody>
                        {active.map((r) => (
                          <tr key={r.domain}>
                            <td><b>{r.domain}</b></td>
                            <td className="rp-plot-col">
                              <div className="rp-track" role="img" aria-label={`${r.enrolled} enrolled, ${r.rejected} rejected, ${r.blocked} blocked`}>
                                <div className="rp-stack" style={{ width: `${pct(r.total, maxTotal)}%` }}>
                                  {["enrolled", "rejected", "blocked"].map((k) => r[k] > 0 && (
                                    <i key={k} style={{ flex: r[k], background: COLORS[k] }} title={`${k}: ${r[k]}`} />
                                  ))}
                                </div>
                              </div>
                            </td>
                            <td className="num">{fmt(r.enrolled)}</td>
                            <td className="num">{fmt(r.rejected)}</td>
                            <td className="num">{fmt(r.blocked)}</td>
                            <td className="num"><b>{fmt(r.total)}</b></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {empty.length > 0 && (
                  <p className="rp-collapsed"><b>No records:</b> {empty.map((r) => r.domain).join(", ")}</p>
                )}
              </>
            )}
          </article>
        </>
      )}

      {/* ============ PERFORMANCE ============ */}
      {tab === "performance" && (
        <>
          <Strip items={[
            { label: "Instructors", value: instructors.length, note: "All recorded accounts" },
            { label: "Active", value: activeInstructors, note: "Can access the workspace" },
            { label: "Pending applications", value: pendingInstructors, note: "Waiting for review" },
            { label: "Students assigned", value: instructors.reduce((n, i) => n + Number(i.studentsCount || 0), 0), note: "Across all instructors" },
          ]} />

          <article className="rp-card">
            <header className="rp-head">
              <div><h3>Instructor workload</h3><p>Students currently assigned to each instructor.</p></div>
            </header>
            {loading ? <div className="rp-body"><div className="md-skeleton" /></div> : instructors.length === 0 ? (
              <div className="rp-empty">No instructor records are available.</div>
            ) : (
              <div className="rp-table-wrap">
                <table className="rp-table">
                  <thead>
                    <tr>
                      <th>Instructor</th>
                      <th className="rp-plot-col">Students assigned</th>
                      <th className="num">Students</th>
                      <th>Status</th>
                      <th aria-label="Actions" />
                    </tr>
                  </thead>
                  <tbody>
                    {instructors.map((i) => {
                      const n = Number(i.studentsCount || 0);
                      return (
                        <tr key={i.id}>
                          <td>
                            <div className="rp-person">
                              <Avatar name={i.name || "Instructor"} src={i.avatarUrl} size="sm" />
                              <span><b>{i.name || "Instructor"}</b><small>{i.domain || "No domain"}</small></span>
                            </div>
                          </td>
                          <td className="rp-plot-col">
                            <div className="rp-track"><div className="rp-single" style={{ width: `${pct(n, maxStudents)}%`, background: COLORS.enrolled }} /></div>
                          </td>
                          <td className="num"><b>{fmt(n)}</b></td>
                          <td><span className={`rp-pill ${i.status}`}>{i.status}</span></td>
                          <td className="end">
                            {(i.status === "active" || i.status === "blocked") && (
                              <button
                                type="button"
                                className={`rp-link ${i.status === "active" ? "danger" : ""}`}
                                onClick={() => setTarget({ instructor: i, status: i.status === "active" ? "blocked" : "active" })}
                              >
                                {i.status === "active" ? "Block" : "Restore"}
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </article>
        </>
      )}

      {/* ============ MISSED ============ */}
      {tab === "missed" && (
        <>
          <Strip items={[
            { label: "Missed deadlines", value: feed.length, tone: feed.length ? "bad" : "", note: domain === "All" ? "Across all domains" : domain },
            { label: "Students affected", value: new Set(feed.map((t) => t.studentId || t.studentName)).size, note: "Distinct students" },
            { label: "Domains affected", value: new Set(feed.map((t) => t.domain).filter(Boolean)).size, note: "With overdue work" },
          ]} />

          <article className="rp-card">
            <header className="rp-head">
              <div><h3>Overdue work by domain</h3><p>Select a row to filter. Select it again to clear.</p></div>
              <Select label="Domain" value={domain} onChange={(e) => setDomain(e.target.value)} aria-label="Filter missed deadlines by domain">
                <option>All</option>
                {DOMAINS.map((d) => <option key={d}>{d}</option>)}
              </Select>
            </header>

            <ul className="rp-rows">
              {missedByDomain.map((r) => (
                <li key={r.name}>
                  <button
                    type="button"
                    className={`rp-rowbtn ${domain === r.name ? "sel" : ""} ${r.count === 0 ? "zero" : ""}`}
                    aria-pressed={domain === r.name}
                    aria-label={`${r.name}: ${r.count} overdue tasks`}
                    onClick={() => setDomain(domain === r.name ? "All" : r.name)}
                  >
                    <b>{r.name}</b>
                    <div className="rp-track"><div className="rp-single" style={{ width: `${pct(r.count, maxMissed)}%`, background: "#d1435b" }} /></div>
                    <em>{fmt(r.count)}</em>
                  </button>
                </li>
              ))}
            </ul>

            {feed.length === 0 && (
              <div className="rp-empty">
                <FiCheckCircle /><b>No missed deadlines</b><span>No overdue work is recorded for this selection.</span>
              </div>
            )}
          </article>

          {feed.length > 0 && (
            <article className="rp-card">
              <header className="rp-head"><div><h3>Overdue tasks</h3><p>{feed.length} tasks past their deadline without a submission.</p></div></header>
              <div className="rp-table-wrap rp-scroll">
                <table className="rp-table">
                  <thead><tr><th>Task</th><th>Student</th><th>Domain</th><th className="num">Deadline</th></tr></thead>
                  <tbody>
                    {feed.map((t) => (
                      <tr key={t.id}>
                        <td><b>{t.title}</b></td>
                        <td>{t.studentName}</td>
                        <td>{t.domain}</td>
                        <td className="num">{t.deadline}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </article>
          )}
        </>
      )}

      {/* ============ VERIFIED PROGRESS ============ */}
      {tab === "progress" && (
        <>
          <Strip items={[
            { label: "Student tasks", value: verified.summary?.totalTasks, note: "Assigned project tasks" },
            { label: "Verified progress", value: `${verified.summary?.avgApprovedProgress || 0}%`, tone: "good", note: "Instructor approved only" },
            { label: "Pending updates", value: verified.summary?.pendingUpdates, note: "Do not affect progress" },
            { label: "Approved updates", value: verified.summary?.approvedUpdates, note: `${fmt(verified.summary?.rejectedUpdates)} rejected` },
          ]} />

          <article className="rp-card">
            <header className="rp-head">
              <div><h3>Verified progress by domain</h3><p>Only progress approved by an instructor is counted.</p></div>
              <Select label="Domain" value={progressDomain} onChange={(e) => setProgressDomain(e.target.value)}>
                <option>All domains</option>
                {DOMAINS.map((d) => <option key={d}>{d}</option>)}
              </Select>
            </header>
            {progressError && <p className="rp-error" role="alert">{progressError}</p>}
            {progressLoading ? <div className="rp-body"><div className="md-skeleton" /></div> : progressByDomain.length ? (
              <div className="rp-table-wrap">
                <table className="rp-table">
                  <thead>
                    <tr>
                      <th>Domain</th>
                      <th className="rp-plot-col">Average approved progress</th>
                      <th className="num">Completed</th>
                      <th className="num">Tasks</th>
                    </tr>
                  </thead>
                  <tbody>
                    {progressByDomain.map((r) => (
                      <tr key={r.domain}>
                        <td><b>{r.domain}</b></td>
                        <td className="rp-plot-col">
                          <div className="rp-bar">
                            <div className="rp-track"><div className={`rp-single ${r.average >= 70 ? "g" : r.average >= 40 ? "m" : "l"}`} style={{ width: `${r.average}%` }} /></div>
                            <b>{r.average}%</b>
                          </div>
                        </td>
                        <td className="num">{fmt(r.completed)}</td>
                        <td className="num">{fmt(r.tasks)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="rp-empty"><FiFileText /><b>No project task progress found</b><span>Verified progress will appear here.</span></div>
            )}
          </article>
        </>
      )}

      <ConfirmModal
        open={!!target}
        kicker="INSTRUCTOR ACCESS"
        title={`${target?.status === "blocked" ? "Block" : "Restore access for"} ${target?.instructor?.name}?`}
        body={target?.status === "blocked" ? "This instructor won’t be able to sign in or review student requests." : "This instructor will be able to sign in again."}
        confirmLabel={target?.status === "blocked" ? "Block instructor" : "Restore access"}
        tone={target?.status === "blocked" ? "danger" : "primary"}
        onCancel={() => setTarget(null)}
        onConfirm={confirm}
      />
    </div>
  );
}
