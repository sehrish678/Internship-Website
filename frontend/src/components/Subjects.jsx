import { useEffect, useRef, useState } from "react";
import { subjects } from "../content";
import TiltedCard, { TiltedCardLayer } from "./TiltedCard";
import useReducedMotion from "../hooks/useReducedMotion";
import "./Subjects.css";

const domains = [
  { name: "Machine Learning", color: "#ff9c45", x: 50, y: 13 },
  { name: "Computer Vision", color: "#4b9fff", x: 83, y: 31 },
  { name: "Natural Language Processing", color: "#b68aff", x: 84, y: 72 },
  { name: "Robotics", color: "#48d8c2", x: 57, y: 91 },
  { name: "Data Science", color: "#ff777d", x: 18, y: 72 },
  { name: "Intelligent Systems", color: "#ffc05c", x: 20, y: 32 },
];

export function ResearchMap() {
  const brainRef = useRef(null);
  const [modelState, setModelState] = useState("loading");
  const reduced = useReducedMotion();
  useEffect(() => {
    const brain = brainRef.current;
    if (!brain) return undefined;
    const timer = window.setTimeout(() => setModelState((state) => state === "loading" ? "unavailable" : state), 15000);
    const onLoad = () => { window.clearTimeout(timer); setModelState("ready"); };
    const onError = () => { window.clearTimeout(timer); setModelState("unavailable"); };
    brain.addEventListener("load", onLoad);
    brain.addEventListener("error", onError);
    return () => {
      brain.removeEventListener("load", onLoad);
      brain.removeEventListener("error", onError);
      window.clearTimeout(timer);
    };
  }, []);
  return (
    <div className="research-map" aria-label="Research areas connected to a central neural intelligence core">
      <svg className="map-lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        {domains.map((domain, index) => <g key={domain.name} style={{ "--pulse-delay": `${index * 0.45}s`, "--node-color": domain.color }}>
          <path className="map-path" d={`M50 52 Q${(50 + domain.x) / 2 + (index % 2 ? 8 : -8)} ${(52 + domain.y) / 2} ${domain.x} ${domain.y}`} />
          <circle className="map-pulse" r="0.75"><animateMotion dur={`${3.5 + index * 0.22}s`} repeatCount="indefinite" begin={`${index * 0.45}s`} path={`M50 52 Q${(50 + domain.x) / 2 + (index % 2 ? 8 : -8)} ${(52 + domain.y) / 2} ${domain.x} ${domain.y}`} /></circle>
        </g>)}
      </svg>
      <div className="brain-core">
        <span className="brain-aura" />
        <model-viewer
          ref={brainRef}
          className="brain-model"
          src="https://www.innerscene.com/api/library/brain-10d8f88f/download"
          alt="Three-dimensional human brain with folded cerebral hemispheres"
          camera-orbit="28deg 72deg 112%"
          field-of-view="30deg"
          auto-rotate={!reduced ? true : undefined}
          rotation-per-second="1deg"
          interaction-prompt="none"
          disable-zoom
          shadow-intensity="0.8"
          exposure="1.15"
          environment-image="neutral"
          aria-hidden="false"
        />
        {modelState !== "ready" && <span className={`brain-model-status ${modelState}`} role="status">{modelState === "loading" ? "Loading 3D brain model" : "3D brain model unavailable"}</span>}
      </div>
      {domains.map((domain, index) => (
        <a key={domain.name} className={`map-node map-node-${index}`} href="#subjects-cards" style={{ "--node-color": domain.color, "--node-x": `${domain.x}%`, "--node-y": `${domain.y}%`, "--pulse-delay": `${index * 0.45}s` }} aria-label={`Explore ${domain.name}`}>
          <span className="map-node-dot" />{domain.name}
        </a>
      ))}
    </div>
  );
}

// TiltedCard needs an image, so each card gets a white-to-pale-blue gradient with a soft glow, made as an SVG
// TiltedCard needs an image, so each card gets a dark gradient with a coloured tint in the corner and a thin coloured border
const cardBg = () =>
  `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns='http://www.w3.org/2000/svg' width='640' height='400'>
       <defs>
         <linearGradient id='g' x1='0' y1='0' x2='1' y2='1'>
           <stop offset='0' stop-color='#15151d'/><stop offset='1' stop-color='#15151d'/>
         </linearGradient>
       </defs>
       <rect width='640' height='400' fill='url(#g)'/>
       <rect x='1' y='1' width='638' height='398' rx='15' fill='none' stroke='#ffffff' stroke-opacity='0.08' stroke-width='2'/>
     </svg>`
  )}`;

// One contrast colour per card, in the same order as the items in content.js:
const glows = ["#ff6a00", "#a78bfa", "#ff6a00", "#a78bfa", "#ff6a00", "#a78bfa", "#ff6a00"];

export default function Subjects() {
  const reduced = useReducedMotion();
  const [showAllLabs, setShowAllLabs] = useState(false);

  return (
    <section className="section subjects atmo atmo-ember flip" id="subjects">
      <div className="container">
        <div className="section-head reveal">
          <span className="eyebrow">{subjects.eyebrow}</span>
          <h2>{subjects.title} <span className="sub-accent">{subjects.gradient}</span></h2>
          <p>{subjects.sub}</p>
        </div>

        <div className="tiles" id="subjects-cards">
          {(showAllLabs ? subjects.items : subjects.items.slice(0, 3)).map(({ name, icon: Icon, text }, i) => (
            <div key={name} className={`tile reveal ${i < 3 || showAllLabs ? "in" : ""}`} style={{ "--d": `${i * 0.08}s`, "--glow": glows[i % glows.length] }}>
              <TiltedCard
                imageSrc={cardBg(glows[i % glows.length])}
                altText=""
                containerHeight="290px"
                containerWidth="100%"
                imageHeight="290px"
                imageWidth="100%"
                rotateAmplitude={0}
                scaleOnHover={1}
                glare={0}
                shadow={0}
              >
                <TiltedCardLayer depth={45}>
                  <span className="tc-ic"><Icon /></span>
                </TiltedCardLayer>
                <TiltedCardLayer depth={35}>
                  <div className="tc-body">
                    <h3 className="tc-name">{name}</h3>
                    <p className="tc-text">{text}</p>
                  </div>
                </TiltedCardLayer>
                <TiltedCardLayer depth={20}>
                  <div className="tc-foot">
                    <span className="tc-more">Lab focus</span>
                  </div>
                </TiltedCardLayer>
              </TiltedCard>
            </div>
          ))}
        </div>
        {subjects.items.length > 3 && (
          <div className="subjects-more-wrap">
            <button className="subjects-more" type="button" onClick={() => setShowAllLabs((shown) => !shown)} aria-expanded={showAllLabs}>
              {showAllLabs ? "Show less" : "See more labs"}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
