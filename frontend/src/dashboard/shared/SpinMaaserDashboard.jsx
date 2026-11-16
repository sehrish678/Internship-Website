import { useState } from "react";
import { FiPlus, FiMoreHorizontal, FiArrowUpRight, FiCheck } from "react-icons/fi";
import { Link } from "react-router-dom";
import "./SpinMaaserDashboard.css";

const MANAGER_CHART_SERIES = [
  { key: "enrolled", label: "Enrolled", color: "#3B82F6" },
  { key: "rejected", label: "Rejected", color: "#A3E635" },
  { key: "blocked", label: "Blocked", color: "#A855F7" },
];

const smoothLinePath = (points) => {
  if (points.length < 2) return "";
  let path = `M ${points[0].x},${points[0].y}`;
  for (let index = 0; index < points.length - 1; index += 1) {
    const previous = points[index - 1] || points[index];
    const current = points[index];
    const next = points[index + 1];
    const following = points[index + 2] || next;
    const control1X = current.x + (next.x - previous.x) / 6;
    const control1Y = current.y + (next.y - previous.y) / 6;
    const control2X = next.x - (following.x - current.x) / 6;
    const control2Y = next.y - (following.y - current.y) / 6;
    path += ` C ${control1X},${control1Y} ${control2X},${control2Y} ${next.x},${next.y}`;
  }
  return path;
};

const smoothAreaPath = (points, bottom) => {
  if (points.length < 2) return "";
  return `${smoothLinePath(points)} L ${points.at(-1).x},${bottom} L ${points[0].x},${bottom} Z`;
};

