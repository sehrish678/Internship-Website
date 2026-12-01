import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FiArrowUpRight, FiBookOpen, FiUsers, FiUserCheck, FiGrid, FiBell, FiActivity, FiAlertTriangle } from "react-icons/fi";
import { useManager } from "./ManagerData";
import institutionImage from "../../assets/uet.jpg";
import "./Overview.css";

const COLORS = ["#168cf0", "#a34df0", "#11bd94", "#ffb52e", "#f16b82"];
const fmt = (value) => new Intl.NumberFormat().format(value || 0);
const linePath = (points) => {
  if (points.length < 2) return points.length ? `M${points[0].x},${points[0].y}` : "";
  let path = `M${points[0].x},${points[0].y}`;
  for (let index = 0; index < points.length - 1; index += 1) {
    const previous = points[index - 1] || points[index];
    const current = points[index];
    const next = points[index + 1];
    const following = points[index + 2] || next;
    path += ` C${current.x + (next.x - previous.x) / 6},${current.y + (next.y - previous.y) / 6} ${next.x - (following.x - current.x) / 6},${next.y - (following.y - current.y) / 6} ${next.x},${next.y}`;
  }
  return path;
};

function Donut({ rows, total, selectedDomain }) {
  const segments = useMemo(() => {
    let cursor = 0;
    return rows.map((row, index) => {
      const amount = Number(row.enrolled || 0);
      const part = total ? amount / total * 100 : 0;
      const segment = { ...row, amount, part, start: cursor, color: COLORS[index % COLORS.length] };
      cursor += part;
      return segment;
    });
  }, [rows, total]);
  const background = segments.length
    ? `conic-gradient(${segments.map((segment) => `${segment.color} ${segment.start}% ${segment.start + segment.part}%`).join(", ")})`
    : "conic-gradient(#dbe6f3 0 100%)";
  const selected = segments.find((segment) => segment.domain === selectedDomain);
  return <div className="mo-donut" style={{ "--donut": background }}><div><b>{fmt(selected ? selected.amount : total)}</b><span>{selected ? selected.domain : "Enrolled"}</span></div></div>;
}

