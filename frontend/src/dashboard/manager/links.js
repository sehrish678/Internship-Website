import { FiHome, FiBarChart2, FiUserCheck, FiUsers, FiSettings, FiMessageSquare, FiBookOpen } from "react-icons/fi";

// "to" makes each item a real page (a route), not a scroll anchor
export const managerLinks = [
  { id: "overview", to: "/manager", label: "Overview", icon: FiHome },
  { id: "reports", to: "/manager/reports", label: "Reports", icon: FiBarChart2 },
  { id: "applications", to: "/manager/applications", label: "Instructor applications", icon: FiUserCheck },
  { id: "instructors", to: "/manager/instructors", label: "Instructors", icon: FiBookOpen },
  { id: "students", to: "/manager/students", label: "Students", icon: FiUsers },
  { id: "settings", to: "/manager/settings", label: "Settings", icon: FiSettings },
  { id: "messages", to: "/manager/messages", label: "Messages", icon: FiMessageSquare },
];
