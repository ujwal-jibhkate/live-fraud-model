"use client";

import type { DemoTransaction } from "@/lib/types";
import type { InferenceStatus } from "@/lib/useInference";
import { OutcomeBadge } from "./OutcomeBadge";
import { formatPct, formatUSD } from "@/lib/format";
import { COST_LABEL } from "@/lib/domain";

/**
 * The hero verdict block: an oversized P(fraud) numeral with a thick horizontal
 * risk meter (threshold marked), the BLOCK/ALLOW stamp, the dollar cost, and the
 * live inference latency. Oversized type + hard rules carry the Swiss identity;
 * the meter replaces a radial gauge, which reads too generic-dashboard here.
 */
export function ScoreBlock({
  txn,
  threshold,
  liveScore,
  latencyMs,
  status,
  whatIf,
  amount,
}: {
  txn: DemoTransaction;
  threshold: number;
  liveScore: number;
  latencyMs: number | null;
  status: InferenceStatus;
  whatIf: boolean;
  /** Effective amount (reflects the what-if slider when active). */
  amount: number;
}) {
  const isBlock = liveScore >= threshold;
  const decisionColor = isBlock ? "var(--block)" : "var(--allow)";
  const running = status === "scoring" || status === "loading-model";

  return (
    <section className="frame shadow-[var(--hard-shadow)]">
      {/* top strip: which transaction + live latency */}
      <div className="flex items-center justify-between border-b-2 border-border-strong px-4 py-2">
        <span className="overline">
          P(fraud) · txn #{txn.id}
          {whatIf && <span className="text-risk-up"> · what-if</span>}
        </span>
        <span className="flex items-center gap-2 overline">
          <span
            className={`inline-block h-2 w-2 ${running ? "animate-pulse" : ""}`}
            style={{ background: "var(--allow)" }}
          />
          live
          <span className="text-text">
            {running ? "scoring…" : latencyMs != null ? `${latencyMs.toFixed(1)} ms` : "…"}
          </span>
        </span>
      </div>

      {/* oversized numeral + decision stamp */}
      <div className="grid items-center gap-4 px-4 py-5 sm:grid-cols-[1fr_auto]">
        <div
          className="display-num leading-[0.85]"
          style={{ color: decisionColor, fontSize: "clamp(3.5rem, 12vw, 8.5rem)" }}
        >
          {formatPct(liveScore)}
        </div>
        <div className="flex flex-col items-start gap-2 sm:items-end">
          <span
            className="border-2 px-3 py-1 text-2xl font-black uppercase tracking-tight"
            style={{ color: decisionColor, borderColor: decisionColor }}
          >
            {isBlock ? "Block" : "Allow"}
          </span>
          <span className="overline">
            {formatPct(liveScore)} {isBlock ? "≥" : "<"} {formatPct(threshold, 0)} threshold
          </span>
        </div>
      </div>

      {/* thick horizontal risk meter with a hard threshold tick */}
      <div className="px-4 pb-4">
        <div className="relative h-5 border-2 border-border-strong bg-surface-2">
          <div
            className="absolute inset-y-0 left-0"
            style={{
              width: `${Math.max(0, Math.min(1, liveScore)) * 100}%`,
              background: decisionColor,
              transition: "width 0.35s steps(12)",
            }}
          />
          {/* threshold marker */}
          <div
            className="absolute inset-y-[-4px] w-[3px] bg-border-strong"
            style={{ left: `${threshold * 100}%` }}
          />
        </div>
        <div className="mt-1 flex justify-between overline">
          <span>0%</span>
          <span>threshold {formatPct(threshold, 0)}</span>
          <span>100%</span>
        </div>
      </div>

      {/* bottom stat row: decision · cost · amount, divided by rules */}
      <div className="grid grid-cols-3 border-t-2 border-border-strong">
        <Stat label="Outcome">
          {whatIf ? (
            <span className="text-base font-bold text-text-muted">hypothetical</span>
          ) : (
            <span className="flex items-center gap-2">
              <OutcomeBadge outcome={txn.outcome} size="md" />
            </span>
          )}
        </Stat>
        <Stat label={whatIf ? "Cost" : COST_LABEL[txn.cost_of_decision.type]} divide>
          <span
            className="display-num text-2xl"
            style={{
              color: whatIf
                ? "var(--text-faint)"
                : txn.cost_of_decision.dollars > 0
                  ? "var(--risk-up)"
                  : "var(--allow)",
            }}
          >
            {whatIf ? "N/A" : formatUSD(txn.cost_of_decision.dollars)}
          </span>
        </Stat>
        <Stat label={whatIf ? "Amount · what-if" : "Amount"} divide>
          <span
            className="display-num text-2xl"
            style={{ color: whatIf ? "var(--risk-up)" : "var(--text)" }}
          >
            {formatUSD(amount)}
          </span>
        </Stat>
      </div>
    </section>
  );
}

function Stat({
  label,
  children,
  divide,
}: {
  label: string;
  children: React.ReactNode;
  divide?: boolean;
}) {
  return (
    <div className={`px-4 py-3 ${divide ? "border-l-2 border-border-strong" : ""}`}>
      <div className="overline mb-1.5">{label}</div>
      {children}
    </div>
  );
}
