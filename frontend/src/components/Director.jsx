import { Link } from "react-router-dom";
import { FiArrowRight } from "react-icons/fi";
import directorPhoto from "../assets/director.jpg"; // keep your exact file name
import { director } from "../content";
import "./Director.css";

export default function Director() {
  return (
    <section className="director atmo atmo-violet flip" id="director">
      <div className="container">
        <div className="dm-card reveal">
          <div className="dm-photo">
            <img src={directorPhoto} alt={`${director.name}, ${director.role}`} />
            <div className="dm-tag">
              <small>{director.tagLabel}</small>
              <strong>{director.tagText}</strong>
            </div>
          </div>

          <div className="dm-body">
            <span className="dm-kicker">[ {director.eyebrow} ]</span>
            <h2>
              <span className="dm-lead">{director.lead}</span>
              <em>{director.bold}</em>
            </h2>
            <p className="dm-sub">{director.paragraphs[0]}</p>

            {/* the big quote mark is drawn by CSS, so no quote marks here */}
            <blockquote className="dm-quote">{director.quote}</blockquote>

            <div className="dm-foot">
              <div className="dm-who">
                <strong>{director.name}</strong>
                <span>{director.role}</span>
              </div>
              <p className="dm-bio">{director.paragraphs[1]}</p>
            </div>

            {/* {director.cta && (
              <Link to="/login" className="btn btn-primary dm-cta">
                {director.cta} <FiArrowRight />
              </Link>
            )} */}
          </div>
        </div>
      </div>
    </section>
  );
}
