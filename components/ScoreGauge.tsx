import { formatPct } from "@/lib/format";

/**
 * Semicircular gauge for P(fraud). A tick marks the decision threshold; the arc
 * fill and readout turn red once the score crosses it (BLOCK territory).
 */
export function ScoreGauge({
  score,
  threshold,
  size = 200,
}: {
  score: number;
  threshold: number;
  size?: number;
}) {
  const stroke = size * 0.09;
  const r = (size - stroke) / 2;
  const cx = size / 2;
  const cy = size / 2;
  // Semicircle: 180° sweep from left (180°) to right (0°).
  const semi = Math.PI * r; // arc length of a 180° arc

  // Map a fraction [0,1] to a point on the top semicircle.
  const pointAt = (frac: number) => {
    const angle = Math.PI - frac * Math.PI; // 180°→0°
    return { x: cx + r * Math.cos(angle), y: cy - r * Math.sin(angle) };
  };

  const clamped = Math.max(0, Math.min(1, score));
  const isBlock = score >= threshold;
  const fillColor = isBlock ? "var(--block)" : "var(--allow)";

  const tick = pointAt(threshold);
  const tickInner = {
    x: cx + (r - stroke / 2 - 3) * Math.cos(Math.PI - threshold * Math.PI),
    y: cy - (r - stroke / 2 - 3) * Math.sin(Math.PI - threshold * Math.PI),
  };
  const tickOuter = {
    x: cx + (r + stroke / 2 + 3) * Math.cos(Math.PI - threshold * Math.PI),
    y: cy - (r + stroke / 2 + 3) * Math.sin(Math.PI - threshold * Math.PI),
  };

  return (
    <div className="flex flex-col items-center">
      <svg width={size} height={size / 2 + stroke} viewBox={`0 0 ${size} ${size / 2 + stroke}`}>
        {/* Track */}
        <path
          d={`M ${stroke / 2} ${cy} A ${r} ${r} 0 0 1 ${size - stroke / 2} ${cy}`}
          fill="none"
          stroke="var(--border)"
          strokeWidth={stroke}
          strokeLinecap="round"
        />
        {/* Fill up to the score */}
        <path
          d={`M ${stroke / 2} ${cy} A ${r} ${r} 0 0 1 ${size - stroke / 2} ${cy}`}
          fill="none"
          stroke={fillColor}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={semi}
          strokeDashoffset={semi * (1 - clamped)}
          style={{ transition: "stroke-dashoffset 0.5s ease, stroke 0.3s ease" }}
        />
        {/* Threshold tick */}
        <line
          x1={tickInner.x}
          y1={tickInner.y}
          x2={tickOuter.x}
          y2={tickOuter.y}
          stroke="var(--text)"
          strokeWidth={2}
        />
        <text
          x={tick.x}
          y={tick.y - stroke - 2}
          textAnchor="middle"
          className="fill-text-faint"
          style={{ fontSize: size * 0.055 }}
        >
          {formatPct(threshold, 0)}
        </text>
      </svg>
      <div className="-mt-1 flex flex-col items-center">
        <span
          className="font-mono text-3xl font-bold tabular-nums"
          style={{ color: fillColor }}
        >
          {formatPct(score)}
        </span>
        <span className="text-xs text-text-muted">P(fraud)</span>
      </div>
    </div>
  );
}
