/**
 * Domain helpers: labels, colors and small derivations for the fraud model's
 * outcomes and features. Centralizing these keeps the UI consistent and makes
 * the risk-color convention a one-line change.
 */
import type { Outcome, FeatureVector } from "./types";

/** Human labels + abbreviations for the four confusion-matrix outcomes. */
export const OUTCOME_META: Record<
  Outcome,
  { abbr: string; label: string; blurb: string; colorVar: string }
> = {
  true_positive: {
    abbr: "TP",
    label: "True Positive",
    blurb: "Fraud correctly blocked.",
    colorVar: "var(--tp)",
  },
  true_negative: {
    abbr: "TN",
    label: "True Negative",
    blurb: "Legitimate transaction correctly allowed.",
    colorVar: "var(--tn)",
  },
  false_positive: {
    abbr: "FP",
    label: "False Positive",
    blurb: "Legit transaction blocked, $25 of customer friction.",
    colorVar: "var(--fp)",
  },
  false_negative: {
    abbr: "FN",
    label: "False Negative",
    blurb: "Fraud allowed through; we eat the full amount.",
    colorVar: "var(--fn)",
  },
};

/**
 * Risk-color convention (see README): a factor that RAISES fraud risk reads as
 * danger (red), one that LOWERS it reads as safe (green). Color is never the
 * only signal; direction is always also shown as text/arrows.
 */
export function riskColor(direction: "raises" | "lowers"): string {
  return direction === "raises" ? "var(--risk-up)" : "var(--risk-down)";
}

/**
 * Count missing features in a 438-vector. `null` = missing numeric,
 * `-1` = missing/unseen categorical sentinel. Returns both plus the total.
 */
export function missingStats(featureVector: FeatureVector): {
  nullCount: number;
  sentinelCount: number;
  missing: number;
  total: number;
  pct: number;
} {
  let nullCount = 0;
  let sentinelCount = 0;
  for (const v of featureVector) {
    if (v === null) nullCount++;
    else if (v === -1) sentinelCount++;
  }
  const missing = nullCount + sentinelCount;
  const total = featureVector.length;
  return { nullCount, sentinelCount, missing, total, pct: missing / total };
}

/** Cost-type label for the decision node. */
export const COST_LABEL: Record<string, string> = {
  fraud_loss: "Fraud loss",
  friction: "Customer friction",
  none: "No cost",
};
