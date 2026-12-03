import { useEffect, useMemo, useState } from "react";
import {
  FiActivity,
  FiArrowRight,
  FiCalendar,
  FiCheck,
  FiCheckCircle,
  FiClock,
  FiFileText,
  FiPlay,
  FiTarget,
  FiTrendingUp,
} from "react-icons/fi";
import robotArt from "../assets/WhatsApp Image 2026-11-26 at 3.32.21 PM.png";
import "./student-overview.css";

const day = () => new Date().toISOString().slice(0, 10);

const fmt = (date) =>
  date
    ? new Date(`${date}T00:00:00`).toLocaleDateString([], { month: "short", day: "numeric" })
    : "No deadline";

const ago = (date) => {
  const n = Math.max(0, Math.floor((Date.now() - new Date(date).getTime()) / 86400000));
  return n === 0 ? "Today" : n === 1 ? "1 day ago" : `${n} days ago`;
};

const formatHours = (hours) => {
  const num = Number(hours) || 0;
  return Number.isInteger(num) ? `${num}h` : `${Number(num.toFixed(1))}h`;
};

function Spark({ values, color }) {
  if (values.length < 2 || values.filter((value) => value > 0).length < 2) return null;
  const max = Math.max(1, ...values);
  const points = values.map((v, i) => `${(i * 100) / (values.length - 1)},${28 - (v / max) * 22}`).join(" ");
  const gradId = `spark-${color.replace("#", "")}`;
  return (
    <svg className="sd-spark" viewBox="0 0 100 32" aria-hidden="true">
      <defs>
        <linearGradient id={gradId} x1="0" x2="0" y1="0" y2="1">
          <stop stopColor={color} stopOpacity=".35" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon points={`0,32 ${points} 100,32`} fill={`url(#${gradId})`} />
      <polyline points={points} fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function WeeklyChart({ updates }) {
  const [week, setWeek] = useState(0);
  const info = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) => {
        const d = new Date();
        d.setHours(0, 0, 0, 0);
        d.setDate(d.getDate() - ((d.getDay() + 6) % 7) - week * 7 + i);
        const key = d.toISOString().slice(0, 10);
        const dayUpdates = updates.filter((u) => (u.date || "").slice(0, 10) === key);
        return {
          key,
          label: d.toLocaleDateString([], { weekday: "short" }),
          hours: dayUpdates.reduce((sum, u) => sum + Number(u.hours || 0), 0),
        };
      }),
    [updates, week]
  );

  const defaultIdx = useMemo(() => {
    for (let i = info.length - 1; i >= 0; i -= 1) {
      if (info[i].hours > 0) return i;
    }
    return Math.min(6, (new Date().getDay() + 6) % 7);
  }, [info]);

  const [active, setActive] = useState(defaultIdx);
  useEffect(() => {
    setActive(defaultIdx);
  }, [defaultIdx]);

  const maxHours = Math.max(8, ...info.map((p) => Math.ceil(p.hours / 2) * 2));
  const step = maxHours / 4;
  const coords = info.map((p, i) => ({
    ...p,
    x: 48 + i * 66,
    y: 174 - (Math.min(maxHours, p.hours) / maxHours) * 124,
  }));
  const points = coords.map((p) => `${p.x},${p.y}`).join(" ");
  const activePoint = coords[active] ?? coords[0];
  const words = info.map((p) => `${p.label} ${formatHours(p.hours)}`).join(", ");

  return (
    <article className="sd-card sd-hours">
      <div className="sd-card-title">
        <FiActivity />
        <h3>Weekly study hours</h3>
        <select aria-label="Choose week" value={week} onChange={(e) => setWeek(Number(e.target.value))}>
          <option value="0">This week</option>
          <option value="1">Last week</option>
        </select>
      </div>
      <svg
        className="sd-chart"
        viewBox="0 0 475 218"
        role="group"
        aria-label={`Hours logged by weekday: ${words}. Use arrow keys to inspect points.`}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") setActive((v) => (v + 1) % 7);
          if (e.key === "ArrowLeft") setActive((v) => (v + 6) % 7);
        }}
        tabIndex="0"
      >
        <defs>
          <linearGradient id="sd-area" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#1d7af3" stopOpacity=".28" />
            <stop offset="65%" stopColor="#7c4dff" stopOpacity=".11" />
            <stop offset="100%" stopColor="#7c4dff" stopOpacity=".01" />
          </linearGradient>
          <linearGradient id="sd-line" x1="0" x2="1" y1="0" y2="0">
            <stop offset="0%" stopColor="#0ea5e9" />
            <stop offset="55%" stopColor="#2563eb" />
            <stop offset="100%" stopColor="#8b5cf6" />
          </linearGradient>
        </defs>

        {[0, 1, 2, 3, 4].map((idx) => {
          const y = 50 + idx * 31;
          const val = maxHours - idx * step;
          return (
            <g key={y}>
              <text x="6" y={y + 4} className="sd-chart-axis">
                {formatHours(val)}
              </text>
              <path d={`M42 ${y}H456`} className="sd-chart-grid" />
            </g>
          );
        })}

        <polygon points={`48,174 ${points} 444,174`} fill="url(#sd-area)" />
        {activePoint && (
          <line
            x1={activePoint.x}
            y1={activePoint.y}
            x2={activePoint.x}
            y2="174"
            className="sd-chart-guide"
          />
        )}
        <polyline
          points={points}
          fill="none"
          stroke="url(#sd-line)"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {coords.map((p, i) => {
          const isActive = active === i;
          return (
            <g
              key={p.key}
              tabIndex="0"
              role="button"
              aria-label={`${p.label}: ${formatHours(p.hours)}`}
              onMouseEnter={() => setActive(i)}
              onFocus={() => setActive(i)}
              onClick={() => setActive(i)}
            >
              <circle cx={p.x} cy={p.y} r="13" fill="transparent" />
              {isActive && <circle cx={p.x} cy={p.y} r="8" className="sd-dot-halo" />}
              <circle
                cx={p.x}
                cy={p.y}
                r={isActive ? "5" : "4"}
                fill={isActive ? "#7c3aed" : "#1d7af3"}
                stroke="#ffffff"
                strokeWidth="2"
              />
              <text
                x={p.x}
                y="202"
                textAnchor="middle"
                className={`sd-chart-day ${isActive ? "active" : ""}`}
              >
                {p.label}
              </text>
            </g>
          );
        })}

        {activePoint && (
          <g className="sd-tooltip">
            <rect
              x={Math.min(410, Math.max(40, activePoint.x - 27))}
              y={Math.max(12, activePoint.y - 34)}
              width="54"
              height="24"
              rx="12"
            />
            <text
              x={Math.min(437, Math.max(67, activePoint.x))}
              y={Math.max(28, activePoint.y - 18)}
              textAnchor="middle"
            >
              {formatHours(activePoint.hours)}
            </text>
          </g>
        )}
      </svg>
    </article>
  );
}

