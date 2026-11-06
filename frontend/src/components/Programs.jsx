import { FiCalendar, FiArrowRight, FiCpu, FiEye, FiZap } from "react-icons/fi";
import "./Programs.css";

const workshopEvents = [
  {
    badge: "Upcoming",
    badgeType: "purple",
    title: "AI for Everyone",
    date: "Nov 15, 2026",
    linkText: "Register",
    theme: "purple",
    cardBg: "linear-gradient(135deg, #FAF5FF 0%, #F3E8FF 100%)",
    badgeBg: "#EDE9FE",
    badgeColor: "#7C3AED",
    linkColor: "#7C3AED",
    borderColor: "rgba(168, 85, 247, 0.25)",
    icon: FiZap,
  },
  {
    badge: "Workshop",
    badgeType: "green",
    title: "Building AI Agents",
    date: "Dec 05, 2026",
    linkText: "Register",
    theme: "green",
    cardBg: "linear-gradient(135deg, #F0FDF4 0%, #DCFCE7 100%)",
    badgeBg: "#DCFCE7",
    badgeColor: "#15803D",
    linkColor: "#15803D",
    borderColor: "rgba(34, 197, 94, 0.25)",
    icon: FiCpu,
  },
  {
    badge: "Workshop",
    badgeType: "blue",
    title: "Computer Vision with Python",
    date: "Dec 20, 2026",
    linkText: "Register",
    theme: "blue",
    cardBg: "linear-gradient(135deg, #EFF6FF 0%, #DBEAFE 100%)",
    badgeBg: "#DBEAFE",
    badgeColor: "#1D4ED8",
    linkColor: "#1D4ED8",
    borderColor: "rgba(59, 130, 246, 0.25)",
    icon: FiEye,
  },
];

export default function Programs() {
  return (
    <section className="workshops-section" id="programs">
      {/* Ambient background glows */}
      <div className="workshops-glow-purple" aria-hidden="true" />
      <div className="workshops-glow-green" aria-hidden="true" />

      <div className="container workshops-container">
        {/* Left Column: Heading & Info */}
        <div className="workshops-copy reveal">
          <div className="workshops-badge">
            <span className="workshops-badge-dot" />
            <span>Events</span>
          </div>

          <h2 className="workshops-title">
            Workshops &amp;<br />
            <span className="hl-workshops-purple">Learning Opportunities</span>
          </h2>

          <p className="workshops-sub">
            Learn. Build. Grow — with our hands-on workshops and research sessions.
          </p>

          <a href="#about" className="btn btn-view-events">
            View All Events <FiArrowRight className="btn-events-arrow" />
          </a>
        </div>

        {/* Right Column: 3 Event Cards */}
        <div className="workshops-cards-grid">
          {workshopEvents.map((event, i) => {
            const Icon = event.icon;
            return (
              <div
                key={event.title}
                className="workshop-event-card reveal"
                style={{
                  "--d": `${i * 0.12}s`,
                  background: event.cardBg,
                  borderColor: event.borderColor,
                }}
              >
                <div className="event-card-top">
                  <span
                    className="event-badge"
                    style={{ background: event.badgeBg, color: event.badgeColor }}
                  >
                    {event.badge}
                  </span>

                  {/* Visual theme icon / graphic */}
                  <div
                    className="event-graphic-box"
                    style={{ background: event.badgeBg, color: event.badgeColor }}
                  >
                    <Icon />
                  </div>
                </div>

                <div className="event-card-body">
                  <h3 className="event-card-title">{event.title}</h3>
                  <div className="event-card-date">
                    <FiCalendar className="event-cal-icon" />
                    <span>{event.date}</span>
                  </div>
                </div>

                <div className="event-card-footer">
                  <a
                    href="#contact"
                    className="event-register-link"
                    style={{ color: event.linkColor }}
                  >
                    {event.linkText} <FiArrowRight className="event-link-arrow" />
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
