"use client";

import { formatUSD } from "@/lib/format";

/**
 * "What-if" control for TransactionAmt: the one raw passthrough feature safe to
 * edit live (it maps 1:1 to model input index 0). Moving it mutates the vector
 * and re-runs ONNX so the hero score updates in real time.
 *
 * This block is styled to clearly read as INTERACTIVE (tinted panel, hard shadow,
 * inverted "drag to re-score" header, a chunky grab-handle, and an instruction
 * pointing up at the score), because next to the oversized hero numeral a plain
 * slider is easy to miss.
 *
 * Honesty: we deliberately do NOT let the user edit engineered features
 * (amt_ratio, txn_24h, ...). Those are aggregates the feature pipeline computes
 * from history; editing only their input here would create train/serve skew,
 * which real teams solve with a shared transform we can't port to the browser.
 */
export function WhatIfSlider({
  value,
  original,
  min,
  max,
  modified,
  onChange,
  onReset,
}: {
  value: number;
  original: number;
  min: number;
  max: number;
  modified: boolean;
  onChange: (v: number) => void;
  onReset: () => void;
}) {
  return (
    <section className="frame bg-surface-2 shadow-[var(--hard-shadow)]">
      {/* inverted header = clear "this is a control" signal */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-text px-3 py-2.5 text-accent-contrast">
        <span className="heading-label !text-accent-contrast text-[0.95rem]">
          Try it · What-if · TransactionAmt
        </span>
        <span className="flex items-center gap-1.5 overline !text-accent-contrast">
          <span className="inline-block h-2 w-2 animate-pulse bg-current" />
          drag to re-score
        </span>
      </div>

      {/* explicit instruction, pointing up at the live score */}
      <p className="border-b border-border-app px-3 py-2.5 text-sm font-semibold text-text">
        ↑ Drag the handle to change the amount and watch the{" "}
        <span className="font-bold">P(fraud)</span> score above update live.
      </p>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-3 px-3 py-4">
        <span className="overline shrink-0">◀ less</span>
        <input
          type="range"
          min={min}
          max={max}
          step={1}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          className={`wf-slider h-3 min-w-[200px] flex-1 cursor-grab border-2 border-border-strong bg-surface ${
            modified ? "" : "wf-hint"
          }`}
          aria-label="Transaction amount"
        />
        <span className="overline shrink-0">more ▶</span>
        <span className="display-num min-w-[7rem] text-right text-3xl text-text">
          {formatUSD(value)}
        </span>
        {modified && (
          <button
            onClick={onReset}
            className="overline shrink-0 border-2 border-border-strong px-2 py-1 text-text transition-colors hover:bg-text hover:text-accent-contrast"
          >
            Reset → {formatUSD(original)}
          </button>
        )}
      </div>

      <p className="border-t border-border-app px-3 py-2.5 text-xs leading-relaxed text-text-muted">
        Only raw passthrough inputs are editable. Editing an engineered aggregate
        (e.g. <span className="font-mono font-semibold text-text">amt_ratio</span>) would require
        porting the whole feature pipeline to JS: the{" "}
        <span className="font-semibold text-text">train/serve-skew</span> problem
        real teams solve with a shared transform.
      </p>
    </section>
  );
}
