import { useMemo, useState } from "react";
import useInView from "../../hooks/useInView";
import "./domain-bar-chart.css";

/* Muted blue / amber / rose. Reads as "status", not as a kids' palette. */
export const STATUS_SERIES = [
  { key: "enrolled", label: "Enrolled", color: "#2f6fed" },
  { key: "rejected", label: "Rejected", color: "#e0a23a" },
  { key: "blocked", label: "Blocked", color: "#d1435b" },
];

/* Whole-number ticks only, so the axis never shows 4, 3, 1, 0 again. */
function niceScale(max) {
  const target = Math.max(max, 1);
  const rough = target / 4;
  const pow = 10 ** Math.floor(Math.log10(rough));
  const frac = rough / pow;
  const step = Math.max(1, (frac <= 1 ? 1 : frac <= 2 ? 2 : frac <= 5 ? 5 : 10) * pow);
  const top = Math.ceil(target / step) * step;
  const ticks = [];
  for (let v = 0; v <= top; v += step) ticks.push(v);
  return { top, ticks };
}

/**
 * data:     [{ domain: "AI Agents", enrolled: 2, rejected: 1, blocked: 0 }, ...]
 * series:   [{ key, label, color }]
 * labelKey: which field holds the row name
 */
export default function DomainBarChart({
  data = [],
  series = STATUS_SERIES,
  labelKey = "domain",
  emptyText = "No records for this period.",
}) {
  const [active, setActive] = useState(null);
  const [ref, seen] = useInView(0.12);

  const rows = useMemo(
    () =>
      data.map((d) => {
        const values = series.map((s) => ({ ...s, value: d[s.key] || 0 }));
        return { name: d[labelKey], values, total: values.reduce((n, v) => n + v.value, 0) };
      }),
    [data, series, labelKey]
  );

  const sums = series.map((s) => ({ ...s, sum: data.reduce((n, d) => n + (d[s.key] || 0), 0) }));
  const { top, ticks } = niceScale(Math.max(0, ...rows.map((r) => r.total)));
  const isEmpty = rows.every((r) => r.total === 0);

  return (
    <div className="vc" ref={ref}>
      <ul className="vc-legend" aria-label="Chart legend">
        {sums.map((s) => (
          <li key={s.key}>
            <i style={{ background: s.color }} />
            {s.label}
            <b>{s.sum}</b>
          </li>
        ))}
      </ul>

      {isEmpty ? (
        <p className="vc-empty">{emptyText}</p>
      ) : (
        <div className={`vc-plot ${seen ? "is-visible" : ""}`}>
          <div className="vc-grid" aria-hidden="true">
            {ticks.map((t) => (
              <span key={t} className={`vc-tick ${t === 0 ? "base" : ""}`} style={{ left: `${(t / top) * 100}%` }}>
                <b>{t}</b>
              </span>
            ))}
          </div>

          <div className="vc-rows" role="list">
            {rows.map((row, i) => (
              <div
                key={row.name}
                role="listitem"
                tabIndex={0}
                className={`vc-row ${active === i ? "active" : ""} ${active !== null && active !== i ? "dim" : ""}`}
                aria-label={`${row.name}: ${row.values.map((v) => `${v.label.toLowerCase()} ${v.value}`).join(", ")}`}
                onPointerEnter={() => setActive(i)}
                onPointerLeave={() => setActive(null)}
                onFocus={() => setActive(i)}
                onBlur={() => setActive(null)}
              >
                <span className="vc-label">{row.name}</span>

                <div className="vc-track" style={{ "--r": row.total / top }}>
                  <div
                    className="vc-bars"
                    style={{ width: `${(row.total / top) * 100}%`, transitionDelay: `${i * 70}ms` }}
                  >
                    {row.values
                      .filter((v) => v.value > 0)
                      .map((v) => (
                        <span key={v.key} className="vc-seg" style={{ flex: v.value, background: v.color }} />
                      ))}
                  </div>

                  {active === i && row.total > 0 && (
                    <div className={`vc-tip ${row.total / top > 0.65 ? "flip" : ""}`}>
                      <strong>{row.name}</strong>
                      {row.values.map((v) => (
                        <p key={v.key}>
                          <i style={{ background: v.color }} />
                          {v.label}
                          <b>{v.value}</b>
                        </p>
                      ))}
                    </div>
                  )}
                </div>

                <span className={`vc-total ${row.total ? "" : "zero"}`}>{row.total || "—"}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
