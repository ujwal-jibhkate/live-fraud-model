import type { Outcome } from "@/lib/types";
import { OUTCOME_META } from "@/lib/domain";

/** Small colored pill showing TP / FP / FN / TN. Color-coded but always labeled. */
export function OutcomeBadge({
  outcome,
  size = "sm",
}: {
  outcome: Outcome;
  size?: "sm" | "md";
}) {
  const meta = OUTCOME_META[outcome];
  return (
    <span
      title={`${meta.label}: ${meta.blurb}`}
      className={`inline-flex items-center gap-1 rounded-md font-semibold uppercase tracking-wide ${
        size === "sm" ? "px-1.5 py-0.5 text-[10px]" : "px-2 py-1 text-xs"
      }`}
      style={{
        color: meta.colorVar,
        backgroundColor: `color-mix(in srgb, ${meta.colorVar} 14%, transparent)`,
        border: `1px solid color-mix(in srgb, ${meta.colorVar} 32%, transparent)`,
      }}
    >
      {meta.abbr}
    </span>
  );
}
