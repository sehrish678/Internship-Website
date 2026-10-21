import { useState } from "react";
import { FiHome, FiUsers, FiBarChart2, FiClock, FiUserCheck, FiHelpCircle } from "react-icons/fi";
import DashboardLayout from "./DashboardLayout";
import { Card, StatCard, ActivityList, LineChart, BarChart } from "./widgets";
import { adminData as d } from "../data/mock";

const links = [
  { id: "overview", label: "Overview", icon: FiHome },
  { id: "analytics", label: "Analytics", icon: FiBarChart2 },
  { id: "users", label: "Users", icon: FiUsers },
  { id: "activity", label: "System activity", icon: FiClock },
];

export default function AdminDashboard() {
  const [users, setUsers] = useState(d.users);
  const toggle = (email) =>
    setUsers((list) => list.map((u) => (u.email === email ? { ...u, active: !u.active } : u)));

  const count = (role) => users.filter((u) => u.role === role).length;
  const stats = [
    { icon: FiUsers, label: "Students", value: count("student"), color: "#4f46e5" },
    { icon: FiUserCheck, label: "Instructors", value: count("instructor"), color: "#06b6d4" },
    { icon: FiUsers, label: "Active accounts", value: users.filter((u) => u.active).length, color: "#10b981" },
    { icon: FiHelpCircle, label: "Questions today", value: 126, color: "#f59e0b" }, // demo number
  ];

  return (
    <DashboardLayout links={links} title="Admin panel" subtitle="Manage users and watch platform activity.">
      <div id="overview" className="dw-stats">
        {stats.map((s) => <StatCard key={s.label} {...s} />)}
      </div>

      <div id="analytics" className="dw-grid">
        <Card title="Platform activity this week" className="span2"><LineChart labels={d.labels} series={d.series} /></Card>
        <Card title="New signups"><BarChart data={d.signups} color="#8b5cf6" /></Card>

        <Card id="users" title="Users" className="span3">
          <div className="dw-table-wrap">
            <table className="dw-table">
              <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Active</th></tr></thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.email}>
                    <td>{u.name}</td>
                    <td>{u.email}</td>
                    <td><span className={`dw-badge ${u.role}`}>{u.role}</span></td>
                    <td>
                      <button className={`dw-switch ${u.active ? "on" : ""}`} onClick={() => toggle(u.email)}
                        aria-pressed={u.active} aria-label={`Toggle ${u.name}`} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card id="activity" title="System activity" className="span3"><ActivityList items={d.activity} /></Card>
      </div>
    </DashboardLayout>
  );
}