import directorPhoto from "../assets/director.jpg";
import { director } from "../content";
import "./Director.css";

export default function Director() {
  return (
    <section className="director" id="director">
      <div className="container">
        <div className="dm-layout reveal">
          <div className="dm-photo-wrap">
            <div className="dm-photo-shadow" aria-hidden="true" />
            <div className="dm-photo">
            <img src={directorPhoto} alt={`${director.name}, ${director.role}`} />
            </div>
          </div>

          <div className="dm-body">
            <div className="dm-title-band">
              <span className="dm-eyebrow">DIRECTOR'S VISION</span>
            </div>
            <p className="dm-sub">
              {director.paragraphs?.[0] || "A connected programme across leading institutions to advance practical artificial intelligence, research, and applied robotics."}
            </p>

            <div className="dm-byline">
              <strong>By {director.name}</strong>
              <span>{director.role}</span>
            </div>

            <blockquote className="dm-quote">
              {director.quote || "Researching today to shape tomorrow’s autonomous intelligence."}
            </blockquote>
          </div>
        </div>
      </div>
    </section>
  );
}
