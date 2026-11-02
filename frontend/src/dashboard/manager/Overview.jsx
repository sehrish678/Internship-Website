import { Link, useNavigate } from "react-router-dom";
import { useManager } from "./ManagerData";
import { TrendChart } from "./charts";
import ApplicationList from "./ApplicationList";
import { STATUS_COLORS, monthShort, sumRows, cap } from "./helpers";
import { HalfGauge, MiniDonut, PeopleStrip, StackedBar } from "./KpiVisuals";
import "./KpiVisuals.css";

export default function Overview() {
  const nav = useNavigate();
  const { loading, instructors, students, notifications, missed, months, byMonth, prefs, markRead, markAllRead } = useManager();

  // The graph: one line per status, one point per month (the range is set in Settings)
  const shown = months.slice(-prefs.range);
  const series = ["enrolled", "rejected", "blocked"].map((s) => ({
    name: cap(s), color: STATUS_COLORS[s], points: shown.map((m) => sumRows(byMonth[m])[s]),
  }));
  const latest = sumRows(byMonth[months.at(-1)]);
  const totalStudents = latest.enrolled + latest.rejected + latest.blocked;

  const pending = instructors.filter((i) => i.status === "pending");
  const active = instructors.filter((i) => i.status === "active").length;
  const unread = notifications.filter((n) => !n.read).length;
  const studentParts = [
    { key: "enrolled", value: students.filter((s) => s.status === "enrolled").length || latest.enrolled, color: "#34d399" },
    { key: "pending", value: students.filter((s) => s.status === "pending").length, color: "#ffb020" },
    { key: "rejected", value: students.filter((s) => s.status === "rejected").length || latest.rejected, color: "#ff8a1f" },
    { key: "blocked", value: students.filter((s) => s.status === "blocked").length || latest.blocked, color: "#ff4d6d" },
  ];
  const applicationParts = [
    { key: "pending", value: pending.length, color: "#ffb020" },
    { key: "approved", value: instructors.filter((i) => i.status === "active" || i.status === "blocked").length, color: "#34d399" },
    { key: "rejected", value: instructors.filter((i) => i.status === "rejected").length, color: "#ff8a1f" },
  ];
  const deadlineMax = missed.length + latest.enrolled;

  return (
    <>
      <div className="md-stats">
        <article className="mg-card g-violet md-stat">
          <div className="md-stat-copy"><span>Active instructors</span><b>{active}</b><small>{instructors.length} in total</small></div>
          <PeopleStrip items={instructors} />
        </article>
        <article className="mg-card g-green md-stat">
          <div className="md-stat-copy"><span>Students</span><b>{totalStudents}</b><small>{latest.enrolled} enrolled</small></div>
          <MiniDonut parts={studentParts} />
        </article>
        <article className="mg-card g-amber md-stat">
          <div className="md-stat-copy"><span>Applications waiting</span><b className="mg-amber">{pending.length}</b><small>{pending.length ? "Instructor requests" : "All caught up"}</small></div>
          <StackedBar parts={applicationParts} />
        </article>
        <article className="mg-card g-red md-stat">
          <div className="md-stat-copy"><span>Missed deadlines</span><b className="md-red">{missed.length}</b><small>Tasks not submitted in time</small></div>
          <HalfGauge value={missed.length} max={deadlineMax} label="past due" />
        </article>
      </div>

      <div className="mg-two">
        <section className="mg-card g-orange">
          <div className="md-head">
            <div>
              <span className="md-kicker">[ STUDENTS ]</span>
              <h2>Student status over time</h2>
              <p>All five domains, month by month.</p>
            </div>
          </div>
          {loading ? <div className="md-skeleton" /> : <TrendChart labels={shown.map(monthShort)} series={series} />}
        </section>

        <section className="mg-card g-amber">
          <div className="md-head">
            <div>
              <span className="md-kicker">[ INSTRUCTORS ]</span>
              <h2>Instructor applications</h2>
              <p>{pending.length} waiting for approval</p>
            </div>
            <Link className="md-small" to="/manager/applications">View all</Link>
          </div>
          <ApplicationList items={pending} emptyTitle="No applications waiting" emptyText="New instructor requests will appear here." />
        </section>
      </div>

      <section className="mg-card g-blue mg-gap">
        <div className="md-head">
          <div>
            <span className="md-kicker">[ INSTRUCTOR ACTIVITY ]</span>
            <h2>Notifications</h2>
            <p>{unread} unread</p>
          </div>
          <button className="md-small" onClick={markAllRead}>Mark all read</button>
        </div>
        {notifications.length === 0 ? <p className="md-muted">No notifications right now.</p> : (
          <div className="md-notices">
            {notifications.map((n) => {
              const target = n.instructorId || instructors.find((i) => i.domain === n.domain)?.id;
              return <button key={n.id} className={`md-notice ${n.read ? "read" : ""}`}
                onClick={async () => { await markRead(n); if (target) nav(`/manager/instructors/${target}`); }}>
                <i className={n.kind} /><span><b>{n.title}</b><small>{n.body}</small></span>
                <time>{new Date(n.createdAt).toLocaleDateString()}</time>
              </button>;
            })}
          </div>
        )}
      </section>
    </>
  );
}
