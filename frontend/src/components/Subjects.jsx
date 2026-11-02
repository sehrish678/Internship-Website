import { useEffect, useRef, useState } from "react";
import visionImg from "../assets/VISION ARTIFICIAL.jfif";
import networkImg from "../assets/network.jfif";
import { subjects } from "../content";
import TiltedCard, { TiltedCardLayer } from "./TiltedCard";
import useReducedMotion from "../hooks/useReducedMotion";
import "./Subjects.css";

const cardBg = () =>
  `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns='http://www.w3.org/2000/svg' width='640' height='400'>
       <defs>
         <linearGradient id='g' x1='0' y1='0' x2='1' y2='1'>
           <stop offset='0' stop-color='#090e18'/><stop offset='1' stop-color='#04060a'/>
         </linearGradient>
       </defs>
       <rect width='640' height='400' fill='url(#g)'/>
       <rect x='1' y='1' width='638' height='398' rx='18' fill='none' stroke='#5aa2fa' stroke-opacity='0.22' stroke-width='2'/>
     </svg>`
  )}`;

const glows = ["#5aa2fa", "#0147a3", "#5aa2fa", "#0147a3", "#5aa2fa", "#0147a3", "#5aa2fa"];

export default function Subjects() {
  const reduced = useReducedMotion();
  const [showAllLabs, setShowAllLabs] = useState(false);

  return (
    <section className="section subjects atmo atmo-blue flip" id="subjects">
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
                imageSrc={cardBg()}
                altText=""
                containerHeight="300px"
                containerWidth="100%"
                imageHeight="300px"
                imageWidth="100%"
                rotateAmplitude={0}
                scaleOnHover={1}
                glare={0}
                shadow={0}
              >
                <TiltedCardLayer depth={45}>
                  <div className="tc-header">
                    <span className="tc-ic"><Icon /></span>
               
                 
                  </div>
                </TiltedCardLayer>
                <TiltedCardLayer depth={35}>
                  <div className="tc-content">
                    <h3 className="tc-name">{name}</h3>
                    <p className="tc-text">{text}</p>
                  </div>
                </TiltedCardLayer>
                <TiltedCardLayer depth={20}>
                  <div className="tc-foot">
                    <span className="tc-more">Lab focus →</span>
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
