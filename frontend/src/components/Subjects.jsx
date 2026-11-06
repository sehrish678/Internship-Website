import { FiCpu, FiEye, FiDatabase, FiTerminal, FiArrowRight } from "react-icons/fi";
import "./Subjects.css";

const researchCards = [
  {
    title: "Machine Learning",
    description: "Building smarter models for real-world use.",
    icon: FiCpu,
    theme: "blue",
    iconColor: "#60A5FA",
    iconBg: "rgba(59, 130, 246, 0.18)",
    iconBorder: "rgba(59, 130, 246, 0.4)",
    gradient: "linear-gradient(150deg, rgba(14, 28, 55, 0.9) 0%, rgba(6, 12, 28, 0.95) 100%)",
    borderColor: "rgba(59, 130, 246, 0.3)",
    glowColor: "rgba(59, 130, 246, 0.35)",
  },
  {
    title: "Computer Vision",
    description: "Understanding the visual world with AI.",
    icon: FiEye,
    theme: "purple",
    iconColor: "#C084FC",
    iconBg: "rgba(168, 85, 247, 0.18)",
    iconBorder: "rgba(168, 85, 247, 0.4)",
    gradient: "linear-gradient(150deg, rgba(38, 16, 56, 0.9) 0%, rgba(14, 8, 26, 0.95) 100%)",
    borderColor: "rgba(168, 85, 247, 0.3)",
    glowColor: "rgba(168, 85, 247, 0.35)",
  },
  {
    title: "Data Science",
    description: "Turning data into intelligence.",
    icon: FiDatabase,
    theme: "green",
    iconColor: "#4ADE80",
    iconBg: "rgba(34, 197, 94, 0.18)",
    iconBorder: "rgba(34, 197, 94, 0.4)",
    gradient: "linear-gradient(150deg, rgba(14, 40, 24, 0.9) 0%, rgba(6, 18, 12, 0.95) 100%)",
    borderColor: "rgba(34, 197, 94, 0.3)",
    glowColor: "rgba(34, 197, 94, 0.35)",
  },
  {
    title: "LLM & Agents",
    description: "Exploring the next era of AI agents.",
    icon: FiTerminal,
    theme: "indigo",
    iconColor: "#818CF8",
    iconBg: "rgba(99, 102, 241, 0.18)",
    iconBorder: "rgba(99, 102, 241, 0.4)",
    gradient: "linear-gradient(150deg, rgba(18, 22, 54, 0.9) 0%, rgba(8, 10, 26, 0.95) 100%)",
    borderColor: "rgba(99, 102, 241, 0.3)",
    glowColor: "rgba(99, 102, 241, 0.35)",
  },
];

export default function Subjects() {
  return (
    <section className="research-section" id="subjects">
      {/* Ambient background glows */}
      <div className="research-glow-purple" aria-hidden="true" />
      <div className="research-glow-green" aria-hidden="true" />

      <div className="container research-container">
        {/* Header with pill badge, title, subtitle and explore button */}
        <div className="research-header reveal">
          <div className="research-header-copy">
            <div className="research-badge">
              <span className="research-badge-dot" />
              <span>Our Research</span>
            </div>
            <h2 className="research-title">
              Research &amp; <span className="hl-research-green">Innovation</span>
            </h2>
            <p className="research-sub">
              From deep learning to intelligent systems, our work spans across key areas of AI.
            </p>
          </div>

          <a href="#about" className="btn btn-explore-research">
            Explore All Research <FiArrowRight className="btn-explore-arrow" />
          </a>
        </div>

        {/* 4 Cards in a horizontal row */}
        <div className="research-grid">
          {researchCards.map((card, i) => {
            const Icon = card.icon;
            return (
              <div
                key={card.title}
                className="research-card reveal"
                style={{
                  "--d": `${i * 0.1}s`,
                  background: card.gradient,
                  borderColor: card.borderColor,
                  "--card-glow": card.glowColor,
                }}
              >
                <div
                  className="research-card-icon"
                  style={{
                    color: card.iconColor,
                    background: card.iconBg,
                    border: `1px solid ${card.iconBorder}`,
                  }}
                >
                  <Icon />
                </div>

                <div className="research-card-body">
                  <h3 className="research-card-title">{card.title}</h3>
                  <p className="research-card-desc">{card.description}</p>
                </div>

                <div className="research-card-action">
                  <span className="research-circle-arrow">
                    <FiArrowRight />
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Sweeping organic wave divider dipping into the light Workshops section */}
      <div className="research-wave-divider" aria-hidden="true">
        <svg
          viewBox="0 0 1440 180"
          preserveAspectRatio="none"
          className="research-wave-svg"
        >
          <path
            d="M0,80 C320,160 560,20 860,110 C1140,180 1340,60 1440,75 L1440,180 L0,180 Z"
            fill="#F8FAFC"
          />
        </svg>
      </div>
    </section>
  );
}
