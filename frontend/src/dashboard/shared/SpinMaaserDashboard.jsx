import { useState } from "react";
import { FiPlus, FiMoreHorizontal, FiArrowUpRight, FiCheck } from "react-icons/fi";
import "./SpinMaaserDashboard.css";

const defaultTransactions = [
  {
    id: 1,
    title: "Required Fund",
    subtitle: "Ava Scott",
    amount: "+$420.50",
    isPositive: true,
    date: "Sep 08 2024",
    avatarBg: "#FF6B6B",
    avatarInitial: "AS",
    variant: "default",
  },
  {
    id: 2,
    title: "Contribution",
    subtitle: "Henry Adams",
    amount: "+$790.00",
    isPositive: true,
    date: "Sep 07 2024",
    avatarBg: "#22C55E",
    avatarInitial: "HA",
    variant: "default",
  },
  {
    id: 3,
    title: "Required Fund",
    subtitle: "Isabella Ward",
    amount: "-$1,740.00",
    isPositive: false,
    date: "Sep 07 2024",
    avatarBg: "#A855F7",
    avatarInitial: "IW",
    variant: "purple-pill",
  },
  {
    id: 4,
    title: "CF",
    subtitle: "Lucas Evans",
    amount: "-$1,810.50",
    isPositive: false,
    date: "Sep 06 2024",
    avatarBg: "#3B82F6",
    avatarInitial: "LE",
    variant: "blue-pill",
  },
  {
    id: 5,
    title: "Contribution",
    subtitle: "Henry Adams",
    amount: "+$2,410.50",
    isPositive: true,
    date: "Sep 06 2024",
    avatarBg: "#F97316",
    avatarInitial: "HA",
    variant: "default",
  },
  {
    id: 6,
    title: "Contribution",
    subtitle: "Lucas Evans",
    amount: "+$1,250.50",
    isPositive: true,
    date: "Sep 06 2024",
    avatarBg: "#8B5CF6",
    avatarInitial: "LE",
    variant: "purple-pill",
  },
  {
    id: 7,
    title: "Income",
    subtitle: "Isabella Ward",
    amount: "-$675.75",
    isPositive: false,
    date: "Sep 05 2024",
    avatarBg: "#EC4899",
    avatarInitial: "IW",
    variant: "default",
  },
  {
    id: 8,
    title: "CF",
    subtitle: "Ava Scott",
    amount: "+$2,300.50",
    isPositive: true,
    date: "Sep 04 2024",
    avatarBg: "#14B8A6",
    avatarInitial: "AS",
    variant: "default",
  },
  {
    id: 9,
    title: "Income",
    subtitle: "Grace Morgan",
    amount: "-$2,645.00",
    isPositive: false,
    date: "Sep 04 2024",
    avatarBg: "#6366F1",
    avatarInitial: "GM",
    variant: "blue-pill",
  },
];

