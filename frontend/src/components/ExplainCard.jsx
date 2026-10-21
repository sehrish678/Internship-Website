import "./ExplainCard.css";

const steps = [
  { n: 1, text: "Subtract 6 from both sides", math: "2x = 8" },
  { n: 2, text: "Divide both sides by 2", math: "x = 4" },
];

export default function ExplainCard() {
  return (
    <div className="xc" aria-hidden="true">
      <span className="xc-chip xc-chip-1">Maths</span>
      <span className="xc-chip xc-chip-2">Physics</span>
      <span className="xc-chip xc-chip-3">Chemistry</span>

      <div className="xc-card">
        <div className="xc-top"><i /><i /><i /><span>Ask anything</span></div>

        <div className="xc-q">
          <small>Question</small>
          <p>Solve for x: 2x + 6 = 14</p>
        </div>

        {/* Each step fades in later than the one before (animation-delay) */}
        <ol className="xc-steps">
          {steps.map((s, i) => (
            <li key={s.n} style={{ animationDelay: `${0.8 + i * 0.9}s` }}>
              <b>{s.n}</b>
              <div><span>{s.text}</span><code>{s.math}</code></div>
            </li>
          ))}
        </ol>

        <div className="xc-answer" style={{ animationDelay: "2.8s" }}>✓ x = 4</div>
      </div>
    </div>
  );
}