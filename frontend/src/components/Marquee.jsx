import { pills } from "../content";
import "./Strip.css";

export default function Marquee() {
  return (
    <div className="marquee" aria-label="Benefits">
      <ul className="marquee-track">
        {pills.map((p) => <li key={p}>{p}</li>)}
      </ul>
    </div>
  );
}
