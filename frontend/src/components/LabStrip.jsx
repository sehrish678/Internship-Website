import { subjects } from "../content";
import "./LabStrip.css";

// Uses the research domains already described on the site without adding new lab claims.
export default function LabStrip() {
  return (
    <section className="labstrip atmo atmo-ember" aria-label="Research domains">
      <div className="container"><ul className="ls-grid">
        {subjects.items.map(({ name, icon: Icon }) => <li key={name} className="ls-item"><a href="#subjects-cards"><span className="ls-ic"><Icon aria-hidden="true" /></span><strong>{name}</strong></a></li>)}
      </ul></div>
    </section>
  );
}
