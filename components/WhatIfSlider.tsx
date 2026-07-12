"use client";

import { formatUSD } from "@/lib/format";

/**
 * "What-if" control for TransactionAmt: the one raw passthrough feature that is
 * safe to edit live (it maps 1:1 to model input index 0). Moving it mutates the
 * vector and re-runs ONNX so the score updates in real time.
 *
 * IMPORTANT honesty: we deliberately do NOT let the user edit engineered
 * features (amt_ratio, txn_24h, ...). Those are aggregates the feature pipeline
 * computes from history; editing only their input here would create train/serve
 * skew. Real teams solve this with a shared transform used in both training and
 * serving, which we can't port into the browser for a demo.
 *
 * Placed high in the layout (right under the pipeline, above the detail) so the
 * live score readouts it drives are visible without scrolling.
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
    <div className="rounded-xl border border-border-app bg-surface p-4">
      {/* Compact single-row control: label · slider · value · reset */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="flex items-center gap-2">
          <h4 className="text-sm font-semibold text-text">What-if: TransactionAmt</h4>
          <span className="rounded bg-surface-2 px-1.5 py-0.5 text-[10px] font-medium text-text-faint">
            live re-score
          </span>
        </div>

        <div className="flex min-w-[220px] flex-1 items-center gap-3">
          <input
            type="range"
            min={min}
            max={max}
            step={1}
            value={value}
            onChange={(e) => onChange(Number(e.target.value))}
            className="h-1.5 flex-1 cursor-pointer appearance-none rounded-full bg-border-app accent-[var(--accent)]"
            aria-label="Transaction amount"
          />
          <span className="w-24 text-right font-mono text-sm font-semibold tabular-nums text-text">
            {formatUSD(value)}
          </span>
        </div>

        {modified && (
          <button
            onClick={onReset}
            className="shrink-0 rounded-md border border-border-app px-2 py-1 text-xs font-medium text-accent transition-colors hover:bg-surface-2"
          >
            Reset to {formatUSD(original)}
          </button>
        )}
      </div>

      {/* Honesty note about why only this input is editable. */}
      <p className="mt-3 border-t border-border-app pt-2 text-[11px] leading-relaxed text-text-faint">
        Only raw passthrough inputs are editable. Editing an engineered aggregate
        (e.g. <span className="font-mono">amt_ratio</span>) would require porting the
        whole feature pipeline to JS: the{" "}
        <span className="font-medium">train/serve-skew</span> problem real teams solve
        with a shared transform.
      </p>
    </div>
  );
}
