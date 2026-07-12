import type { TopFactor } from "@/lib/types";
import { riskColor } from "@/lib/domain";
import { formatValue } from "@/lib/format";

/**
 * Diverging horizontal bar chart of SHAP contributions (log-odds).
 *
 * Layout is a 4-column grid per row:
 *   [ feature label | left number | bar track | right number ]
 * Bars grow LEFT for factors that lower risk (green) and RIGHT for factors that
 * raise risk (red), from a shared center line. Crucially, the signed numbers live
 * in their OWN fixed-width side columns (not absolutely positioned over the bar),
 * so they can never overflow the card no matter how large a bar gets. The signed
 * value is always shown, so the chart reads fine without relying on color.
 */
export function ShapBars({ factors }: { factors: TopFactor[] }) {
  // Scale bars to the largest absolute contribution. Cap at 92% of the half-track
  // so the biggest bar still leaves a small gap before its number column.
  const maxAbs = Math.max(...factors.map((f) => Math.abs(f.contribution)), 1e-6);

  return (
    <div className="flex flex-col gap-2.5">
      {factors.map((f) => {
        const pct = (Math.abs(f.contribution) / maxAbs) * 92; // % of the half-track
        const raises = f.direction === "raises";
        const color = riskColor(f.direction);
        const signed = `${f.contribution > 0 ? "+" : ""}${f.contribution.toFixed(3)}`;
        return (
          <div
            key={f.feature}
            className="grid grid-cols-[minmax(0,8rem)_3.5rem_1fr_3.5rem] items-center gap-2"
          >
            {/* Feature name + value */}
            <div className="min-w-0 text-right">
              <div className="truncate font-mono text-xs font-medium text-text" title={f.feature}>
                {f.feature}
              </div>
              <div className="truncate text-[11px] text-text-faint" title={String(f.value)}>
                {formatValue(f.value)}
              </div>
            </div>

            {/* Left number column: only "lowers" factors (green, negative). */}
            <span
              className="text-right font-mono text-[11px] font-semibold tabular-nums"
              style={{ color: raises ? undefined : color }}
            >
              {raises ? "" : signed}
            </span>

            {/* Diverging bar track */}
            <div className="relative h-4">
              {/* center line */}
              <div className="absolute left-1/2 top-0 h-full w-px -translate-x-1/2 bg-border-strong" />
              <div
                className="absolute top-1/2 h-3.5 -translate-y-1/2 rounded-[3px]"
                style={{
                  backgroundColor: color,
                  width: `${pct / 2}%`,
                  // raises: extend right from center; lowers: extend left.
                  left: raises ? "50%" : undefined,
                  right: raises ? undefined : "50%",
                }}
              />
            </div>

            {/* Right number column: only "raises" factors (red, positive). */}
            <span
              className="text-left font-mono text-[11px] font-semibold tabular-nums"
              style={{ color: raises ? color : undefined }}
            >
              {raises ? signed : ""}
            </span>
          </div>
        );
      })}

      {/* Legend: direction stated in words, not just color. */}
      <div className="mt-1 flex items-center justify-center gap-4 text-[11px] text-text-muted">
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: "var(--risk-down)" }} />
          ← lowers fraud risk
        </span>
        <span className="flex items-center gap-1.5">
          raises fraud risk →
          <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: "var(--risk-up)" }} />
        </span>
      </div>
    </div>
  );
}
