import { FiHome, FiBarChart2, FiAward, FiClock } from "react-icons/fi";
import DashboardLayout from "./DashboardLayout";
import { Card, StatCard, ProgressBars, GoalRing, Leaderboard, ActivityList, BarChart } from "./widgets";
import { studentData as d } from "../data/mock";

const links = [
  { id: "overview", label: "Overview", icon: FiHome },
  { id: "progress", label: "Progress", icon: FiBarChart2 },
  { id: "leaderboard", label: "Leaderboard", icon: FiAward },
  { id: "activity", label: "Activity", icon: FiClock },
];

export default function StudentDashboard() {
  return (
    <DashboardLayout links={links} title="My dashboard" subtitle="Here's how your learning is going.">
      <div id="overview" className="dw-stats">
        {d.stats.map((s) => <StatCard key={s.label} {...s} />)}
      </div>

      <div id="progress" className="dw-grid">
        <Card title="Subject progress" className="span2"><ProgressBars items={d.bars} /></Card>
        <Card title="Daily goal"><GoalRing {...d.goal} /></Card>
        <Card title="Questions this week" className="span3"><BarChart data={d.weekly} /></Card>
        <Card id="leaderboard" title="Leaderboard" right={<small>This week</small>}><Leaderboard rows={d.board} /></Card>
        <Card id="activity" title="Recent activity" className="span2"><ActivityList items={d.activity} /></Card>
      </div>
    </DashboardLayout>
  );
}