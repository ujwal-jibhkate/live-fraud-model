import type { Outcome } from "@/lib/types";
import { OUTCOME_META } from "@/lib/domain";

/** Hard-edged, monospace outcome stamp (TP / FP / FN / TN). Color-coded + labeled. */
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
      className={`inline-flex items-center font-mono font-bold uppercase tracking-wider ${
        size === "sm" ? "border px-1 py-0.5 text-[10px]" : "border-2 px-2 py-0.5 text-xs"
      }`}
      style={{ color: meta.colorVar, borderColor: meta.colorVar }}
    >
      {meta.abbr}
    </span>
  );
}