export default function StudentOverview({
  studentName,
  domain,
  tasks,
  leaves = [],
  loading,
  onUpdate,
  onTasks,
}) {
  const today = day();
  const isDone = (t) => t.status === "submitted" || t.status === "completed";
  const updates = tasks.flatMap((t) => (t.updates || []).map((u) => ({ ...u, taskTitle: t.title })));
  const pendingUpdatesCount = updates.filter((u) => u.status === "pending").length;
  const open = tasks.filter((t) => !isDone(t));
  const submitted = tasks.filter(isDone);
  const next = [...open].sort((a, b) => (a.deadline || "9999").localeCompare(b.deadline || "9999"))[0];
  const upcomingTable = [...tasks]
    .sort((a, b) => (a.deadline || "9999").localeCompare(b.deadline || "9999"))
    .slice(0, 6);

  const dueItems = useMemo(() => {
    const todayMs = new Date(`${today}T00:00:00`).getTime();
    return [...open]
      .sort((a, b) => (a.deadline || "9999").localeCompare(b.deadline || "9999"))
      .map((t) => {
        const diffDays = t.deadline
          ? Math.round((new Date(`${t.deadline}T00:00:00`).getTime() - todayMs) / 86400000)
          : null;
        let badge = "No date";
        let badgeTone = "upcoming";
        let meta = fmt(t.deadline);
        if (diffDays !== null) {
          if (diffDays < 0) {
            badge = "Overdue";
            badgeTone = "overdue";
            meta = `${fmt(t.deadline)} · ${Math.abs(diffDays)}d overdue`;
          } else if (diffDays === 0) {
            badge = "Due today";
            badgeTone = "today";
            meta = `${fmt(t.deadline)} · Due today`;
          } else if (diffDays <= 7) {
            badge = `In ${diffDays}d`;
            badgeTone = "soon";
            meta = `${fmt(t.deadline)} · ${diffDays} ${diffDays === 1 ? "day" : "days"} left`;
          } else {
            badge = "Upcoming";
            badgeTone = "upcoming";
            meta = `${fmt(t.deadline)} · ${diffDays} days left`;
          }
        }
        return { ...t, badge, badgeTone, meta };
      })
      .slice(0, 4);
  }, [open, today]);

  const series = (kind) =>
    Array.from({ length: 8 }, (_, i) => {
      const start = new Date();
      start.setDate(start.getDate() - ((start.getDay() + 6) % 7) - (7 - i) * 7);
      const end = new Date(start);
      end.setDate(start.getDate() + 7);
      return tasks.filter((t) => {
        const d = new Date(`${t.deadline}T00:00:00`);
        return d >= start && d < end && (kind === "submitted" ? isDone(t) : !isDone(t));
      }).length;
    });

  const timeline = updates
    .map((u, idx) => ({
      text: `Daily update: ${u.taskTitle}`,
      date: u.timestamp || u.date,
      key: `${u.id || u.date}-${u.taskTitle}-${idx}`,
    }))
    .concat(
      submitted.map((t) => ({
        text: `Submitted ${t.title}`,
        date: t.submittedAt || t.updatedAt || t.deadline,
        key: t.id,
      }))
    )
    .sort((a, b) => new Date(b.date) - new Date(a.date))
    .slice(0, 6);

  const streak = (() => {
    const days = new Set(updates.map((u) => (u.date || "").slice(0, 10)));
    let n = 0;
    const c = new Date(`${today}T00:00:00`);
    for (let i = 0; i < 365; i += 1) {
      const weekday = c.getDay();
      const key = c.toISOString().slice(0, 10);
      if (weekday === 0 || weekday === 6) {
        c.setDate(c.getDate() - 1);
        continue;
      }
      const excused = leaves.some((l) => l.status === "approved" && l.from <= key && l.to >= key);
      if (!days.has(key) && !excused) {
        if (i === 0) {
          c.setDate(c.getDate() - 1);
          continue;
        }
        break;
      }
      n += 1;
      c.setDate(c.getDate() - 1);
    }
    return n;
  })();

  const datedSubmitted = submitted.filter((t) => t.submittedAt);
  const onTimeRate = datedSubmitted.length
    ? `${Math.round((datedSubmitted.filter((t) => t.submittedAt.slice(0, 10) <= t.deadline).length / datedSubmitted.length) * 100)}%`
    : "—";

  const completionPct = tasks.length ? Math.round((submitted.length / tasks.length) * 100) : 0;
  const ringRadius = 50;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - completionPct / 100);

  const updatesThisWeek = updates.filter((u) => {
    const d = new Date(`${(u.date || "").slice(0, 10)}T00:00:00`);
    const s = new Date();
    s.setHours(0, 0, 0, 0);
    s.setDate(s.getDate() - ((s.getDay() + 6) % 7));
    return d >= s;
  }).length;

  const statCards = [
    {
      title: "Open tasks",
      sub: `${open.filter((t) => t.deadline && t.deadline < today).length} overdue`,
      value: open.length,
      icon: FiTarget,
      color: "#168ff5",
      tone: "blue",
      values: series("open"),
    },
    {
      title: "Submitted",
      sub: `${tasks.length} total tasks`,
      value: submitted.length,
      icon: FiCheckCircle,
      color: "#11bd94",
      tone: "green",
      values: series("submitted"),
    },
    {
      title: "On-time rate",
      sub: datedSubmitted.length ? `${datedSubmitted.length} reviewed` : "No submissions yet",
      value: onTimeRate,
      icon: FiTrendingUp,
      color: "#8b5cf6",
      tone: "violet",
      values: series("submitted"),
    },
  ];

  return (
    <div className="sd-content">
      <div className="sd-top-grid">
        <article className="sd-hero">
          <img className="sd-hero-robot" src={robotArt} alt="" aria-hidden="true" />
          <div className="sd-hero-copy">
            <span className="sd-label">
              <FiPlay /> {loading ? "Loading" : "Your next task"}
            </span>
            {next ? (
              <>
                <h3>{next.title}</h3>
                <p>
                  {domain || "Your domain"} · Due {fmt(next.deadline)} (
                  {next.deadline === today
                    ? "today"
                    : next.deadline < today
                      ? "overdue"
                      : `in ${Math.ceil((new Date(`${next.deadline}T00:00:00`) - new Date(`${today}T00:00:00`)) / 86400000)} days`}
                  )
                </p>
                <div className="sd-progress-row">
                  <div className="sd-progress">
                    <i style={{ width: `${Math.min(100, Number(next.progress) || 0)}%` }} />
                  </div>
                  <b>{Number(next.progress) || 0}% verified</b>
                </div>
                <button type="button" onClick={() => onUpdate(next.id)}>
                  Log today&apos;s update <FiArrowRight />
                </button>
              </>
            ) : (
              <>
                <h3>{loading ? "Loading tasks…" : "All caught up"}</h3>
                <p>
                  {loading
                    ? "Syncing your active internship tasks…"
                    : "Create or view tasks to track your daily progress."}
                </p>
                <button type="button" onClick={() => onTasks()}>
                  Go to My tasks <FiArrowRight />
                </button>
              </>
            )}
          </div>
        </article>

        {statCards.map((s) => (
          <article className={`sd-stat tone-${s.tone}`} key={s.title}>
            <div className="sd-stat-head">
              <span className="sd-stat-ic">
                <s.icon />
              </span>
              <span className="sd-stat-meta">{s.sub}</span>
            </div>
            <strong>{s.value}</strong>
            <span className="sd-stat-title">{s.title}</span>
            <Spark values={s.values} color={s.color} />
          </article>
        ))}
      </div>

      <div className="sd-mid-grid">
        <article className="sd-card sd-schedule">
          <div className="sd-card-title">
            <FiCalendar />
            <h3>Due and upcoming</h3>
            <button type="button" onClick={() => onTasks()}>
              View all <FiArrowRight />
            </button>
          </div>
          {dueItems.length > 0 ? (
            <div className="sd-schedule-list">
              {dueItems.map((t) => (
                <button
                  type="button"
                  className={`sd-schedule-row tone-${t.badgeTone}`}
                  key={t.id}
                  onClick={() => onTasks(t.id)}
                  aria-label={`Open ${t.title}, ${t.meta}`}
                >
                  <i />
                  <span>
                    <small>{t.meta}</small>
                    <b>{t.title}</b>
                  </span>
                  <label className={`tone-${t.badgeTone}`}>{t.badge}</label>
                </button>
              ))}
            </div>
          ) : (
            <p className="sd-empty">No open deadlines right now.</p>
          )}
        </article>

        <WeeklyChart updates={updates} />

        <article className="sd-card sd-progress-card">
          <div className="sd-card-title">
            <FiTarget />
            <h3>Task progress</h3>
          </div>
          <div className="sd-progress-body">
            <div className="sd-ring-svg-wrap" role="img" aria-label={`Task completion ${completionPct}%`}>
              <svg className="sd-ring-svg" viewBox="0 0 124 124">
                <defs>
                  <linearGradient id="sd-ring-grad" x1="0" x2="1" y1="0" y2="1">
                    <stop offset="0%" stopColor="#16b8f5" />
                    <stop offset="55%" stopColor="#3b82f6" />
                    <stop offset="100%" stopColor="#a855f7" />
                  </linearGradient>
                </defs>
                <circle
                  cx="62"
                  cy="62"
                  r={ringRadius}
                  fill="none"
                  stroke="rgba(148, 184, 232, 0.18)"
                  strokeWidth="12"
                />
                {completionPct > 0 && (
                  <circle
                    cx="62"
                    cy="62"
                    r={ringRadius}
                    fill="none"
                    stroke="url(#sd-ring-grad)"
                    strokeWidth="12"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringOffset}
                    transform="rotate(-90 62 62)"
                    style={{ transition: "stroke-dashoffset 0.45s ease" }}
                  />
                )}
              </svg>
              <b className="sd-ring-label">
                {completionPct}
                <small>%</small>
              </b>
            </div>
            <div className="sd-progress-list">
              <span>
                <FiCheck />
                Verified complete <b>{submitted.length} / {tasks.length}</b>
              </span>
              <span>
                <FiClock />
                Awaiting verification <b>{pendingUpdatesCount}</b>
              </span>
              <span>
                <FiActivity />
                Update streak <b>{streak} days</b>
              </span>
            </div>
          </div>
        </article>
      </div>

      <div className="sd-bottom-grid">
        <article className="sd-card sd-table-card">
          <div className="sd-card-title">
            <FiFileText />
            <h3>Upcoming tasks</h3>
            <button type="button" onClick={() => onTasks()}>
              View all <FiArrowRight />
            </button>
          </div>
          <div className="sd-table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Task</th>
                  <th>Domain</th>
                  <th>Due date</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {upcomingTable.map((t) => (
                  <tr
                    key={t.id}
                    tabIndex="0"
                    role="button"
                    aria-label={`Open task: ${t.title}`}
                    onClick={() => onTasks(t.id)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onTasks(t.id);
                      }
                    }}
                  >
                    <td>
                      <FiFileText />
                      {t.title}
                    </td>
                    <td>{domain || "—"}</td>
                    <td>
                      <FiCalendar />
                      {fmt(t.deadline)}
                    </td>
                    <td>
                      <span
                        className={`sd-pill ${
                          isDone(t)
                            ? "submitted"
                            : t.deadline < today
                              ? "overdue"
                              : t.status === "in progress"
                                ? "progress"
                                : "upcoming"
                        }`}
                      >
                        {t.status === "completed"
                          ? "Completed"
                          : t.status === "submitted"
                            ? "Submitted"
                            : t.deadline < today
                              ? "Overdue"
                              : t.status === "in progress"
                                ? "In progress"
                                : "Upcoming"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!upcomingTable.length && <p className="sd-empty">No tasks to show yet.</p>}
          </div>
        </article>

        <article className="sd-card sd-activity-card">
          <div className="sd-card-title">
            <FiClock />
            <h3>Recent activity</h3>
          </div>
          <div className="sd-activity-list">
            {timeline.map((e, i) => (
              <button
                type="button"
                className="sd-activity-row"
                key={e.key}
                onClick={() => onTasks()}
                aria-label={`${e.text}, ${ago(e.date)}. Open tasks`}
              >
                <i style={{ "--dot": ["#8956ff", "#38b8ed", "#11bd94"][i % 3] }} />
                <b>{e.text}</b>
                <small>{ago(e.date)}</small>
              </button>
            ))}
            {!timeline.length && (
              <p className="sd-empty">Your recent updates and submissions will appear here.</p>
            )}
          </div>
        </article>
      </div>
    </div>
  );
}
