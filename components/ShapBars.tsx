import type { TopFactor } from "@/lib/types";
import { riskColor } from "@/lib/domain";
import { formatValue } from "@/lib/format";

/**
 * Diverging SHAP bar chart (log-odds), brutalist styling: thick hard-edged bars
 * from a heavy center rule. Numbers live in fixed side columns so they never
 * overflow the frame. The signed value is always shown, so the chart reads fine
 * without relying on color; green = lowers risk, red = raises risk.
 */
export function ShapBars({ factors }: { factors: TopFactor[] }) {
  const maxAbs = Math.max(...factors.map((f) => Math.abs(f.contribution)), 1e-6);

  return (
    <div className="flex flex-col">
      {factors.map((f, i) => {
        const pct = (Math.abs(f.contribution) / maxAbs) * 92;
        const raises = f.direction === "raises";
        const color = riskColor(f.direction);
        const signed = `${f.contribution > 0 ? "+" : ""}${f.contribution.toFixed(3)}`;
        return (
          <div
            key={f.feature}
            className={`grid grid-cols-[minmax(0,8rem)_3.25rem_1fr_3.25rem] items-center gap-2 py-2 ${
              i > 0 ? "border-t border-border-app" : ""
            }`}
          >
            <div className="min-w-0 text-right">
              <div className="truncate font-mono text-xs font-bold text-text" title={f.feature}>
                {f.feature}
              </div>
              <div className="truncate font-mono text-[11px] text-text-muted" title={String(f.value)}>
                {formatValue(f.value)}
              </div>
            </div>

            {/* left number: "lowers" factors only */}
            <span
              className="text-right font-mono text-[11px] font-bold tabular-nums"
              style={{ color: raises ? undefined : color }}
            >
              {raises ? "" : signed}
            </span>

            {/* diverging bar track with a heavy center rule */}
            <div className="relative h-5">
              <div className="absolute left-1/2 top-0 h-full w-[2px] -translate-x-1/2 bg-border-strong" />
              <div
                className="absolute top-1/2 h-4 -translate-y-1/2"
                style={{
                  backgroundColor: color,
                  width: `${pct / 2}%`,
                  left: raises ? "50%" : undefined,
                  right: raises ? undefined : "50%",
                }}
              />
            </div>

            {/* right number: "raises" factors only */}
            <span
              className="text-left font-mono text-[11px] font-bold tabular-nums"
              style={{ color: raises ? color : undefined }}
            >
              {raises ? signed : ""}
            </span>
          </div>
        );
      })}

      {/* legend: direction in words, not just color */}
      <div className="mt-2 flex items-center justify-center gap-5 border-t-2 border-border-strong pt-2 overline">
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5" style={{ background: "var(--risk-down)" }} />
          ← lowers risk
        </span>
        <span className="flex items-center gap-1.5">
          raises risk →
          <span className="inline-block h-2.5 w-2.5" style={{ background: "var(--risk-up)" }} />
        </span>
      </div>
    </div>
  );
}
