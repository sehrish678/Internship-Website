const COLORS = {
  active: "#34d399",
  enrolled: "#34d399",
  pending: "#ffb020",
  rejected: "#ff8a1f",
  blocked: "#ff4d6d",
};

const initials = (name = "") =>
  name.split(" ").filter(Boolean).map((word) => word[0]).join("").slice(0, 2).toUpperCase();

export function PeopleStrip({ items }) {
  const shown = items.slice(0, 7);
  const extra = items.length - shown.length;
  return (
    <div className="kv kv-dots" role="img" aria-label={`${items.length} instructors: ${items.map((p) => `${p.name} ${p.status}`).join(", ")}`}>
      {shown.map((person, index) => (
        <span
          key={`${person.name}-${index}`}
          className="kv-dot"
          style={{ "--c": COLORS[person.status] || "#aaa5b2", "--i": index }}
          title={`${person.name} · ${person.status}`}
        >
          {initials(person.name)}
        </span>
      ))}
      {extra > 0 && <span className="kv-more">+{extra}</span>}
    </div>
  );
}

export function MiniDonut({ parts }) {
  const total = parts.reduce((sum, part) => sum + part.value, 0);
  const radius = 26;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;
  return (
    <div className="kv kv-donut">
      <svg viewBox="0 0 72 72" role="img" aria-label={`${total} students: ${parts.map((p) => `${p.value} ${p.key}`).join(", ")}`}>
        <circle cx="36" cy="36" r={radius} className="kv-track" />
        {total > 0 && parts.filter((part) => part.value > 0).map((part) => {
          const length = (part.value / total) * circumference;
          const element = (
            <circle
              key={part.key}
              cx="36"
              cy="36"
              r={radius}
              fill="none"
              stroke={part.color}
              strokeWidth="9"
              strokeDasharray={`${Math.max(length - 2, 0.5)} ${circumference}`}
              strokeDashoffset={-offset}
              transform="rotate(-90 36 36)"
              className="kv-seg"
            >
              <title>{`${part.key}: ${part.value}`}</title>
            </circle>
          );
          offset += length;
          return element;
        })}
      </svg>
      <ul>{parts.map((part) => <li key={part.key}><i style={{ background: part.color }} />{part.value}</li>)}</ul>
    </div>
  );
}

export function StackedBar({ parts, emptyText = "No applications yet" }) {
  const total = parts.reduce((sum, part) => sum + part.value, 0);
  if (!total) {
    return <div className="kv kv-empty"><span className="kv-ghost" />{emptyText}</div>;
  }
  return (
    <div className="kv kv-stack">
      <div className="kv-bar" role="img" aria-label={parts.map((p) => `${p.value} ${p.key}`).join(", ")}>
        {parts.filter((part) => part.value > 0).map((part) => (
          <i key={part.key} style={{ flexGrow: part.value, background: part.color }} title={`${part.key}: ${part.value}`} />
        ))}
      </div>
      <ul>{parts.map((part) => <li key={part.key}><i style={{ background: part.color }} />{part.value} {part.key}</li>)}</ul>
    </div>
  );
}

export function HalfGauge({ value, max, label = "" }) {
  const percentage = max > 0 ? Math.min(1, value / max) : 0;
  return (
    <div className="kv kv-gauge">
      <svg viewBox="0 0 100 58" role="img" aria-label={`${Math.round(percentage * 100)} percent ${label}`}>
        <path d="M10 50 A40 40 0 0 1 90 50" className="kv-track" pathLength="1" />
        <path
          d="M10 50 A40 40 0 0 1 90 50"
          fill="none"
          stroke="#ff4d6d"
          strokeWidth="9"
          strokeLinecap="round"
          pathLength="1"
          strokeDasharray={`${percentage} 1`}
          className="kv-arc"
        >
          <title>{`${value} of ${max}`}</title>
        </path>
      </svg>
      <b>{Math.round(percentage * 100)}%</b>
      <small>{label}</small>
    </div>
  );
}