export default function Overview() {
  const nav = useNavigate();
  const { user, loading, dashboard, instructors, students, months, byMonth, notifications, missed, markRead } = useManager();
  const [selectedDomain, setSelectedDomain] = useState(null);
  const [trendRange, setTrendRange] = useState(12);
  const [showPreviousYear, setShowPreviousYear] = useState(true);
  const activeInstructors = instructors.filter((item) => item.status === "active").length;
  const pending = instructors.filter((item) => item.status === "pending").length;
  const enrolled = students.filter((item) => ["enrolled", "selected"].includes(item.status)).length;
  const rows = byMonth[months.at(-1)] || [];
  const totals = students.reduce((all, student) => {
    const status = student.status === "selected" ? "enrolled" : student.status;
    if (status in all) all[status] += 1;
    return all;
  }, { enrolled: 0, rejected: 0, blocked: 0, pending: 0 });
  const trendRows = rows.length ? rows : Object.entries(students.reduce((all, student) => {
    const key = student.domain || "Unassigned";
    all[key] ||= { domain: key, enrolled: 0, rejected: 0, blocked: 0 };
    const status = student.status === "selected" ? "enrolled" : student.status;
    if (status in all[key]) all[key][status] += 1;
    return all;
  }, {})).map(([, value]) => value);
  const enrolledTotal = rows.reduce((sum, row) => sum + Number(row.enrolled || 0), 0) || enrolled;
  const recent = [...notifications].slice(0, 4);
  const notices = [...missed].slice(0, 3);
  const domainCount = Number(dashboard?.activeDomains ?? trendRows.length ?? 0);
  const pendingStudents = Number(dashboard?.students?.pending ?? students.filter((item) => item.status === "pending").length);
  const selectedRow = trendRows.find((row) => row.domain === selectedDomain);
  const trend = useMemo(() => {
    const now = new Date();
    const periodCount = trendRange === 12 ? now.getMonth() + 1 : trendRange;
    const currentStart = trendRange === 12 ? new Date(now.getFullYear(), 0, 1) : new Date(now.getFullYear(), now.getMonth() - trendRange + 1, 1);
    const previousStart = new Date(currentStart.getFullYear() - 1, currentStart.getMonth(), 1);
    const currentEnd = new Date(currentStart.getFullYear(), currentStart.getMonth() + periodCount, 1);
    const previousEnd = new Date(previousStart.getFullYear(), previousStart.getMonth() + periodCount, 1);
    const values = Array.from({ length: periodCount }, (_, index) => {
      const month = new Date(currentStart.getFullYear(), currentStart.getMonth() + index, 1);
      const previousMonth = new Date(month.getFullYear() - 1, month.getMonth(), 1);
      const countFor = (target) => students.filter((student) => {
        if (!["enrolled", "selected"].includes(student.status) || !student.requestedAt || (selectedDomain && student.domain !== selectedDomain)) return false;
        const applied = new Date(student.requestedAt);
        return !Number.isNaN(applied.getTime()) && applied.getFullYear() === target.getFullYear() && applied.getMonth() === target.getMonth();
      }).length;
      return { label: month.toLocaleDateString(undefined, { month: "short" }), current: countFor(month), previous: countFor(previousMonth) };
    });
    const max = Math.max(1, ...values.map((point) => Math.max(point.current, showPreviousYear ? point.previous : 0)));
    const plot = (key) => values.map((point, index) => ({ x: 42 + index * (520 / Math.max(1, values.length - 1)), y: 168 - point[key] / max * 132, value: point[key], label: point.label }));
    const hasDates = students.some((student) => {
      if (!["enrolled", "selected"].includes(student.status) || !student.requestedAt || (selectedDomain && student.domain !== selectedDomain)) return false;
      const applied = new Date(student.requestedAt);
      return !Number.isNaN(applied.getTime()) && ((applied >= currentStart && applied < currentEnd) || (applied >= previousStart && applied < previousEnd));
    });
    return { values, max, current: plot("current"), previous: plot("previous"), hasSpark: values.filter((point) => point.current > 0).length > 2, hasTrend: hasDates && values.filter((point) => point.current > 0 || point.previous > 0).length > 1 };
  }, [students, trendRange, showPreviousYear, selectedDomain]);

  const openActivity = async (item) => {
    try { if (!item.read) await markRead(item); } catch { /* Keep navigation available if read-state sync fails. */ }
    if (item.kind === "message") nav("/manager/messages", { state: { instructorId: item.chatFromId } });
    else if (item.instructorId) nav(`/manager/instructors/${item.instructorId}`);
    else if (item.link?.startsWith("/")) nav(item.link);
  };

  return (
    <div className="mo-dashboard">
      <section className="mo-top-grid">
        <article className="mo-hero-card">
          <img src={institutionImage} alt="UET building and research labs" />
          <div className="mo-hero-copy"><span>STUDENT ENROLLMENT</span><strong>{fmt(enrolled)}</strong><b>Enrolled students</b><p>Across {fmt(domainCount)} active learning domains</p><button onClick={() => nav("/manager/students")}>View students <FiArrowUpRight /></button></div>
        </article>
        <article className="mo-panel mo-metrics"><div className="mo-panel-heading"><div><span className="mo-eyebrow">AT A GLANCE</span><h3>Key metrics</h3></div><FiActivity /></div>
          <div className="mo-metric-grid">
            <Metric icon={<FiUsers />} color="blue" value={students.length} label="Students" note={`${fmt(totals.enrolled)} enrolled`} />
            <Metric icon={<FiUserCheck />} color="violet" value={activeInstructors} label="Instructors" note={`${fmt(pending)} applications pending`} />
            <Metric icon={<FiGrid />} color="green" value={domainCount} label="Domains" note="Active learning domains" />
            <Metric icon={<FiBookOpen />} color="amber" value={pendingStudents} label="Pending students" note="Awaiting a decision" />
          </div>
        </article>
      </section>

      <section className="mo-middle-grid">
        <article className="mo-panel mo-trends"><div className="mo-panel-heading"><div><span className="mo-eyebrow">{trend.hasTrend?"ENROLLED STUDENTS BY APPLICATION DATE":"CURRENT STUDENT RECORDS"}</span><h3>{trend.hasTrend?"Enrollment trends":"Student status by domain"}</h3></div><span className="mo-live"><i /> Live records</span></div>
          {trend.hasTrend&&<div className="mo-trend-tools"><div className="mo-trend-range" aria-label="Chart date range">{[[12,"1Y"],[6,"6M"],[3,"3M"],[1,"1M"]].map(([monthsCount,label])=><button type="button" className={trendRange===monthsCount?"active":""} key={label} aria-pressed={trendRange===monthsCount} onClick={()=>setTrendRange(monthsCount)}>{label}</button>)}</div></div>}
          {loading ? <div className="mo-empty">Loading student records…</div> : trend.hasTrend ? <>
            <div className="mo-trend-legend"><button type="button" className="current"><i/>This year</button><button type="button" className={showPreviousYear?"previous":"previous muted"} aria-pressed={showPreviousYear} onClick={()=>setShowPreviousYear((value)=>!value)}><i/>Last year</button><small>{selectedRow ? `${selectedRow.domain} · ${fmt(selectedRow.enrolled)} enrolled` : "Enrollment records by submission month"}</small></div>
            <svg className="mo-trend-chart" viewBox="0 0 600 216" role="img" aria-label="Monthly enrollment trend comparing this year with the previous year">
              <defs><linearGradient id="mo-current-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#168ff5" stopOpacity=".32"/><stop offset="1" stopColor="#168ff5" stopOpacity=".015"/></linearGradient><linearGradient id="mo-previous-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#b34df2" stopOpacity=".24"/><stop offset="1" stopColor="#b34df2" stopOpacity=".01"/></linearGradient></defs>
              {[0,1,2,3].map((step)=><g key={step}><line x1="42" x2="572" y1={36+step*44} y2={36+step*44} className="mo-trend-grid"/><text x="5" y={40+step*44} className="mo-trend-axis">{fmt(Math.round(trend.max*(3-step)/3))}</text></g>)}
              {showPreviousYear&&<><path d={`${linePath(trend.previous)} L 562,168 L 42,168 Z`} fill="url(#mo-previous-fill)"/><path d={linePath(trend.previous)} className="mo-trend-line previous"/></>}
              <path d={`${linePath(trend.current)} L ${trend.current.at(-1)?.x || 42},168 L 42,168 Z`} fill="url(#mo-current-fill)"/><path d={linePath(trend.current)} className="mo-trend-line current"/>
              {trend.current.map((point,index)=><g key={`cur-${index}`}><circle cx={point.x} cy={point.y} r="3.5" className="mo-trend-point current"><title>{point.label}: {point.value} enrollments, this year</title></circle><text x={point.x} y="199" textAnchor="middle" className="mo-trend-month">{point.label}</text></g>)}
              {showPreviousYear&&trend.previous.map((point,index)=><circle key={`prev-${index}`} cx={point.x} cy={point.y} r="3" className="mo-trend-point previous"><title>{point.label}: {point.value} enrollments, last year</title></circle>)}
            </svg>
          </> : trendRows.length ? <StatusDomainGraph rows={trendRows} selectedDomain={selectedDomain} onSelect={setSelectedDomain} /> : <div className="mo-empty">No student records are available to graph yet.</div>}
        </article>
        <article className="mo-panel mo-departments"><div className="mo-panel-heading"><div><span className="mo-eyebrow">DISTRIBUTION</span><h3>By domain</h3></div><button className="mo-text-link" onClick={() => nav("/manager/reports")}>View reports <FiArrowUpRight /></button></div>
          <div className="mo-donut-row"><Donut rows={trendRows} total={enrolledTotal} selectedDomain={selectedDomain} /><div className="mo-domain-legend">{trendRows.slice(0, 5).map((row, index) => <button type="button" className={selectedDomain === row.domain ? "selected" : ""} aria-pressed={selectedDomain === row.domain} key={row.domain} title={`${fmt(row.enrolled || 0)} enrolled`} onClick={() => setSelectedDomain((current) => current === row.domain ? null : row.domain)}><i style={{ "--domain-color": COLORS[index % COLORS.length] }} /><span>{row.domain}</span><b>{enrolledTotal ? `${Math.round((Number(row.enrolled || 0) / enrolledTotal) * 100)}%` : "0%"}</b></button>)}</div></div>

        </article>
      </section>

      <section className="mo-bottom-grid">
        <article className="mo-health"><div><FiActivity /><b>Enrollment status</b></div><strong>{fmt(totals.enrolled)}</strong><span>students currently enrolled</span><div className="mo-health-track"><i style={{ width: `${students.length ? totals.enrolled / students.length * 100 : 0}%` }} /></div><small>{students.length ? `${Math.round(totals.enrolled / students.length * 100)}% of recorded students` : "No student records"}</small>{trend.hasSpark&&<svg className="mo-health-spark" viewBox="0 0 220 64" aria-label="Enrollment trend sparkline"><defs><linearGradient id="mo-health-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#28e4ad" stopOpacity=".38"/><stop offset="1" stopColor="#28e4ad" stopOpacity="0"/></linearGradient></defs><path d={`${linePath(trend.current.map((point,index)=>({x:4+index*(212/Math.max(1,trend.current.length-1)),y:56-point.value/Math.max(1,trend.max)*48})))} L 216,62 L 4,62 Z`} fill="url(#mo-health-fill)"/><path d={linePath(trend.current.map((point,index)=>({x:4+index*(212/Math.max(1,trend.current.length-1)),y:56-point.value/Math.max(1,trend.max)*48})))} fill="none" stroke="#28e4ad" strokeWidth="2.5" strokeLinecap="round"/></svg>}</article>
        <article className="mo-panel"><div className="mo-panel-heading"><div><span className="mo-eyebrow">LATEST UPDATES</span><h3>Recent activity</h3></div><FiBell /></div><div className="mo-activity-list">{recent.length ? recent.map((item, index) => <button type="button" className={`mo-activity ${item.read ? "read" : "unread"}`} key={item.id || index} onClick={() => openActivity(item)}><i style={{ "--activity-color": COLORS[index % COLORS.length] }} /><span><b>{item.title || item.body || "Update"}</b><small>{item.body && item.title ? item.body : item.createdAt ? new Date(item.createdAt).toLocaleString() : ""}</small></span><FiArrowUpRight className="mo-activity-arrow" /></button>) : <p className="mo-muted">No recent activity to show.</p>}</div></article>
        <article className="mo-panel"><div className="mo-panel-heading"><div><span className="mo-eyebrow">NEEDS ATTENTION</span><h3>Important notifications</h3></div><FiAlertTriangle /></div><div className="mo-notice-list">{notices.length ? notices.map((item, index) => <div className="mo-notice" key={item.id || index} style={{ "--notice-color": COLORS[(index + 3) % COLORS.length] }}><i><FiAlertTriangle /></i><span><b>{item.title || "Overdue task"}</b><small>{[item.studentName, item.domain, item.deadline && `Due ${new Date(item.deadline).toLocaleDateString()}`].filter(Boolean).join(" · ")}</small></span><em>Overdue</em></div>) : <p className="mo-muted">No missed deadlines.</p>}</div></article>

      </section>
    </div>
  );
}

