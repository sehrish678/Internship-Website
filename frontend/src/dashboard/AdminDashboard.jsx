
import { useMemo, useState } from "react";
import {
  FiHome,
  FiUsers,
  FiBarChart2,
  FiClock,
  FiUserCheck,
  FiHelpCircle,
} from "react-icons/fi";

import DashboardLayout from "./DashboardLayout";
import {
  Card,
  StatCard,
  ActivityList,
  LineChart,
  BarChart,
} from "./widgets";
import { adminData as d } from "../data/mock";

const links = [
  { id: "overview", label: "Overview", icon: FiHome },
  { id: "analytics", label: "Analytics", icon: FiBarChart2 },
  { id: "users", label: "Users", icon: FiUsers },
  { id: "activity", label: "System activity", icon: FiClock },
];

export default function AdminDashboard() {
  const [users, setUsers] = useState(() =>
    Array.isArray(d.users) ? d.users.map((user) => ({ ...user })) : []
  );
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [notice, setNotice] = useState("");

  const toggle = (email) => {
    const target = users.find((user) => user.email === email);

    if (!target) return;

    const nextActive = !target.active;

    setUsers((currentUsers) =>
      currentUsers.map((user) =>
        user.email === email
          ? { ...user, active: nextActive }
          : user
      )
    );

    setNotice(
      `${target.name}'s demo account is now ${
        nextActive ? "active" : "inactive"
      }.`
    );
  };

  const count = (role) =>
    users.filter((user) => user.role === role).length;

  const filteredUsers = useMemo(() => {
    const query = search.trim().toLowerCase();

    return users.filter((user) => {
      const matchesSearch =
        !query ||
        user.name?.toLowerCase().includes(query) ||
        user.email?.toLowerCase().includes(query);

      const matchesRole =
        roleFilter === "all" || user.role === roleFilter;

      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "active" && user.active) ||
        (statusFilter === "inactive" && !user.active);

      return matchesSearch && matchesRole && matchesStatus;
    });
  }, [users, search, roleFilter, statusFilter]);

  const stats = [
    {
      icon: FiUsers,
      label: "Students",
      value: count("student"),
      color: "#7c3aed",
    },
    {
      icon: FiUserCheck,
      label: "Instructors",
      value: count("instructor"),
      color: "#22c55e",
    },
    {
      icon: FiUsers,
      label: "Active accounts",
      value: users.filter((user) => user.active).length,
      color: "#10b981",
    },
    {
      icon: FiHelpCircle,
      label: "Questions today",
      value: 126,
      color: "#f59e0b",
    },
  ];

  return (
    <DashboardLayout
      links={links}
      title="Admin panel"
      subtitle="Manage users and monitor platform activity."
    >
      <section id="overview" className="dw-stats" aria-label="Platform overview">
        {stats.map((stat) => (
          <StatCard key={stat.label} {...stat} />
        ))}
      </section>

      {notice && (
        <div className="dw-notice" role="status" aria-live="polite">
          {notice}
          <button
            type="button"
            onClick={() => setNotice("")}
            aria-label="Dismiss notification"
          >
            Dismiss
          </button>
        </div>
      )}

      <section id="analytics" className="dw-grid" aria-label="Platform analytics">
        <Card
          title="Platform activity this week"
          className="span2"
        >
          <LineChart
            labels={d.labels}
            series={d.series}
          />
        </Card>

        <Card title="New signups">
          <BarChart
            data={d.signups}
            color="#8b5cf6"
          />
        </Card>

        <Card
          id="users"
          title="User management"
          className="span3"
        >
          <div className="dw-user-filters">
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search by name or email..."
              aria-label="Search users"
            />

            <select
              value={roleFilter}
              onChange={(event) => setRoleFilter(event.target.value)}
              aria-label="Filter by role"
            >
              <option value="all">All roles</option>
              <option value="student">Students</option>
              <option value="instructor">Instructors</option>
              <option value="manager">Managers</option>
              <option value="admin">Admins</option>
            </select>

            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              aria-label="Filter by account status"
            >
              <option value="all">All accounts</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>

          <div className="dw-table-wrap">
            <table className="dw-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Account status</th>
                  <th>Access</th>
                </tr>
              </thead>

              <tbody>
                {filteredUsers.length === 0 ? (
                  <tr>
                    <td colSpan={5}>
                      No users match your search or filters.
                    </td>
                  </tr>
                ) : (
                  filteredUsers.map((user) => (
                    <tr key={user.email}>
                      <td>{user.name}</td>
                      <td>{user.email}</td>

                      <td>
                        <span className={`dw-badge ${user.role}`}>
                          {user.role}
                        </span>
                      </td>

                      <td>
                        <span
                          className={`dw-badge ${
                            user.active ? "active" : "inactive"
                          }`}
                        >
                          {user.active ? "Active" : "Inactive"}
                        </span>
                      </td>

                      <td>
                        <button
                          type="button"
                          className={`dw-switch ${
                            user.active ? "on" : ""
                          }`}
                          onClick={() => toggle(user.email)}
                          aria-pressed={Boolean(user.active)}
                          aria-label={`${
                            user.active ? "Deactivate" : "Activate"
                          } ${user.name}`}
                          title={
                            user.active
                              ? "Deactivate account"
                              : "Activate account"
                          }
                        />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <p className="dw-user-count">
            Showing {filteredUsers.length} of {users.length} users
          </p>
        </Card>

        <Card
          id="activity"
          title="System activity"
          className="span3"
        >
          <ActivityList items={d.activity ?? []} />
        </Card>
      </section>
    </DashboardLayout>
  );
}
