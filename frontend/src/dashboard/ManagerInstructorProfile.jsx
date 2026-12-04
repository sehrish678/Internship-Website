import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { FiArrowLeft, FiSearch, FiUsers, FiX, FiChevronRight } from "react-icons/fi";
import { useAuth } from "../auth/AuthContext";
import * as db from "../data/db";
import { Avatar } from "./shared/index";
import "./manager/manager.css";

/* ------------------------------------------------------------------ */
/* Helpers. Progress = INSTRUCTOR-APPROVED progress only.              */
/* ------------------------------------------------------------------ */
const todayStr = () => new Date().toISOString().slice(0, 10);
const clamp = (n) => Math.max(0, Math.min(100, Number(n) || 0));
const avg = (list) => (list.length ? Math.round(list.reduce((s, n) => s + n, 0) / list.length) : 0);
const tone = (v) => (v >= 70 ? "good" : v >= 40 ? "mid" : "low");
const day = (d) => (d ? String(d).slice(0, 10) : "");

const approvedOf = (p) => clamp(p.approvedProgress ?? p.progress);
const isDone = (p) => approvedOf(p) >= 100;
const isLate = (p) => !isDone(p) && day(p.deadline) && day(p.deadline) < todayStr();
const projectState = (p) =>
  isDone(p) ? { key: "track", label: "Approved complete" }
  : isLate(p) ? { key: "behind", label: "Overdue" }
  : approvedOf(p) > 0 ? { key: "risk", label: "In progress" }
  : { key: "idle", label: "Not started" };

const studentStats = (s) => {
  const p = s.projects;
  return { progress: avg(p.map(approvedOf)), done: p.filter(isDone).length, total: p.length, late: p.filter(isLate).length };
};
const health = (st) =>
  st.late >= 3 || (st.total && st.progress < 30) ? { key: "behind", label: "Behind" }
  : st.late >= 1 || (st.total && st.progress < 70) ? { key: "risk", label: "At risk" }
  : { key: "track", label: "On track" };

/* ------------------------------------------------------------------ */
/* Load workload through the manager API in production. Preview mode     */
/* uses local sample records scoped to the selected instructor.          */
/* ------------------------------------------------------------------ */
async function loadWorkload(user, instructorId) {
  if (!user.preview) return db.getManagerInstructorWorkload(instructorId, user);
  const people = await db.listInstructors(user);
  const instructor = people.find((i) => String(i.id) === String(instructorId));
  if (!instructor) throw new Error("Instructor not found.");
  const scope = { ...instructor, role: "instructor", preview: true };

  const [list, tasks, approved] = await Promise.all([
    db.listStudents(scope, { status: "all", limit: 200 }),
    db.listInstructorProjectTasks(scope),
    db.listInstructorDailyUpdates(scope, { status: "approved" }).catch(() => ({ updates: [] })),
  ]);
  const updates = approved?.updates || approved?.items || [];

  const students = list
    .filter((s) => s.status === "enrolled")
    .map((s) => ({
      id: s.id,
      name: s.name,
      email: s.email,
      projects: tasks
        .filter((t) => t.studentId === s.id)
        .map((t) => ({ ...t, updates: updates.filter((u) => u.taskId === t.id) })),
    }));
  return { instructor, students };
}

/* ------------------------------------------------------------------ */
/* Small pieces                                                        */
/* ------------------------------------------------------------------ */
function Bar({ value }) {
  return (
    <div className="mx-bar">
      <div className="mx-bar-track"><i className={tone(value)} style={{ width: `${value}%` }} /></div>
      <b>{value}%</b>
    </div>
  );
}

function Ring({ value }) {
  const r = 34, c = 2 * Math.PI * r;
  return (
    <svg className="mx-ring" width="92" height="92" viewBox="0 0 92 92" role="img" aria-label={`Performance ${value}%`}>
      <circle cx="46" cy="46" r={r} className="mx-ring-bg" />
      <circle cx="46" cy="46" r={r} className={`mx-ring-fg ${tone(value)}`} strokeDasharray={`${(value / 100) * c} ${c}`} transform="rotate(-90 46 46)" />
      <text x="46" y="51" textAnchor="middle" className="mx-ring-text">{value}%</text>
    </svg>
  );
}

