import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FiHome, FiUsers, FiBarChart2, FiClock, FiFileText, FiSearch, FiDownload, FiX } from "react-icons/fi";
import { useAuth } from "../auth/AuthContext";
import * as db from "../data/db";
import DashboardLayout from "./DashboardLayout";
import useInView from "../hooks/useInView";
import { AreaChart } from "./charts";
import "./instructor-dashboard.css";
import "./charts.css";

const FILTERS = ["All", "Pending", "Enrolled", "Rejected", "Blocked"];
const TASK_FILTERS = ["All", "Due soon", "Overdue", "Submitted"];
const today = () => new Date().toISOString().slice(0,10);
const ago = (date) => date ? new Intl.DateTimeFormat(undefined,{dateStyle:"medium"}).format(new Date(date)) : "—";
function useModalKeyboard(open, close, ref) { useEffect(()=>{if(!open)return;const previous=document.activeElement;const node=ref.current;const focusable=()=>[...node.querySelectorAll('button:not([disabled]),a[href],input:not([disabled]),[tabindex="0"]')];focusable()[0]?.focus();const onKey=(event)=>{if(event.key==="Escape"){event.preventDefault();close();return;}if(event.key==="Tab"){const items=focusable();if(!items.length)return;const first=items[0],last=items[items.length-1];if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}}};document.addEventListener("keydown",onKey);return()=>{document.removeEventListener("keydown",onKey);previous?.focus?.();};},[open,close,ref]); }

function Donut({ students }) {
  const colors = { enrolled:"#34d399", rejected:"#ff8a1f", blocked:"#ff4d6d" };
  const [active,setActive] = useState(null);
  const [chartRef,chartSeen]=useInView(.18);
  const counts = ["enrolled","rejected","blocked"].map((status) => ({ status, count:students.filter((s)=>s.status===status).length, color:colors[status] }));
  const total = counts.reduce((n, item)=>n+item.count,0) || 1; const radius=64; const circumference=2*Math.PI*radius; let offset=0;
  return <div className="id-chart-wrap"><svg ref={chartRef} className="id-donut" viewBox="0 0 180 180" role="img" aria-label={counts.map((c)=>`${c.status} ${c.count}`).join(", ")}>
    <circle cx="90" cy="90" r={radius} fill="none" stroke="rgba(255,255,255,.08)" strokeWidth="20"/>
    {counts.map(({status,count,color})=>{const length=count/total*circumference;const dashOffset=offset;offset+=length;return <circle key={status} cx="90" cy="90" r={radius} fill="none" stroke={color} strokeWidth={active===status?25:20} strokeDasharray={chartSeen?`${Math.max(length-3,0)} ${circumference}`:`0 ${circumference}`} strokeDashoffset={-dashOffset} transform="rotate(-90 90 90)" className="id-slice" opacity={active&&active!==status ? .34 : 1} onPointerEnter={()=>setActive(status)} onPointerLeave={()=>setActive(null)} />;})}
    <text x="90" y="88" textAnchor="middle" className="id-donut-number">{active ? counts.find((x)=>x.status===active)?.count : counts.reduce((n,x)=>n+x.count,0)}</text><text x="90" y="108" textAnchor="middle" className="id-donut-label">{active||"STUDENTS"}</text>
  </svg><div className="id-legend" role="list" aria-label="Students by status">{counts.map((item,index)=> <button type="button" key={item.status} onKeyDown={(e)=>{if(["ArrowRight","ArrowLeft"].includes(e.key)){e.preventDefault();const nodes=[...e.currentTarget.parentElement.querySelectorAll("button")];nodes[(index+(e.key==="ArrowRight"?1:-1)+nodes.length)%nodes.length].focus();}}} onFocus={()=>setActive(item.status)} onBlur={()=>setActive(null)} onPointerEnter={()=>setActive(item.status)} onPointerLeave={()=>setActive(null)} className={active===item.status?"on":""}><i style={{background:item.color}}/>{item.status}<b>{item.count}</b></button>)}</div></div>;
}

