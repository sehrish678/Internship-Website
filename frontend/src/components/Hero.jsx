import { FiArrowRight } from "react-icons/fi";
import HeroBackground from "./HeroBackground";
import { hero } from "../content";
import "./Hero.css";
import visionImg from "../assets/VISION ARTIFICIAL.jfif";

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
            <a href="#programs" className="btn btn-primary">Explore the programs <FiArrowRight /></a>
            <a href="#about" className="btn btn-glass">Read our approach <FiArrowRight /></a>
          </div>
          <p className="hero-note"><span /> Researching today. Shaping tomorrow.</p>
        </div>
        <div className="hero-visual"><ProgramsMap /></div>

        <div className="hero-visual">
          <div className="hero-vision-portal">
            <div className="hero-vision-frame">
              <img
                src={visionImg}
                alt="NCAI Artificial Vision & Neural Systems"
                className="hero-vision-img"
              />
              <div className="hero-vision-overlay" />
              <div className="hero-vision-tag">
                <span className="vision-tag-pulse" />
                <span>NCAI VISION &amp; NEURAL SYSTEMS</span>
              </div>
            </div>
            <div className="hero-vision-corner corner-tr" />
            <div className="hero-vision-corner corner-bl" />
          </div>
        </div>
      </div>
    </section>
  );
}