/* Right-hand sidebar with project details */
function ProjectDrawer({ item, instructor, onClose }) {
  const ref = useRef(null);
  const { project, student } = item;
  const state = projectState(project);
  const v = approvedOf(project);

  useEffect(() => {
    const previous = document.activeElement;
    const node = ref.current;
    const focusable = () => [...node.querySelectorAll("button:not([disabled])")];
    focusable()[0]?.focus();
    document.body.style.overflow = "hidden";
    const onKey = (e) => {
      if (e.key === "Escape") { e.preventDefault(); onClose(); return; }
      if (e.key !== "Tab") return;
      const items = focusable();
      if (!items.length) return;
      const first = items[0], last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = ""; previous?.focus?.(); };
  }, [onClose]);

  const updates = (project.updates || []).map((u) => ({
    id: u.id,
    progress: u.approvedProgress ?? u.claimedProgress ?? u.progress,
    note: u.note || u.comment || u.text || "",
    date: u.reviewedAt || u.updatedAt || u.createdAt,
  }));

  return (
    <div className="mx-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <aside ref={ref} className="mx-drawer" role="dialog" aria-modal="true" aria-labelledby="mx-drawer-title">
        <header className="mx-drawer-head">
          <div>
            <span className={`mx-pill ${state.key}`}>{state.label}</span>
            <h2 id="mx-drawer-title">{project.title}</h2>
          </div>
          <button type="button" className="mx-x" aria-label="Close project details" onClick={onClose}><FiX /></button>
        </header>

        <div className="mx-drawer-body">
          <div className="mx-drawer-student">
            <Avatar name={student.name} size="md" />
            <span><b>{student.name}</b><small>Student of {instructor.name}</small></span>
          </div>

          <section>
            <h3>Approved progress</h3>
            <Bar value={v} />
            <p className="mx-note">Only progress approved by {instructor.name} is counted.</p>
          </section>

          <dl className="mx-facts">
            <div><dt>Deadline</dt><dd className={isLate(project) ? "mx-bad" : ""}>{day(project.deadline) || "None set"}</dd></div>
            <div><dt>Status</dt><dd>{project.status || state.label}</dd></div>
            <div><dt>Waiting for approval</dt><dd>{project.pendingUpdatesCount || 0} update{(project.pendingUpdatesCount || 0) === 1 ? "" : "s"}</dd></div>
            <div><dt>Last activity</dt><dd>{day(project.updatedAt || project.createdAt) || "—"}</dd></div>
          </dl>

          {project.description && (
            <section>
              <h3>Description</h3>
              <p className="mx-text">{project.description}</p>
            </section>
          )}

          <section>
            <h3>Approved updates</h3>
            {updates.length === 0 ? (
              <p className="mx-muted">No approved updates for this project yet.</p>
            ) : (
              <ol className="mx-timeline">
                {updates.map((u) => (
                  <li key={u.id}>
                    <time>{day(u.date) || "—"}</time>
                    <b>{u.progress != null ? `${clamp(u.progress)}% approved` : "Approved update"}</b>
                    {u.note && <p>{u.note}</p>}
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>
      </aside>
    </div>
  );
}

/* One card per student, listing every project they work on */
function StudentCard({ student, onOpen }) {
  const [all, setAll] = useState(false);
  const st = studentStats(student);
  const h = health(st);
  const shown = all ? student.projects : student.projects.slice(0, 4);

  return (
    <article className="mx-scard">
      <header>
        <Avatar name={student.name} size="md" />
        <div className="mx-scard-id">
          <b>{student.name}</b>
          <small>{st.total ? `${st.done}/${st.total} projects approved${st.late ? ` · ${st.late} overdue` : ""}` : "No projects yet"}</small>
        </div>
        <div className="mx-scard-score">
          <strong>{st.progress}%</strong>
          <span className={`mx-pill ${h.key}`}>{h.label}</span>
        </div>
      </header>

      {student.projects.length === 0 ? (
        <p className="mx-muted mx-scard-empty">This student has not started any project.</p>
      ) : (
        <ul className="mx-proj-list">
          {shown.map((p) => {
            const s = projectState(p);
            return (
              <li key={p.id}>
                <button type="button" className="mx-proj" onClick={() => onOpen({ project: p, student })} aria-label={`Open details for ${p.title}`}>
                  <span className="mx-proj-top">
                    <b>{p.title}</b>
                    <small className={s.key === "behind" ? "mx-bad" : ""}>{s.label}{day(p.deadline) && s.key !== "track" ? ` · due ${day(p.deadline)}` : ""}</small>
                  </span>
                  <Bar value={approvedOf(p)} />
                  <FiChevronRight className="mx-proj-go" aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {student.projects.length > 4 && (
        <button type="button" className="mx-more" onClick={() => setAll(!all)}>
          {all ? "Show fewer" : `Show all ${student.projects.length} projects`}
        </button>
      )}
    </article>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */
export default function ManagerInstructorProfile() {
  const { user } = useAuth();
  const { instructorId } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(null);

  useEffect(() => {
    let cancelled = false;
    setData(null);
    setError("");
    loadWorkload(user, instructorId)
      .then((d) => !cancelled && setData(d))
      .catch((e) => !cancelled && setError(e.message || "Could not load this instructor."));
    return () => { cancelled = true; };
  }, [user, instructorId]);

  const close = useCallback(() => setOpen(null), []);
  const students = data?.students || [];

  const rows = useMemo(() => students.map((s) => ({ s, st: studentStats(s) })).map((r) => ({ ...r, h: health(r.st) })), [students]);

  const perf = useMemo(() => {
    const withWork = rows.filter((r) => r.st.total > 0);
    return {
      progress: avg(withWork.map((r) => r.st.progress)),
      projects: rows.reduce((n, r) => n + r.st.total, 0),
      done: rows.reduce((n, r) => n + r.st.done, 0),
      late: rows.reduce((n, r) => n + r.st.late, 0),
      onTrack: rows.filter((r) => r.h.key === "track").length,
    };
  }, [rows]);

  const counts = {
    all: rows.length,
    track: rows.filter((r) => r.h.key === "track").length,
    risk: rows.filter((r) => r.h.key === "risk").length,
    behind: rows.filter((r) => r.h.key === "behind").length,
  };

  const visible = rows.filter(
    (r) => (filter === "all" || r.h.key === filter) && r.s.name.toLowerCase().includes(query.toLowerCase())
  );

  if (error) return <main className="md-page"><p className="mx-error" role="alert">{error}</p></main>;
  if (!data) return <main className="md-page"><div className="md-skeleton" /></main>;
  const { instructor } = data;

  return (
    <main className="md-page mx-page">
      <button type="button" className="mx-back" onClick={() => navigate("/manager")}>
        <FiArrowLeft /> Back to overview
      </button>

      {/* Teacher performance */}
      <section className="mx-card mx-hero">
        <div className="mx-hero-top">
          <Avatar name={instructor.name} size="lg" />
          <div className="mx-hero-id">
            <h1>{instructor.name}</h1>
            <p>{instructor.domain || "No domain assigned"}{instructor.email ? ` · ${instructor.email}` : ""}</p>
            <span className={`mx-pill ${instructor.status === "active" ? "track" : "behind"}`}>
              {instructor.status === "active" ? "Active" : instructor.status}
            </span>
          </div>
          <div className="mx-score">
            <Ring value={perf.progress} />
            <div>
              <span>Teaching performance</span>
              <small>Average approved progress across all of their students</small>
            </div>
          </div>
        </div>
        <div className="mx-stats">
          <div><span>Students</span><b>{students.length}</b></div>
          <div><span>Projects approved</span><b>{perf.done}<small>/{perf.projects}</small></b></div>
          <div><span>Students on track</span><b className="good">{perf.onTrack}</b></div>
          <div><span>Need attention</span><b className={students.length - perf.onTrack ? "warn" : ""}>{students.length - perf.onTrack}</b></div>
          <div><span>Overdue projects</span><b className={perf.late ? "bad" : ""}>{perf.late}</b></div>
        </div>
      </section>

      {/* Students and their projects */}
      <section className="mx-card">
        <header className="mx-head">
          <div>
            <h2>Students and projects</h2>
            <p>Every student under {instructor.name}. Select a project to see its details.</p>
          </div>
          <label className="mx-search">
            <FiSearch />
            <input placeholder="Search students" aria-label="Search students" value={query} onChange={(e) => setQuery(e.target.value)} />
          </label>
        </header>

        <div className="mx-chips" role="group" aria-label="Filter students">
          {[["all", "All"], ["track", "On track"], ["risk", "At risk"], ["behind", "Behind"]].map(([k, label]) => (
            <button key={k} type="button" className={filter === k ? "on" : ""} aria-pressed={filter === k} onClick={() => setFilter(k)}>
              {label}<b>{counts[k]}</b>
            </button>
          ))}
        </div>

        {students.length === 0 ? (
          <div className="mx-empty"><FiUsers /><b>No enrolled students</b><span>Students enrolled by {instructor.name} will appear here.</span></div>
        ) : visible.length === 0 ? (
          <div className="mx-empty"><b>No students match</b><span>Try another filter or search.</span></div>
        ) : (
          <div className="mx-students">
            {visible.map(({ s }) => <StudentCard key={s.id} student={s} onOpen={setOpen} />)}
          </div>
        )}
      </section>

      {open && <ProjectDrawer item={open} instructor={instructor} onClose={close} />}
    </main>
  );
}