const PIPELINE_PERIODS = ["30.10.24", "31.10.24", "01.11.24", "02.11.24", "03.11.24"];
const PIPELINE_SAMPLE_VALUES = {
  Pending: [2, 6, 4, 8, 7],
  Active: [3, 5, 9, 7, 11],
  Roster: [4, 7, 6, 10, 9],
};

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
  const pipelineBounds = { left: 48, right: 492, top: 32, bottom: 126 };
  const pipelineMax = Math.max(1, ...Object.values(PIPELINE_SAMPLE_VALUES).flat());
  const managerPipelineSeries = managerStatusGraph.map((item) => ({
    ...item,
    points: PIPELINE_SAMPLE_VALUES[item.label].map((value, index) => ({
      x: pipelineBounds.left + (index * (pipelineBounds.right - pipelineBounds.left)) / (PIPELINE_PERIODS.length - 1),
      y: pipelineBounds.bottom - (value / pipelineMax) * (pipelineBounds.bottom - pipelineBounds.top),
    })),
  }));
  const managerChartTotals = managerGraph.reduce(
    (totals, item) => ({
      enrolled: totals.enrolled + Number(item.enrolled || 0),
      rejected: totals.rejected + Number(item.rejected || 0),
      blocked: totals.blocked + Number(item.blocked || 0),
    }),
    { enrolled: 0, rejected: 0, blocked: 0 }
  );
  const managerChartMax = Math.max(
    1,
    ...managerGraph.flatMap((item) =>
      MANAGER_CHART_SERIES.map((series) => Number(item[series.key] || 0))
    )
  );
  const chartBounds = { left: 44, right: 528, top: 24, bottom: 202 };
  const managerChartPoints = MANAGER_CHART_SERIES.map((series) => ({
    ...series,
    points: managerGraph.map((item, index) => {
      const count = Math.max(0, Number(item[series.key]) || 0);
      const x = managerGraph.length < 2
        ? (chartBounds.left + chartBounds.right) / 2
        : chartBounds.left + (index * (chartBounds.right - chartBounds.left)) / (managerGraph.length - 1);
      const y = chartBounds.bottom - (count / managerChartMax) * (chartBounds.bottom - chartBounds.top);
      return { x, y, count, index };
    }),
  }));
  const managerPeak = managerChartPoints
    .find((series) => series.key === "rejected")
    ?.points.reduce((peak, point) => (!peak || point.count > peak.count ? point : peak), null);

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
                    <span className="sm-card-label">Instructor pipeline</span>
                      <strong>{managerStatusGraph[activeStatus].label}</strong>
                    </div>
                    <span className="sm-pipeline-value">{managerStatusGraph[activeStatus].value}</span>
                  </div>
                  <div className="sm-pipeline-chart sm-pipeline-wavechart">
                    <div className="sm-pipeline-legend">
                      {managerPipelineSeries.map((series, index) => (
                        <button
                          key={series.label}
                          type="button"
                          className={`sm-pipeline-legend-item ${activeStatus === index ? "active" : ""}`}
                          style={{ "--series-color": series.color }}
                          aria-pressed={activeStatus === index}
                          onMouseEnter={() => setActiveStatus(index)}
                          onFocus={() => setActiveStatus(index)}
                          onClick={() => setActiveStatus(index)}
                        >
                          <span />
                          {series.label}
                        </button>
                      ))}
                      <small>Sample trend</small>
                    </div>
                    <svg
                      viewBox="0 0 540 170"
                      className="sm-pipeline-wave-svg"
                      role="img"
                      aria-label="Illustrative trends for pending applications, active instructors, and roster"
                      preserveAspectRatio="none"
                    >
                      <defs>
                        {managerPipelineSeries.map((series) => (
                          <linearGradient
                            key={series.label}
                            id={`sm-pipeline-${series.label.toLowerCase()}-area`}
                            x1="0"
                            y1="0"
                            x2="0"
                            y2="1"
                          >
                            <stop offset="0%" stopColor={series.color} stopOpacity="0.28" />
                            <stop offset="100%" stopColor={series.color} stopOpacity="0.015" />
                          </linearGradient>
                        ))}
                      </defs>
                      {[0, 0.5, 1].map((ratio) => {
                        const y = pipelineBounds.bottom - ratio * (pipelineBounds.bottom - pipelineBounds.top);
                        return (
                          <line
                            key={ratio}
                            x1={pipelineBounds.left}
                            y1={y}
                            x2={pipelineBounds.right}
                            y2={y}
                            className="sm-pipeline-grid-line"
                          />
                        );
                      })}
                      {PIPELINE_PERIODS.map((period, index) => {
                        const x = pipelineBounds.left + (index * (pipelineBounds.right - pipelineBounds.left)) / (PIPELINE_PERIODS.length - 1);
                        return (
                          <line
                            key={`${period}-grid`}
                            x1={x}
                            y1={pipelineBounds.top}
                            x2={x}
                            y2={pipelineBounds.bottom}
                            className="sm-pipeline-grid-line"
                          />
                        );
                      })}
                      {managerPipelineSeries.map((series, index) => (
                        <g key={series.label}>
                          <path
                            d={smoothAreaPath(series.points, pipelineBounds.bottom)}
                            fill={`url(#sm-pipeline-${series.label.toLowerCase()}-area)`}
                          />
                          <path
                            d={smoothLinePath(series.points)}
                            fill="none"
                            stroke={series.color}
                            strokeWidth={activeStatus === index ? "3.5" : "2.75"}
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            className="sm-pipeline-series-line"
                          />
                          <circle
                            cx={series.points.at(-1).x}
                            cy={series.points.at(-1).y}
                            r={activeStatus === index ? "5" : "3.5"}
                            fill={series.color}
                            stroke="#ffffff"
                            strokeWidth="2"
                          />
                        </g>
                      ))}
                      {PIPELINE_PERIODS.map((period, index) => (
                        <text
                          key={period}
                          x={pipelineBounds.left + (index * (pipelineBounds.right - pipelineBounds.left)) / (PIPELINE_PERIODS.length - 1)}
                          y="154"
                          textAnchor="middle"
                          className="sm-pipeline-axis-label"
                        >
                          {period}
                        </text>
                      ))}
                    </svg>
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

          {/* Bottom row: dashboard status chart */}
          <div className="sm-card sm-stats-chart-card">
            <div className="sm-stats-chart-inner">
              {/* Left metrics legend column */}
              <div className="sm-chart-legend-col">
                <h3 className="sm-chart-title">
                  {isManager ? "Student status" : "Statistics"}<br />
                  <span>{isManager ? "By domain" : "Donations"}</span>
                </h3>

                <div className="sm-legend-rows">
                  {isManager
                    ? MANAGER_CHART_SERIES.map((series) => (
                        <div className="sm-legend-item" key={series.key}>
                          <span className="sm-legend-dot" style={{ background: series.color }} />
                          <span className="sm-legend-val">{managerChartTotals[series.key]}</span>
                          <span className="sm-legend-tag">{series.label}</span>
                        </div>
                      ))
                    : (
                        <>
                          <div className="sm-legend-item">
                            <span className="sm-dot sm-dot-blue" />
                            <span className="sm-legend-val">$25,841.20</span>
                            <span className="sm-legend-tag">•••• 8417</span>
                          </div>
                          <div className="sm-legend-item">
                            <span className="sm-dot sm-dot-green" />
                            <span className="sm-legend-val">$19,473.00</span>
                            <span className="sm-legend-tag">•••• 6514</span>
                          </div>
                          <div className="sm-legend-item">
                            <span className="sm-dot sm-dot-purple" />
                            <span className="sm-legend-val">$16,520.50</span>
                            <span className="sm-legend-tag">•••• 1957</span>
                          </div>
                          <div className="sm-legend-item">
                            <span className="sm-dot sm-dot-cyan" />
                            <span className="sm-legend-val">$61,834.70</span>
                            <span className="sm-legend-tag sm-tag-total">Total</span>
                          </div>
                        </>
                      )}
                </div>
              </div>

              {/* Right: manager status lines or the original instructor wave chart */}
              <div className="sm-chart-visual-col">
                {isManager ? (
                  <svg
                    viewBox="0 0 540 240"
                    className="sm-wave-svg sm-manager-line-chart"
                    role="img"
                    aria-label="Enrolled, rejected, and blocked students by domain"
                    preserveAspectRatio="none"
                  >
                    <defs>
                      <linearGradient id="sm-manager-purple-area" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#A855F7" stopOpacity="0.38" />
                        <stop offset="100%" stopColor="#A855F7" stopOpacity="0.02" />
                      </linearGradient>
                      <linearGradient id="sm-manager-green-area" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#A3E635" stopOpacity="0.35" />
                        <stop offset="100%" stopColor="#A3E635" stopOpacity="0.02" />
                      </linearGradient>
                    </defs>
                    {managerChartPoints[0]?.points.map((point, index) => (
                      <line
                        key={`guide-${index}`}
                        x1={point.x}
                        y1={chartBounds.top}
                        x2={point.x}
                        y2={chartBounds.bottom}
                        className="sm-chart-grid-line"
                      />
                    ))}
                    {managerChartPoints
                      .filter((series) => series.key !== "enrolled")
                      .map((series) => (
                        <path
                          key={`${series.key}-area`}
                          d={smoothAreaPath(series.points, chartBounds.bottom)}
                          fill={`url(#sm-manager-${series.key}-area)`}
                        />
                      ))}
                    {managerChartPoints.map((series) => (
                      <g key={series.key}>
                        {series.points.length > 1 && (
                          <path
                            d={smoothLinePath(series.points)}
                            fill="none"
                            stroke={series.color}
                            strokeWidth="3"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            className="sm-chart-series-line"
                          />
                        )}
                      </g>
                    ))}
                    {managerPeak && (
                      <>
                        <line
                          x1={managerPeak.x}
                          y1={managerPeak.y}
                          x2={managerPeak.x}
                          y2={Math.max(chartBounds.top, managerPeak.y - 22)}
                          stroke="#A3E635"
                          strokeWidth="1.5"
                          strokeDasharray="2 2"
                        />
                        <circle
                          cx={managerPeak.x}
                          cy={managerPeak.y}
                          r="5"
                          fill="#A3E635"
                          stroke="#ffffff"
                          strokeWidth="2"
                        />
                      </>
                    )}
                    {managerGraph.length === 0 && (
                      <text x="270" y="120" textAnchor="middle" className="sm-chart-empty">
                        No student status data available
                      </text>
                    )}
                  </svg>
                ) : (
                  <svg
                    viewBox="0 0 540 240"
                    className="sm-wave-svg"
                    preserveAspectRatio="none"
                  >
                    <defs>
                      <linearGradient id="sm-wave-mesh" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#8B5CF6" stopOpacity="0.45" />
                        <stop offset="50%" stopColor="#22C55E" stopOpacity="0.38" />
                        <stop offset="100%" stopColor="#3B82F6" stopOpacity="0.05" />
                      </linearGradient>
                    </defs>
                    <path
                      d="M 50,170 C 110,180 160,200 230,140 C 280,95 320,60 380,60 C 440,60 480,140 520,180 L 520,210 L 50,210 Z"
                      fill="url(#sm-wave-mesh)"
                    />
                    <path
                      d="M 40,165 C 90,175 140,120 190,85 C 240,50 280,105 320,135 C 360,165 410,125 460,95 C 490,75 520,110 540,80"
                      fill="none"
                      stroke="#A855F7"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                    />
                    <path
                      d="M 40,195 C 90,190 140,170 190,145 C 230,120 280,95 330,85 C 360,78 385,62 410,65 C 440,70 480,150 540,130"
                      fill="none"
                      stroke="#A3E635"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                    />
                    <path
                      d="M 40,190 C 80,185 130,205 180,180 C 230,155 280,170 330,190 C 380,210 430,180 480,160 C 510,148 530,165 540,155"
                      fill="none"
                      stroke="#3B82F6"
                      strokeWidth="2"
                      strokeLinecap="round"
                    />
                    <circle cx="390" cy="63" r="6" fill="#A3E635" stroke="#0B0D1B" strokeWidth="3" />
                    <line x1="390" y1="63" x2="390" y2="42" stroke="#A3E635" strokeWidth="1.5" strokeDasharray="2 2" />
                  </svg>
                )}

                {!isManager && (
                  <div className="sm-peak-tooltip">
                    <span>$24,185.50</span>
                  </div>
                )}

                <div
                  className={`sm-chart-dates ${isManager ? "sm-manager-chart-labels" : ""}`}
                  style={isManager && managerGraph.length > 0
                    ? { gridTemplateColumns: `repeat(${managerGraph.length}, minmax(0, 1fr))` }
                    : undefined}
                >
                  {(isManager
                    ? managerGraph
                    : [{ label: "30.10.24" }, { label: "31.10.24" }, { label: "01.11.24" }, { label: "02.11.24" }]
                  ).map((item, index) => (
                    <span key={item.domain || item.label || index}>{item.domain || item.label}</span>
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
              {(isManager ? managerInstructors : transactions).map((tx) => {
                const rowKey = tx.id || tx.applicationId;
                const rowContent = (
                  <>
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
                        className={`sm-tx-amount ${isManager
                          ? `sm-status-${tx.status || "active"}`
                          : tx.isPositive ? "sm-pos" : "sm-neg"}`}
                      >
                        {isManager
                          ? tx.status === "pending" ? "Pending" : tx.status === "rejected" ? "Rejected" : tx.status === "blocked" ? "Blocked" : "Active"
                          : tx.amount}
                      </span>
                      <span className="sm-tx-date">{isManager ? tx.email || "Application received" : tx.date}</span>
                    </div>
                  </>
                );

                if (isManager && tx.id) {
                  return (
                    <Link
                      key={rowKey}
                      to={`/manager/instructors/${encodeURIComponent(tx.id)}`}
                      className={`sm-tx-row sm-tx-${tx.variant || "default"} sm-manager-application-link`}
                      aria-label={`View ${tx.name || "instructor"} profile`}
                    >
                      {rowContent}
                    </Link>
                  );
                }

                return (
                  <div key={rowKey} className={`sm-tx-row sm-tx-${tx.variant || "default"}`}>
                    {rowContent}
                  </div>
                );
              })}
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
