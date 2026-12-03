import { useEffect } from "react";
import { Outlet, useLocation } from "react-router-dom";
import DashboardLayout from "../DashboardLayout";
import { ManagerProvider, useManager } from "./ManagerData";
import { managerLinks } from "./links";
import "./manager.css";
import "./manager-pages.css";
import "./manager-theme.css";

const META = {
  "/manager": ["Manager overview", "Students, applications and instructor activity at a glance."],
  "/manager/reports": ["Reports", "Monthly status, instructor performance and missed deadlines."],
  "/manager/applications": ["Instructor applications", "Approve or reject instructors who want to join."],
  "/manager/instructors": ["Instructors", "Browse instructor profiles and assigned students."],
  "/manager/students": ["Students", "Every student across all active domains."],
  "/manager/settings": ["Settings", "Your profile and how this dashboard behaves."],
  "/manager/messages": ["Messages", "Chat with active instructors across the organization."],
};

function Shell() {
  const { pathname } = useLocation();
  const { message, prefs } = useManager();
  const pagePath = pathname.replace(/\/$/, "");
  const [title, subtitle] = pagePath.startsWith("/manager/students/")
    ? ["Student profile", "Review student details, activity, and assigned work."]
    : META[pagePath] || META["/manager"];

  // Every new tab opens at the top of its page
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);

  return (
    <DashboardLayout links={managerLinks} title={title} subtitle={subtitle}>
      <main className={`md-page ${prefs.compact ? "compact" : ""}`}>
        <div aria-live="polite">{message && <div className="md-toast">{message}</div>}</div>
        <Outlet />
      </main>
    </DashboardLayout>
  );
}

export default function ManagerLayout() {
  return (
    <ManagerProvider>
      <Shell />
    </ManagerProvider>
  );
}
