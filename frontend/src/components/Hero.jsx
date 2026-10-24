import { FiArrowRight } from "react-icons/fi";
import ResearchMap from "./ResearchMap";
import HeroBackground from "./HeroBackground";
import { hero } from "../content";
import "./Hero.css";

export default function Hero() {
  return (
    <section className="hero" id="home">
      <HeroBackground density={2} />
      <div className="container hero-layout">
        <div className="hero-copy">
          <h1>
            {hero.titleStart} <span className="h-soft">{hero.titleSoft}</span> {hero.titleMid}{" "}
            <em>{hero.titleGradient}</em>
          </h1>
          <p className="hero-text">{hero.text}</p>
          <div className="hero-actions">
<a href="#programs" className="btn btn-primary">Explore the programs <FiArrowRight /></a>            <a href="#about" className="btn btn-glass">Read our approach <FiArrowRight /></a>
          </div>
          <p className="hero-note"><span /> Researching today. Shaping tomorrow.</p>
        </div>

<<<<<<< Updated upstream

        <div className="hero-visual"><ProgramsMap /></div>
=======
>>>>>>> Stashed changes
        <div className="hero-visual"><ResearchMap /></div>
      </div>
    </section>
  );
}