export default function InstructorDashboard() {
  const { user } = useAuth(); const [students,setStudents]=useState([]); const [report,setReport]=useState([]); const [tasks,setTasks]=useState([]);
  const [filter,setFilter]=useState("All"); const [query,setQuery]=useState(""); const [taskFilter,setTaskFilter]=useState("All"); const [selected,setSelected]=useState(null); const [confirm,setConfirm]=useState(null); const [toast,setToast]=useState(""); const [loading,setLoading]=useState(true);const [notifications,setNotifications]=useState([]);
  const confirmRef=useRef(null);const drawerRef=useRef(null);const closeConfirm=useCallback(()=>setConfirm(null),[]);const closeDrawer=useCallback(()=>setSelected(null),[]);useModalKeyboard(Boolean(confirm),closeConfirm,confirmRef);useModalKeyboard(Boolean(selected),closeDrawer,drawerRef);
  const refresh=async()=>{setLoading(true);try{await db.runChecks(user);const [list,rows,taskList,notices]=await Promise.all([db.listStudents(user, { status: "all", limit: 100 }),db.getInstructorReport(user),db.listDomainTasks(user),db.listNotifications(user)]);setStudents(list);setReport(rows);setTasks(taskList);setNotifications(notices);}catch(e){setToast(e.message);}finally{setLoading(false);}};
  useEffect(()=>{refresh();},[user.id,user.domain]);
  const counts=useMemo(()=>Object.fromEntries(["Pending","Enrolled","Rejected","Blocked"].map((s)=>[s,students.filter((student)=>student.status===s.toLowerCase()).length])),[students]);
  const filtered=useMemo(()=>students.filter(s=>(filter==="All"||s.status===filter.toLowerCase())&&s.name.toLowerCase().includes(query.toLowerCase())),[students,filter,query]);
  const filteredReport=useMemo(()=>report.filter(s=>(filter==="All"||s.status===filter.toLowerCase())&&s.name.toLowerCase().includes(query.toLowerCase())),[report,filter,query]);
  const visibleTasks=useMemo(()=>tasks.filter((t)=>taskFilter==="All"||(taskFilter==="Submitted"&&t.status==="submitted")||(taskFilter==="Overdue"&&t.status!=="submitted"&&t.deadline<today())||(taskFilter==="Due soon"&&t.status!=="submitted"&&t.deadline>=today()&&t.deadline<new Date(Date.now()+4*86400000).toISOString().slice(0,10))),[tasks,taskFilter]);
  const learnerProgress = filteredReport.length
    ? filteredReport.slice(0, 8).map((student) => ({
      label: student.name.split(" ").at(-1)?.slice(0, 8) || "Learner",
      value: student.tasksTotal ? Math.round(student.tasksSubmitted / student.tasksTotal * 100) : 0,
    }))
    : [{ label: "No data", value: 0 }];
  const toastMsg=(message)=>{setToast(message);setTimeout(()=>setToast(""),3200);};
  
const changeStatus = async (student, status) => {
  console.log("Selected student:", student);
  console.log("Student ID:", student?.id);
  console.log("Application ID:", student?.applicationId);

  if (!student?.id || student.id === "undefined") {
    toastMsg("Student ID missing. Please refresh the student list.");
    return;
  }

  try {
    await db.setStudentStatus(student.id, status, user);
    await refresh();
    setConfirm(null);
    toastMsg(`${student.name} set to ${status}`);
  } catch (e) {
    toastMsg(e.message);
  }
};

  const openStudent=async(student)=>{try{setSelected(await db.getStudentDetails(student.id,user));}catch(e){toastMsg(e.message);}};
  const markNotification=async(item)=>{await db.markRead(item.id,user);setNotifications((all)=>all.map((n)=>n.id===item.id?{...n,read:true}:n));const student=students.find((s)=>s.id===item.studentId);if(student)openStudent(student);};
  const markAll=async()=>{await db.markAllRead(user);setNotifications((all)=>all.map((n)=>({...n,read:true})));};
  const exportCsv=()=>{const headers=["Name","Email","Status","Tasks total","Tasks submitted","Next deadline","Last daily update","Missed deadlines","Leave days"];const rows=filteredReport.map(s=>[s.name,s.email,s.status,s.tasksTotal,s.tasksSubmitted,s.nextDeadline,s.lastUpdate,s.missedDeadlines,s.leaveDays]);const csv=[headers,...rows].map(row=>row.map((value)=>`"${String(value??"").replaceAll('"','""')}"`).join(",")).join("\r\n");const url=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));const a=document.createElement("a");a.href=url;a.download="student-report.csv";a.click();URL.revokeObjectURL(url);};
  const links=[{id:"overview",label:"Overview",icon:FiHome},{id:"requests",label:"Requests",icon:FiUsers},{id:"report",label:"Student report",icon:FiBarChart2},{id:"tasks",label:"Student tasks",icon:FiFileText},{id:"activity",label:"Activity",icon:FiClock}];
  return <DashboardLayout links={links} title="Instructor workspace" subtitle="Review learners and follow progress in your domain."><main className="id-page" id="overview">
    {toast&&<div className="id-toast" role="status" aria-live="polite">{toast}</div>}
    <div className="id-topstats"><article className="panel id-stat"><span>Students in domain</span><b>{students.length}</b><small>{user.domain}</small></article><article className="panel id-stat"><span>Pending requests</span><b className="pending">{counts.Pending||0}</b><small>Awaiting a decision</small></article><article className="panel id-stat"><span>Enrolled</span><b className="enrolled">{counts.Enrolled||0}</b><small>Active learners</small></article><article className="panel id-stat"><span>Open tasks</span><b>{tasks.filter((t)=>t.status!=="submitted").length}</b><small>Across enrolled learners</small></article></div>
    <div className="id-layout"><section className="panel id-panel id-request-panel" id="requests"><div className="id-section-head"><div><span className="id-kicker">[ STUDENT ACCESS ]</span><h2>Requests and roster</h2></div><label className="id-search"><FiSearch/><input aria-label="Search students by name" placeholder="Search name" value={query} onChange={(e)=>setQuery(e.target.value)}/></label></div><div className="id-filters" role="group" aria-label="Filter student statuses">{FILTERS.map((item)=><button key={item} className={filter===item?"active":""} onClick={()=>setFilter(item)}>{item}<b>{item==="All"?students.length:counts[item]||0}</b></button>)}</div>{loading?<div className="id-skeleton"><i/><i/><i/></div>:filtered.length===0?<div className="id-empty"><FiUsers/><b>No students match</b><span>Try another status or search.</span></div>:<div className="id-request-list">{filtered.map((student)=><article className="id-student-row" key={student.id}><button className="id-student-main" onClick={()=>openStudent(student)}><span className="id-avatar">{student.name.split(" ").at(-1)}</span><span><b>{student.name}</b><small>{student.email} · Requested {ago(student.requestedAt)}</small></span></button><span className={`id-badge ${student.status}`}>{student.status}</span><div className="id-actions">{student.status==="pending"?<><button className="enrol" onClick={()=>changeStatus(student,"enrolled")}>Enrol</button><button className="reject" onClick={()=>changeStatus(student,"rejected")}>Reject</button><button className="block" onClick={()=>setConfirm({student,status:"blocked"})}>Block</button></>:student.status==="blocked"?<button className="enrol" onClick={() => changeStatus(student, "unblocked")}>Unblock</button>:<button className="quiet" onClick={()=>setConfirm({student,status:"blocked"})}>Block</button>}</div></article>)}</div>}</section>
      <section className="panel id-panel id-chart-panel"><span className="id-kicker">[ DOMAIN SNAPSHOT ]</span><h2>Students by status</h2><Donut students={students}/><p className="id-chart-alt">{["enrolled","rejected","blocked"].map((s)=>`${s}: ${counts[s[0].toUpperCase()+s.slice(1)]||0}`).join(". ")}</p></section>
      <section className="panel id-panel id-wide id-chart-card"><div className="id-section-head"><div><span className="id-kicker">[ LEARNER PROGRESS ]</span><h2>Submission progress</h2></div><span className="id-muted">Hover the graph</span></div><AreaChart data={learnerProgress} unit="%" /></section>
      <section className="panel id-panel id-wide" id="report"><div className="id-section-head"><div><span className="id-kicker">[ REPORTING ]</span><h2>Student report</h2></div><button className="id-export" onClick={exportCsv}><FiDownload/> Download CSV</button></div><p className="id-shared-filter">Using the same <b>{filter}</b> status and name filters as the roster above.</p><div className="id-table-scroll"><table className="id-table"><thead><tr><th>Name</th><th>Status</th><th>Tasks</th><th>Submitted</th><th>Next deadline</th><th>Last update</th><th>Missed</th><th>Leave days</th></tr></thead><tbody>{loading?<tr><td colSpan="8">Loading student report…</td></tr>:filteredReport.length===0?<tr><td colSpan="8">No report rows for this filter.</td></tr>:filteredReport.map(s=><tr key={s.id}><td><button className="id-row-link" onClick={()=>openStudent(s)}>{s.name}</button></td><td><span className={`id-badge ${s.status}`}>{s.status}</span></td><td>{s.tasksTotal}</td><td>{s.tasksSubmitted}</td><td>{s.nextDeadline}</td><td>{s.lastUpdate}</td><td>{s.missedDeadlines}</td><td>{s.leaveDays}</td></tr>)}</tbody></table></div></section>
      <section className="panel id-panel id-wide" id="tasks"><div className="id-section-head"><div><span className="id-kicker">[ READ ONLY ]</span><h2>Student tasks</h2></div></div><div className="id-filters" role="group" aria-label="Filter tasks">{TASK_FILTERS.map(x=><button key={x} className={taskFilter===x?"active":""} onClick={()=>setTaskFilter(x)}>{x}</button>)}</div>{visibleTasks.length===0?<div className="id-empty"><FiFileText/><b>No tasks in this view</b><span>Tasks created by enrolled students in your domain will appear here.</span></div>:<div className="id-table-scroll"><table className="id-table"><thead><tr><th>Student</th><th>Task</th><th>Deadline</th><th>Status</th><th>Progress</th><th>Submitted file</th></tr></thead><tbody>{visibleTasks.map(task=><tr key={task.id}><td>{task.studentName||students.find(s=>s.id===task.studentId)?.name||"Student"}</td><td>{task.title}<small className="id-cell-detail">{task.deadlineHistory?.length||0} deadline changes · {task.updates?.length||0} updates</small></td><td>{task.deadline}</td><td>{task.status}</td><td>{task.progress}%</td><td>{task.files?.[0]?.name||"—"}</td></tr>)}</tbody></table></div>}</section>
      <section className="panel id-panel id-wide" id="activity"><div className="id-section-head"><div><span className="id-kicker">[ ACTIVITY ]</span><h2>Notifications</h2></div><button className="id-export" onClick={markAll}>Mark all read</button></div>{notifications.length===0?<p className="id-muted">No notifications right now.</p>:<div className="id-notice-list">{notifications.map(n=><button key={n.id} className={`id-notice ${n.read?"read":""}`} onClick={()=>markNotification(n)}><i className={`id-notice-dot ${n.kind}`}/><span><b>{n.title}</b><small>{n.body}</small></span><time>{ago(n.createdAt)}</time></button>)}</div>}</section>
    </div>
    {confirm&&<div className="id-backdrop" onMouseDown={(e)=>e.target===e.currentTarget&&setConfirm(null)}><section ref={confirmRef} className="id-modal" role="dialog" aria-modal="true" aria-labelledby="id-confirm-title"><button className="id-close" aria-label="Close" onClick={()=>setConfirm(null)}><FiX/></button><span className="id-kicker">[ CONFIRM ACTION ]</span><h2 id="id-confirm-title">Block {confirm.student.name}?</h2><p>They will lose access to their student account.</p><div className="id-modal-actions"><button className="quiet" onClick={()=>setConfirm(null)}>Cancel</button><button className="block" onClick={()=>changeStatus(confirm.student,confirm.status)}>Block student</button></div></section></div>}
    {selected&&<div className="id-backdrop" onMouseDown={(e)=>e.target===e.currentTarget&&setSelected(null)}><aside ref={drawerRef} className="id-drawer" role="dialog" aria-modal="true" aria-labelledby="id-drawer-title"><button className="id-close" aria-label="Close student details" onClick={()=>setSelected(null)}><FiX/></button><span className="id-kicker">[ STUDENT DETAILS ]</span><h2 id="id-drawer-title">{selected.name}</h2><p>{selected.email} · {selected.domain}</p><span className={`id-badge ${selected.status}`}>{selected.status}</span><h3>Tasks and deadline history</h3>{selected.tasks.length?selected.tasks.map(task=><article className="id-detail-card" key={task.id}><b>{task.title}</b><p>Due {task.deadline} · {task.status} · {task.progress}%</p>{task.deadlineHistory?.map((h,i)=><small key={i}>Deadline: {h.oldDate} → {h.newDate} ({ago(h.timestamp)})</small>)}{task.updates?.map(u=><small key={u.id}>Update {u.date}: {u.work} · {u.hours}h · {u.progress}%</small>)}</article>):<p className="id-muted">No tasks yet.</p>}<h3>Daily update log</h3>{selected.updates.length?selected.updates.map(u=><p className="id-detail-line" key={u.id}>{u.date}: {u.work}</p>):<p className="id-muted">No daily updates.</p>}<h3>Leave requests</h3>{selected.leaves.length?selected.leaves.map(l=><article className="id-detail-card" key={l.id}><b>{l.from} to {l.to}</b><p>{l.reason}</p></article>):<p className="id-muted">No leave requests.</p>}</aside></div>}
  </main></DashboardLayout>;
}
