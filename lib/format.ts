/** Small, dependency-free formatting helpers used across the UI. */

const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 2,
});

export function formatUSD(n: number): string {
  return usd.format(n);
}

/** Format a probability [0,1] as a percentage string, e.g. 0.2157 -> "21.6%". */
export function formatPct(p: number, digits = 1): string {
  return `${(p * 100).toFixed(digits)}%`;
}

/** Round a possibly-noisy float (float32 precision) for display. */
export function formatNumber(n: number, digits = 2): string {
  // Show integers cleanly, otherwise fix to `digits` and trim trailing zeros.
  if (Number.isInteger(n)) return n.toLocaleString("en-US");
  const rounded = Number(n.toFixed(digits));
  return rounded.toLocaleString("en-US", { maximumFractionDigits: digits });
}

/**
 * Format an arbitrary display / feature value (number | string | null) for the
 * UI. `null` renders as an explicit "missing" marker so absence is visible.
 */
export function formatValue(v: string | number | null | undefined): string {
  if (v === null || v === undefined) return "N/A";
  if (typeof v === "number") return formatNumber(v);
  return v;
}

/** Turn "dt_prev_txn" seconds into a human duration, e.g. 929652 -> "10.8 days". */
export function formatDuration(seconds: number): string {
  if (seconds < 60) return `${Math.round(seconds)}s`;
  if (seconds < 3600) return `${(seconds / 60).toFixed(1)} min`;
  if (seconds < 86400) return `${(seconds / 3600).toFixed(1)} hr`;
  return `${(seconds / 86400).toFixed(1)} days`;
}