function Metric({ icon, color, value, label, note }) {
  return <div className="mo-metric"><span className={`mo-metric-icon ${color}`}>{icon}</span><div><b>{fmt(typeof value === "number" ? value : Number.isFinite(Number(value)) ? Number(value) : value)}</b><span>{label}</span><small>{note}</small></div></div>;
}

function StatusDomainGraph({ rows, selectedDomain, onSelect }) {
  const W = 600, H = 230, left = 42, right = 16, top = 22, bottom = 42;
  const plotWidth = W - left - right;
  const plotHeight = H - top - bottom;
  const series = [
    { key: "enrolled", label: "Enrolled", color: "#168ff5", fill: "mo-domain-enrolled-fill", values: rows.map((row) => Number(row.enrolled || 0)) },
    { key: "other", label: "Rejected + blocked", color: "#a34df0", fill: "mo-domain-other-fill", values: rows.map((row) => Number(row.rejected || 0) + Number(row.blocked || 0)) },
  ];
  const max = Math.max(1, ...series.flatMap((item) => item.values));
  const xFor = (index) => rows.length === 1 ? left + plotWidth / 2 : left + index * plotWidth / (rows.length - 1);
  const yFor = (value) => top + plotHeight - Number(value || 0) / max * plotHeight;
  const plotted = series.map((item) => ({ ...item, points: rows.map((row, index) => ({ x: xFor(index), y: yFor(item.values[index]), value: item.values[index], domain: row.domain })) }));
  const ticks = [...new Set([max, Math.ceil(max / 2), 0])];
  const area = (points) => `${linePath(points)} L ${points.at(-1)?.x || left},${top + plotHeight} L ${points[0]?.x || left},${top + plotHeight} Z`;
  return <div className="mo-status-line-wrap">
    <div className="mo-status-line-legend">{plotted.map((item)=><span key={item.key}><i style={{background:item.color}}/>{item.label}</span>)}<small>{selectedDomain || "Current student records by domain"}</small></div>
    <svg className="mo-status-line-chart" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label="Current enrolled and rejected or blocked student counts by domain. Select a domain to filter the dashboard.">
      <defs><linearGradient id="mo-domain-enrolled-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#168ff5" stopOpacity=".24"/><stop offset="1" stopColor="#168ff5" stopOpacity=".015"/></linearGradient><linearGradient id="mo-domain-other-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#a34df0" stopOpacity=".2"/><stop offset="1" stopColor="#a34df0" stopOpacity=".01"/></linearGradient></defs>
      {ticks.map((value,index)=>{const y=yFor(value);return <g key={`${value}-${index}`}><line x1={left} x2={W-right} y1={y} y2={y} className="mo-status-gridline"/><text x={left-9} y={y+3} textAnchor="end" className="mo-status-axis">{fmt(value)}</text></g>;})}
      {rows.map((row,index)=>selectedDomain===row.domain&&<rect key={`selected-${row.domain}`} x={xFor(index)-Math.min(44,plotWidth/Math.max(rows.length,1)/2)} y={top} width={Math.min(88,plotWidth/Math.max(rows.length,1))} height={plotHeight+bottom-5} rx="8" className="mo-status-selected"/>)}
      {plotted.map((item)=><g key={item.key}><path d={area(item.points)} fill={`url(#${item.fill})`}/><path d={linePath(item.points)} fill="none" stroke={item.color} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className="mo-status-line"/>{item.points.map((point)=><circle key={`${item.key}-${point.domain}`} cx={point.x} cy={point.y} r={selectedDomain===point.domain?5:4} fill={item.color} stroke="#fff" strokeWidth="2"><title>{`${point.domain}: ${fmt(point.value)} ${item.label.toLowerCase()}`}</title></circle>)}</g>)}
      {rows.map((row,index)=><g key={row.domain} className={`mo-status-domain ${selectedDomain===row.domain?"selected":""}`} role="button" tabIndex="0" aria-pressed={selectedDomain===row.domain} aria-label={`${row.domain}: ${row.enrolled||0} enrolled, ${row.rejected||0} rejected, ${row.blocked||0} blocked`} onClick={()=>onSelect((current)=>current===row.domain?null:row.domain)} onKeyDown={(event)=>{if(event.key==="Enter"||event.key===" "){event.preventDefault();onSelect((current)=>current===row.domain?null:row.domain);}}}><rect x={xFor(index)-Math.min(44,plotWidth/Math.max(rows.length,1)/2)} y={top} width={Math.min(88,plotWidth/Math.max(rows.length,1))} height={plotHeight+bottom-5} fill="transparent"/><text x={xFor(index)} y={H-12} textAnchor="middle" className="mo-status-domain-label">{row.domain}</text></g>)}
    </svg>
  </div>;
}
