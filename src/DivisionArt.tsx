import type { Division } from "./model";

// The same marks appear in the discipline index and on the destination.
export function DivisionArt({ division }: { division: Division }) {
  const layers = Array.from({ length: 12 }, (_, i) => i);
  return (
    <svg
      viewBox="0 0 120 60"
      fill="none"
      stroke="currentColor"
      className="division-art"
      aria-hidden="true"
      focusable="false"
    >
      {division === "Audio" &&
        layers.map((i) => (
          <path
            key={i}
            d={`M2 30 C24 30 23 ${-29 + 5 * i} 51 30 S82 ${-2 + 3 * i} 118 30`}
          />
        ))}
      {division === "Visuals" &&
        layers.map((i) => (
          <ellipse
            key={i}
            cx="60"
            cy="30"
            rx="38"
            ry="11"
            transform={`rotate(${(i - 6) * 7} 60 30)`}
          />
        ))}
      {division === "Web" &&
        layers.map((i) => (
          <path key={i} d={`M${4 + i * 5} 48l22 -39h${32 - i * 2}l-22 39Z`} />
        ))}
      {division === "Systems" &&
        [0, 1, 2, 3, 4].map((i) => (
          <g key={i} transform={`translate(0 ${i * 5})`}>
            <path d="M2 20H26L42 4H65L95 34H118 M2 20H26L40 34H65L95 4H118" />
            <circle cx="26" cy="20" r="1.5" fill="currentColor" />
          </g>
        ))}
    </svg>
  );
}
