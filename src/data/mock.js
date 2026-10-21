import { FiZap, FiHelpCircle, FiCheckCircle, FiTrendingUp, FiUsers, FiActivity, FiAlertCircle } from "react-icons/fi";

// ALL DEMO DATA. Replace with real data from your backend later.
const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export const studentData = {
  stats: [
    { icon: FiZap, label: "Day streak", value: "5", color: "#f59e0b" },
    { icon: FiHelpCircle, label: "Questions asked", value: "42", color: "#4f46e5" },
    { icon: FiCheckCircle, label: "Quizzes done", value: "9", color: "#10b981" },
    { icon: FiTrendingUp, label: "Avg. mastery", value: "72%", color: "#06b6d4" },
  ],
  bars: [
    { name: "Maths", v: 88, color: "#14b8a6" },
    { name: "Science", v: 72, color: "#10b981" },
    { name: "Technology", v: 65, color: "#3b82f6" },
    { name: "Engineering", v: 54, color: "#f97316" },
    { name: "Arts", v: 79, color: "#a855f7" },
  ],
  goal: { done: 4, total: 5 },
  weekly: days.map((label, i) => ({ label, value: [6, 9, 4, 11, 8, 3, 7][i] })),
  board: [{ n: "Ali Murtaza", s: 940 }, { n: "Sana Khalid", s: 905 }, { n: "Hamza Raza", s: 870 }],
  activity: [
    { text: "Finished a trigonometry quiz", time: "2h ago" },
    { text: "Asked a physics question", time: "5h ago" },
    { text: "Reached a 5-day streak", time: "Today" },
    { text: "Viewed a chemistry past paper", time: "Yesterday" },
  ],
};

export const instructorData = {
  stats: [
    { icon: FiUsers, label: "Students", value: "24", color: "#4f46e5" },
    { icon: FiTrendingUp, label: "Class mastery", value: "68%", color: "#06b6d4" },
    { icon: FiActivity, label: "Active today", value: "17", color: "#10b981" },
    { icon: FiAlertCircle, label: "Need attention", value: "3", color: "#f43f5e" },
  ],
  subjects: [
    { name: "Maths", v: 74, color: "#14b8a6" },
    { name: "Science", v: 69, color: "#10b981" },
    { name: "Technology", v: 66, color: "#3b82f6" },
    { name: "Engineering", v: 58, color: "#f97316" },
    { name: "Arts", v: 71, color: "#a855f7" },
  ],
  labels: days,
  series: [
    { name: "Questions asked", color: "#4f46e5", points: [32, 41, 28, 55, 47, 22, 35] },
    { name: "Quizzes completed", color: "#06b6d4", points: [10, 14, 9, 19, 16, 7, 12] },
  ],
  students: [
    { name: "Ali Murtaza", grade: "12th", mastery: 88, last: "Today" },
    { name: "Sana Khalid", grade: "11th", mastery: 81, last: "Today" },
    { name: "Hamza Raza", grade: "12th", mastery: 70, last: "Yesterday" },
    { name: "Zara Noor", grade: "10th", mastery: 63, last: "2 days ago" },
    { name: "Bilal Ahmed", grade: "11th", mastery: 52, last: "4 days ago" },
    { name: "Mehak Iqbal", grade: "9th", mastery: 47, last: "6 days ago" },
  ],
  activity: [
    { who: "Sana Khalid", text: "completed an algebra quiz", time: "1h ago" },
    { who: "Ali Murtaza", text: "asked a physics question", time: "2h ago" },
    { who: "Hamza Raza", text: "viewed a chemistry past paper", time: "5h ago" },
    { who: "Zara Noor", text: "reached a 3-day streak", time: "Yesterday" },
  ],
};

export const adminData = {
  labels: days,
  series: [
    { name: "Questions asked", color: "#4f46e5", points: [80, 96, 71, 120, 104, 58, 90] },
    { name: "Quizzes completed", color: "#06b6d4", points: [30, 42, 28, 55, 47, 20, 36] },
  ],
  signups: days.map((label, i) => ({ label, value: [4, 7, 5, 9, 12, 6, 8][i] })),
  users: [
    { name: "Ali Murtaza", email: "student@demo.com", role: "student", active: true },
    { name: "Sana Khalid", email: "sana@demo.com", role: "student", active: true },
    { name: "Bilal Ahmed", email: "bilal@demo.com", role: "student", active: false },
    { name: "Sara Khan", email: "instructor@demo.com", role: "instructor", active: true },
    { name: "Omar Farooq", email: "omar@demo.com", role: "instructor", active: true },
    { name: "Admin User", email: "admin@demo.com", role: "admin", active: true },
  ],
  activity: [
    { who: "Hamza Raza", text: "created an account", time: "20m ago" },
    { who: "Sara Khan", text: "added a student to Grade 11", time: "1h ago" },
    { who: "Bilal Ahmed", text: "was disabled by Admin", time: "3h ago" },
    { who: "System", text: "daily backup completed", time: "Today" },
  ],
};