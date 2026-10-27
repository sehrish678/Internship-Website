import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { FiHome, FiUsers, FiBarChart2, FiAlertTriangle, FiX } from "react-icons/fi";
import { useAuth } from "../../auth/AuthContext";
import * as db from "../../data/db";
import DashboardLayout from "../DashboardLayout";
import { DOMAINS } from "../../data/db";
import useInView from "../../hooks/useInView";
import "./manager.css";

const statusColors={enrolled:"#22d3ee",rejected:"#ffb020",blocked:"#ff4d6d"};
function StatusChart({data}) {
  const [active,setActive]=useState(null);
  const [ref,seen]=useInView(.12);
  const max=Math.max(1,...data.map((d)=>Math.max(d.enrolled,d.rejected,d.blocked)));
  const W=720,H=270,left=46,right=14,bottom=43,top=18,plotH=H-top-bottom;
  const groupW=(W-left-right)/Math.max(data.length,1);
  const barW=Math.min(22,groupW/5);
  const gap=5;
  return <div ref={ref} className="md-chart-wrap"><svg className={`md-chart ${seen?"visible":""}`} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={data.map((d)=>`${d.domain}: enrolled ${d.enrolled}, rejected ${d.rejected}, blocked ${d.blocked}`).join("; ")}>
    {[0,1,2,3].map((n)=><g key={n}><line x1={left} x2={W-right} y1={top+n*plotH/3} y2={top+n*plotH/3} className="md-grid-line"/><text x={left-9} y={top+n*plotH/3+4} textAnchor="end" className="md-axis">{Math.round(max*(1-n/3))}</text></g>)}
    {data.map((item,index)=>{const groupLeft=left+index*groupW;const totalWidth=barW*3+gap*2;const start=groupLeft+(groupW-totalWidth)/2;return <g key={item.domain} className={`md-bar-group ${active===index?"active":""}`} tabIndex="0" role="button" aria-label={`${item.domain}: enrolled ${item.enrolled}, rejected ${item.rejected}, blocked ${item.blocked}`} onFocus={()=>setActive(index)} onBlur={()=>setActive(null)} onPointerEnter={()=>setActive(index)} onPointerLeave={()=>setActive(null)} onKeyDown={(e)=>{if(["ArrowRight","ArrowLeft"].includes(e.key)){e.preventDefault();const nodes=[...e.currentTarget.parentElement.querySelectorAll(".md-bar-group")];nodes[(index+(e.key==="ArrowRight"?1:-1)+nodes.length)%nodes.length].focus();}}}>
      {["enrolled","rejected","blocked"].map((status,statusIndex)=>{const val=item[status];const h=val/max*plotH;return <rect key={status} x={start+statusIndex*(barW+gap)} y={H-bottom-h} width={barW} height={Math.max(h,2)} rx="3" fill={statusColors[status]} opacity={active===null||active===index?1:.3} className="md-bar"><title>{`${item.domain}: ${status} ${val}`}</title></rect>;})}
      <text x={groupLeft+groupW/2} y={H-12} textAnchor="middle" className="md-domain-label">{item.domain.replace(" Development","").replace("Artificial Intelligence","AI")}</text>
    </g>;})}
  </svg><div className="md-legend" aria-label="Chart legend">{Object.entries(statusColors).map(([name,color])=><span key={name}><i style={{background:color}}/>{name}</span>)}</div></div>;
}

function ConfirmModal({item,onCancel,onConfirm}){const ref=useRef(null);useEffect(()=>{if(!item)return;const previous=document.activeElement;const node=ref.current;const elems=()=>[...node.querySelectorAll("button:not([disabled])")];elems()[0]?.focus();const handle=(e)=>{if(e.key==="Escape"){e.preventDefault();onCancel();}if(e.key==="Tab"){const all=elems();if(e.shiftKey&&document.activeElement===all[0]){e.preventDefault();all.at(-1).focus();}else if(!e.shiftKey&&document.activeElement===all.at(-1)){e.preventDefault();all[0].focus();}}};document.addEventListener("keydown",handle);return()=>{document.removeEventListener("keydown",handle);previous?.focus?.();};},[item,onCancel]);if(!item)return null;return <div className="md-backdrop" onMouseDown={(e)=>e.target===e.currentTarget&&onCancel()}><section ref={ref} className="md-modal" role="dialog" aria-modal="true" aria-labelledby="md-modal-title"><button className="md-close" aria-label="Close confirmation" onClick={onCancel}><FiX/></button><span className="md-kicker">[ SECURITY ACTION ]</span><h2 id="md-modal-title">{item.status==="blocked"?"Block":"Unblock"} {item.instructor.name}?</h2><p>{item.status==="blocked"?"The instructor will lose access on their next authenticated request.":"The instructor will be able to sign in again."}</p><div className="md-modal-actions"><button className="md-secondary" onClick={onCancel}>Cancel</button><button className={item.status==="blocked"?"md-danger":"md-primary"} onClick={onConfirm}>{item.status==="blocked"?"Block instructor":"Unblock instructor"}</button></div></section></div>;}

