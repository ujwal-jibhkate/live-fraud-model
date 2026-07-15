"use client";

import type { DemoTransaction } from "@/lib/types";
import { OutcomeBadge } from "./OutcomeBadge";
import { formatPct, formatUSD } from "@/lib/format";

/**
 * The transaction ledger: a dense, framed list of the demo cases. Rows are
 * separated by hairlines; the selected row inverts (ink block, paper text) in
 * true brutalist fashion. The costliest false negative is flagged, because
 * feeling that miss is the whole point of the cost lesson.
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
  const worstFnId = transactions
    .filter((t) => t.outcome === "false_negative")
    .sort((a, b) => b.cost_of_decision.dollars - a.cost_of_decision.dollars)[0]?.id;

  return (
    <div className="frame">
      {transactions.map((t, i) => {
        const selected = t.id === selectedId;
        const isBlock = t.decision === "BLOCK";
        const isWorstFn = t.id === worstFnId;
        return (
          <button
            key={t.id}
            onClick={() => onSelect(t.id)}
            aria-pressed={selected}
            className={`group block w-full cursor-pointer px-3 py-2.5 text-left transition-colors ${
              i > 0 ? "border-t-2 border-border-strong" : ""
            } ${selected ? "bg-text text-accent-contrast" : "hover:bg-surface-2"}`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {/* caret affordance: solid when selected, appears on hover -> "click me" */}
                <span
                  aria-hidden
                  className={`font-mono text-xs leading-none transition-opacity ${
                    selected ? "opacity-100" : "opacity-0 group-hover:opacity-60"
                  }`}
                >
                  ▶
                </span>
                {selected ? (
                  <span className="border border-current px-1.5 py-0.5 font-mono text-[11px] font-bold uppercase tracking-wider">
                    {t.outcome.split("_").map((w) => w[0]).join("").toUpperCase()}
                  </span>
                ) : (
                  <OutcomeBadge outcome={t.outcome} />
                )}
                <span className={`font-mono text-sm font-semibold ${selected ? "" : "text-text-muted"}`}>
                  #{t.id}
                </span>
              </div>
              <span className="display-num text-sm">{formatUSD(t.amount)}</span>
            </div>

            {/* mini meter + score + decision */}
            <div className="mt-2 flex items-center gap-2">
              <div
                className={`relative h-2.5 flex-1 border ${
                  selected ? "border-current bg-transparent" : "border-border-strong bg-surface-2"
                }`}
              >
                <div
                  className="absolute inset-y-0 left-0"
                  style={{
                    width: `${Math.max(2, t.score * 100)}%`,
                    background: isBlock ? "var(--block)" : "var(--allow)",
                  }}
                />
                <div
                  className="absolute inset-y-[-2px] w-[2px]"
                  style={{
                    left: `${threshold * 100}%`,
                    background: selected ? "currentColor" : "var(--border-strong)",
                  }}
                />
              </div>
              <span className="display-num w-12 text-right text-xs">{formatPct(t.score)}</span>
            </div>

            <div className="mt-1 flex items-center justify-between">
              <span
                className="overline"
                style={{ color: selected ? "currentColor" : isBlock ? "var(--block)" : "var(--allow)" }}
              >
                {t.decision}
              </span>
              {isWorstFn && (
                <span className="overline" style={{ color: selected ? "currentColor" : "var(--fn)" }}>
                  ▲ {formatUSD(t.cost_of_decision.dollars)} missed
                </span>
              )}
            </div>
          </button>
        );
      })}
    </div>
  );
}
