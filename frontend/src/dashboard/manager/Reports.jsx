import { useState } from "react";
import { Link } from "react-router-dom";
import { FiAlertTriangle } from "react-icons/fi";
import { DOMAINS } from "../../data/db";
import { useManager } from "./ManagerData";
import { DomainBars } from "./charts";
import ConfirmModal from "./ConfirmModal";
import { monthLong, sumRows } from "./helpers";
import { Avatar } from "../shared/index";

const TABS = [["monthly", "Monthly status"], ["performance", "Instructor performance"], ["missed", "Missed deadlines"]];

export default function Reports() {
  const { loading, instructors, missed, months, byMonth, setInstructorStatus } = useManager();
  const [tab, setTab] = useState("monthly");
  const [month, setMonth] = useState("");
  const [domain, setDomain] = useState("All");
  const [target, setTarget] = useState(null);

  const current = month || months.at(-1) || "";
  const rows = byMonth[current] || [];
  const totals = sumRows(rows);
  const reviewed = instructors.filter((i) => i.status === "active" || i.status === "blocked"); // approved instructors only
  const feed = domain === "All" ? missed : missed.filter((t) => t.domain === domain);

  const confirm = async () => {
    await setInstructorStatus(target.instructor.id, target.status, target.status === "blocked" ? "Instructor blocked" : "Instructor unblocked");
    setTarget(null);
  };

  return (
    <>
      <div className="mg-tabs" role="tablist" aria-label="Report type">
        {TABS.map(([id, label]) => (
          <button key={id} role="tab" aria-selected={tab === id} className={`mg-tab ${tab === id ? "on" : ""}`} onClick={() => setTab(id)}>{label}</button>
        ))}
      </div>

      {tab === "monthly" && (
        <section className="md-flat-card" role="tabpanel">
          <div className="md-head">
            <div>
              <span className="md-kicker">[ ALL DOMAINS ]</span>
              <h2>Monthly student status</h2>
              <p>{totals.enrolled} enrolled · {totals.rejected} rejected · {totals.blocked} blocked</p>
            </div>
            <label>Month
              <select value={current} onChange={(e) => setMonth(e.target.value)} aria-label="Choose report month">
                {months.map((m) => <option key={m} value={m}>{monthLong(m)}</option>)}
              </select>
            </label>
          </div>
          {loading ? <div className="md-skeleton" /> : <DomainBars rows={rows} />}
        </section>
      )}

      {tab === "performance" && (
        <section className="md-flat-card" role="tabpanel">
          <div className="md-head">
            <div><span className="md-kicker">[ TEAM PERFORMANCE ]</span><h2>Instructor reports</h2><p>Click a name to open that instructor's students.</p></div>
          </div>
          <div className="md-table-scroll">
            <table className="md-table">
              <thead>
                <tr><th>Instructor</th><th>Domain</th><th>Students</th><th>Enrolment rate</th><th>On-time submissions</th><th>Avg. response</th><th>Status</th><th>Access</th></tr>
              </thead>
              <tbody>
                {loading ? <tr><td colSpan="8">Loading reports…</td></tr> : reviewed.map((i) => (
                  <tr key={i.id}>
                    <td>
                      <span className="mg-cell">
                        <Avatar name={i.name} size="sm" />
                        <Link className="md-link" to={`/manager/instructors/${i.id}`}>{i.name}</Link>
                      </span>
                    </td>
                    <td>{i.domain}</td>
                    <td>{i.studentsCount}</td>
                    <td>{i.enrollmentRate}%</td>
                    <td>{i.onTimeRate}%</td>
                    <td>{i.avgResponseHours ? `${i.avgResponseHours}h` : "—"}</td>
                    <td><span className={`md-status ${i.status}`}>{i.status}</span></td>
                    <td>
                      <button className={i.status === "active" ? "md-access-danger" : "md-access-enable"}
                        onClick={() => setTarget({ instructor: i, status: i.status === "active" ? "blocked" : "active" })}>
                        {i.status === "active" ? "Block" : "Unblock"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {tab === "missed" && (
        <section className="md-flat-card" role="tabpanel">
          <div className="md-head">
            <div><span className="md-kicker">[ CROSS-DOMAIN ]</span><h2>Missed deadlines</h2><p>{feed.length} tasks passed their deadline without a submission.</p></div>
            <label>Domain
              <select value={domain} onChange={(e) => setDomain(e.target.value)} aria-label="Filter missed deadlines by domain">
                <option>All</option>{DOMAINS.map((d) => <option key={d}>{d}</option>)}
              </select>
            </label>
          </div>
          {feed.length === 0 ? (
            <div className="md-empty"><FiAlertTriangle /><b>No missed deadlines</b><span>Tasks appear here after their deadline passes without a submission.</span></div>
          ) : (
            <div className="md-feed">
              {feed.map((t) => (
                <article key={t.id}>
                  <span className="md-status blocked">Overdue</span>
                  <div><b>{t.title}</b><small>{t.studentName} · {t.domain}</small></div>
                  <time>{t.deadline}</time>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      <ConfirmModal
        open={!!target}
        kicker="[ ACCESS ]"
        title={`${target?.status === "blocked" ? "Block" : "Unblock"} ${target?.instructor?.name}?`}
        body={target?.status === "blocked" ? "They won't be able to sign in or review student requests." : "They will be able to sign in again."}
        confirmLabel={target?.status === "blocked" ? "Block instructor" : "Unblock instructor"}
        tone={target?.status === "blocked" ? "danger" : "primary"}
        onCancel={() => setTarget(null)}
        onConfirm={confirm}
      />
    </>
  );
}