export default function SpinMaaserDashboard({
  userName = "Daniel",
  role = "manager",
  cfValue = "$20,184.34",
  contributionValue = "$541,840.00",
  requiredFundValue = "$285,371.00",
  charityFundValue = "$120,184.34",
  transactions = defaultTransactions,
  onAddFunds,
  onDonate,
  managerStats,
  managerInstructors = [],
  managerGraph = [],
}) {
  const isManager = role === "manager" && managerStats;
  const [activeTab, setActiveTab] = useState("all");
  const [showFundsModal, setShowFundsModal] = useState(false);
  const [modalAmount, setModalAmount] = useState("");
  const [modalSuccess, setModalSuccess] = useState(false);
  const [activeStatus, setActiveStatus] = useState(0);
  const managerStatusGraph = isManager
    ? [
        { label: "Pending", value: managerStats.applications, color: "#A855F7" },
        { label: "Active", value: managerStats.teachers, color: "#A3E635" },
        { label: "Roster", value: managerInstructors.length, color: "#3B82F6" },
      ]
    : [];
  const statusMax = Math.max(1, ...managerStatusGraph.map((item) => item.value));

  const handleAddFunds = () => {
    if (onAddFunds) {
      onAddFunds();
    } else {
      setShowFundsModal(true);
      setModalSuccess(false);
    }
  };

  const handleModalSubmit = (e) => {
    e.preventDefault();
    setModalSuccess(true);
    setTimeout(() => {
      setShowFundsModal(false);
      setModalAmount("");
      setModalSuccess(false);
    }, 1200);
  };

  return (
    <div className={`sm-dashboard-root ${isManager ? "sm-manager-mode" : ""}`}>
      {/* ── TOP HEADER SUB-STRIP ── */}
      <div className="sm-header-strip">
        <div className="sm-strip-metrics">
          <div className="sm-strip-item">
            <span className="sm-dot sm-dot-blue" />
            <span className="sm-strip-lbl">{isManager ? "Students" : "CF"}</span>
            <b className="sm-strip-val">{isManager ? managerStats.students : cfValue}</b>
          </div>
          <div className="sm-strip-item">
            <span className="sm-dot sm-dot-green" />
            <span className="sm-strip-lbl">{isManager ? "Teachers" : "Contribution"}</span>
            <b className="sm-strip-val">{isManager ? managerStats.teachers : contributionValue}</b>
          </div>
          <div className="sm-strip-item">
            <span className="sm-dot sm-dot-purple" />
            <span className="sm-strip-lbl">{isManager ? "Applications" : "Required Fund"}</span>
            <b className="sm-strip-val">{isManager ? managerStats.applications : requiredFundValue}</b>
          </div>
        </div>

        <div className="sm-strip-actions">
          <button
            type="button"
            className="sm-icon-btn"
            title="Add quick item"
            onClick={handleAddFunds}
          >
            <FiPlus />
          </button>
          <button
            type="button"
            className="sm-btn-primary"
            onClick={onDonate || handleAddFunds}
          >
            {isManager ? "Review applications" : "Donate"}
          </button>
        </div>
      </div>

      {/* ── WELCOME TITLE ── */}
      <div className="sm-welcome-head">
        <h2>Welcome, {userName}!</h2>
      </div>

      {/* ── MAIN TWO-COLUMN DASHBOARD GRID ── */}
      <div className="sm-main-grid">
        {/* ══ LEFT SECTION (Cards + Wave Chart) ══ */}
        <div className="sm-left-section">
          {/* Top row: Left 2 stacked cards + Right prominent card */}
          <div className="sm-top-cards-row">
            {/* Left stacked cards */}
            <div className="sm-stacked-cards">
              {/* Card 1 */}
              <div className="sm-card sm-metric-card">
                <span className="sm-card-label">{isManager ? "Total Students" : "Your Contribution"}</span>
                <div className="sm-metric-amount">{isManager ? managerStats.students : contributionValue}</div>

                {/* Progress bar with scale ticks */}
                <div className="sm-progress-track">
                  <div className="sm-progress-fill" style={{ width: "68%" }} />
                  <div className="sm-ticks-grid">
                    <span />
                    <span />
                    <span />
                    <span />
                  </div>
                </div>
                <div className="sm-scale-labels">
                  <span>{isManager ? "0" : "50"}</span>
                  <span>{isManager ? "25%" : "150"}</span>
                  <span>{isManager ? "50%" : "250"}</span>
                  <span>{isManager ? "100%" : "350"}</span>
                </div>
              </div>

              {/* Card 2 */}
              <div className="sm-card sm-metric-card">
                <div className="sm-card-header-flex">
                  <span className="sm-card-label">{isManager ? "Active Teachers" : "Your Required Fund"}</span>
                  {isManager ? <span className="sm-badge-lime">STAFF</span> : <span className="sm-badge-lime">+35%</span>}
                </div>
                <div className="sm-metric-amount">{isManager ? managerStats.teachers : requiredFundValue}</div>

                {/* Progress bar with scale ticks */}
                <div className="sm-progress-track">
                  <div className="sm-progress-fill" style={{ width: "74%" }} />
                  <div className="sm-ticks-grid">
                    <span />
                    <span />
                    <span />
                    <span />
                  </div>
                </div>
                <div className="sm-scale-labels">
                  <span>{isManager ? "0" : "50"}</span>
                  <span>{isManager ? "25%" : "150"}</span>
                  <span>{isManager ? "50%" : "250"}</span>
                  <span>{isManager ? "100%" : "350"}</span>
                </div>
              </div>
            </div>

            {/* Right prominent card */}
            <div className="sm-card sm-prominent-card">
              {isManager ? (
                <>
                  <div className="sm-pipeline-head">
                    <div>
                      <span className="sm-card-label">Faculty pipeline</span>
                      <strong>{managerStatusGraph[activeStatus].label}</strong>
                    </div>
                    <span className="sm-pipeline-value">{managerStatusGraph[activeStatus].value}</span>
                  </div>
                  <div className="sm-pipeline-chart" role="img" aria-label="Faculty pipeline status chart">
                    {managerStatusGraph.map((item, index) => (
                      <button
                        type="button"
                        key={item.label}
                        className={`sm-pipeline-bar ${activeStatus === index ? "active" : ""}`}
                        style={{ "--bar-height": `${Math.max(14, (item.value / statusMax) * 100)}%`, "--bar-color": item.color }}
                        aria-label={`${item.label}: ${item.value}`}
                        onMouseEnter={() => setActiveStatus(index)}
                        onFocus={() => setActiveStatus(index)}
                        onClick={() => setActiveStatus(index)}
                      >
                        <span />
                        <small>{item.label}</small>
                      </button>
                    ))}
                  </div>
                  <button type="button" className="sm-btn-blue-pill sm-pipeline-action" onClick={handleAddFunds}>
                    Open applications
                  </button>
                </>
              ) : (
                <>
                  <span className="sm-card-label">Your Charity Fund</span>
                  <div className="sm-prominent-amount">{charityFundValue}</div>
                  <button type="button" className="sm-btn-blue-pill" onClick={handleAddFunds}>
                    Add Funds
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Bottom row: Statistics Donations & Smooth Wave Chart */}
          <div className="sm-card sm-stats-chart-card">
            <div className="sm-stats-chart-inner">
              {/* Left metrics legend column */}
              <div className="sm-chart-legend-col">
                <h3 className="sm-chart-title">
                  Statistics<br />
                  <span>Donations</span>
                </h3>

                <div className="sm-legend-rows">
                  <div className="sm-legend-item">
                    <span className="sm-dot sm-dot-blue" />
                    <span className="sm-legend-val">{isManager ? (managerGraph.at(-1)?.enrolled || 0) : "$25,841.20"}</span>
                      <span className="sm-legend-tag">{isManager ? "Students" : "•••• 8417"}</span>
                  </div>
                  <div className="sm-legend-item">
                    <span className="sm-dot sm-dot-green" />
                    <span className="sm-legend-val">{isManager ? (managerGraph.at(-1)?.rejected || 0) : "$19,473.00"}</span>
                    <span className="sm-legend-tag">{isManager ? "Rejected" : "•••• 6514"}</span>
                  </div>
                  <div className="sm-legend-item">
                    <span className="sm-dot sm-dot-purple" />
                    <span className="sm-legend-val">{isManager ? (managerGraph.at(-1)?.blocked || 0) : "$16,520.50"}</span>
                    <span className="sm-legend-tag">{isManager ? "Blocked" : "•••• 1957"}</span>
                  </div>
                  <div className="sm-legend-item">
                    <span className="sm-dot sm-dot-cyan" />
                    <span className="sm-legend-val">{isManager ? managerStats.students : "$61,834.70"}</span>
                    <span className="sm-legend-tag sm-tag-total">{isManager ? "Enrolled" : "Total"}</span>
                  </div>
                </div>
              </div>

              {/* Right: Dual-Wave Glowing SVG Chart */}
              <div className="sm-chart-visual-col">
                <svg
                  viewBox="0 0 540 240"
                  className="sm-wave-svg"
                  preserveAspectRatio="none"
                >
                  <defs>
                    {/* Glowing gradient for wave fill underneath the peak */}
                    <linearGradient id="sm-wave-mesh" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#8B5CF6" stopOpacity="0.45" />
                      <stop offset="50%" stopColor="#22C55E" stopOpacity="0.38" />
                      <stop offset="100%" stopColor="#3B82F6" stopOpacity="0.05" />
                    </linearGradient>

                    {/* Peak glow aura */}
                    <radialGradient id="sm-peak-aura" cx="50%" cy="50%" r="50%">
                      <stop offset="0%" stopColor="#A3E635" stopOpacity="0.6" />
                      <stop offset="100%" stopColor="#8B5CF6" stopOpacity="0" />
                    </radialGradient>
                  </defs>

                  {/* Gradient mesh area fill beneath the lime wave peak */}
                  <path
                    d="M 50,170 C 110,180 160,200 230,140 C 280,95 320,60 380,60 C 440,60 480,140 520,180 L 520,210 L 50,210 Z"
                    fill="url(#sm-wave-mesh)"
                  />

                  {/* Wave 1: Electric Purple Upper Wave */}
                  <path
                    d="M 40,165 C 90,175 140,120 190,85 C 240,50 280,105 320,135 C 360,165 410,125 460,95 C 490,75 520,110 540,80"
                    fill="none"
                    stroke="#A855F7"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                  />

                  {/* Wave 2: Neon Lime Main Wave (with highlighted peak) */}
                  <path
                    d="M 40,195 C 90,190 140,170 190,145 C 230,120 280,95 330,85 C 360,78 385,62 410,65 C 440,70 480,150 540,130"
                    fill="none"
                    stroke="#A3E635"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                  />

                  {/* Wave 3: Blue Lower Support Wave */}
                  <path
                    d="M 40,190 C 80,185 130,205 180,180 C 230,155 280,170 330,190 C 380,210 430,180 480,160 C 510,148 530,165 540,155"
                    fill="none"
                    stroke="#3B82F6"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />

                  {/* Peak Marker Dot */}
                  <circle
                    cx="390"
                    cy="63"
                    r="6"
                    fill="#A3E635"
                    stroke="#0B0D1B"
                    strokeWidth="3"
                  />
                  {/* Subtle vertical indicator line from peak to tooltip */}
                  <line
                    x1="390"
                    y1="63"
                    x2="390"
                    y2="42"
                    stroke="#A3E635"
                    strokeWidth="1.5"
                    strokeDasharray="2 2"
                  />
                </svg>

                {/* Neon Green Floating Peak Tooltip Badge */}
                <div className="sm-peak-tooltip">
                  <span>{isManager ? `${managerStats.students} enrolled` : "$24,185.50"}</span>
                </div>

                {/* X-Axis dates */}
                <div className="sm-chart-dates">
                  {(isManager ? managerGraph.slice(-4) : [{ label: "30.10.24" }, { label: "31.10.24" }, { label: "01.11.24" }, { label: "02.11.24" }]).map((item) => (
                    <span key={item.label}>{item.label}</span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ══ RIGHT SECTION (Instructor Applications) ══ */}
        <div className="sm-right-section">
          <div className={`sm-card sm-transactions-card ${isManager ? "sm-manager-applications-card" : ""}`}>
            <div className="sm-transactions-head">
              <h3>{isManager ? "Instructor applications" : "Transactions"}</h3>
              <button type="button" className="sm-more-btn" aria-label="More options">
                <FiMoreHorizontal />
              </button>
            </div>

            <div className="sm-transactions-list">
              {(isManager ? managerInstructors.slice(0, 6) : transactions).map((tx) => (
                <div
                  key={tx.id || tx.applicationId}
                  className={`sm-tx-row sm-tx-${tx.variant || "default"}`}
                >
                  <div
                    className="sm-tx-avatar"
                    style={{
                      background: tx.avatarBg || (tx.status === "pending" ? "#A855F7" : "#3B82F6"),
                      boxShadow: `0 0 10px ${(tx.avatarBg || "#3B82F6")}55`,
                    }}
                  >
                    <span>{tx.avatarInitial || tx.name?.split(" ").map((part) => part[0]).join("").slice(0, 2)}</span>
                  </div>

                  <div className="sm-tx-info">
                    <span className="sm-tx-title">{isManager ? tx.name : tx.title}</span>
                    <span className="sm-tx-sub">{isManager ? tx.domain || "General" : tx.subtitle}</span>
                  </div>

                  <div className="sm-tx-meta">
                    <span
                      className={`sm-tx-amount ${isManager ? (tx.status === "pending" ? "sm-neg" : "sm-pos") : tx.isPositive ? "sm-pos" : "sm-neg"}`}
                    >
                      {isManager ? (tx.status === "pending" ? "Pending" : "Active") : tx.amount}
                    </span>
                    <span className="sm-tx-date">{isManager ? tx.email || "Application received" : tx.date}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Quick Add Funds Modal */}
      {showFundsModal && (
        <div className="sm-modal-backdrop" onClick={() => setShowFundsModal(false)}>
          <div className="sm-modal-card" onClick={(e) => e.stopPropagation()}>
            <h3>Add Funds to Account</h3>
            <p>Allocate additional funding to your research and department pool.</p>

            {modalSuccess ? (
              <div className="sm-modal-ok">
                <FiCheck /> Funds allocated successfully!
              </div>
            ) : (
              <form onSubmit={handleModalSubmit}>
                <label>
                  Amount (USD)
                  <input
                    type="number"
                    placeholder="e.g. 5000"
                    required
                    min="10"
                    value={modalAmount}
                    onChange={(e) => setModalAmount(e.target.value)}
                  />
                </label>
                <div className="sm-modal-actions">
                  <button
                    type="button"
                    className="sm-btn-secondary"
                    onClick={() => setShowFundsModal(false)}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="sm-btn-primary">
                    Confirm &amp; Add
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