export default function ManagerDashboard(){const {user}=useAuth();const navigate=useNavigate();const [month,setMonth]=useState("");const [chart,setChart]=useState({months:[],domains:[]});const [instructors,setInstructors]=useState([]);const [notifications,setNotifications]=useState([]);const [feed,setFeed]=useState([]);const [domain,setDomain]=useState("All");const [confirm,setConfirm]=useState(null);const [toast,setToast]=useState("");const [loading,setLoading]=useState(true);
 const refresh=async()=>{setLoading(true);try{await db.runChecks(user);const [monthly,people,notices,missed]=await Promise.all([db.getMonthlyStatus(user,month||undefined),db.listInstructors(user),db.listNotifications(user),db.getMissedDeadlineFeed(user,domain)]);setChart(monthly);setInstructors(people);setNotifications(notices);setFeed(missed);if(!month)setMonth(monthly.selected);}catch(e){setToast(e.message);}finally{setLoading(false);}};
 useEffect(()=>{refresh();},[user.id,month,domain]);
 const unread=notifications.filter((n)=>!n.read);const summary=useMemo(()=>({instructors:instructors.length,active:instructors.filter((i)=>i.status==="active").length,students:chart.domains.reduce((n,d)=>n+d.enrolled+d.rejected+d.blocked,0),overdue:feed.length}),[instructors,chart,feed]);
 const updateStatus=async()=>{try{await db.setInstructorStatus(confirm.instructor.id,confirm.status,user);setConfirm(null);setToast("Instructor status updated");await refresh();}catch(e){setToast(e.message);}};
 
const decideApplication = async (instructor, decision) => {
  let note = "";

  if (decision === "reject") {
    note = window.prompt("Enter the reason for rejecting this application:");

    if (note === null) return;

    if (note.trim().length < 3) {
      setToast("Please enter a rejection reason of at least 3 characters.");
      return;
    }
  }

  try {
    await db.decideInstructorApplication(
      instructor.applicationId,
      decision,
      note,
      user
    );

    setToast(
      decision === "approve"
        ? "Instructor application approved successfully."
        : "Instructor application rejected."
    );

    await refresh();
  } catch (error) {
    setToast(error.message || "Unable to update instructor application.");
  }
};

 const mark=async(n)=>{await db.markRead(n.id,user);setNotifications((all)=>all.map((x)=>x.id===n.id?{...x,read:true}:x));};
 const links=[{id:"overview",label:"Overview",icon:FiHome},{id:"status",label:"Monthly status",icon:FiBarChart2},{id:"instructors",label:"Instructors",icon:FiUsers},{id:"deadlines",label:"Missed deadlines",icon:FiAlertTriangle}];
 return <DashboardLayout links={links} title="Manager overview" subtitle="Monitor status and instructor performance across all five domains."><main className="md-page" id="overview">{toast&&<div className="md-toast" role="status" aria-live="polite">{toast}</div>}
   <div className="md-stats"><article className="panel md-stat"><span>Instructors</span><b>{summary.instructors}</b><small>{summary.active} active</small></article><article className="panel md-stat"><span>Students in roster</span><b>{summary.students}</b><small>Across all domains and statuses</small></article><article className="panel md-stat"><span>Missed deadlines</span><b className="md-red">{summary.overdue}</b><small>Tasks not submitted in time</small></article><article className="panel md-stat"><span>Unread notices</span><b className="md-violet">{unread.length}</b><small>Instructor activity and follow-ups</small></article></div>
   <div className="md-grid"><section className="panel md-panel md-wide" id="status"><div className="md-head"><div><span className="md-kicker">[ ALL DOMAINS ]</span><h2>Monthly student status</h2><p>Status as recorded in the history log.</p></div><label>Month<select aria-label="Choose report month" value={month} onChange={(e)=>setMonth(e.target.value)}>{chart.months.map((m)=><option key={m} value={m}>{new Date(`${m}-01T12:00:00`).toLocaleDateString(undefined,{month:"long",year:"numeric"})}</option>)}</select></label></div>{loading?<div className="md-skeleton"/>:<StatusChart data={chart.domains}/>}<div className="md-table-scroll"><table className="md-table"><thead><tr><th>Domain</th><th>Enrolled</th><th>Rejected</th><th>Blocked</th><th>Total</th></tr></thead><tbody>{chart.domains.map(row=><tr key={row.domain}><td>{row.domain}</td><td className="md-green">{row.enrolled}</td><td className="md-orange">{row.rejected}</td><td className="md-red">{row.blocked}</td><td>{row.enrolled+row.rejected+row.blocked}</td></tr>)}</tbody></table></div></section>
    <section className="panel md-panel md-wide" id="instructors"><div className="md-head"><div><span className="md-kicker">[ TEAM PERFORMANCE ]</span><h2>Instructor reports</h2></div></div><div className="md-table-scroll"><table className="md-table md-people"><thead><tr><th>Instructor</th><th>Domain</th><th>Students</th><th>Enrolment rate</th><th>On-time submissions</th><th>Avg. request response</th><th>Status</th><th>Access</th></tr></thead>
<tbody>
  {loading ? (
    <tr>
      <td colSpan={8}>Loading instructor reports…</td>
    </tr>
  ) : instructors.length === 0 ? (
    <tr>
      <td colSpan={8}>No instructor applications found.</td>
    </tr>
  ) : (
    instructors.map((i) => {
      const applicationStatus = (
        i.applicationStatus || i.application_status || ""
      ).toLowerCase();

      const accountStatus = (
        i.status || i.accountStatus || i.account_status || "pending"
      ).toLowerCase();

      const isPending = applicationStatus === "pending";
      const isApproved = applicationStatus === "approved";
      const isActive =
        accountStatus === "active" || accountStatus === "approved";

      return (
        <tr key={i.applicationId || i.id}>
          <td>
            <Link
              className="md-link"
              to={`/manager/instructors/${i.id}`}
            >
              {i.name || "Unnamed instructor"}
            </Link>
          </td>

          <td>{i.domain || "—"}</td>
          <td>{i.studentsCount ?? 0}</td>
          <td>{i.enrollmentRate ?? 0}%</td>
          <td>{i.onTimeRate ?? 0}%</td>
          <td>
            {i.avgResponseHours
              ? `${i.avgResponseHours}h`
              : "—"}
          </td>

          <td>
            <span
              className={`md-status ${
                isPending
                  ? "pending"
                  : applicationStatus === "rejected"
                  ? "rejected"
                  : accountStatus
              }`}
            >
              {applicationStatus || accountStatus}
            </span>
          </td>

          <td>
            {isPending ? (
              <div className="md-application-actions">
                <button
                  type="button"
                  className="md-access-enable"
                  onClick={() => decideApplication(i, "approve")}
                >
                  Approve
                </button>

                <button
                  type="button"
                  className="md-access-danger"
                  onClick={() => decideApplication(i, "reject")}
                >
                  Reject
                </button>
              </div>
            ) : isApproved ? (
              <button
                type="button"
                className={
                  isActive
                    ? "md-access-danger"
                    : "md-access-enable"
                }
                onClick={() =>
                  setConfirm({
                    instructor: i,
                    status: isActive ? "blocked" : "active",
                  })
                }
              >
                {isActive ? "Block" : "Unblock"}
              </button>
            ) : (
              <span className="md-muted">No actions available</span>
            )}
          </td>
        </tr>
      );
    })
  )}
</tbody>
</table></div></section>
    <section className="panel md-panel" id="activity"><div className="md-head"><div><span className="md-kicker">[ INSTRUCTOR ACTIVITY ]</span><h2>Notifications</h2></div><button className="md-small" onClick={async()=>{await db.markAllRead(user);setNotifications((all)=>all.map(n=>({...n,read:true})));}}>Mark all read</button></div>{notifications.length===0?<p className="md-muted">No instructor notices at this time.</p>:<div className="md-notices">{notifications.map(n=>{const target=n.instructorId||instructors.find((i)=>i.domain===n.domain)?.id;return <button key={n.id} className={`md-notice ${n.read?"read":""}`} onClick={async()=>{await mark(n);if(target)navigate(`/manager/instructors/${target}`);}}><i className={n.kind}/><span><b>{n.title}</b><small>{n.body}</small></span><time>{new Date(n.createdAt).toLocaleDateString()}</time></button>})}</div>}</section>
    <section className="panel md-panel" id="deadlines"><div className="md-head"><div><span className="md-kicker">[ CROSS-DOMAIN ]</span><h2>Missed deadlines</h2></div><label>Domain<select aria-label="Filter missed deadlines by domain" value={domain} onChange={(e)=>setDomain(e.target.value)}><option>All</option>{DOMAINS.map((d)=><option key={d}>{d}</option>)}</select></label></div>{feed.length===0?<div className="md-empty"><FiAlertTriangle/><b>No missed deadlines</b><span>Tasks appear here after their deadline passes without submission.</span></div>:<div className="md-feed">{feed.map(task=><article key={task.id}><span className="md-status blocked">Overdue</span><div><b>{task.title}</b><small>{task.studentName} · {task.domain}</small></div><time>{task.deadline}</time></article>)}</div>}</section></div>
   <ConfirmModal item={confirm} onCancel={()=>setConfirm(null)} onConfirm={updateStatus}/>
 </main></DashboardLayout>;
}
