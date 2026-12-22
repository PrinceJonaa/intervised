import { useState } from "react";

export type ChartDatum = {
  label: string;
  value: number;
  displayValue?: string;
  color?: string;
};

export function BarBreakdownChart({
  title,
  subtitle,
  data,
  unavailableReason,
  onSelect,
}: {
  title: string;
  subtitle?: string;
  data: ChartDatum[];
  unavailableReason?: string;
  onSelect?: (label: string) => void;
}) {
  const [asTable, setAsTable] = useState(false);
  const max = Math.max(1, ...data.map((d) => Math.max(0, d.value)));
  const total = data.reduce((sum, d) => sum + Math.max(0, d.value), 0);

  return (
    <figure className="adm-card" style={{ margin: 0 }}>
      <div className="adm-card-head">
        <div>
          <h3>{title}</h3>
          {subtitle && <p className="adm-card-sub">{subtitle}</p>}
        </div>
        {!unavailableReason && data.length > 0 && (
          <button
            type="button"
            className="adm-btn"
            aria-pressed={asTable}
            onClick={() => setAsTable((v) => !v)}
          >
            {asTable ? "View chart" : "View as table"}
          </button>
        )}
      </div>

      {unavailableReason ? (
        <p className="adm-card-sub">{unavailableReason}</p>
      ) : data.length === 0 ? (
        <p className="adm-card-sub">No records in this range yet.</p>
      ) : asTable ? (
        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead>
              <tr>
                <th>Category</th>
                <th>Value</th>
                <th>Share</th>
              </tr>
            </thead>
            <tbody>
              {data.map((d) => (
                <tr key={d.label}>
                  <td>{d.label}</td>
                  <td>{d.displayValue ?? d.value}</td>
                  <td>
                    {total > 0
                      ? Math.round((Math.max(0, d.value) / total) * 100) + "%"
                      : "0%"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="adm-bar-list" role="list" aria-label={title}>
          {data.map((d) => {
            const pct = Math.max(0, Math.min(100, (Math.max(0, d.value) / max) * 100));
            const content = (
              <>
                <div className="adm-bar-meta">
                  <span>{d.label}</span>
                  <strong>{d.displayValue ?? d.value}</strong>
                </div>
                <div className="adm-bar-track" aria-hidden="true">
                  <div
                    className="adm-bar-fill"
                    style={{
                      width: pct + "%",
                      ...(d.color ? { background: d.color } : {}),
                    }}
                  />
                </div>
              </>
            );
            return onSelect ? (
              <button
                key={d.label}
                type="button"
                role="listitem"
                className="adm-bar-row"
                style={{
                  background: "none",
                  border: 0,
                  padding: 0,
                  color: "inherit",
                  font: "inherit",
                  textAlign: "left",
                  cursor: "pointer",
                }}
                onClick={() => onSelect(d.label)}
              >
                {content}
              </button>
            ) : (
              <div key={d.label} role="listitem" className="adm-bar-row">
                {content}
              </div>
            );
          })}
        </div>
      )}
    </figure>
  );
}

export function TrendSparkline({
  title,
  subtitle,
  points,
}: {
  title: string;
  subtitle?: string;
  points: { label: string; value: number }[];
}) {
  const [asTable, setAsTable] = useState(false);
  const w = 320;
  const h = 84;
  const pad = 8;
  const max = Math.max(1, ...points.map((p) => p.value));
  const step = points.length > 1 ? (w - pad * 2) / (points.length - 1) : 0;
  const coords = points.map((p, i) => ({
    ...p,
    x: pad + i * step,
    y: h - pad - (Math.max(0, p.value) / max) * (h - pad * 2),
  }));
  const linePath = coords
    .map((c, i) => `${i === 0 ? "M" : "L"}${c.x.toFixed(1)},${c.y.toFixed(1)}`)
    .join(" ");
  const areaPath =
    coords.length > 0
      ? `${linePath} L${coords[coords.length - 1].x.toFixed(1)},${h - pad} L${coords[0].x.toFixed(1)},${h - pad} Z`
      : "";

  return (
    <figure className="adm-card" style={{ margin: 0 }}>
      <div className="adm-card-head">
        <div>
          <h3>{title}</h3>
          {subtitle && <p className="adm-card-sub">{subtitle}</p>}
        </div>
        {points.length > 0 && (
          <button
            type="button"
            className="adm-btn"
            aria-pressed={asTable}
            onClick={() => setAsTable((v) => !v)}
          >
            {asTable ? "View chart" : "View as table"}
          </button>
        )}
      </div>

      {points.length === 0 ? (
        <p className="adm-card-sub">No activity recorded in this window.</p>
      ) : asTable ? (
        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead>
              <tr>
                <th>Period</th>
                <th>Count</th>
              </tr>
            </thead>
            <tbody>
              {points.map((p) => (
                <tr key={p.label}>
                  <td>{p.label}</td>
                  <td>{p.value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <>
          <svg
            viewBox={`0 0 ${w} ${h}`}
            role="img"
            aria-label={`${title}: ${points.map((p) => `${p.label} ${p.value}`).join(", ")}`}
            style={{ width: "100%", height: "auto", display: "block" }}
          >
            <line x1={pad} y1={h - pad} x2={w - pad} y2={h - pad} stroke="#ffffff22" strokeWidth="1" />
            {areaPath && <path d={areaPath} fill="#f4c95d24" />}
            {linePath && <path d={linePath} fill="none" stroke="#f4c95d" strokeWidth="2" />}
            {coords.map((c) => (
              <circle key={c.label} cx={c.x} cy={c.y} r="3" fill="#faf6ed">
                <title>{`${c.label}: ${c.value}`}</title>
              </circle>
            ))}
          </svg>
          <div className="adm-bar-meta" style={{ color: "#9db0c3", fontSize: "0.74rem" }}>
            <span>{points[0]?.label}</span>
            <span>{points[points.length - 1]?.label}</span>
          </div>
        </>
      )}
    </figure>
  );
}
