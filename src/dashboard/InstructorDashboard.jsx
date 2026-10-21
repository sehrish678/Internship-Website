import { FiHome, FiUsers, FiBarChart2, FiClock } from "react-icons/fi";
import DashboardLayout from "./DashboardLayout";
import { Card, StatCard, ProgressBars, ActivityList, LineChart } from "./widgets";
import { instructorData as d } from "../data/mock";

const links = [
  { id: "overview", label: "Overview", icon: FiHome },
  { id: "analytics", label: "Class analytics", icon: FiBarChart2 },
  { id: "students", label: "Students", icon: FiUsers },
  { id: "activity", label: "Activity", icon: FiClock },
];

// Turns a mastery % into a label + badge colour
const status = (m) => (m >= 70 ? ["On track", "ok"] : m >= 55 ? ["Watch", "warn"] : ["Needs help", "bad"]);

export default function InstructorDashboard() {
  return (
    <DashboardLayout links={links} title="Class overview" subtitle="Track how your students are doing.">
      <div id="overview" className="dw-stats">
        {d.stats.map((s) => <StatCard key={s.label} {...s} />)}
      </div>

      <div id="analytics" className="dw-grid">
        <Card title="Class activity this week" className="span2"><LineChart labels={d.labels} series={d.series} /></Card>
        <Card title="Mastery by subject"><ProgressBars items={d.subjects} /></Card>

        <Card id="students" title="Students" className="span3">
          <div className="dw-table-wrap">
            <table className="dw-table">
              <thead><tr><th>Name</th><th>Grade</th><th>Mastery</th><th>Last active</th><th>Status</th></tr></thead>
              <tbody>
                {d.students.map((s) => {
                  const [label, cls] = status(s.mastery);
                  return (
                    <tr key={s.name}>
                      <td>{s.name}</td>
                      <td>{s.grade}</td>
                      <td><span className="dw-mini"><i style={{ width: `${s.mastery}%` }} /></span>{s.mastery}%</td>
                      <td>{s.last}</td>
                      <td><span className={`dw-badge ${cls}`}>{label}</span></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>

        <Card id="activity" title="Student activity" className="span3"><ActivityList items={d.activity} /></Card>
      </div>
    </DashboardLayout>
  );
}