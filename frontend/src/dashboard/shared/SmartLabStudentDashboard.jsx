import { useState } from "react";
import {
  FiCheckCircle,
  FiCalendar,
  FiMessageSquare,
  FiSend,
  FiDatabase,
  FiArrowRight,
  FiAlertTriangle,
  FiPlus,
  FiClock,
  FiCheck,
  FiFileText,
  FiLayers,
  FiActivity,
} from "react-icons/fi";
import "./SmartLabStudentDashboard.css";

export default function SmartLabStudentDashboard({
  studentName = "Employee",
  teamName = "Team A",
  labName = "AI Lab",
  domain = "AI Lab · Team A",
  tasks = [],
  onSubmitDailyUpdate,
  onViewProjectPlan,
  onReportBlocker,
}) {
  const [demoLoaded, setDemoLoaded] = useState(false);
  const [selectedTask, setSelectedTask] = useState(null);
  const [dailyChecklist, setDailyChecklist] = useState({
    completed: true,
    progress: false,
    blockers: false,
  });
  const [showUpdateModal, setShowUpdateModal] = useState(false);
  const [updateText, setUpdateText] = useState("");
  const [updateSuccess, setUpdateSuccess] = useState(false);

  const toggleCheck = (key) => {
    setDailyChecklist((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleDemoToggle = () => {
    setDemoLoaded(!demoLoaded);
  };

  const handleUpdateSubmit = (e) => {
    e.preventDefault();
    setUpdateSuccess(true);
    setTimeout(() => {
      setShowUpdateModal(false);
      setUpdateText("");
      setUpdateSuccess(false);
    }, 1200);
  };

  return (
    <div className="sl-dashboard-root">
      {/* ── TOP NAV BAR (Matches Image 2 Top Header) ── */}
      <div className="sl-top-bar">
        <div className="sl-top-left-chips">
          <div className="sl-chip-pill">
            <span className="sl-chip-icon">⚗️</span>
            <span>{labName}</span>
          </div>
          <div className="sl-chip-pill">
            <span className="sl-chip-icon">👥</span>
            <span>{teamName}</span>
          </div>
          <div className="sl-chip-pill">
            <span className="sl-chip-icon">📁</span>
            <span>2 Projects</span>
          </div>
        </div>

        <div className="sl-top-right-actions">
          <button
            type="button"
            className={`sl-btn-demo ${demoLoaded ? "active" : ""}`}
            onClick={handleDemoToggle}
          >
            <FiDatabase /> Demo data
          </button>
          <button
            type="button"
            className="sl-btn-submit-update"
            onClick={() => setShowUpdateModal(true)}
          >
            <FiSend /> Submit daily update
          </button>
        </div>
      </div>

      {/* ── TITLE & SUBTITLE ── */}
      <div className="sl-page-heading">
        <h2>Employee Dashboard</h2>
        <p>Track your tasks and share your daily progress.</p>
      </div>

      {/* ── MAIN DASHBOARD CONTENT GRID ── */}
      <div className="sl-main-grid">
        {/* ══ LEFT 2-COLUMN SECTION (KPIs + Progress + Tasks) ══ */}
        <div className="sl-left-content">
          {/* Top Row: 3 KPI Cards */}
          <div className="sl-kpi-row">
            {/* KPI 1: Completed Tasks */}
            <div className="sl-card sl-kpi-card">
              <div className="sl-kpi-head">
                <div className="sl-icon-circle sl-icon-green">
                  <FiCheck />
                </div>
                <span className="sl-kpi-label">Completed tasks</span>
              </div>
              <div className="sl-kpi-val">8 / 12</div>
              <div className="sl-kpi-progress-bar">
                <div
                  className="sl-progress-fill sl-fill-green"
                  style={{ width: "67%" }}
                />
              </div>
              <span className="sl-kpi-sub-text sl-text-green">67% completed</span>
            </div>

            {/* KPI 2: Due Today */}
            <div className="sl-card sl-kpi-card">
              <div className="sl-kpi-head">
                <div className="sl-icon-circle sl-icon-purple">
                  <FiCalendar />
                </div>
                <span className="sl-kpi-label">Due today</span>
              </div>
              <div className="sl-kpi-val">2</div>
              <div className="sl-kpi-progress-bar">
                <div
                  className="sl-progress-fill sl-fill-purple"
                  style={{ width: "45%" }}
                />
              </div>
              <span className="sl-kpi-sub-text sl-text-purple">Tasks due today</span>
            </div>

            {/* KPI 3: Daily Update */}
            <div className="sl-card sl-kpi-card">
              <div className="sl-kpi-head">
                <div className="sl-icon-circle sl-icon-purple">
                  <FiMessageSquare />
                </div>
                <span className="sl-kpi-label">Daily update</span>
              </div>
              <div className="sl-kpi-val sl-val-muted">Not submitted</div>
              <div className="sl-kpi-progress-bar">
                <div
                  className="sl-progress-fill sl-fill-purple"
                  style={{ width: "25%" }}
                />
              </div>
              <button
                type="button"
                className="sl-link-sub-text"
                onClick={() => setShowUpdateModal(true)}
              >
                Submit your update
              </button>
            </div>
          </div>

          {/* Middle Row: 2 Charts (Project Progress + Weekly Progress) */}
          <div className="sl-charts-row">
            {/* Chart 1: Project Progress Donut */}
            <div className="sl-card sl-chart-card sl-donut-card">
              <h3 className="sl-card-title">My project progress</h3>
              <div className="sl-donut-wrap">
                <div className="sl-donut-svg-wrap">
                  <svg viewBox="0 0 160 160" className="sl-donut-svg">
                    {/* Background circle */}
                    <circle
                      cx="80"
                      cy="80"
                      r="60"
                      fill="none"
                      stroke="#141A33"
                      strokeWidth="18"
                    />
                    {/* Purple segment (33%) */}
                    <circle
                      cx="80"
                      cy="80"
                      r="60"
                      fill="none"
                      stroke="#8B5CF6"
                      strokeWidth="18"
                      strokeDasharray="377"
                      strokeDashoffset="0"
                      transform="rotate(-90 80 80)"
                    />
                    {/* Green segment (67%) */}
                    <circle
                      cx="80"
                      cy="80"
                      r="60"
                      fill="none"
                      stroke="#22C55E"
                      strokeWidth="18"
                      strokeDasharray="377"
                      strokeDashoffset="125"
                      transform="rotate(-90 80 80)"
                      strokeLinecap="round"
                    />
                  </svg>
                  <div className="sl-donut-center-text">
                    <b>67%</b>
                    <span>Overall progress</span>
                  </div>
                </div>

                <div className="sl-donut-legend">
                  <div className="sl-legend-row">
                    <span className="sl-dot sl-dot-green" />
                    <b>67%</b>
                    <span>Completed</span>
                  </div>
                  <div className="sl-legend-row">
                    <span className="sl-dot sl-dot-purple" />
                    <b>33%</b>
                    <span>Remaining</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Chart 2: Weekly Progress Line Chart */}
            <div className="sl-card sl-chart-card sl-weekly-card">
              <div className="sl-weekly-head">
                <h3 className="sl-card-title">My weekly progress</h3>
                <div className="sl-weekly-legend">
                  <span>
                    <i className="sl-dot sl-dot-green" /> Planned
                  </span>
                  <span>
                    <i className="sl-dot sl-dot-purple" /> Actual
                  </span>
                </div>
              </div>

              <div className="sl-line-chart-wrap">
                <svg
                  viewBox="0 0 380 180"
                  className="sl-line-svg"
                  preserveAspectRatio="none"
                >
                  {/* Grid Lines */}
                  {[0, 36, 72, 108, 144].map((y, i) => (
                    <line
                      key={i}
                      x1="40"
                      y1={y + 10}
                      x2="370"
                      y2={y + 10}
                      stroke="rgba(255, 255, 255, 0.07)"
                      strokeWidth="1"
                    />
                  ))}

                  {/* Planned Line (Neon Green) */}
                  <polyline
                    fill="none"
                    stroke="#22C55E"
                    strokeWidth="2.5"
                    points="50,135 125,115 200,85 275,65 350,40"
                  />
                  {/* Actual Line (Purple) */}
                  <polyline
                    fill="none"
                    stroke="#8B5CF6"
                    strokeWidth="2.5"
                    points="50,140 125,120 200,95 275,75 350,60"
                  />

                  {/* Planned Nodes */}
                  <circle cx="50" cy="135" r="4.5" fill="#22C55E" />
                  <circle cx="125" cy="115" r="4.5" fill="#22C55E" />
                  <circle cx="200" cy="85" r="4.5" fill="#22C55E" />
                  <circle cx="275" cy="65" r="4.5" fill="#22C55E" />
                  <circle cx="350" cy="40" r="4.5" fill="#22C55E" />

                  {/* Actual Nodes */}
                  <circle cx="50" cy="140" r="4.5" fill="#8B5CF6" />
                  <circle cx="125" cy="120" r="4.5" fill="#8B5CF6" />
                  <circle cx="200" cy="95" r="4.5" fill="#8B5CF6" />
                  <circle cx="275" cy="75" r="4.5" fill="#8B5CF6" />
                  <circle cx="350" cy="60" r="4.5" fill="#8B5CF6" />

                  {/* Percentages text labels on final points */}
                  <text x="345" y="30" fill="#22C55E" fontSize="10" fontWeight="700">
                    80%
                  </text>
                  <text x="345" y="78" fill="#8B5CF6" fontSize="10" fontWeight="700">
                    67%
                  </text>

                  {/* Y-axis Labels */}
                  <text x="5" y="15" fill="#64748B" fontSize="9">100%</text>
                  <text x="5" y="50" fill="#64748B" fontSize="9">80%</text>
                  <text x="5" y="85" fill="#64748B" fontSize="9">60%</text>
                  <text x="5" y="120" fill="#64748B" fontSize="9">40%</text>
                  <text x="5" y="155" fill="#64748B" fontSize="9">0%</text>
                </svg>

                <div className="sl-x-axis-days">
                  <span>Monday</span>
                  <span>Tuesday</span>
                  <span>Wednesday</span>
                  <span>Thursday</span>
                  <span>Friday</span>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Row: Today's Tasks Table */}
          <div className="sl-card sl-tasks-card">
            <h3 className="sl-card-title">Today's tasks</h3>
            <div className="sl-tasks-table">
              <div className="sl-table-head">
                <span className="sl-th-task">Task</span>
                <span className="sl-th-status">Status</span>
                <span className="sl-th-due">Due</span>
                <span className="sl-th-action" />
              </div>

              {/* Row 1 */}
              <div
                className="sl-table-row"
                onClick={() => setSelectedTask("Run model evaluation")}
              >
                <div className="sl-td-task">
                  <span className="sl-task-icon">⚗️</span>
                  <b>Run model evaluation</b>
                </div>
                <div className="sl-td-status">
                  <span className="sl-status-pill sl-pill-blue">
                    ● In progress
                  </span>
                </div>
                <div className="sl-td-due sl-due-today">Today</div>
                <div className="sl-td-action">
                  <FiArrowRight />
                </div>
              </div>

              {/* Row 2 */}
              <div
                className="sl-table-row"
                onClick={() => setSelectedTask("Upload test results")}
              >
                <div className="sl-td-task">
                  <span className="sl-task-icon">📄</span>
                  <b>Upload test results</b>
                </div>
                <div className="sl-td-status">
                  <span className="sl-status-pill sl-pill-orange">
                    ● Pending
                  </span>
                </div>
                <div className="sl-td-due sl-due-today">Today</div>
                <div className="sl-td-action">
                  <FiArrowRight />
                </div>
              </div>

              {/* Row 3 */}
              <div
                className="sl-table-row"
                onClick={() => setSelectedTask("Update documentation")}
              >
                <div className="sl-td-task">
                  <span className="sl-task-icon">📄</span>
                  <b>Update documentation</b>
                </div>
                <div className="sl-td-status">
                  <span className="sl-status-pill sl-pill-orange">
                    ● Pending
                  </span>
                </div>
                <div className="sl-td-due">05 Sep</div>
                <div className="sl-td-action">
                  <FiArrowRight />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ══ RIGHT VERTICAL COLUMN (3 CARDS) ══ */}
        <div className="sl-right-content">
          {/* Card 1: My Project Plan */}
          <div className="sl-card sl-plan-card">
            <h3 className="sl-card-title">My project plan</h3>
            <div className="sl-plan-list">
              <div className="sl-plan-row">
                <span className="sl-plan-icon">👥</span>
                <div className="sl-plan-info">
                  <small>Project:</small>
                  <b>Model evaluation</b>
                </div>
              </div>
              <div className="sl-plan-row">
                <span className="sl-plan-icon">🎯</span>
                <div className="sl-plan-info">
                  <small>Target:</small>
                  <b>Complete benchmark testing</b>
                </div>
              </div>
              <div className="sl-plan-row">
                <span className="sl-plan-icon">⏰</span>
                <div className="sl-plan-info">
                  <small>Deadline:</small>
                  <b className="sl-due-today">05 Sep</b>
                </div>
              </div>
            </div>
            <button
              type="button"
              className="sl-btn-outline-dark"
              onClick={onViewProjectPlan}
            >
              View project plan
            </button>
          </div>

          {/* Card 2: Supervisor Feedback */}
          <div className="sl-card sl-feedback-card">
            <div className="sl-feedback-head">
              <div className="sl-icon-circle sl-icon-purple">
                <FiMessageSquare />
              </div>
              <h3 className="sl-card-title">Supervisor feedback</h3>
            </div>
            <p className="sl-feedback-text">
              Include test results and evidence in your next update.
            </p>
          </div>

          {/* Card 3: Daily Update Checkbox List & Buttons */}
          <div className="sl-card sl-daily-update-card">
            <h3 className="sl-card-title">Daily update</h3>
            <div className="sl-update-checklist">
              <label className="sl-check-item">
                <input
                  type="checkbox"
                  checked={dailyChecklist.completed}
                  onChange={() => toggleCheck("completed")}
                />
                <span className="sl-check-custom" />
                <span>Work completed</span>
              </label>
              <label className="sl-check-item">
                <input
                  type="checkbox"
                  checked={dailyChecklist.progress}
                  onChange={() => toggleCheck("progress")}
                />
                <span className="sl-check-custom" />
                <span>Progress &amp; evidence</span>
              </label>
              <label className="sl-check-item">
                <input
                  type="checkbox"
                  checked={dailyChecklist.blockers}
                  onChange={() => toggleCheck("blockers")}
                />
                <span className="sl-check-custom" />
                <span>Blockers &amp; next steps</span>
              </label>
            </div>

            <div className="sl-update-actions">
              <button
                type="button"
                className="sl-btn-add-update"
                onClick={() => setShowUpdateModal(true)}
              >
                <FiPlus /> Add update
              </button>
              <button
                type="button"
                className="sl-btn-blocker"
                onClick={onReportBlocker}
              >
                <FiAlertTriangle /> Report a blocker
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ── SUBMIT UPDATE MODAL ── */}
      {showUpdateModal && (
        <div className="sl-modal-backdrop" onClick={() => setShowUpdateModal(false)}>
          <div className="sl-modal-card" onClick={(e) => e.stopPropagation()}>
            <h3>Submit Daily Progress Update</h3>
            <p>Share completed tasks, evidence, and next steps with your supervisor.</p>

            {updateSuccess ? (
              <div className="sl-modal-ok">
                <FiCheck /> Daily update submitted successfully!
              </div>
            ) : (
              <form onSubmit={handleUpdateSubmit}>
                <label>
                  Work Completed Today
                  <textarea
                    rows={4}
                    placeholder="Details about model evaluation, test runs, or code pushed..."
                    required
                    value={updateText}
                    onChange={(e) => setUpdateText(e.target.value)}
                  />
                </label>
                <div className="sl-modal-actions">
                  <button
                    type="button"
                    className="sl-btn-outline-dark"
                    onClick={() => setShowUpdateModal(false)}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="sl-btn-add-update">
                    Submit Update
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
