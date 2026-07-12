"use client";

import type { DemoTransaction } from "@/lib/types";
import { OutcomeBadge } from "./OutcomeBadge";
import { formatPct, formatUSD } from "@/lib/format";

/**
 * Left-hand list of the ~13 demo transactions. Each row shows its outcome badge,
 * amount, a mini score bar and the decision. The most expensive false negative
 * is flagged, because feeling that miss is the whole point of the cost lesson.
 */
export function TransactionSelector({
  transactions,
  selectedId,
  threshold,
  onSelect,
}: {
  transactions: DemoTransaction[];
  selectedId: number;
  threshold: number;
  onSelect: (id: number) => void;
}) {
  // Find the costliest miss to spotlight.
  const worstFnId = transactions
    .filter((t) => t.outcome === "false_negative")
    .sort((a, b) => b.cost_of_decision.dollars - a.cost_of_decision.dollars)[0]?.id;

  return (
    <div className="flex flex-col gap-1.5">
      {transactions.map((t) => {
        const selected = t.id === selectedId;
        const isBlock = t.decision === "BLOCK";
        const isWorstFn = t.id === worstFnId;
        return (
          <button
            key={t.id}
            onClick={() => onSelect(t.id)}
            aria-pressed={selected}
            className={`group w-full rounded-lg border p-2.5 text-left transition-colors ${
              selected
                ? "border-accent bg-surface-2"
                : "border-border-app bg-surface hover:border-border-strong hover:bg-surface-2"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <OutcomeBadge outcome={t.outcome} />
                <span className="font-mono text-xs text-text-muted">#{t.id}</span>
              </div>
              <span className="font-mono text-xs font-semibold text-text tabular-nums">
                {formatUSD(t.amount)}
              </span>
            </div>

            {/* Mini score bar with threshold marker */}
            <div className="mt-2 flex items-center gap-2">
              <div className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-border-app">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${Math.max(2, t.score * 100)}%`,
                    background: isBlock ? "var(--block)" : "var(--allow)",
                  }}
                />
                {/* threshold tick */}
                <div
                  className="absolute top-0 h-full w-px bg-text-faint"
                  style={{ left: `${threshold * 100}%` }}
                />
              </div>
              <span
                className="w-11 text-right font-mono text-[11px] font-semibold tabular-nums"
                style={{ color: isBlock ? "var(--block)" : "var(--allow)" }}
              >
                {formatPct(t.score)}
              </span>
            </div>

            <div className="mt-1.5 flex items-center justify-between">
              <span
                className="text-[11px] font-semibold uppercase tracking-wide"
                style={{ color: isBlock ? "var(--block)" : "var(--allow)" }}
              >
                {t.decision}
              </span>
              {isWorstFn && (
                <span className="text-[10px] font-medium text-fn">
                  ⚠ {formatUSD(t.cost_of_decision.dollars)} fraud missed
                </span>
              )}
            </div>
          </button>
        );
      })}
    </div>
  );
}
